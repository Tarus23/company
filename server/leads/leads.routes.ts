import express, { Router } from 'express';
import {
  approval_status,
  genders,
  lead_status,
  marital_status,
  waiver_approval_status_type,
} from '@prisma/client';
import { prisma } from '../../prisma-client';
import { leadsModel } from './leads.model';
import { customerModel } from '../customer/customer.model';
import { userAssignedModel } from '../user-assigned/user-assigned.model';
//import { logger } from '../../logger';
import { fetchUser } from '../middleware/auth.middleware';
import { leadsService } from './leads.service';
import {
  differenceInCalendarDays,
  parse,
  startOfDay,
  endOfDay,
} from 'date-fns';
import { userModel } from '../user/user.model';
import { clientModel } from '../clients/clients.model';
import { ReapplyBodyType } from '../public-routes/customer/public.customer.routes';
import { userReporteeModel } from '../user-reportee/user-reportee.model';
import { emptyUUID } from '../../constants';
import { getISTDate } from '../../utils';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';
import { fetchCustomer } from '../middleware/customer.auth.middleware';
import { documentsModel } from '../documents/documents.model';
import { approvalService } from '../approval/approval.service';
import { approvalModel } from '../approval/approval.model';
import { irr } from 'node-irr';
import { leadsCreditModelAdmin } from './leads.credit.model.admin';
import {
  getCustomerBankDataByCustomerId,
  getMandateByCustomerId,
} from '../mandate/mandate.models';
import { disbursalModel } from '../disbursal/disbursal.model';
import { userKnexModel } from 'user/user.knex.model';
import { LeadStatus } from './leads.enums';
import { logger } from '../../logger';
import { leadsController } from './leads.controller';
import { handleFilterDate } from "../../knexUtils";

export const leadsRouter: Router = express.Router();

type createLeadsBodyType = {
  customer_id: string;
  name: string;
  gender: genders;
  dob: Date;
  mobile: string;
  email: string;
  pancard: string;
  aadhar_no: string;
  marital_status: marital_status;
  otp: string;
  purpose: string;
  loan_required: string;
  tenure: number;
  monthly_income: string;
  salary_mode: string;
  city: string;
  state: string;
  pincode: string;
  domain_name: string | null;
  ip: string;
};

type leadsDataType = leadDataType & {
  customerId: string;
  customerName: string;
  email: string;
  phoneNo: string;
  ip: string;
  updatedAt: Date;
  loanCount: string;
};

export type downloadLeadsDataType = {
  ['Lead Assignee']: string;
  ['Credit Manager']: string;
  ['Customer Name']: string;
  ['Customer Id']: string;
  ['Email']: string;
  ['Phone No']: string;
  ['Loan Required']: string;
  ['Purpose']: string;
  ['Tenure']: string;
  ['Monthly Income']: string;
  ['Salary Mode']: string;
  ['City']: string;
  ['State']: string;
  ['Pincode']: string;
  ['utmSource']: string;
  ['Domain']: string;
  ['Status']: string;
  ip: string;
  ['Created At']: string;
  ['Updated At']: string;
  ['Loan Count']: string;
};

type leadDataType = {
  id: string;
  leadAssignee: string;
  loanRequired: string;
  purpose: string;
  tenure: number;
  monthlyIncome: string;
  salaryMode: string;
  city: string;
  state: string;
  pincode: string;
  utmSource: string;
  domain: string;
  status: string;
  waiverApprovalStatus: waiver_approval_status_type;
  createdAt: Date;
};

type LeadHistoryType = {
  id: string;
  purpose: string;
  requiredAmount: string;
  tenure: number;
  monthlyIncome: string;
  city: string;
  state: string;
  pincode: string;
  status: string;
  source: string;
  createdAt: Date;
};

type CreditLeadsType = {
  id: string;
  loanNo: string;
  loanType: string;
  branch: string;
  name: string;
  email: string;
  phoneNo: string;
  loanAmount: number;
  tenure: number;
  roi: number;
  repayDate: Date;
  processingFee: number;
  monthlyIncome: number;
  cibil: number;
  creditedBy: string;
  status: string;
  updatedAt: Date;
  createdAt: Date;
};

type CreditLeadsResponseType = { leads: CreditLeadsType[]; leadsCount: number };

