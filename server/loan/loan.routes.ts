import express, { Router } from 'express';
import { loanService } from './loan.service';
//import { logger } from '../../logger';
import { lead_status, loan_type } from '@prisma/client';
import { fetchUser } from '../middleware/auth.middleware';
import { leadsModel } from '../leads/leads.model';
import { disbursalModel } from '../disbursal/disbursal.model';
import { loanModel } from './loan.model';
import { userModel } from '../user/user.model';
import {
  parse,
  add,
  format,
  startOfDay,
  differenceInCalendarDays,
} from 'date-fns';
import { customerModel } from '../customer/customer.model';
import { novuNotification } from '../novu/novu.model';
import { formatIndianNumber, getCurrentRepayAmount } from '../../utils';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { approvalService } from '../approval/approval.service';
import { emiService } from '../emi/emi.service';
import { EMILoanType } from '../public-routes/customer/public.customer-emi.routes';
import { collectionModel } from '../collection/collection.model';
import { clientModel } from '../clients/clients.model';
import { prisma } from '../../prisma-client';
import { handleFilterDate } from '../../knexUtils';
import { repayReminderService } from '../repay-reminder/repay-reminder.service';
import { leadsKnexModel } from '../leads/leads.knex.model';
import { LeadStatus } from '../leads/leads.enums';
import { customerKnexModel } from '../customer/customer.knex.model';

export const loanRouter: Router = express.Router();

type getLoanType = {
  loanNo: string;
  branch: string;
  loanDisbursed: number;
  roi: number;
  noOfDays: number;
  realDays: number;
  penaltyDays: number;
  bouncingCharges: number;
  currentDate: Date;
  paidAmount: number;
  repaymentAmount: number;
  totalInterest: number;
  penaltyInterest: number;
  currentRepayAmount: number;
};

type getBankUpdateType = {
  id: string;
  leadId: string;
  loanNo: string;
  name: string;
  branch: string;
  loanType: string;
  phoneNo: string;
  email: string;
  approvalAmount: number;
  disbursalAmount: number;
  approvalDate: Date;
  disbursalDate: Date;
  roi: number;
  tenure: number;
  processingFeePercent: number;
  processingFee: number;
  conversionFeesPercent: number;
  conversionFees: number;
  accountNumber: string;
  bankName: string;
  bankBranch: string;
  ifscCode: string;
  cibil: number;
  approvedBy: string;
};

type getPendingLoans = {
  id?: string;
  leadId?: string;
  collectionUser?: string;
  daysPastDue?: number;
  loanNo?: string;
  name?: string;
  phoneNo?: string;
  email?: string;
  loanAmount?: number;
  tenure?: number;
  roi?: number;
  repaymentAmount?: number;
  currentRepaymentAmount?: number;
  repayDate?: Date;
  penalty?: number;
  status?: string;
  creditedBy?: string;
  remarks?: string;
} | null;

type loanHistory = {
  leadId: string;
  loanNo: string;
  loanAmount: number;
  roi: number;
  days: number;
  repayDate: Date;
  collectionDate: Date;
  credit: string;
  status: lead_status;
  collectionRemark: string;
};

//get loan
loanRouter.get<{ leadId: string }, getLoanType | { message: string } | null>(
  '/get/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const loanData = await loanService.getLoan({ leadId, clientId });

      res.status(200).send(loanData);
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured' });
    }
  },
);

//get all loans with status bank_update
loanRouter.get<
  { leadId: string },
  | { bankUpdateData: getBankUpdateType[]; bankUpdateCount: number }
  | { message: string }
  | null,
  Record<never, never>,
  {
    limit: string;
    offset: string;
    filterBy: string;
    search?: string;
  }
>('/get-bank-update', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const filterBy = req.query.filterBy;
    const searchparam = decodeURIComponent(req.query.search || '');

    const userId = req.user.user;
    const bankDetails = await loanService.getBankUpdate({
      filterBy,
      limit,
      offset,
      searchparam,
      userId,
      clientId,
    });

    return res.status(200).send(bankDetails);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured' });
  }
});

//get all loans with status disbursed
loanRouter.get<
  Record<never, never>,
  { loans: getPendingLoans[]; loansCount: number } | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    filterBy: string;
    loanFilter: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    assigneeId?: string;
  }
