import express, { Router, Response } from 'express';
import { fetchUser } from '../middleware/auth.middleware';
//import { logger } from '../../logger';
import { lead_status, waiver_approval_status_type, LEAD_STATUS } from '../../types/prisma-enums';
import { collectionModel } from './collection.model';
import { customerModel } from '../customer/customer.model';
import { leadsModel } from '../leads/leads.model';
import { collectionService } from './collection.service';
import { loanModel } from '../loan/loan.model';
import { novuNotification } from '../novu/novu.model';
import { format, parse } from 'date-fns';
import { userModel } from '../user/user.model';
import { approvalModel } from '../approval/approval.model';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { collectionFileUpload } from '../middleware/fileupload.middleware';
import { documentsModel } from '../documents/documents.model';
import { fetchCustomer } from '../middleware/customer.auth.middleware';
import { emitEvent } from '../../server';
import { getCurrentRepayAmount } from '../../utils';
import { emiModel } from '../emi/emi.model';
import moment from 'moment-timezone';
import { sendRawEmail } from '../../otp-email';
import uploadExcel from '../../helper/multerExcel.helper';
import xlsx from 'xlsx';

import puppeteer from 'puppeteer';

//import { sendWhatsappMessgaes } from '../../utils';

import { customerKnexModel } from '../customer/customer.knex.model';

import { autoNashTrackingKnexModel } from '../cron-jobs/auto-nash.knex.model';

process.env.PUPPETEER_EXECUTABLE_PATH = (puppeteer as any).executablePath();

import path from 'path';
import ejs from 'ejs';
import pdf from 'html-pdf-node';
import { messageType } from '../../messageTemplate';
import { LeadStatus } from '../leads/leads.enums';
import { getKnexInstance, handleFilterDate } from '../../knexUtils';
import { sendResponse } from '../../helper/errorClassification';
import { Roles } from '../leads/leads.enums';
import { collectionController } from './collection.controller';

export const collectionRouter: Router = express.Router();

type collectionDataType = {
  collectionAmount: number;
  penaltyAmount: number;
  collectedMode: string;
  collectedDate: string;
  collectionTime: string;
  referenceNo: string;
  discountAmount: number;
  settlementAmount: number;
  status: lead_status;
  remarks: string;
};

type getCollectionData = {
  id: string;
  loanNo: string;
  collectionAmount: number;
  referenceNo: string;
  collectionMode: string;
  collectionDate: Date;
  collectionTime: string;
  penaltyAmount: number;
  discountAmount: number;
  settlementAmount: number;
  status: lead_status;
  remarks: string;
  collectedBy: string;
  createdAt: Date;
};

export type allCollections = {
  id: string;
  leadId: string;
  loanNo: string;
  collectionUser: string;
  name: string;
  email: string;
  phoneNo: string;
  repayDate: Date;
  paymentAmount: number;
  paymentMode: string;
  paymentDate: Date;
  referenceNo: string;
  discountAmount: number;
  settlementAmount: number;
  status: lead_status;
  createdAt: Date;
  employerName: string;
};

type masterCollection = {
  id: string;
  collectionUser: string;
  loanNo: string;
  customerName: string;
  mobileNo: string;
  loanAmount: number;
  disbursalDate: Date;
  repayAmount: number;
  repayDate: Date;
  penalty: number;
  status: string;
  remarks: string;
};

type allWaiverRequests = {
  id: string;
  daysPastDue: number;
  loanNo: string;
  name: string;
  approvalAmount: number;
  repayAmount: number;
  repayDate: Date;
  penalty: number;
  waiverAmountType: string;
  waiverAmount: number;
  actualRepaymentAmount: number;
  status: waiver_approval_status_type;
};

type addCollectionDocumentType = {
  document: File;
};

type collectionDocumentType = {
  documentId: string;
  url: string;
};

//create collection
collectionRouter.post<
  { leadId: string },
  { message: string },
  collectionDataType