type DisbursalLeadsType = CreditLeadsType & {
  loanNo: string;
  disbursalAmount: number;
  disbursalDate: Date;
  referenceNo: string;
};

leadsRouter.get<
  Record<never, never>,
  { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    startDate?: string;
    endDate?: string;
    leads?: lead_status;
  }
>('/get/leads-auto', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 100000;
    const offset = Number(req.query.offset) || 0;
    const searchparam = req.query.search;
    const leadsFilter = req.query.leadsFilter as lead_status;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const userId: string = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const userDetails: any = await userModel.getUser({ userId, clientId });
    //if ((userDetails?.role === 'Admin' || userDetails?.role === 'Credit_Manager')) {
    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Disbursal_Officer'
    ) {
      let leadInfo: any = await leadsCreditModelAdmin.getAllAutoLeadsAdmin({
        startDate: formatedDates?.newStartDate,
        endDate: formatedDates?.newEndDate,
        leadsFilter,
        offset,
        limit,
        searchparam,
        clientId,
      });
      const transformedLeads: any = leadInfo.map((lead: any) => {
        const customer = lead.customers;
        return {
          id: lead.lead_id || '',
          creditManager: lead.user_id || '',
          customerName: customer?.name || '',
          customerId: customer?.customer_id || '',
          email: customer?.email || '',
          phoneNo: customer?.mobile || '',
          loanRequired: lead.loan_required,
          purpose: lead.purpose || '',
          tenure: lead.tenure || '',
          monthlyIncome: lead.monthly_income,
          salaryMode: lead.salary_mode || '',
          city: lead.city || '',
          state: lead.state || '',
          pincode: lead.pincode,
          utmSource: lead.utm_source || '',
          domain: lead.domain_name || '',
          status: lead.status || '',
          ip: lead.ip || '',
          process: lead.process,
          createdAt: lead.created_at,
          updatedAt: lead.updated_at,
        };
      });
      return res.status(200).send(transformedLeads);
    } else {
      return res.status(401).send({ message: 'Not Allowed' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});
leadsRouter.get<
  Record<never, never>,
  { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    startDate?: string;
    endDate?: string;
  }
>('/get/leads-without-bankstatement', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const filterBy = req.query.filterBy;
    const searchparam = req.query.search;
    const decision = req.query.decision;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const userId: string = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const userDetails: any = await userModel.getUser({ userId, clientId });
    //console.log(userDetails.role);
    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Credit_Manager'
    ) {
      let leadInfo: any =
        await leadsCreditModelAdmin.getLeadsWithoutBankstatementOrProceedToBankAdmin(
          {
            startDate: formatedDates?.newStartDate,
            endDate: formatedDates?.newEndDate,
            offset,
            limit,
            searchparam,
            decision,
            userId,
            clientId,
          },
        );
      const transformedLeads: any = leadInfo.map((lead: any) => {
        const customer = lead.customers;
        return {
          id: lead.lead_id || '',
          creditManager: lead.user_id || '',
          customerName: customer?.name || '',
          customerId: customer?.customer_id || '',
          email: customer?.email || '',
          phoneNo: customer?.mobile || '',
          loanRequired: lead.loan_required,
          purpose: lead.purpose || '',
          tenure: lead.tenure || '',
          monthlyIncome: lead.monthly_income,
          salaryMode: lead.salary_mode || '',
          city: lead.city || '',
          state: lead.state || '',
          pincode: lead.pincode,
          utmSource: lead.utm_source || '',
          domain: lead.domain_name || '',
          status: lead.status || '',
          ip: lead.ip || '',
          createdAt: lead.created_at,
          updatedAt: lead.updated_at,
        };
      });
      return res.status(200).send(transformedLeads);
    } else {
      return res.status(401).send({ message: 'Not Allowed' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

leadsRouter.get<
  Record<never, never>,
  { leads: leadsDataType[]; leadsCount: number } | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    leads?: lead_status;
    filterBy: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    assigneeId?: string;
  }
>('/get-leads-by-filter', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const leadsFilter = req.query.leads as lead_status;
    const filterBy = req.query.filterBy;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const assigneeId = req.query.assigneeId;
    const creditManagerId = req.query.creditmanagerId;

    const userId: string = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    let leads;
    leads = await leadsService.getLeads({
      limit,
      offset,
      leadsFilter,
      userId,
      searchparam,
      filterBy,
      startDate:formatedDates?.newStartDate,
      endDate:formatedDates?.newEndDate,
      assigneeId: assigneeId ? assigneeId : undefined,
      clientId,
      creditManagerId: creditManagerId ? creditManagerId : undefined,
    });
    return res.status(200).send(leads);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).json({ message: 'Some error occured!' });
  }
});

