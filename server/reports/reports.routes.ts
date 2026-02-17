import { genders, house_types, lead_status } from '@prisma/client';
import express, { Router } from 'express';
import { reportsService } from './reports.service';
//import { logger } from '../../logger';
import { fetchUser } from '../middleware/auth.middleware';
import { userModel } from '../user/user.model';
import { adminReportsService } from './reports.admin.service';
import { parse, isValid, format, startOfMonth, endOfMonth } from 'date-fns';
import { reportsDownloadService } from './report.download.service';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { exportToExcel } from '../../helper/excelExport.helper';
import { handleFilterDate } from "../../knexUtils";

export const reportsRouter: Router = express.Router();

type getDisbursalsReportsType = {
  id: string;
  leadId: string;
  loanNo: string;
  branch: string;
  loanType: string;
  name: string;
  creditManager: string;
  gender: genders;
  dob: Date;
  personalEmail: string;
  officeEmail: string;
  mobile: string;
  aadharNumber: string;
  panCard: string;
  loanAmount: number;
  approvalDate: Date;
  disbursalAmount: number;
  tenure: number;
  roi: number;
  disbursalDate: Date;
  accountNo: string;
  accountType: string;
  ifsc: string;
  bank: string;
  bankBranch: string;
  disbursalReferenceNo: string;
  processingFee: number;
  monthlyIncome: number;
  cibil: number;
  gstFee: number;
  utmSource: string;
  status: lead_status;
  address: string;
  city: string;
  state: string;
  pincode: string;
  addressCategory: house_types;
};

type getCollectionsReportsType = {
  id: string;
  leadId: string;
  loanNo: string;
  name: string;
  mobile: string;
  loanAmount: number;
  processingFee: number;
  disbursalDate: Date;
  collectedAmount: number;
  penalty: number;
  collectedMode: string;
  collectionDate: Date;
  collectionTime: string;
  referenceNo: string;
  totalCollectionAmount: number;
  status: lead_status;
  remark: string;
  createdAt: Date;
  employerName: string;
};
export type CollectionsSummaryType = {
  totalCollectedAmount: number;
  totalPrincipleCollected: number;
  totalInterestCollected: number;
  totalCollectedPenalty: number;
  noOfCollections: number;
};

export type DisbursalSummaryType = {
  totalDisbursed: number;
  totalProcessingFee: number;
  totalGstAmount: number;
  noOfLoanDisbursed: number;
};

type statsType = {
  title: string;
  metric: number;
  progress: number;
  target: number;
  deltaType: string;
};

type performanceHistoryType = {
  date: string;
  ['Documents Received']: number;
  ['Interested']: number;
};
type creditManagerreporteeType = {
  day: string;
  ['Disbursal']: number;
};

type ReporteeType<T extends string> = {
  ['Leads Assigned']: number;
  ['Documents Received']: number;
} & Record<T, string>;

type cibilDataType = {
  id: string;
  name: string;
  dob: Date;
  gender: string;
  pan: string;
  aadhar: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  loanNo: string;
  amount: number;
  disbursalDate: Date;
  repaymentDate: Date;
  collectionStatus: string;
  closureDate: string;
  currentBalance: number;
  amountOverdue: number;
  overDueDays: number;
};

//get disbursal report
reportsRouter.get<
  Record<never, never>,
  | { disbursalReports: getDisbursalsReportsType[]; count: number }
  | { message: string }
  | null,
  Record<never, never>,
  {
    limit?: number;
    offset?: number;
    search?: string;
    startDate?: string;
    endDate?: string;
  }
>('/disbursal', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit);
    const offset = Number(req.query.offset);
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    let response;
    response = await reportsService.getDisbursalReports({
      limit,
      offset,
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });
    return res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

//get collections report
reportsRouter.get<
  Record<never, never>,
  | { collectionsReport: getCollectionsReportsType[]; count: number }
  | { message: string }
  | null,
  Record<never, never>,
  {
    limit: number;
    offset: number;
    search?: string;
    startDate?: string;
    endDate?: string;
  }
>('/collections', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit);
    const offset = Number(req.query.offset);
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const userId = req.user.user;

    let response;

    response = await reportsService.getCollectionsReport({
      limit,
      offset,
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });
    return res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