>('/get-payday-pending-loans', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const filterBy = req.query.filterBy;
    const searchparam = decodeURIComponent(req.query.search || '');
    const loanFilter = req.query.loanFilter as loan_type;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const assigneeId = req.query.assigneeId;

    const userId: string = req.user.user;
    let paydayPending;
    paydayPending = await loanService.getAllPendingLoans({
      limit,
      offset,
      loanFilter,
      filterBy,
      searchparam,
      userId,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
      assigneeId,
    });

    return res.status(200).send(paydayPending);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

//send reminder email
loanRouter.post<
  Record<never, never>,
  { message: string },
  Record<never, never>,
  {
    days: string;
  }
>('/send-reminder-email', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const days = parseInt(req.query.days);
    const currentDate = new Date();
    let startDate = startOfDay(currentDate);
    let endDate;
    endDate = add(startDate, { days: days });
    if (days === 8) {
      endDate = add(startDate, { days: 8 });
      startDate = add(startDate, { days: 6 });
    } else if (days === 6) {
      endDate = add(startDate, { days: 6 });
      startDate = add(startDate, { days: 3 });
    } else if (days === 4) {
      endDate = add(startDate, { days: 3 });
      startDate = add(startDate, { days: 2 });
    } else if (days === 2) {
      endDate = add(startDate, { days: 2 });
    }

    const userId: string = req.user.user;
    let paydayPending;

    paydayPending = await loanService.allPendingLoansRemnderEmail({
      userId,
      startDate,
      endDate,
      clientId,
    });
    //removing null values from paydaypending array
    const response = paydayPending.pendingLoans.filter((loan: any) => {
      if (loan !== null) return loan;
    });

    //making array of objects for mail
    const data = response.map(async (loan: any) => {
      const leadDetails = await leadsModel.getLeadById({
        leadId: loan?.leadId || '',
        clientId,
      });
      const customerDetails = await customerModel.getCustomerById({
        customer_id: leadDetails?.customer_id || '',
        clientId,
      });
      return {
        name: 'reminder-mail',
        to: {
          subscriberId: loan?.leadId || '',
          email: customerDetails?.email || '',
        },
        payload: {
          customerName: customerDetails?.name || '',
          loanNo: loan?.loanNo || '',
          repaymentAmount: formatIndianNumber(loan?.repaymentAmount || 0),
          repaymentDate:
            format(loan?.repayDate || new Date(), 'dd-MM-yyyy') || '',
        },
      };
    });
    await novuNotification.sendReminderEmailToCustomer({
      data: await Promise.all(data),
      clientId,
    });
    return res.status(200).send({ message: 'Reminder email send' });
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

//get all loans of a customer
loanRouter.get<{ leadId: string }, loanHistory[] | { message: string } | null>(
  '/loan-history/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const { leadId } = req.params;
      const loanHistory = await loanService.getLoanHistory({
        leadId,
        clientId,
      });
      return res.status(200).send(loanHistory);
    } catch (error) {
      //    logger.error(error);
      return res.status(500).send({ message: 'Some error occured' });
    }
  },
);

loanRouter.delete<{ loanId: string }, { message: string } | null>(
  '/delete-bank-update/:loanId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { loanId } = req.params;

      const userId = req.user.user;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userDetails = await userModel.getUser({ userId, clientId });
      const loanDetails = await loanModel.getLoan({ loanId, clientId });
      if (
        userDetails?.role === 'Admin' ||
        userDetails?.role === 'Credit_Manager' ||
        userDetails?.role === 'Accounts'
      ) {
        const leadDetails = await leadsModel.getLeadById({
          leadId: loanDetails?.lead_id || '',
          clientId,
        });

        const disbursalDetails = await disbursalModel.getDisbursal({
          leadId: loanDetails?.lead_id || '',
          clientId,
        });
        if (!disbursalDetails)
          return res
            .status(200)
            .send({ message: 'No Disbursal Details found' });
        await loanModel.deleteBankUpdate({
          userId,
          customerId: leadDetails?.customer_id || '',
          leadId: loanDetails?.lead_id || '',
          loanId: disbursalDetails.loan_id || '',
          clientId,
        });

        await auditLogModel.createLog({
          activity: `Deleted disbursal of loan no ${loanDetails?.loan_no} and lead id ${loanDetails?.lead_id}`,
          userId,
          eventType: 'Delete',
          clientId,
        });

        return res.status(200).send({ message: 'Bank update deleted' });
      }
      return res.status(401).send({ message: 'Not authorized' });
    } catch (error) {
      //    logger.error(error);
      return res.status(500).send({ message: 'Some error occured' });
    }
  },
);