leadsRouter.get<
  Record<never, never>,
  { leads: leadsDataType[]; leadsCount: number } | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    leads?: lead_status;
    filterBy: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    assigneeId?: string;
    export?: boolean;
  }
>('/reloan-approved', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const assigneeId = req.query.assigneeId;
    const creditManagerId = req.query.creditmanagerId;
    const isExport = req.query.export === 'true';

    const userId: string = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    let leads;
    leads = await leadsService.getReloanApproved({
      limit,
      offset,
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      assigneeId: assigneeId ? assigneeId : undefined,
      clientId,
      creditManagerId: creditManagerId ? creditManagerId : undefined,
      isExport,
    });
    return res.status(200).send(leads);
  } catch (error) {
    logger.error(error);
    return res.status(500).json({ message: 'Some error occured!' });
  }
});

leadsRouter.get<
  Record<never, never>,
  { leads: leadsDataType[]; leadsCount: number } | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    leads?: lead_status;
    filterBy: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    assigneeId?: string;
    statusFilter?: string;
    export?: boolean;
  }
>('/reloan-other', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const assigneeId = req.query.assigneeId;
    const creditManagerId = req.query.creditmanagerId;
    const statusFilter = req.query.statusFilter;
   const isExport = req.query.export === 'true';

    const userId: string = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    let leads;
    leads = await leadsService.getReloanOther({
      limit,
      offset,
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      assigneeId: assigneeId ? assigneeId : undefined,
      clientId,
      creditManagerId: creditManagerId ? creditManagerId : undefined,
      statusFilter,
      isExport,
    });
    return res.status(200).send(leads);
  } catch (error) {
    logger.error(error);
    logger.info(error);
    return res.status(500).json({ message: 'Some error occured!', error });
  }
});

leadsRouter.get<
  Record<never, never>,
  downloadLeadsDataType[] | { message: string },
  Record<never, never>,
  {
    leads?: lead_status;
    search?: string;
    startDate?: string;
    endDate?: string;
    assigneeId?: string;
  }
>('/download-leads-by-filter', fetchUser, async (req: any, res: any) => {
  try {
    const leadsFilter = req.query.leads as lead_status;
    const searchparam = decodeURIComponent(req.query.search || '');
    const assigneeId = req.query.assigneeId;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userDetails = await userModel.getUser({ userId, clientId });
    let leads;
    if (userDetails?.role === 'Admin' || userDetails?.role === 'Credit_Manager') {
      leads = await leadsService.getDownloadLeads({
        leadsFilter,
        userId,
        searchparam,
        startDate:formatedDates?.newStartDate,
        endDate:formatedDates?.newEndDate,
        assigneeId: assigneeId ? assigneeId : undefined,
        clientId,
      });

      await auditLogModel.createLog({
        activity: `Downloaded ${leadsFilter}`,
        userId,
        eventType: 'Download',
        clientId,
      });

      return res.status(200).send(leads);
    } else {
      return res.status(401).send({ message: 'Unauthorized!' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).json({ message: 'Some error occured!' });
  }
});

leadsRouter.get<{ leadId: string }, LeadHistoryType[] | { message: string }>(
  '/leadHistory/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
      const leads = await leadsService.getLeadsByCustomerId({
        customerId: leadDetails?.customer_id || '',
        clientId,
      });
      return res.status(200).send(leads);
    } catch (error) {
      //    logger.error(error);
      return res.status(500).send({ message: 'Some error occured' });
    }
  },
);

leadsRouter.get<
  Record<never, never>,
  CreditLeadsResponseType | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    leads?: approval_status;
    search: string;
    filterBy: string;
    startDate?: string;
    endDate?: string;
  }
