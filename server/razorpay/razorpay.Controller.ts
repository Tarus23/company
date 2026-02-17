import Razorpay from 'razorpay';
import * as crypto from 'crypto';
import { prisma } from '../../prisma-client';
import { customerModel } from '../customer/customer.model';
import { sendResponse, ErrorTypes } from '../../helper/errorClassification';
import { generateResponseData } from './utils';
import { logger } from '../../logger';
import {
  getExistingOrderByLead,
  getExistingOrderByOrderId,
  getPyamentBypaymentId,
  updateOrderStatus,
} from '../razorpay/razorpay.Model';
import { OrderStatus, PaymentStatus } from '@prisma/client';
import { leadsModel } from '../leads/leads.model';
import { loanModel } from '../loan/loan.model';
import { collectionModel } from '../collection/collection.model';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { emitEvent } from '../../server';
import { emiModel } from '../emi/emi.model';
//import { format, parse } from 'date-fns';
import { format } from 'date-fns-tz';

import { approvalModel } from '../approval/approval.model';
import {
  getCurrentRepayAmount,
  getISTDate,
} from '../../utils';
import { handleOrderStatus } from '../mandate/mandate.helper';
import { clientModel } from '../clients/clients.model';
import { create } from 'domain';
import { loanService } from 'loan/loan.service';
import { toZonedTime } from 'date-fns-tz';
import { formatISO, differenceInCalendarDays } from 'date-fns';

import axios from 'axios';
import { customerKnexModel } from '../customer/customer.knex.model';
import { messageType } from '../../messageTemplate';
import { autoNashTrackingKnexModel } from '../cron-jobs/auto-nash.knex.model';
import { callHistoryKnexModel } from '../call-history/call-history.knex.model';
import { v4 as uuid } from 'uuid';
import { LeadStatus } from '../leads/leads.enums';
import { leadsKnexModel } from '../leads/leads.knex.model';
import { collectionKnexModel } from '../collection/collection.knex.model';
import { webhookLogsKnexModel } from './webhookLogs.knex.model';
import { handleWebhook } from '../../helper/webhookLogger';

// const razorpay = new Razorpay({
//   key_id: process.env.RAZORPAY_KEY_ID!,
//   key_secret: process.env.RAZORPAY_KEY_SECRET!,
// });
class RazorpayController {

  // async getPayments(req: any, res: any) {
  //   try {
  //     // Validate Razorpay Credentials
  //     const razorpayConfig = {
  //       key_id: process.env.RAZORPAY_KEY_ID,
  //       key_secret: process.env.RAZORPAY_KEY_SECRET,
  //     };
  //     if (!razorpayConfig.key_id || !razorpayConfig.key_secret) {
  //       throw new Error('Razorpay credentials are not configured');
  //     }
  //     const { leadId } = req.params;
  //     const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
  //     const phoneNo = req?.phoneNo?.phoneNo;
  //     // Fetch Customer

  //     if (!leadId) {
  //       return sendResponse(
  //         res,
  //         'error',
  //         ErrorTypes.InternalServerError.status,
  //         'lead_id is required.',
  //       );
  //     }

  //     try {
  //       let customer = await customerModel.getCustomerByPhoneNo({
  //         clientId,
  //         phoneNo,
  //       });
  //       if (!customer)
  //         return sendResponse(
  //           res,
  //           'error',
  //           ErrorTypes.NotFound.status,
  //           'Customer not found.',
  //         );
  //     } catch (error) {
  //       console.error('Error fetching customer:', error);
  //       return sendResponse(
  //         res,
  //         'error',
  //         ErrorTypes.InternalServerError.status,
  //         'Error fetching customer.',
  //       );
  //     }

  //     const orders = await prisma.razorpay_orders.findFirst({
  //       where: {
  //         lead_id: leadId,
  //         status: OrderStatus.paid,
  //       },
  //       orderBy: {
  //         created_at: 'desc',
  //       },
  //     });
  //     if (!orders) {
  //       return sendResponse(res, 'success', 200, 'No Order Found.', null);
  //     }
  //     const payment = await prisma.razorpay_payments.findMany({
  //       where: {
  //         razorpay_order_id: orders?.razorpay_order_id,
  //         payment_method: {
  //           not: 'emandate',
  //         },
  //       },
  //     });
  //     return sendResponse(
  //       res,
  //       'success',
  //       200,
  //       'Payments fetched successfully.',
  //       payment,
  //     );
  //   } catch (error: any) {
  //     console.error('[RazorpayController][createPayment]:', {
  //       error: error.message,
  //       stack: error.stack,
  //     });
  //     return sendResponse(
  //       res,
  //       'error',
  //       400,
  //       'Error updating payment status.',
  //       null,
  //     );
  //   }
  // }