loanRouter.get<{ leadId: string }, EMILoanType[] | { message: string }>(
  '/get-emi-loan/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const { leadId } = req.params;

      const approvalDetails = await approvalService.getapproval({
        leadId,
        clientId,
      });

      const emis = await emiService.getEMISForLoanNo({
        loanNo: approvalDetails?.loanNo || '',
        clientId,
      });

      res.status(200).send(emis);
    } catch (error) {
      //    logger.error(error);
      return res.status(500).send({ message: 'Some error occured' });
    }
  },
);


// loanRouter.post<
//   Record<never, never>, // No path params
//   { message: string } | { error: string }, // Response body
//   { leadId: string; paymentLink: string } // Request body
// >("/send-email-payment-link", fetchUser, async (req: any, res: any) => {
//   const { leadId, paymentLink } = req.body;
//   const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
//   const response = await loanService.sendPaymentLink({
//     leadId,
//     paymentLink,
//     clientId,
//   });
//   if (response) {
//     return res.status(200).send({ message: "Payment link sent successfully" });
//   }
//   return res.status(500).send({ error: "Failed to send payment link" });
// })

loanRouter.post<
  Record<never, never>,
  { loans: any; loansCount: number } | { message: string },
  { dpd: string }
>('/sms-schedular', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const userId = req.user.user;
    const { product, dpd, scheduleTime, content, frequency, action } = req.body;

    const schedularData = await prisma.scheduled_job_log.create({
      data: {
        user_id: userId,
        product: product,
        schedule_time: scheduleTime,
        content: content,
        frequency: frequency,
        dpd_range: dpd,
        action: action,
      },
    });
    return res.status(200).send({ message: 'Report saved successfully' });
  } catch (error) {
    // console.log(error, 'error');
    return res.status(401).send({ message: 'Report didnt saved' });
  }
});

loanRouter.get<
  Record<never, never>,
  { message: string; data?: any[] },
  { jobId: string }
>('/get-scheduled-job', fetchUser, async (req, res) => {
  try {
    const scheduledJobs = await prisma.scheduled_job_log.findMany();

    res.status(200).json({
      message: 'Scheduled jobs fetched successfully',
      data: scheduledJobs,
    });
  } catch (error) {
    console.error('Error fetching scheduled jobs:', error);

    res.status(500).json({
      message: 'Failed to fetch scheduled jobs',
    });
  }
});

loanRouter.delete<Record<never, never>, { message: string }, { jobId: string }>(
  '/close-scheduled-job',
  fetchUser,
  async (req, res) => {
    const { jobId } = req.body;

    if (!jobId) {
      return res.status(400).json({
        message: 'jobId is required',
      });
    }

    try {
      const deletedJob = await prisma.scheduled_job_log.delete({
        where: {
          schedular_id: String(jobId),
        },
      });

      if (!deletedJob) {
        return res.status(404).json({
          message: 'Job not found',
        });
      }

      res.status(200).json({
        message: `Scheduled job with jobId ${jobId} deleted successfully`,
      });
    } catch (error) {
      console.error('Error deleting scheduled job:', error);

      res.status(500).json({
        message: 'Failed to delete scheduled job',
      });
    }
  },
);

loanRouter.put<Record<never, never>, { message: string }, { jobId: string }>(
  '/update-scheduled-job',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { jobId, action } = req.body;

      if (!jobId) {
        return res.status(400).send({ message: 'Job ID is required' });
      }

      const updatedJob = await prisma.scheduled_job_log.update({
        where: {
          schedular_id: jobId,
        },
        data: {
          action: action,
        },
      });

      return res.status(200).send({ message: 'Action updated  successfully' });
    } catch (error) {
      console.error('Error updating action:', error);
      return res
        .status(500)
        .send({ message: 'Failed to update action to close' });
    }
  },
);

loanRouter.post<
  Record<never, never>,
  { message: string },
  { leadId: string }
