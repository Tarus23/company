import express, { Router } from 'express';
import { fetchUser } from '../middleware/auth.middleware';
// Using string literals instead of enum imports to avoid TypeScript issues
import { leadsModel } from '../leads/leads.model';
import { approvalModel } from './approval.model';
import { userModel } from '../user/user.model';
import { approvalService } from './approval.service';
import { differenceInCalendarDays, format, parse } from 'date-fns';
import { clientModel } from '../clients/clients.model';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { loanModel } from '../loan/loan.model';
import { documentsModel } from '../documents/documents.model';
import { sendCustomEmail } from '../email/send-email';
import { emitEvent } from '../../server';
import { customerModel } from '../customer/customer.model';
import { userAssignedModel } from '../user-assigned/user-assigned.model';
import { PrismaClient } from '@prisma/client';
import moment from 'moment-timezone';
import { getAutoDecisionByLeadId } from '../auto-decision/auto-decision.model';
import { Lenders } from '../leads/leads.enums';

export const approvalRouter: Router = express.Router();
const prisma = new PrismaClient();

type approvalDataType = {
  branch: string;
  approvalAmount: number;
  roi: number;
  monthlyIncome: number;
  salaryDate: string;
  repayDate: string;
  processingFeePercent: number;
  processingFee: number;
  conversionFeesPercent?: number;
  conversionFees?: number;
  gst: number;
  email: string;
  alternateNumber: string;
  cibilScore: number;
  loanPurpose: string;
  status: 'Approved' | 'Pending' | 'Rejected';
  remark: string;
};

type updateApprovalDataType = {
  branch: string;
  approvalAmount: number;
  roi: number;
  repayDate: string;
  processingFeePercent: number;
  processingFee: number;
  conversionFeesPercent?: number;
  conversionFees?: number;
  officialEmail: string;
  status: 'Approved' | 'Pending' | 'Rejected';
  remark: string;
  creditedAt: Date;
  editRepayDate: boolean;
};

type GetSanctionLetterType = {
  customerName: string;
  applicationId: string;
  approvalDate: Date;
  approvalAmount: number;
  roi: number;
  processingFeesPercent: number;
  processingFees: number;
  gstAmount: number;
  totalDeductions: number;
  disbursalAmount: number;
  repayDate: Date;
  repayAmount: number;
};

type getApprovalType = {
  id: string;
  loanType: 'payday' | 'emi';
  branch: string;
  approvalAmount: number;
  loanTenure: number;
  roi: number;
  salaryDate: string;
  repayDate: Date;
  processingFeePercent: number;
  processingFee: number;
  conversionFeesPercent: number;
  conversionFees: number;
  gst: number;
  alternateNumber: string;
  email: string;
  cibilScore: number;
  monthlyIncome: number;
  status: 'Approved' | 'Pending' | 'Rejected';
  creditedBy: string;
  approvalDate: Date;
  remark: string;
  additionalRemark: string;
  loanPurpose: string;
};

type getExistingApprovalType = {
  id: string;
  branch: string;
  alternateNumber: string;
  email: string;
  cibilScore: number;
  roi: number;
  monthlyIncome: number;
};