>('/add/:leadId', fetchUser || fetchCustomer, async (req: any, res: any) => {
  const db = getKnexInstance();

  try {
    const { leadId } = req.params;
    const userId = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    const loanData = await loanModel.getLoanByLeadId({ leadId, clientId });
    if (req.body.collectedDate) {
      try {
        const providedDate = moment.tz(
          req.body.collectedDate,
          'DD-MM-YYYY',
          'Asia/Kolkata',
        );
        const currentISTDateTime = moment.tz('Asia/Kolkata');

        const combinedDateTime = providedDate
          .hour(currentISTDateTime.hour())
          .minute(currentISTDateTime.minute())
          .second(currentISTDateTime.second())
          .millisecond(currentISTDateTime.millisecond());

        req.body.collectedDate = combinedDateTime.toDate().toISOString();
      } catch (e) {
        throw new Error(
          'Invalid date format for collectedDate, expected dd-MM-yyyy',
        );
      }
    } else {
      req.body.collectedDate = moment.tz('Asia/Kolkata').toDate().toISOString();
    }

    const userInfo = await userModel.getUser({ userId, clientId });

    if (userInfo?.role !== 'Admin') {
      if (req.body.status === 'Closed') {
        const approvalData = await db('approval')
          .where({ lead_id: leadId, client_id: clientId, status: 'Approved' })
          .select('loan_amt_approved')
          .first();

        const collectionData = await db('collection')
          .where({ lead_id: leadId, client_id: clientId })
          .sum('principal_paid as total_principal_paid')
          .first();

        const totalPrincipalPaid =
          Number(collectionData?.total_principal_paid) || 0;

        const currentPayment = Number(req.body.collectionAmount) || 0;
        const newTotal = totalPrincipalPaid + currentPayment;

        // if (userInfo?.role === 'Collection_Manager') {
        //   const loanData = await db('loan').where({ lead_id: leadId }).first();

        //   const disbursalDate = moment(loanData?.disbursal_date).startOf('day');
        //   const currentDate = moment().endOf('day');
        //   const diffInDays = currentDate.diff(disbursalDate, 'days') + 1;

        //   if (diffInDays <= 3 && currentPayment >= loanData?.disbursal_amount) {
        //   } else {
        //     return res.status(400).send({
        //       message:
        //         'Collection Manager can only close loan within 3 days of disbursal and after collecting full disbursed amount',
        //     });
        //   }
        // } else {
        if (newTotal < approvalData.loan_amt_approved) {
          return res.status(400).send({
            message: 'Loan cannot be closed, full principal not collected',
          });
        }
        // }
      }
    }

    const currentISTTime = moment.tz('Asia/Kolkata').format('HH:mm:ss');
    req.body.collectionTime = currentISTTime;
    let data = await collectionModel.addCollection({
      leadId,
      customerId: leadDetails?.customer_id || '',
      collectedBy: userId,
      loanNo: loanData?.loan_no || '',
      ...req.body,
      clientId,
    });
    if (!loanData) return null;
    const approvalData = await approvalModel.getApproval({ leadId, clientId });
    const collections = await collectionModel.getCollections({
      leadId,
      clientId,
    });


    const principal = approvalData?.loan_amt_approved || 0;
    const tenure = approvalData?.tenure || 0;
    const roi = approvalData?.roi || 0;
    const repayDate = approvalData?.repay_date || new Date();

    const penaltyRoi = 0.5;
    const currentDate =
      collections.at(0)?.status === 'Closed'
        ? collections.at(0)?.collected_date || new Date()
        : new Date();
    const totalRepayAmount = principal + principal * roi * tenure * 0.01;
    const {
      totalInterest,
      currentRepayAmount,
      penaltyInterest,
      penaltyDays,
      principal_paid,
      interest_paid,
      penal_paid,
      prev_principal,
      post_principal,
    } = getCurrentRepayAmount({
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
    await collectionModel.updateCollectionBreakdown({
      collectionId: data.collection_id || '',
      principalPaid: principal_paid || 0,
      interestPaid: interest_paid || 0,
      penalPaid: penal_paid || 0,
      prevPrincipal: prev_principal || 0,
      postPrincipal: post_principal || 0,
    });

    if (req.body.status === LeadStatus.CLOSED) {
      const customerDetails = await customerKnexModel.find({
        customer_id: leadDetails?.customer_id,
      });

      //sendWhatsappMessgaes(customerDetails?.mobile, messageType.LOAN_CLOSURE);
    }

    if (currentRepayAmount == 0) {
      const emiData = await emiModel.getEMIsForLoanNo({
        loanNo: approvalData?.loan_no || '',
        clientId,
      });
      const totalCollectedAmount = collections.reduce((sum, collection) => {
        return sum + (collection.collected_amount || 0);
      }, 0);
      //await emiModel.updateEmiPaymentAndStatus({
      await emiModel.updateEmiPayment({
        emiId: emiData[0]?.emi_id || '',
        amount: totalCollectedAmount,
        paidDate: `${new Date()}`,
        transactionId: '',
        modePayment: 'collected by agent',
      });
    }
    await auditLogModel.createLog({
      activity: `Added collection for lead ${leadId}`,
      userId: userId || req.body.collectedBy,
      eventType: 'Add',
      clientId,
    });
    emitEvent('loanClosed', 'True');

    res.status(200).send({ message: 'Collection added!' });
  } catch (error) {
    //    logger.error(error);
    console.log('error', error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

//get collections by leadId
collectionRouter.get<
  { leadId: string },
  getCollectionData[] | { message: string } | null
>('/get/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const { leadId } = req.params;
    const collection = await collectionService.getCollections({
      leadId,
      clientId,
    });
    res.status(200).send(collection);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

collectionRouter.post<
  { leadId: string },
  { message: string },
  { amount: number }
>('/send-noc/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const { amount } = req.body;
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    // const customerDetails = await customerModel.getCustomerById({ customer_id: leadDetails?.customer_id , clientId });
    const loanDetails = await loanModel.getLoanByLeadId({ leadId, clientId });
    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });
    let collectionDetails = await collectionModel.getCollections({
      leadId,
      clientId,
      status: 'Closed',
    });

    if (!collectionDetails.length) {
      collectionDetails = await collectionModel.getCollections({
        leadId,
        clientId,
        status: 'Settlement',
      });
    }

    const filePath = path.join(process.cwd(), 'views/noc.ejs');
    const html = await ejs.renderFile(filePath, {
      date: new Date(),
      loanNumber: collectionDetails[0]?.loan_no || '',
      customerName: leadDetails?.customers?.name || '',
      loanAmount: approvalDetails?.loan_amt_approved || 0,
      loanStartDate: loanDetails?.disbursal_date || new Date(),
      loanClosingDate: collectionDetails[0]?.created_at || new Date(),
    });

    // Generate PDF buffer with html-pdf-node
    const file = { content: html };
    const pdfBuffer = (await (pdf as any).generatePdf(file, {
      format: 'A4',
    })) as Buffer;

    await sendRawEmail(
      leadDetails?.customers?.email || '', // to
      process.env.SUPPORT_MAIL || '', // from
      `No Objection Certificate (NOC) - Loan Account ${collectionDetails[0]?.loan_no || ''} Closed Successfully`, // subject
      `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
  <p style="font-size: 16px;">Dear <strong>${leadDetails?.customers?.name || 'Valued Customer'}</strong>,</p>

  <p style="font-size: 15px; line-height: 1.6;">
    Greetings from <strong>Julania Finance Pvt Ltd</strong>!
  </p>

  <p style="font-size: 15px; line-height: 1.6;">
    We are pleased to inform you that your loan account <strong>${collectionDetails[0]?.loan_no || ''}</strong> has been successfully closed.
    All outstanding dues have been settled in full, and there are no further obligations pending from your end.
  </p>

  <p style="font-size: 15px; line-height: 1.6;">
    Please find attached the official <strong>No Objection Certificate (NOC)</strong> for your records.
    This document serves as confirmation that your loan has been completely repaid and closed.
  </p>

  <div style="background-color: #f8f9fa; border-left: 4px solid #28a745; padding: 15px; margin: 20px 0;">
    <p style="margin: 0; font-size: 14px;"><strong>Important:</strong> We recommend keeping this NOC safely for future reference,
    as it may be required for credit verification or other financial purposes.</p>
  </div>

  <p style="font-size: 15px; line-height: 1.6;">
    We sincerely thank you for choosing Julania Finance Pvt Ltd and for your timely repayment.
    It has been a pleasure serving you, and we look forward to assisting you with your future financial needs.
  </p>

  <p style="font-size: 15px; line-height: 1.6;">
    If you have any questions or require further assistance, please do not hesitate to contact us at
    <a href="mailto:contact@julania.in" style="color: #007bff;">contact@julania.in</a>.
  </p>

  <p style="font-size: 15px; margin-top: 30px;">
    Warm regards,<br>
    <strong>Team Julania Finance Pvt Ltd</strong><br>
    <span style="font-size: 13px; color: #666;">Customer Support</span>
  </p>

  <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

  <p style="font-size: 12px; color: #888; line-height: 1.5;">
    This is an auto-generated email. Please do not reply directly to this email.
    For any queries, please contact our support team at <a href="mailto:contact@julania.in" style="color: #007bff;">contact@julania.in</a>.
  </p>
</div>
`, // body
      pdfBuffer, // attachment (Buffer)
      'noc.pdf',
    );

    res.status(200).send({ message: 'Email sent!' });
  } catch (error) {
    console.log(error, '--------------------------------------');
    res.status(500).send({ message: 'Some error occured!', error });
  }
});

collectionRouter.post<
  { leadId: string },
  { message: string },
  { amount: number }
>('/send-settlement-email/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const { leadId } = req.params;
    const { amount } = req.body;
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    const loanDetails = await loanModel.getLoanByLeadId({ leadId, clientId });
    const collectionDetails = await collectionModel.getCollectionLatest({
      leadId,
      clientId,
    });
    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });

    await novuNotification.sendSettlementEmailToCustomer({
      id: leadDetails?.customers?.customer_id || '',
      name: leadDetails?.customers?.name || '',
      email: leadDetails?.customers?.email || '',
      collectionDate: format(
        collectionDetails?.at(0)?.collected_date || new Date(),
        'dd-MM-yyyy',
      ),
      disbursalDate:
        format(loanDetails?.disbursal_date || new Date(), 'dd-MM-yyyy') || '',
      loanAmount: approvalDetails?.loan_amt_approved || 0,
      collectionAmount: amount || 0,
      loanNo: loanDetails?.loan_no || '',
      clientId,
    });

    res.status(200).send({ message: 'Email sent!' });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

collectionRouter.post<
  { leadId: string },
  { message: string },
  { amount: number }
>('/send-loan-closed-email/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const { leadId } = req.params;
    const { amount } = req.body;
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    const loanDetails = await loanModel.getLoanByLeadId({ leadId, clientId });
    const collectionDetails = await collectionModel.getCollectionLatest({
      leadId,
      clientId,
    });
    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });
    await novuNotification.sendLoanClosedEmailToCustomer({
      id: leadDetails?.customers?.customer_id || '',
      name: leadDetails?.customers?.name || '',
      email: leadDetails?.customers?.email || '',
      collectionDate: format(
        collectionDetails?.at(0)?.collected_date || new Date(),
        'dd-MM-yyyy',
      ),
      disbursalDate:
        format(loanDetails?.disbursal_date || new Date(), 'dd-MM-yyyy') || '',
      loanAmount: approvalDetails?.loan_amt_approved || 0,
      collectionAmount: amount || 0,
      loanNo: loanDetails?.loan_no || '',
      clientId,
    });

    res.status(200).send({ message: 'Email sent!' });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

//get all collections
collectionRouter.get<
  Record<never, never>,
  | { collections: allCollections[]; collectedLeadsCount: number }
  | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    collectionStatus?: lead_status;
    filterBy: string;
    search?: string;
  }