>('/auto-withdrawal-disbursal', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const userId = req.user.user;
    const { leadId } = req.body;

    if (!leadId) {
      return res.status(400).send({ message: 'Lead ID is required' });
    }

    // Find loan with Bank Update status
    const loanData = await loanModel.getLoanByLeadIdWithBankUpdateStatus({
      leadId,
      clientId,
    });

    if (!loanData) {
      return res.status(404).send({ message: 'No loan found with Bank Update status for this lead' });
    }

    // Update loan status to Failed
    await loanModel.updateLoanStatusToFailed({
      loanId: loanData.loan_id,
      clientId,
    });

    // Update lead status to Auto Withdrawal
    await leadsModel.updateLeadStatus({
      leadId,
      status: lead_status.Auto_Withdrawal,
      clientId,
    });

    // Create call history entry
    await prisma.call_history.create({
      data: {
        customer_id: loanData.customer_id,
        lead_id: leadId,
        called_by: userId,
        call_type: 'Auto Withdrawal',
        status: lead_status.Auto_Withdrawal,
        remark: 'auto disbursal case withdrawal',
        client_id: clientId,
      },
    });

    return res.status(200).send({ message: 'Loan status updated to Failed and lead status updated to Auto Withdrawal' });
  } catch (error) {
    console.error('Auto withdrawal error:', error);
    return res.status(500).send({ message: 'Some error occurred' });
  }
});


// loanRouter.post<
//   Record<never, never>,
//   { loans: any; loansCount: number } | { message: string },
//   { dpd: string }
// >("/sms-alert-leads", fetchUser, async (req: any, res: any) => {
//   try {
//     const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
//     const { dpd, content, steps } = req.body;
//     if (!dpd) {
//       return res.status(400).send({ message: "DPD value is required" });
//     }
//     let minDays: number | undefined;
//     let maxDays: number | undefined;
//     if (/^D[-+]\d+$/.test(dpd)) {
//       const days = parseInt(dpd.slice(1), 10);
//       minDays = days;
//       maxDays = days;
//     } else if (/^D\+\d+ to D\+\d+$/.test(dpd)) {
//       const [start, end] = dpd
//         .match(/\d+/g)
//         .map((num: string) => parseInt(num, 10));
//       minDays = start;
//       maxDays = end;
//     } else if (/^D-\d+ to D-\d+$/.test(dpd)) {
//       const [start, end] = dpd
//         .match(/-?\d+/g)
//         .map((num: string) => parseInt(num, 10));
//       minDays = Math.min(start, end);
//       maxDays = Math.max(start, end);
//     } else {
//       return res.status(400).send({ message: "Invalid DPD format" });
//     }
//     const leads = await loanModel.getAadharPendingLeads({ steps })

//     const response = await Promise.all(
//       leads.map(async (lead) => {
//         if (!leads) {
//           throw new Error('leads not found');
//         }
//         const customer_id = lead?.customer_id;
//         const leadId = lead.lead_id;
//         if (!leadId || !customer_id) return null;
//         const customer = await customerModel.getCustomerById({ customer_id, clientId })
//         if (!customer) {
//           throw new Error('Customer not found');
//         }
//         const { name, mobile } = customer;
//         const daysPastDue = differenceInCalendarDays(
//           new Date(),
//           new Date()
//         );
//         if (
//           (minDays !== undefined && daysPastDue < minDays) ||
//           (maxDays !== undefined && daysPastDue > maxDays)
//         ) {
//           return null;
//         }
//         return {
//           lead_id: leadId,
//           daysPastDue,
//           name,
//           mobile,
//           status: "Pending",
//         };
//       })
//     );

//     const sortedLeads = response.sort((a, b) => {
//       if (a?.daysPastDue == null || b?.daysPastDue == null) return 0;
//       return a.daysPastDue - b.daysPastDue;
//     });
//     const leadsReminder = sortedLeads.map((leads) => ({
//       name: leads?.name || "",
//       mobile: leads?.mobile || "",
//       dpd: leads?.daysPastDue || 0,
//       repay_date: new Date()
//     }));
//     const bulksms = await loanService.sendSms(content, leadsReminder);
//     console.log(bulksms.data, "bulksms")
//     return res.status(200).send({
//       leadsCount: sortedLeads.length,
//       leads: sortedLeads,
//       message: bulksms.data.errorMessage
//     });
//   } catch (error) {
//     console.error(error);
//     return res.status(500).send({ message: "Some error occurred" });
//   }
// });