//add approval for a lead
approvalRouter.post<{ leadId: string }, { message: string }, approvalDataType>(
  '/add/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const checkApprovalExist = await approvalModel.getApproval({
        leadId,
        clientId,
      });
      if (checkApprovalExist !== null) {
        res
          .status(500)
          .send({ message: 'Approval for this user is already exisiting' });
      } else {
        const userId = req.user.user;
        const userDetails = await userModel.getUser({ userId, clientId });
        const clientDetails = await clientModel.getClient({ clientId });
        //*only credit manager and admin are allowed to add approval
        if (
          userDetails?.role === 'Credit_Manager' ||
          userDetails?.role === 'Admin' ||
          userDetails?.role === 'Loan_Officer'
        ) {
          const lead = await leadsModel.getLeadById({ leadId, clientId });

          if (req.body.status === 'Approved') {
            const repayDate = moment.tz(
              req.body.repayDate,
              'DD/MM/YYYY',
              'Asia/Kolkata',
            );
            const today = moment.tz('Asia/Kolkata');

            // Calculate difference in days
            const diffInDays = repayDate.diff(today, 'days');

            if (diffInDays < 15 || diffInDays > 45) {
              return res.status(500).send({
                message:
                  'Repay date must be between 15 and 45 days from today.',
              });
            }

            const autoDecision = await getAutoDecisionByLeadId(leadId);

            if (!autoDecision) {
              return res.status(400).send({
                message: 'No auto-decision record found for this lead',
              });
            }

            const rawRisk = autoDecision.cbs_risk_grade_v1 || '';
           // const cbsRisk = Number(rawRisk);

            if (!["0","1","2","3","4"].includes(rawRisk)) {
              return res.status(400).send({
                message:
                  'CBS risk grade must be between 0 and 4',
              });
            }
          }
          await approvalModel.addApproval({
            customerId: lead?.customer_id || '',
            userId,
            leadId,
            ...req.body,
            conversionFeesPercent: req.body.conversionFeesPercent || 0,
            conversionFees: req.body.conversionFees || 0,
            loanType: clientDetails?.loan_type || 'payday',
            clientId,
          });

          let userID: any;
          userID = await userAssignedModel.getNotAssignedUser({
            role: 'Loan_Officer',
            branch: 'Mumbai',
            clientId: process.env.CLIENT_ID as string,
          });
          if (userID === null) {
            userID = await userAssignedModel.getNotAssignedUser({
              role: 'Loan_Officer',
              branch: 'Mumbai',
              clientId: process.env.CLIENT_ID as string,
            });
          }
          await prisma.leads.update({
            where: {
              lead_id: leadId,
            },
            data: {
              credit_manager_id: userID,
            },
          });

          await auditLogModel.createLog({
            activity: `Added approval for ${leadId}`,
            userId,
            eventType: 'Add',
            clientId,
          });

          emitEvent('approved', 'Approval added');
          res.status(200).send({ message: 'Approval added' });
        } else {
          res.status(401).send({ message: 'Not authorized to add approval' });
        }
      }
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

//update approval
approvalRouter.put<
  { leadId: string },
  { message: string },
  updateApprovalDataType
>('/update/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const userId = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    const userDetails = await userModel.getUser({ userId, clientId });
    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });
    const prevRepayDate = approvalDetails?.repay_date || new Date();

    const allowedStatuses = ['Documents_Received', 'Approved', 'Rejected'];
    if (!allowedStatuses.includes(leadDetails?.status as string)) {
      return res.status(400).send({
        message:
          'Approval update not allowed. Lead must be in Documents Received, Approved, or Rejected status.',
      });
    }

    if (
      userDetails?.role === 'Credit_Manager' ||
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Loan_Officer' ||
      userDetails?.role === 'Disbursal_Officer'
    ) {
      if (req.body.status === 'Approved') {
        const repayDate = moment.tz(
          req.body.repayDate,
          'DD/MM/YYYY',
          'Asia/Kolkata',
        );
        const today = moment.tz('Asia/Kolkata');

        // Calculate difference in days
        const diffInDays = repayDate.diff(today, 'days');

        if (diffInDays < 15 || diffInDays > 45) {
          return res.status(500).send({
            message: 'Repay date must be between 15 and 45 days from today.',
          });
        }
      }

      await approvalModel.updateApproval({
        userId,
        leadId,
        ...req.body,
        remark: !req.body.remark ? '' : req.body.remark,
        clientId,
        editRepayDate: req.body.editRepayDate,
      });

      // const DocDetails = await documentsModel.getDocumentByDocumentType({
      //   documentType: 'Sanction_Letter',
      //   customerId: leadDetails?.customer_id || '',
      //   clientId,
      // });
      // if (DocDetails?.document_id) {
      //   await documentsModel.deleteDocument({
      //     documentId: DocDetails?.document_id,
      //     clientId: clientId,
      //   });
      // }
      const loanDetails = await loanModel.getLoanByLeadId({
        leadId,
        clientId,
      });
      if (loanDetails) {
        const approvalRepayDate = req.body.repayDate;
        const disbursalDate = loanDetails?.disbursal_date;
        //calculating tenure of loan
        const loanTenure = differenceInCalendarDays(
          parse(approvalRepayDate, 'dd-MM-yyyy', new Date()),
          disbursalDate,
        );

        await approvalModel.updateTenure({
          leadId,
          tenure: loanTenure,
          clientId,
        });

        await auditLogModel.createLog({
          activity: `Updated repay date from ${format(
            prevRepayDate,
            'dd-MM-yyyy',
          )} to ${approvalRepayDate} for ${leadId}`,
          userId,
          eventType: 'Update',
          clientId,
        });
      } else {
        await auditLogModel.createLog({
          activity: `Updated approval for ${leadId}`,
          userId,
          eventType: 'Update',
          clientId,
        });
      }

      res.status(200).send({ message: 'Approval updated' });
    } else {
      res.status(401).send({ message: 'Not authorized to update approval' });
    }
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