  async paymentWebhook(req: any, res: any) {
    return handleWebhook(res, 'paymentWebhook', async (logId) => {
      const data = req.body;

      logger.info('Payment webhook received', data);

      if (data.event !== 'payment_link.paid') {
        return { status: 400, message: 'Payment Link Not Paid' };
      }

      const orderId: string = data.payload.payment_link.entity.id;
      const leadId: string = data.payload.payment_link.entity.notes.leadId;
      const customerId: string =
        data.payload.payment_link.entity.notes.customer_id;
      const amount: number = data.payload.payment_link.entity.amount;
      const referenceNumber: string = data.payload.payment.entity.id;

      const existingOrder = await getPyamentBypaymentId({
        razorpay_payment_id: orderId,
      });
      if (!existingOrder) {
        return { status: 404, message: 'Payment Order Not Found' };
      }

      await handleOrderStatus({
        razorpay_order_id: orderId,
        status: 'captured',
      });

      // Fetch necessary data
      const [leadDetails, loanData, approvalData, collections, clientDetails] =
        await Promise.all([
          leadsModel.getLeadById({ leadId, clientId: process.env.CLIENT_ID! }),
          loanModel.getLoanByLeadId({
            leadId,
            clientId: process.env.CLIENT_ID!,
          }),
          approvalModel.getApproval({
            leadId,
            clientId: process.env.CLIENT_ID!,
          }),
          collectionModel.getCollections({
            leadId,
            clientId: process.env.CLIENT_ID!,
          }),
          clientModel.getClient({ clientId: process.env.CLIENT_ID! }),
        ]);

      const principal = approvalData?.loan_amt_approved || 0;
      const roi = approvalData?.roi || 0;
      const repayDate = approvalData?.repay_date || new Date();
      const tenure = differenceInCalendarDays(
        repayDate,
        loanData?.disbursal_date || new Date(),
      );
      const penaltyRoi = clientDetails?.client_penalty_roi || 0.5;

      const currentDate =
        collections.at(0)?.status === 'Closed'
          ? collections.at(0)?.collected_date || new Date()
          : new Date();

      // 1️⃣ First call to getCurrentRepayAmount (optional, if needed for logs or initial calculations)
      const initialRepayData = getCurrentRepayAmount({
        principal,
        roi,
        tenure,
        amtApproved: principal,
        currentDate,
        penaltyRoi,
        collections,
        repaymentDate: repayDate,
        disbursalDate: loanData?.disbursal_date || new Date(),
      });

      const currentRepaymentAmount =
        Math.round(initialRepayData.currentRepayAmount * 100) / 100;
      const collectionStatus =
        currentRepaymentAmount === amount / 100 ? 'Closed' : 'Part_Payment';

      // Add collection to DB
      const collectionData = await collectionModel.addCollection({
        leadId,
        customerId: leadDetails?.customer_id || '',
        collectedBy: process.env.USER_ID!,
        loanNo: loanData?.loan_no || '',
        collectionAmount: Number(amount / 100),
        collectionTime: format(new Date(), 'HH:mm:ss'),
        collectedDate: new Date().toISOString(),
        penaltyAmount: 0,
        collectedMode: 'payment link',
        referenceNo: referenceNumber,
        discountAmount: 0,
        settlementAmount: 0,
        status: collectionStatus,
        remarks:
          collectionStatus === 'Closed'
            ? 'Loan closed by payment link'
            : 'Collected part payment by payment link',
        clientId: process.env.CLIENT_ID!,
      });

      // 2️⃣ Second call to getCurrentRepayAmount after adding the new collection
      const updatedRepayData = getCurrentRepayAmount({
        principal,
        roi,
        tenure,
        amtApproved: principal,
        currentDate,
        penaltyRoi,
        collections: [...collections, collectionData], // include new collection
        repaymentDate: repayDate,
        disbursalDate: loanData?.disbursal_date || new Date(),
      });

      // Update collection breakdown
      await collectionModel.updateCollectionBreakdown({
        collectionId: collectionData.collection_id || '',
        principalPaid: updatedRepayData.principal_paid || 0,
        interestPaid: updatedRepayData.interest_paid || 0,
        penalPaid: updatedRepayData.penal_paid || 0,
        prevPrincipal: updatedRepayData.prev_principal || 0,
        postPrincipal: updatedRepayData.post_principal || 0,
      });

      if (collectionStatus === 'Closed') {
        const customerDetails = await customerKnexModel.find({
          customer_id: leadDetails?.customer_id,
        });

       // sendWhatsappMessgaes(customerDetails?.mobile, messageType.LOAN_CLOSURE);
      }

      // Audit log
      await auditLogModel.createLog({
        activity: `Added collection for lead ${leadId}`,
        userId: process.env.USER_ID!,
        eventType: 'Add',
        clientId: process.env.CLIENT_ID!,
      });

      // Update EMI payment
      const emiData = await emiModel.getEMIsForLoanNo({
        loanNo: loanData?.loan_no || '',
        clientId: process.env.CLIENT_ID!,
      });
      if (emiData.length > 0) {
        await emiModel.updateEmiPaymentAndStatus({
          emiId: emiData[0].emi_id,
          amount: Number(amount / 100),
          paidDate: new Date().toISOString(),
          transactionId: referenceNumber,
          modePayment: 'payment link',
        });
      }

      emitEvent('loanClosed', 'True');

      return {
        status: 200,
        message: 'Payment Status Updated successfully.',
      };
    });
  }
}
export default new RazorpayController();