>('/get/credit-leads-by-filter', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const leadsFilter = req.query.leads as approval_status;
    const filterBy = req.query.filterBy;
    const searchparam = req.query.search;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const userId: string = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    let leadInfo;
    leadInfo = await leadsService.getCreditLeads({
      limit,
      offset,
      leadsFilter,
      userId,
      searchparam,
      filterBy,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });

    return res.status(200).send(leadInfo);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

leadsRouter.get<
  Record<never, never>,
  { leads: DisbursalLeadsType[]; leadsCount: number } | { message: string },
  Record<never, never>,
  {
    limit: string;
    offset: string;
    leads?: lead_status;
    search: string;
    filterBy: string;
    startDate?: string;
    endDate?: string;
  }
>('/get/disbursal-leads-by-filter', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const leadsFilter = req.query.leads as lead_status;
    const filterBy = req.query.filterBy;
    const searchparam = req.query.search;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const userId: string = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    let leadInfo;
    leadInfo = await leadsService.getDisbursalLeads({
      limit,
      offset,
      leadsFilter,
      userId,
      searchparam,
      filterBy,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });

    return res.status(200).send(leadInfo);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

leadsRouter.put<
  { leadId: string },
  { message: string },
  { leadAssignee: string }
>('/update/lead_assignee/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    let { leadAssignee } = req.body;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
    // check if none sent as value
    if (leadAssignee === 'null') {
      leadAssignee = emptyUUID;
    }

    // get user lead assignee reports to
    const leadAssigneeReporting =
      await userReporteeModel.getUserReportingByReporteeId({
        userId: leadAssignee,
        clientId,
      });

    let userReporting = leadAssigneeReporting?.user_id || '';

    // if no reporting, then check for already assigned credit manager and not change the value
    if (!userReporting) {
      userReporting = leadDetails?.credit_manager_id || '';
      if (!userReporting) {
        userReporting = emptyUUID;
      }
    }

    await leadsModel.updateLeadAssignee({
      leadId,
      leadAssignee,
      userReporting,
      clientId,
    });
    return res.status(200).send({ message: 'Lead Updated!' });
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

leadsRouter.put<
  { leadId: string },
  { message: string },
  { creditManager: string }
>('/update/credit_manager/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    let { creditManager } = req.body;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const leadDetails = await leadsModel.getLeadById({ leadId, clientId });

    // check if none sent as value
    if (creditManager === 'null') {
      creditManager = emptyUUID;
    }

    // get user lead assignee reports to
    const userReportees = await userReporteeModel.getUserReportees({
      userId: creditManager,
      clientId,
    });

    let leadAssignee = emptyUUID;
    await Promise.all(
      userReportees.map(async (userReportee: any) => {
        const userDetails = await userModel.getUser({
          userId: userReportee.user_reportee_id || '',
          clientId,
        });

        if (userDetails?.role === 'Tele_Caller') {
          leadAssignee = userDetails?.user_id || '';
        }
      }),
    );

    // in case relation to tele caller does not exist, assign the case to already assigned tele caller
    if (leadAssignee === emptyUUID) {
      leadAssignee = leadDetails?.user_id || '';
    }

    // PROBLEM: WHAT IF ALREADY ASSIGNED TELE CALLER IS NOT TELE CALLER ANYMORE
    // SOLUTION: Let old user exist, create new user with the new permissions

    await leadsModel.updateLeadAssignee({
      leadId,
      leadAssignee,
      userReporting: creditManager,
      clientId,
    });
    return res.status(200).send({ message: 'Lead Updated!' });
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

leadsRouter.put<
  {},
  { message: string },
  { leadIds: string[]; creditManagerId: string; clientId: string }
>(
  '/update-bulk-leads/credit_manager',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { leadIds, creditManagerId, clientId } = req.body;

      if (!leadIds || !creditManagerId || !clientId) {
        return res.status(400).json({ message: 'Missing required fields' });
      }

      const response = await leadsModel.updateBulkLeadAssignees({
        leadIds,
        creditManagerId,
        clientId,
      });

      return res.status(200).json({
        message: 'Lead credit managers updated successfully',
        updatedCount: response.count,
      });
    } catch (error) {
      console.error('Error updating lead credit managers:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },
);

leadsRouter.post<
  Record<never, never>,
  { leadId: string } | { message: string },
  ReapplyBodyType & {
    phoneNo: string;
  }
>('/reapply', fetchUser, async (req: any, res: any) => {
  try {
    const {
      phoneNo,
      monthlyIncome,
      loanAmountRequired,
      purpose,
      state,
      city,
      pincode,
      clientId,
      incomeReceivedIn,
      termsAndConditons,
      user,
    } = req.body;

    const customerDetails: any = await customerModel.getCustomerByPhoneNo({
      phoneNo,
      clientId,
    });

    const loanCount = await leadsModel.getClosedLoanCount({
      customerId: customerDetails?.customer_id || '',
      clientId,
    });
    //* find free loan officer to assign lead to or tele caller if loan count is less than 2
    let userId: string | null = '';

    // check if customer details exist
    if (customerDetails) {
      // find the latest lead
      const latestLead = await leadsModel.getLatestLeadByCustomerId({
        customerId: customerDetails?.customer_id || '',
        clientId,
      });

      if (
        latestLead &&
        !['Rejected', 'Closed', 'Settlement'].includes(latestLead.status)
      ) {
        return sendResponse(
          res,
          'error',
          400,
          'Cannot proceed. Your latest lead already Present , Please contact to Support',
          {
            currentStatus: latestLead.status,
            leadId: latestLead.lead_id,
          },
        );
      }
      // find the user assigned to the latest lead
      const userDetails = await userModel.getUser({
        userId: latestLead.user_id || '',
        clientId,
      });
      // set the same user for the latest lead
      userId = userDetails?.user_id || '';
      // if loan count greater than 2 and user is not loan officer then find a loan officer
      if (loanCount >= 2 && userDetails?.role !== 'Loan_Officer') {
        userId = await userAssignedModel.getNotAssignedUser({
          role: 'Loan_Officer',
          branch: 'Mumbai',
          clientId,
        });
      }
    }

    if (userId === null) {
      if (loanCount >= 2) {
        userId = await userAssignedModel.getNotAssignedUser({
          role: 'Loan_Officer',
          branch: 'Mumbai',
          clientId,
        });
      } else {
        userId = await userAssignedModel.getNotAssignedUser({
          role: 'Tele_Caller',
          branch: 'Mumbai',
          clientId,
        });
      }
    }

    const clientDetails = await clientModel.getClient({ clientId });

    let leadsCount = 0;
    if (customerDetails) {
      const leads = await leadsModel.getLeadsByCustomerId({
        customerId: customerDetails?.customer_id || '',
        clientId,
      });
      leadsCount = leads.length;
    }

    const loanType = clientDetails?.loan_type || 'payday';
    const response: any = await leadsModel.createLead({
      customer_id: customerDetails?.customer_id || '',
      user_id: user ? user : userId || '',
      domain_name: clientDetails?.client_name || '',
      monthly_income: monthlyIncome,
      loan_required: loanAmountRequired,
      state,
      city,
      pincode,
      salary_mode: '',
      purpose,
      ip: req.ip || '',
      tenure: 0,
      utmSource: 'reloan',
      is_running_loan: true,
      lead_source: '',
      ppc_Campaign: '',
      ppc_Source: '',
      medium: '',
      third_party: '',
      clid: '',
      steps: 2,
      income_Received_In: incomeReceivedIn || '',
      terms_And_Conditions: termsAndConditons || '',
      status: leadsCount > 0 ? lead_status.Interested : lead_status.Fresh_Lead,
      clientId,
      gclid: '',
      loan_type: loanType,
    });

    const assignedUser = await userAssignedModel.getUserAssigned({
      userId: userId || '',
      clientId,
    });

    await userAssignedModel.updateUserAssigned({
      id: assignedUser?.id || '',
      userId: userId || '',
      clientId,
    });

    res.status(200).send({
      leadId: response.lead_id,
    });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured' });
  }
});

leadsRouter.get<
  { leadId: string },
  leadDataType | { message: string },
  Record<never, never>
>('/get-senction-letter/:leadId', fetchCustomer, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const phoneNo = req.phoneNo.phoneNo;
    const { leadId } = req.params;
    if (!leadId) {
      return res.status(404).send({ message: 'leadId is required!' });
    }
    const custDetails = await customerModel.getCustomerByPhoneNo({
      phoneNo,
      clientId,
    });

    if (!custDetails) {
      return res.status(404).send({ message: 'Customer not found' });
    }
    const approvalData = await approvalService.getExisitiingApproval({
      leadId,
      clientId,
    });
    if (!approvalData) {
      return res.status(404).send({ message: 'approvalData not found' });
    }
    const sanctionDocument = await documentsModel.getSanctionLetter({
      leadId,
      clientId,
    });
    // if(sanctionDocument){
    //   const uploaded_date:any = sanctionDocument.uploaded_date
    //   const uploadedDate:any = new Date(uploaded_date);
    //   const currentDate:any = new Date();
    //   const diffInDays = (currentDate - uploadedDate) / (1000 * 60 * 60 * 24);

    //   if (diffInDays > 7) {
    //     const updatedDocument = await documentsModel.updateDocument({
    //       documentId:sanctionDocument.document_id,
    //       status:'Rejected',
    //       userId:(process.env.USER_ID as string),
    //       clientId,
    //     })
    //     await leadsModel.updateAutoLeadStatus({
    //       leadId: leadId,
    //       userId: (process.env.USER_ID as string),
    //       clientId: process.env.CLIENT_ID as string,
    //       status: lead_status.Rejected,
    //       process: 'AUTO'
    //     })
    //     return res.json({ message: `The date ${uploaded_date} is older than 7 days.`,updatedDocument });
    //   }
    // }
    return res.status(200).send({
      approvalData: approvalData ? approvalData : [],
      sanctionDocument,
    });
  } catch (error) {
    return res.status(500).send({ message: 'Some error occured', error });
  }
});

//sign sanction letter by customer
leadsRouter.get<
  { leadId: string },
  leadDataType | { message: string },
  Record<never, never>
>('/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const leadInfo = await leadsService.getLead({ leadId, clientId });
    return res.status(200).send(leadInfo);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

// * DEPREACATED
// leadsRouter.post<
//   Record<never, never>,
//   Record<never, never>,
//   createLeadsBodyType
// >('/create-lead',  async (req:any, res:any) => {
//   try {
//     const {
//       name,
//       gender,
//       dob,
//       mobile,
//       email,
//       pancard,
//       aadhar_no,
//       marital_status,
//       purpose,
//       loan_required,
//       tenure,
//       monthly_income,
//       salary_mode,
//       city,
//       state,
//       pincode,
//       domain_name,
//       ip,
//     } = req.body;
//     const findCustomerByPAN = await customerModel.foundCustomer({ pancard });
//     let userId: string | null = '';
//     userId = await userAssignedModel.getNotAssignedUser({
//       role: 'Tele_Caller',
//       branch: 'Mumbai',
//     });

//     if (userId === null) {
//       userId = await userAssignedModel.getNotAssignedUser({
//         role: 'Tele_Caller',
//         branch: 'Mumbai',
//       });
//     }

//     if (!findCustomerByPAN) {
//       const customerID = await customerModel.createCustomer({
//         name,
//         gender,
//         dob,
//         mobile,
//         email,
//         pancard,
//         aadhar_no,
//         marital_status,
//       });
//       await leadsModel.createLead({
//         customer_id: customerID,
//         // * If no tele caller exits, can hard code to a default admin user
//         user_id: userId || '',
//         purpose,
//         loan_required,
//         tenure,
//         monthly_income,
//         salary_mode,
//         city,
//         state,
//         pincode,
//         domain_name: domain_name || '',
//         ip,
//         utmSource: 'manual',
//       });
//     } else {
//       await customerModel.updateCustomer({
//         name,
//         gender,
//         dob,
//         mobile,
//         email,
//         pancard,
//         aadhar_no,
//         marital_status,
//       });
//       await leadsModel.createLead({
//         customer_id: findCustomerByPAN.customer_id,
//         user_id: userId || '',
//         purpose,
//         loan_required,
//         tenure,
//         monthly_income,
//         salary_mode,
//         city,
//         state,
//         pincode,
//         domain_name: domain_name || '',
//         ip,
//         utmSource: 'manual',
//         clientId,
//       });
//     }
//     // TODO: chance of backend crash, handle this error
//     await userAssignedModel.updateUserAssigned({ user_id: userId || '' });

//     return res
//       .status(200)
//       .send(
//         findCustomerByPAN
//           ? { message: 'Customer Updated' }
//           : { message: 'Customer Created' },
//       );
//   } catch (error) {
// //    logger.error(error);
//     return res.status(500).send({ message: 'Some error occured' });
//   }
// });

leadsRouter.post(
  '/update-customer-steps',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req?.clientId;
      const userId = req.user.user;
      const leadId = req.body.leadId;
      const step = req.body.step;
      const leadData: any = await leadsModel.getStepsLeadById({
        leadId: leadId,
        clientId: clientId,
      });
      let steps = leadData[0]?.steps;
      if (steps >= step) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.Conflict.status,
          ErrorTypes.Conflict.message,
          [step],
        );
      }
      let data: any = await prisma.leads.update({
        where: { lead_id: leadId, client_id: clientId },
        data: {
          steps: step,
          user_id: userId,
        },
      });
      return sendResponse(
        res,
        'success',
        200,
        SuccessStatusCodes[200].meaning,
        [],
      );
    } catch (error: any) {
      // console.log(error);
      const errorMessage =
        error instanceof Error ? error.message : 'An unexpected error occurred';
      // console.log(errorMessage);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
        [error || 'An unexpected error occurred'],
      );
    }
  },
);

