import Razorpay from 'razorpay';
import { customerModel } from '../customer/customer.model';
import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';
import { lead_status, loan_status, loan_type } from '@prisma/client';
import {
  createMandate,
  getMandateByCustomerId,
  updateMandateStatus,
  getCustomerBankDataByCustomerId,
  updateCustomerBankDataByCustomerId,
  captureMandateByCustomerId,
} from './mandate.models';
import { getPaymentsByPaymentId } from '../razorpay/razorpay.Model';
import { getBankByCustomerId } from '../mandate/mandate.models';
import { customerService } from '../customer/customer.service';
import { handleOrderStatus } from './mandate.helper';
import { leadsModel } from '../leads/leads.model';
import { prisma } from '../../prisma-client';
import { emitEvent } from '../../server';

import { logger } from '../../logger';
import { handleWebhook } from '../../helper/webhookLogger';
import { mandateLogKnexModel } from './mandateLog.knex.model';
import { leadsKnexModel } from '../leads/leads.knex.model';
import { approvalKnexModel } from '../approval/approval.knex.model';
import { autoDecisionKnexModel } from '../auto-decision/auto-decision.knex.model';
import { IMandateLog } from './mandateLog.interface';
import crypto from 'crypto';

let razorpay: Razorpay | null = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
} else {
  console.warn(
    'Razorpay credentials not found in environment variables. Razorpay functionality will be disabled.',
  );
}

declare global {
  namespace Express {
    interface Request {
      clientId?: string;
    }
  }
}

class MandateController {
  // async mandateWebhook(req: any, res: any) {
  //   return handleWebhook(res, 'mandateWebhook', async (logId) => {
  //     const { payload } = req.body;
  //     logger.info('mandate webhooks payload', payload);

  //     if (!payload) {
  //       console.error('Invalid payload: Missing payment details.', { payload });
  //       return {
  //         status: 404,
  //         message: 'Invalid payload: Missing payment details.',
  //       };
  //     }

  //     const payment = payload.payment?.entity;
  //     const order = payload.order?.entity;
  //     const invoice = payload.invoice?.entity;

  //     const paymentId = payment.id;
  //     const customer_id = payment.customer_id;
  //     const status = payment.status;
  //     const razorpay_order_id = order.id;
  //     const payment_method = payment.method;
  //     const amount = payment.amount;

  //     // Update Orders Status
  //     await handleOrderStatus({
  //       razorpay_order_id: razorpay_order_id,
  //       status: status,
  //     });

  //     // Handle Payments
  //     const existingPayment = await getPaymentsByPaymentId({
  //       razorpay_payment_id: paymentId,
  //     });
  //     if (existingPayment) {
  //       await updatePaymentMethod({
  //         razorpay_payment_id: paymentId,
  //         payment_method: payment_method,
  //       });
  //     } else {
  //       await createRazorpayPayment({
  //         razorpay_order_id,
  //         amount: Number(amount) / 100,
  //         razorpay_signature: '',
  //         razorpay_payment_id: paymentId,
  //         status: status,
  //         payment_method,
  //         error_code: payment.error_code,
  //         error_description: payment.error_description,
  //       });
  //     }

  //     // Update Mandate Status
  //     try {
  //       await updateMandateStatus({
  //         customer_id,
  //         status,
  //         token_id: payment.token_id,
  //         invoice_number: invoice.id,
  //       });
  //     } catch (updateError) {
  //       console.error('Error updating mandate status:', {
  //         customer_id,
  //         status,
  //         updateError,
  //       });
  //       return {
  //         status: 400,
  //         message: 'Failed to update mandate status.',
  //       };
  //     }

  //     // Log Invoice Details (if necessary)
  //     console.info('Invoice details for reference:', { invoice });
  //     emitEvent('mandate', 'True');
  //     return {
  //       status: 200,
  //       message: 'Mandate webhook processed successfully.',
  //     };
  //   });
  // }

  async getMandateTokens(req: any, res: any) {
    const clientId = req?.clientId;
    const { leadId } = req.body;

    if (!leadId)
      return sendResponse(
        res,
        'error',
        ErrorTypes.NotFound.status,
        'leadId not found.',
      );
    try {
      const customer = await customerService.getCustomerByLeadId({
        leadId,
        clientId,
      });
      let mandate: any;
      try {
        mandate = await getMandateByCustomerId({ customer_id: customer.id });
        if (!mandate)
          return sendResponse(
            res,
            'error',
            ErrorTypes.NotFound.status,
            'mandate not found.',
          );
      } catch (error) {
        console.error('Error fetching mandate:', error);
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          ErrorTypes.InternalServerError.message,
        );
      }

      let mandateToken: any;
      try {
        if (!razorpay) {
          return sendResponse(
            res,
            'error',
            ErrorTypes.InternalServerError.status,
            'Razorpay not configured',
          );
        }
        mandateToken = await razorpay.customers.fetchTokens(
          mandate.mandate_customer_id,
        );
        if (!mandateToken)
          return sendResponse(
            res,
            'error',
            ErrorTypes.NotFound.status,
            'mandateToken not found.',
          );
      } catch (error) {
        console.error('Error fetching mandateToken:', error);
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          ErrorTypes.InternalServerError.message,
        );
      }