>('/get-all', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const collectionFilter = req.query.collectionStatus as lead_status;
    const filterBy = req.query.filterBy;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const userId: string = req.user.user;
    const collections = await collectionService.getAllCollections({
      limit,
      offset,
      collectionFilter,
      userId,
      filterBy,
      searchparam,
      clientId,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
    });
    return res.status(200).send(collections);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

collectionRouter.get<
  Record<never, never>,
  | { waiverRequests: allWaiverRequests[]; waiverRequestsCount: number }
  | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    search?: string;
  }
>('/get-waiver-requests', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const searchparam = decodeURIComponent(req.query.search || '');

    const userId: string = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userInfo = await userModel.getUser({ userId, clientId });

    if (userInfo?.role !== 'Admin') {
      return res
        .status(403)
        .send({ message: 'You are not authorized to view this page' });
    }

    const waiverRequests = await collectionService.getWaiverRequests({
      limit,
      offset,
      searchparam,
      clientId,
    });
    return res.status(200).send(waiverRequests);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

collectionRouter.put<
  { leadId: string },
  { message: string },
  { status: waiver_approval_status_type }
>('/update-waiver-request/:leadId', async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const { leadId } = req.params;
    const { status } = req.body;
    await leadsModel.updateLeadWaiverRequest({
      leadId,
      waiverRequest: status,
      clientId,
    });
    return res.status(200).send({ message: 'Waiver request status updated!' });
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

collectionRouter.delete<{ collectionId: string }, { message: string }>(
  '/delete/:collectionId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userId = req.user.user;
      const { collectionId } = req.params;
      const collectionData = await collectionModel.getCollectionById({
        collectionId,
        clientId,
      });
      const collectionsCount = await collectionModel.getCollectionsCount({
        leadId: collectionData?.lead_id || '',
        clientId,
      });
      if (collectionsCount === 1) {
        await leadsModel.updateLeadStatus({
          leadId: collectionData?.lead_id || '',
          clientId,
          status: LEAD_STATUS.Disbursed,
        });
      } else {
        await leadsModel.updateLeadStatus({
          leadId: collectionData?.lead_id || '',
          clientId,
          status: LEAD_STATUS.Part_Payment,
        });
      }
      await collectionModel.deleteCollection({
        collectionId,
        clientId,
        leadId: collectionData?.lead_id || '',
        collectedBy: userId,
      });

      await auditLogModel.createLog({
        activity: `Deleted collection for lead ${collectionData?.lead_id}`,
        userId,
        eventType: 'Delete',
        clientId,
      });

      return res
        .status(200)
        .send({ message: 'Collection successfully deleted' });
    } catch (error) {
      //    logger.error(error);
      return res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

collectionRouter.get<
  Record<never, never>,
  | { collections: masterCollection[]; collectionsCount: number }
  | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }
>('/get-master-collection', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    let collections;
    collections = await collectionService.getMasterCollectionData({
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      limit,
      offset,
      clientId,
    });

    return res.status(200).send(collections);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!', error });
  }
});