//get stats for all users
reportsRouter.get<
  Record<never, never>,
  statsType | statsType[] | { message: string } | null,
  Record<never, never>,
  { year: string; month?: string; day?: string }
>('/stats', fetchUser, async (req: any, res: any) => {
  try {
    const userId = req.user.user;
    // const clientIdfromhrader = req.header('client-id');

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const userDetails = await userModel.getUser({ userId, clientId });

    const today = new Date();
    const thisYear = today.getFullYear();
    const year = Number(req.query.year) || thisYear;
    const month = Number(req.query.month) || 0;
    const day = Number(req.query.day) || 0;

    let response;
    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Accounts' ||
      userDetails?.role === 'Service'
    ) {
      response = await adminReportsService.adminStats({
        year,
        month,
        day,
        clientId,
      });
    } else if (
      userDetails?.role === 'Credit_Manager' ||
      userDetails?.role === 'Loan_Officer'
    ) {
      response = await reportsService.creditManagerStats({
        userId,
        year,
        month,
        day,
        clientId,
      });
    } else if (userDetails?.role === 'Collection_Manager') {
      response = await reportsService.collectionManagerStats({
        userId,
        year,
        month,
        day,
        clientId,
      });
    } else if (
      userDetails?.role === 'Tele_Caller' ||
      userDetails?.role === 'Collection_Executive'
    ) {
      response = await reportsService.teleCallerStats({
        userId,
        year,
        month,
        day,
        clientId,
      });
    }
    return res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsRouter.get<
  Record<never, never>,
  performanceHistoryType[] | { message: string } | null,
  Record<never, never>,
  { year: string; month?: string }
>('/telecaller-performance', fetchUser, async (req: any, res: any) => {
  try {
    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const today = new Date();
    const thisYear = today.getFullYear();
    const year = Number(req.query.year) || thisYear;
    const month = Number(req.query.month) || 0;
    if (month === 0) {
      const response = await reportsService.teleCallerPerformanceMonthly({
        userId,
        year,
        clientId,
      });
      return res.status(200).send(response);
    } else {
      const response = await reportsService.teleCallerPerformanceDaily({
        userId,
        year,
        month,
        clientId,
      });
      return res.status(200).send(response);
    }
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsRouter.get<
  Record<never, never>,
  creditManagerreporteeType[] | { message: string } | null,
  Record<never, never>,
  { year: string; month?: string }
>(
  '/credit-manager-disbursal-performance',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { year, month } = req.query;

      let startDate: Date, endDate: Date;

      if (year && /^\d{4}$/.test(year)) {
        const parsedMonth =
          month && /^\d{1,2}$/.test(month)
            ? parseInt(month, 10)
            : new Date().getMonth() + 1;

        startDate = startOfMonth(
          new Date(parseInt(year, 10), parsedMonth - 1, 1),
        );
        endDate = endOfMonth(new Date(parseInt(year, 10), parsedMonth - 1, 1));
      } else {
        // Default to the current month and year
        startDate = startOfMonth(new Date());
        endDate = endOfMonth(new Date());
      }

      // Validate dates
      if (!isValid(startDate) || !isValid(endDate)) {
        return res.status(400).json({ message: 'Invalid date values' });
      }

      const response =
        await reportsDownloadService.creditManagersDisbursalPerfomance(
          startDate,
          endDate,
        );

      return res.status(200).json(response);
    } catch (error: any) {
      console.error(
        'Error downloading credit manager reports:',
        error.message || error,
      );
      return res
        .status(500)
        .json({ message: 'Internal Server Error', error: error.message });
    }
  },
);

reportsRouter.get<
  | {
      name: string;
      ['Collection Amount']: number;
      ['Collection Target']: number;
    }[]
  | { message: string }
  | null,
  Record<never, never>,
  { month?: string; year?: string }
>(
  '/collection-executive-data-report',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const userId = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userDetails = await userModel.getUser({ userId, clientId });
      const today = new Date();
      const thisYear = today.getFullYear();
      const month = Number(req.query.month) || 0;
      const year = Number(req.query.year) || thisYear;

      let response;
      if (userDetails?.role === 'Collection_Manager') {
        response = await reportsService.getCollectionByUsers({
          month,
          year,
          clientId,
          userId,
        });
        return res.status(200).send(response);
      } else {
        return res.status(401).send({ message: 'Unauthorized' });
      }
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Something went wrong!' });
    }
  },
);

reportsRouter.get<
  Record<never, never>,
  { cibilData: cibilDataType[]; count: number } | { message: string } | null,
  Record<never, never>,
  {
    limit: number;
    offset: number;
    searchparam: string;
    startDate: string;
    endDate: string;
  }
>('/cibil-data', fetchUser, async (req: any, res: any) => {
  try {
    const limit = Number(req.query.limit);
    const offset = Number(req.query.offset);
    const searchparam = decodeURIComponent(req.query.searchparam || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userId = req.user.user;

    let cibilData;
    cibilData = await reportsService.getCibilData({
      limit,
      offset,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });
    return res.status(200).send(cibilData);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsRouter.get<
  Record<never, never>,
  { leads: any; leadsCount: number } | { message: string },
  Record<never, never>,
  {
    limit?: string;
    offset?: string;
    startDate?: string;
    endDate?: string;
  }
>('/get-leads-details', fetchUser, async (req: any, res: any) => {
  try {
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const userId = req.user.user;

    // Get user details to check role
    const userDetails = await userModel.getUser({ userId, clientId });
    const isAdmin = userDetails?.role === 'Admin';
    let leadsDetails;
    leadsDetails = await reportsService.getLeadsDetails({
      clientId: process.env.CLIENT_ID as string,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
    });
    if (leadsDetails && leadsDetails.data) {
      leadsDetails.data = leadsDetails.data.map((lead: any) => ({
        ...lead,
        mobile: isAdmin ? lead.mobile : 'XXXXXXXXXX',
      }));
    }

    // // Apply mobile number masking based on role
    // if (leadsDetails && leadsDetails.data) {
    //   leadsDetails.data = leadsDetails.data.map((lead: any) => ({
    //     ...lead,
    //     mobile: isAdmin ? lead.mobile : 'XXXXXXXXXX',
    //   }));
    // }

    // // Apply mobile number masking based on role
    // if (leadsDetails && leadsDetails.data) {
    //   leadsDetails.data = leadsDetails.data.map((lead: any) => ({
    //     ...lead,
    //     mobile: isAdmin ? lead.mobile : 'XXXXXXXXXX',
    //   }));
    // }

    return res.status(200).send(leadsDetails);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Some error occured!', error });
  }
});

reportsRouter.get<
  Record<never, never>,
  { leads: any; leadsCount: number } | { message: string },
  Record<never, never>,
  {
    limit?: string;
    offset?: string;
    startDate?: string;
    endDate?: string;
  }
>('/get-rejected-leads', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const leadsDetails = await reportsDownloadService.getRejectedLeadsData({
      clientId,
      limit,
      offset,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
    });

    return res.status(200).json(leadsDetails);
  } catch (error) {
    return res.status(500).json({ message: 'Some error occurred!' });
  }
});

reportsRouter.get<
  Record<never, never>,
  | { collectionsSummaryReport: CollectionsSummaryType[] }
  | { message: string }
  | null,
  Record<never, never>,
  {
    startDate?: string;
    endDate?: string;
  }
>('/collections-summary', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const startDATE = formatedDates?.newStartDate
    const endDATE = formatedDates?.newEndDate
    if (startDATE > endDATE) {
      return res
        .status(400)
        .send({ message: 'startDate must be less than endDate' });
    }

    const userId = req.user.user;

    let response;
    response = await reportsService.getCollectionsReportSummary({
      userId,
      startDate: startDATE,
      endDate: endDATE,
      clientId,
    });

    return res.status(200).send(response);
  } catch (error) {
    return res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsRouter.get<
  Record<never, never>,
  | { disbursalReportSummary: DisbursalSummaryType[] }
  | { message: string }
  | null,
  Record<never, never>,
  {
    startDate?: string;
    endDate?: string;
  }
>('/disbursal-summary', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');

    const startDATE = parse(startDate, 'dd-MM-yyyy', new Date());
    const endDATE = parse(endDate, 'dd-MM-yyyy', new Date());
    if (startDATE > endDATE) {
      return res
        .status(400)
        .send({ message: 'startDate must be less than endDate' });
    }

    const userId = req.user.user;

    let response;
    if (startDate.length !== 0 && endDate.length !== 0) {
      response = await reportsService.getDisbursalReportSummary({
        userId,
        startDate: parse(startDate, 'dd-MM-yyyy', new Date()),
        endDate: parse(endDate, 'dd-MM-yyyy', new Date()),
        clientId,
      });
      return res.status(200).send(response);
    } else {
      return res
        .status(400)
        .send({ message: 'Please enter start Date and end Date ' });
    }
  } catch (error) {
    return res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsRouter.get<
  Record<never, never>,
  { loanOverDueSummary: [] } | { message: string } | null,
  Record<never, never>,
  {
    startDate?: string;
    endDate?: string;
  }
>('/loan-overdue-summary', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const startDATE = formatedDates?.newStartDate
    const endDATE = formatedDates?.newEndDate
    if (startDATE > endDATE) {
      return res
        .status(400)
        .send({ message: 'startDate must be less than endDate' });
    }

    const userId = req.user.user;

    let response;
    response = await reportsService.getLoanOverDueReportSummary({
      userId,
      startDate: startDATE,
      endDate: endDATE,
      clientId,
    });
    return res.status(200).send(response);
  } catch (error) {
    return res.status(500).send({ message: 'Something went wrong!' });
  }
});

//get credit manager report
reportsRouter.get<
  Record<never, never>,
  { loanOfficerReport: any[]; count: number } | { message: string } | null,
  Record<never, never>,
  {
    limit: number;
    offset: number;
    search?: string;
    startDate?: string;
    endDate?: string;
    reportFor?: 'Documents_Received' | 'Approved';
  }
>('/loan-officer-report', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const reportFor = req.query.reportFor || 'Documents_Received';

    const userId = req.user.user;

    let response;
    response = await reportsService.getLoanOfficerReport({
      limit,
      offset,
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
      reportFor,
    });
    
    return res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

//get Again no loan report
reportsRouter.get<
  Record<never, never>,
  { againNoLoanReport: any[]; count: number } | { message: string } | null,
  Record<never, never>,
  {
    limit: number;
    offset: number;
    startDate?: string;
    endDate?: string;
  }
>('/again-no-loan', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const limit = Number(req.query.limit) || 10;
    const offset = Number(req.query.offset) || 0;
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const startDATE = formatedDates?.newStartDate;
    const endDATE = formatedDates?.newEndDate;

    const userId = req.user.user;

    let response;

    response = await reportsService.getAgainNoLoanReport({
      limit,
      offset,
      startDATE,
      endDATE,
      userId,
      clientId,
    });

    return res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

//get Again no loan export
reportsRouter.get<
  Record<never, never>,
  { againNoLoanReportDownload: any[] | { message: string } },
  Record<never, never>,
  {
    startDate?: string;
    endDate?: string;
  }
>('/download-again-no-loan', fetchUser, async (req: any, res: any) => {
  try {
    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userDetails = await userModel.getUser({ userId, clientId });

    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const startDATE = formatedDates?.newStartDate
    const endDATE = formatedDates?.newEndDate

    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Credit_Manager' || userDetails?.role === 'Service'
    ) {
      const againNoLoan = await reportsService.getDownloadAgainNoLoan({
      clientId,
      startDATE,
      endDATE,
      });

      await auditLogModel.createLog({
        activity: 'Downloaded Again No Loan Report',
        userId,
        eventType: 'Download',
        clientId,
      });

      // Use helper
      await exportToExcel({
        res,
        sheetName: 'Again No Loan Report',
        fileName: 'Again_No_Loan_Report',
        columns: [
          { header: 'Customer Name', key: 'name', width: 25 },
          { header: 'Mobile Number', key: 'mobile', width: 20 },
          {
            header: 'Last Approved Amount',
            key: 'last_approved_amount',
            width: 20,
          },
          {
            header: 'Last Closed Loan Date',
            key: 'last_closed_loan_date',
            width: 25,
          },
        ],
        data: againNoLoan.map((row: any) => ({
          ...row,
          last_closed_loan_date: new Date(row.last_closed_loan_date)
            .toISOString()
            .split('T')[0],
        })),
      });
    } else {
      return res.status(401).send({ message: 'Unauthorized!' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).json({ message: 'Some error occured!' });
  }
});