//update approval credited by
approvalRouter.put<
  { leadId: string },
  { message: string },
  { creditedBy: string }
>('/update-credited-by/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const userId = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userDetails = await userModel.getUser({ userId, clientId });

    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });

    const prevCreditedBy = approvalDetails?.credited_by || '';

    const prevUserDetails = await userModel.getUser({
      userId: prevCreditedBy,
      clientId,
    });

    const newUserDetails = await userModel.getUser({
      userId: req.body.creditedBy,
      clientId,
    });

    if (userDetails?.role === 'Admin') {
      await approvalModel.updateCreditedBy({
        leadId,
        creditedBy: req.body.creditedBy,
        clientId,
      });

      await auditLogModel.createLog({
        activity: `Updated credited by from ${prevUserDetails?.name} to ${newUserDetails?.name} for ${leadId}`,
        userId,
        eventType: 'Update',
        clientId,
      });

      return res.status(200).send({ message: 'Credited by updated' });
    } else {
      return res
        .status(401)
        .send({ message: 'Not authorized to update credited by' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Something went wrong!' });
  }
});

//get approval
approvalRouter.get<
  { leadId: string },
  getApprovalType | { message: string } | null
>('/get/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const approvalData = await approvalService.getapproval({
      leadId,
      clientId,
    });
    res.status(200).send(approvalData);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

approvalRouter.get<
  { leadId: string },
  GetSanctionLetterType | { message: string }
>('/get-sanction-letter/:leadId', async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const approvalLetterDetails = await approvalService.getApprovalLetterV2({
      leadId,
      clientId,
    });

    const sanctionDocument = await documentsModel.getSanctionLetter({
      leadId,
      clientId,
    });
    emitEvent('sanctionDocument', sanctionDocument);
    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    const loanData = await approvalModel.getLatestApproval({
      customerId: leadDetails?.customer_id || '',
      clientId: clientId,
    });
    // const loanNumber = await loanModel.getLoanByLeadId({leadId:leadId,clientId:clientId})
    // console.log(loanNumber?.loan_no,"@@@@@@@@@@@@@@@@")
    const customerDetails = await customerModel.getCustomerById({
      customer_id: leadDetails?.customer_id || '',
      clientId,
    });
    // console.log(
    //   '+++++++++++++++++++++++++++++++++++++++WHATSAPP++++++++++++++++++',
    // );
    return res.status(200).send(approvalLetterDetails);
  } catch (error) {
    //    logger.error(error);
    // console.log(error);
    res.status(500).send({ message: 'Some error occured' });
  }
});

approvalRouter.get<
  { leadId: string },
  getExistingApprovalType | { message: string } | null
>('/get-existing-approval/:leadId', async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const response = await approvalService.getApprovalIfExist({
      leadId,
      clientId,
    });

    res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});