collectionRouter.get<
  { leadId: string },
  | {
      approvalAmount: number;
      currentRepayAmount: number;
      totalInterest: number;
      penaltyInterest: number;
      extensionAmount: number;
    }
  | { message: string }
>('/get-extension-amount/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const { leadId } = req.params;

    const extensionAmount = await collectionService.getExtensionAmount({
      leadId,
      clientId,
    });

    return res.status(200).send(extensionAmount);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

collectionRouter.post<
  { leadId: string },
  | { message: string }
  | {
      success: boolean;
      errors: { title: string; detail: string; error: string };
    },
  addCollectionDocumentType
>(
  '/upload-collection-document/:leadId',
  fetchUser,
  collectionFileUpload,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;

      const userId = req.user.user;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const leadDetails = await leadsModel.getLeadById({ leadId, clientId });

      await documentsModel.addDocument({
        customerId: leadDetails?.customer_id || '',
        userId,

        documentUrl: req.file?.signedUrl || req.file?.location, // Use signed URL if available, fallback to location
        documentType: 'Collection_Document',
        password: null, // No password required
        status: 'Verified',
        leadId: leadId,
        clientId,
      });

      await auditLogModel.createLog({
        activity: 'Uploaded Collection Document',
        eventType: 'Add',
        userId,
        clientId,
      });
      res.status(200).send({ message: 'Succesfully uploaded!' });
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

collectionRouter.get<
  { leadId: string },
  collectionDocumentType[] | { message: string }
>('/get-collection-document/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const response = await collectionService.getCollectionDocument({
      leadId,
      clientId,
    });

    res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

collectionRouter.delete<{ documentId: string }, { message: string }>(
  '/delete-collection-document/:documentId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { documentId } = req.params;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userId = req.user.user;

      await collectionModel.deleteCollectionDocument({
        documentId,
        clientId,
      });

      await auditLogModel.createLog({
        activity: 'Deleted Collection Document',
        eventType: 'Delete',
        userId,
        clientId,
      });

      res.status(200).send({ message: 'Document deleted!' });
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

collectionRouter.get<
  Record<never, never>,
  { collections: [] } | { message: string },
  Record<never, never>,
  {
    month?: string;
    year?: string;
  }
>('/get-collection-overview', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const month = decodeURIComponent(
      req.query.month || new Date().getMonth() + 1,
    );
    const year = Number(req.query.year) || new Date().getFullYear();
    const userId: string = req.user.user;

    const collections = await collectionService.getCollectionOverview({
      month,
      year,
      clientId,
      userId,
    });

    return res.status(200).send(collections);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!', error });
  }
});