      return sendResponse(
        res,
        'success',
        201,
        'Mandate link generated.',
        mandateToken,
      );
    } catch (error) {
      console.error('Error processing webhook:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Error processing  mandate webhook:',
      );
    }
  }

  async getMandateStatus(req: any, res: any) {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const phoneNo = req?.phoneNo?.phoneNo;

    // Fetch Customer
    let customer: any;
    try {
      customer = await customerModel.getCustomerByPhoneNo({
        clientId,
        phoneNo,
      });
      if (!customer)
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          'Customer not found.',
        );
    } catch (error) {
      console.error('Error fetching customer:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Error fetching customer.',
      );
    }

    const leadData = await leadsKnexModel.find(
      {
        customer_id: customer?.customer_id,
        client_id: clientId,
      },
      undefined,
      ['*'],
      [{ column: 'created_at', order: 'desc' }],
    );

    const approvalData = await approvalKnexModel.findOneApproval({
      lead_id: leadData?.lead_id,
      customer_id: leadData?.customer_id,
      client_id: clientId,
    });

    const autoDecisionData = await autoDecisionKnexModel.find({
      customer_id: customer?.customer_id,
      lead_id: leadData?.lead_id,
    });

    const cbsRisk = Number(autoDecisionData?.cbs_risk_grade_v1);

    if ([0, 1].includes(cbsRisk)) {
      let mandateSkipped = false;

      const lastLog = await mandateLogKnexModel.find(
        {},
        undefined,
        ['*'],
        [{ column: 'created_at', order: 'desc' }],
      );

      // 2️⃣ Alternate skip flag based on last entry
      if (lastLog) {
        mandateSkipped = !lastLog.mandate_skipped; // flip the last one
      } else {
        // No log yet, start with skipped = true
        mandateSkipped = true;
      }

      const existingMandateLog = await mandateLogKnexModel.find(
        { lead_id: leadData?.lead_id },
        undefined,
        ['*'],
        [{ column: 'created_at', order: 'desc' }],
      );

      if (!existingMandateLog) {
        const mandateLogData: IMandateLog = {
          customer_id: customer.customer_id,
          lead_id: leadData?.lead_id,
          approval_id: approvalData?.approval_id,
          approval_created_at: approvalData?.created_at,
          mandate_skipped: mandateSkipped,
        };
        await mandateLogKnexModel.insert(mandateLogData);

        if (mandateSkipped) {
          return sendResponse(
            res,
            'success',
            200,
            'Mandate skipped for low-risk customer (50% random logic).',
            { status: 'paid' },
          );
        }
      }

      if (existingMandateLog?.mandate_skipped) {
        return sendResponse(
          res,
          'success',
          200,
          'Mandate skipped for low-risk customer (50% random logic).',
          { status: 'paid' },
        );
      }
    }

    try {
      let mandate: any;
      try {
        mandate = await getMandateByCustomerId({
          customer_id: customer.customer_id,
        });
        if (!mandate)
          return sendResponse(
            res,
            'error',
            ErrorTypes.NotFound.status,
            'mandate not found.',
          );
      } catch (error) {
        console.error('Error fetching mandate:', error);
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          'Error fetching mandate:',
        );
      }

      let invoiceDetails: any;
      try {
        if (!razorpay) {
          return sendResponse(
            res,
            'error',
            ErrorTypes.InternalServerError.status,
            'Razorpay not configured',
          );
        }
        invoiceDetails = await razorpay.invoices.fetch(mandate.invoice_number);
        if (!invoiceDetails)
          return sendResponse(
            res,
            'error',
            ErrorTypes.NotFound.status,
            'invoiceDetails not found.',
          );
      } catch (error) {
        console.error('Error fetching invoiceDetails:', error);
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          'Error fetching invoiceDetails:',
        );
      }

      return sendResponse(res, 'success', 201, 'Mandate status retrieved.', {
        status: invoiceDetails.status,
      });
    } catch (error) {
      console.error('Error processing webhook:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Error processing mandate webhook:',
      );
    }
  }

  async getMandateDetail(req: any, res: any) {
    const clientId = req?.clientId;
    const { leadId } = req.params;

    if (!leadId)
      return sendResponse(
        res,
        'error',
        ErrorTypes.NotFound.status,
        'leadId not found.',
      );
    try {
      const customer = await customerService.getCustomerByLeadId({
        leadId,
        clientId,
      });
      let mandate: any;
      try {
        mandate = await getMandateByCustomerId({ customer_id: customer.id });
        if (!mandate)
          return sendResponse(
            res,
            'error',
            ErrorTypes.NotFound.status,
            'mandate not found.',
          );
      } catch (error) {
        console.error('Error fetching mandate:', error);
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          'Error fetching mandate.',
        );
      }

      return sendResponse(
        res,
        'success',
        201,
        'Mandate Details Fetched.',
        mandate,
      );
    } catch (error) {
      console.error('Error processing webhook:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Internal Server Error.',
      );
    }
  }

  async getCustomerBank(req: any, res: any) {
    try {
      const clientId = req?.clientId;
      const { leadId, account_no } = req.body;

      if (!leadId || !account_no) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          'Lead id or account_no can not be null',
        );
      }

      const customerLeadDetails: any = await leadsModel.getLeadById({
        leadId: leadId,
        clientId,
      });
      if (!customerLeadDetails) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          `Lead not found with ${leadId}`,
        );
      }

      const loans = await prisma.loan.findMany({
        where: { account_no: account_no },
      });

      loans.forEach((loan: any) => {
        if (loan.customer_id != customerLeadDetails.customer_id) {
          throw 'Customer Have Same Bank With Multiple Accounts';
        }
      });

      return sendResponse(res, 'success', 200, 'Customer Have Clear History');
    } catch (error) {
      console.error('Error fetching the bank data :', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Customer Have Same Bank With Multiple Accounts',
      );
    }
  }

  async getBankData(req: any, res: any) {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const phoneNo = req.phoneNo.phoneNo;
      const customerDetails: any = await customerModel.getCustomerByPhoneNo({
        phoneNo,
        clientId,
      });
      if (!customerDetails) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          ErrorTypes.NotFound.message,
          [phoneNo],
        );
      }
      let data = await getCustomerBankDataByCustomerId({
        customerId: customerDetails?.customer_id,
      });
      if (!data) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          'Bank data not found',
        );
      }
      let maskedFlag = data.bank.includes('XX') ? true : false;
      let ifscFlag =
        data.ifsc === null || data.ifsc === '' || data.ifsc === undefined
          ? false
          : true;
      return sendResponse(
        res,
        'success',
        200,
        SuccessStatusCodes[200].meaning,
        [{ MaskedFlag: maskedFlag, ifscFlag: ifscFlag, data }],
      );
    } catch (error) {
      console.error('Error fetching the bank data :', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
      );
    }
  }

  async updateBankData(req: any, res: any) {
    try {
      let { accountNumber = '', ifscCode = '', lead_id = '' } = req.body;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const phoneNo = req.phoneNo.phoneNo;
      const customerDetails: any = await customerModel.getCustomerByPhoneNo({
        phoneNo,
        clientId,
      });
      if (!customerDetails) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          ErrorTypes.NotFound.message,
          [phoneNo],
        );
      }
      let bankData = await getCustomerBankDataByCustomerId({
        customerId: customerDetails?.customer_id,
      });
      if (bankData?.bank.slice(-3) !== accountNumber.slice(-3)) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.Conflict.status,
          'Account Number mismatched Please try again',
          [{ AccountNumber: accountNumber }],
        );
      }
      // } else if ((bankData?.bank.length !== accountNumber.length)) {
      //   return sendResponse(res, 'error', ErrorTypes.Conflict.status, 'Account Number length is not same Please try again', [{ AccountNumber: accountNumber }]);
      // }
      let data = await updateCustomerBankDataByCustomerId({
        customerId: customerDetails?.customer_id,
        accountNumber,
        ifscCode,
      });
      return sendResponse(
        res,
        'success',
        201,
        SuccessStatusCodes[201].meaning,
        [{ UpdatedAccount: accountNumber, updatedIfscCode: ifscCode }],
      );
    } catch (error) {
      console.error('Error fetching the bank data :', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
      );
    }
  }

  async getBankDetailsData(req: any, res: any) {
    try {
      const { leadId } = req.params;
      const clientId = req?.clientId;

      const customerDetails = await leadsModel.getLeadById({
        leadId,
        clientId,
      });
      let data = await getCustomerBankDataByCustomerId({
        customerId: customerDetails?.customer_id,
      });
      if (!data) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          'Bank data not found',
        );
      }

      return sendResponse(res, 'success', 201, 'bank details for customer', [
        data,
      ]);
    } catch (error) {
      console.error('Error fetching the bank data :', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
      );
    }
  }

  async captureMandate(req: any, res: any) {
    try {
      const { mandate_customer_id } = req.params;

      if (mandate_customer_id) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          'Not Allowed',
        );
      }

      if (!mandate_customer_id) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          'mandate_customer_id is required',
        );
      }

      const result = await captureMandateByCustomerId({
        mandateCustomerId: mandate_customer_id,
      });

      if (result.count === 0) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          'No mandate found with the provided mandate_customer_id',
        );
      }

      return sendResponse(
        res,
        'success',
        200,
        'Mandate captured successfully',
        { updated_count: result.count },
      );
    } catch (error) {
      console.error('Error capturing mandate:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Error capturing mandate',
      );
    }
  }
}

export default new MandateController();