leadsRouter.post(
  '/bulk-assign-leads',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId =
        process.env.CLIENT_ID || '7de19504-f422-42dc-bd51-5ed5dfb170c1';
      const userID = req.body.userId;
      const userId = req.user.user;
      const leadIds = req.body.leadIds;
      const userDetails = await userModel.getUser({ userId, clientId });
      if (
        userDetails?.role !== 'Admin' &&
        userDetails?.role !== 'Credit_Manager'
      ) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          'Not Allowed',
          [],
        );
      }

      if (!Array.isArray(leadIds)) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          'leadIds must be an array',
          [],
        );
      }

      const results = {
        updated: 0,
        skipped: 0,
        failed: 0,
        details: [] as Array<{
          leadId: string;
          status: 'updated' | 'skipped' | 'failed';
          message?: string;
        }>,
      };

      await Promise.all(
        leadIds.map(async (leadId) => {
          try {
            const leadWithApproval = await prisma.leads.findUnique({
              where: {
                lead_id: leadId,
                client_id: clientId,
              },
              include: {
                approval: true,
              },
            });

            if (!leadWithApproval || !leadWithApproval.approval) {
              results.skipped++;
              results.details.push({
                leadId,
                status: 'skipped',
                message: 'Lead or approval record not found',
              });
              return;
            }

            // Check both statuses
            if (
              leadWithApproval.status !== 'Approved' ||
              leadWithApproval.approval.status !== 'Approved'
            ) {
              results.skipped++;
              results.details.push({
                leadId,
                status: 'skipped',
                message: `Status not approved (lead: ${leadWithApproval.status}, approval: ${leadWithApproval.approval.status})`,
              });
              return;
            }

            await prisma.leads.update({
              where: { lead_id: leadId },
              data: { credit_manager_id: userID, updated_at: new Date() },
            });

            results.updated++;
            results.details.push({
              leadId,
              status: 'updated',
            });
          } catch (error) {
            results.failed++;
            results.details.push({
              leadId,
              status: 'failed',
              message: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }),
      );

      return sendResponse(
        res,
        'success',
        200,
        'Bulk assignment completed',
        results,
      );
    } catch (error: any) {
      console.error('Bulk assignment error:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
        [
          error instanceof Error
            ? error.message
            : 'An unexpected error occurred',
        ],
      );
    }
  },
);

leadsRouter.get<
  Record<never, never>,
  { loanOfficers: any[] } | { message: string },
  Record<never, never>,
  {
    limit?: string;
    offset?: string;
    search?: string;
  }
>('/get/loan-officers', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId || process.env.CLIENT_ID;

    const loanOfficers = await prisma.users.findMany({
      where: {
        role: 'Loan_Officer',
        status: 'Active',
        client_ids: { has: clientId },
      },
      select: {
        user_id: true,
        name: true,
      },
    });

    return res.status(200).send({ loanOfficers });
  } catch (error) {
    console.error(error);
    return res.status(500).send({ message: 'Some error occurred' });
  }
});

leadsRouter.post(
  '/bulk-assign-overdue-leads',
  fetchUser,
  leadsController.bulkAssignOverdueLeads
);