collectionRouter.get<
  Record<never, never>,
  { collections: [] } | { message: string },
  Record<never, never>,
  {
    month?: string;
    year?: string;
    utm_source?: string;
  }
>('/get-disbursal-overview', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const month = decodeURIComponent(
      req.query.month || new Date().getMonth() + 1,
    );
    const year = Number(req.query.year) || new Date().getFullYear();
    const userId: string = req.user.user;
    const utm_source = req.query.utm_source || null;

    const disbursals = await collectionService.getDisbursalOverview({
      month,
      year,
      clientId,
      userId,
      utm_source,
    });

    return res.status(200).send(disbursals);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!', error });
  }
});

collectionRouter.get<
  Record<never, never>,
  { collections: [] } | { message: string },
  Record<never, never>,
  {
    month?: string;
    year?: string;
  }
>('/get-collection-disbursal-report', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const month = decodeURIComponent(
      req.query.month || new Date().getMonth() + 1,
    );
    const year = Number(req.query.year) || new Date().getFullYear();
    const userId: string = req.user.user;

    const collections = await collectionService.getDailyDisbursalAndCollection({
      month,
      year,
      clientId,
      userId,
    });

    return res.status(200).send(collections);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!', error });
  }
});

collectionRouter.post(
  '/upload-nash-file',
  fetchUser,
  uploadExcel.single('file'),
  async (req: any, res: any) => {
    try {
      const file = req.file;
      if (!file) return res.status(400).send({ message: 'No file uploaded' });

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userId: string = req.user.user;

      const result = await collectionService.autoNash({
        filePath: file.path,
        clientId,
        userId,
      });

      return res.status(200).send(result);
    } catch (error) {
      console.log('error', error);
      res.status(500).send({ message: error });
    }
  },
);

collectionRouter.get<
  Record<never, never>,
  { autoNash: []; autoNashCount: number } | { message: string },
  { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    startDate?: string;
    endDate?: string;
  }
>(
  '/get-auto-nash-data',
  fetchUser,
  async (req: any, res: any): Promise<Response> => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userId: string = req.user.user;

      const limit = Number(req.query.limit) || 10;
      const offset = Number(req.query.offset) || 0;
      const searchparam = decodeURIComponent(req.query.search || '');
      const startDate = decodeURIComponent(req.query.startDate || '');
      const endDate = decodeURIComponent(req.query.endDate || '');
      const formatedDates = handleFilterDate(startDate, endDate);

      const response = await collectionService.getAutoNash({
        clientId,
        userId,
        startDate: formatedDates?.newStartDate,
        endDate: formatedDates?.newEndDate,
        limit,
        offset,
      });

      return sendResponse(
        res,
        'success',
        200,
        'Nach data fetched successfully',
        response,
      );
    } catch (error: any) {
      console.error('get-auto-nash-data error:', error);
      return sendResponse(res, 'error', 500, 'Something went wrong!', [
        { error: error.message || error },
      ]);
    }
  },
);

collectionRouter.get(
  '/nach-track',
  fetchUser,
  collectionController.nachTrack
);
