import { parse } from 'date-fns';
import { reportsDownloadService } from './report.download.service';
import { auditLogModel } from '../audit-logs/audit-logs.model';
//import { logger } from '../../logger';
import { fetchUser } from '../middleware/auth.middleware';
import express, { Router } from 'express';
import { userModel } from '../user/user.model';
import { genders, house_types, lead_status } from '@prisma/client';
import { handleFilterDate } from '../../knexUtils';

export type getDisbursalsReportsType = {
  ['Lead Id']: string;
  ['Loan No']: string;
  ['Branch']: string;
  ['Loan Type']: string;
  ['Name']: string;
  ['Credit Manager']: string;
  ['Gender']: genders;
  ['DOB']: string;
  ['Personal Email']: string;
  ['Office Email']: string;
  ['Mobile']: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  ['Address Category']: house_types;
  ['Aadhar Number']: string;
  ['PanCard']: string;
  ['Loan Amount']: number;
  ['Approval Date']: string;
  ['Repay Date']: string;
  ['Disbursal Amount']: number;
  ['Tenure']: number;
  ['ROI']: number;
  ['Disbursal Date']: string;
  ['Account No']: string;
  ['Account Type']: string;
  ['IFSC']: string;
  ['Bank']: string;
  ['Bank Branch']: string;
  ['Disbursal ReferenceNo']: string;
  ['Processing Fee']: number;
  ['Monthly Income']: number;
  ['Cibil']: number;
  ['GST Fee']: number;
  ['utm Source']: string;
  status: lead_status;
};

export type getCollectionsReportsType = {
  ['Lead Id']: string;
  ['Loan No']: string;
  ['Name']: string;
  ['Mobile']: string;
  ['Loan Amount']: number;
  ['Processing Fee']: number;
  ['Disbursal Date']: string;
  ['Collected Amount']: number;
  ['Penalty']: number;
  ['Collected Mode']: string;
  ['Collection Date']: string;
  ['Collection Time']: string;
  ['Reference No']: string;
  ['Total Collection']: number;
  ['Status']: lead_status;
  ['Remark']: string;
  ['Created At']: string;
  ['Employer Name']: string;
};

type cibilDataType = {
  id: string;
  ['Name']: string;
  ['DOB']: string;
  ['Gender']: string;
  ['PAN']: string;
  ['Aadhar']: string;
  ['Mobile No.']: string;
  ['Email']: string;
  ['Address']: string;
  ['City']: string;
  ['State']: string;
  ['Pincode']: string;
  ['Loan No.']: string;
  ['Loan Amount']: number;
  ['Disbursal Date']: string;
  ['Repay Date']: string;
  ['Collection Status']: string;
  ['Closure Date']: string;
  ['Current Balance']: number;
  ['Amount Overdue']: number;
  ['Over Due days']: number;
};

type downloadPendingLoans = {
  ['Loan Id']: string;
  ['Lead Id']: string;
  ['Collection User']: string;
  ['Days Past Due']: number;
  ['Loan No.']: string;
  ['Name']: string;
  ['Phone No.']: string;
  ['Email']: string;
  ['Loan Amount']: number;
  ['Tenure']: number;
  ['ROI']: number;
  ['Repayment Amount']: number;
  ['Repay Date']: string;
  ['Penalty Interest']: number;
  ['Status']: string;
  ['Credited By']: string;
  ['Remarks']: string;
};

export const reportsDownloadRouter: Router = express.Router();

// DOWNLOAD ROUTES
reportsDownloadRouter.get<
  Record<never, never>,
  getDisbursalsReportsType[] | { message: string } | null,
  Record<never, never>,
  {
    search?: string;
    startDate?: string;
    endDate?: string;
  }
>('/download-disbursal-report', fetchUser, async (req: any, res: any) => {
  try {
    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    // Get user details to check role
    const userDetails = await userModel.getUser({ userId, clientId });
    const isAdmin = userDetails?.role === 'Admin';

    let response;
    response = await reportsDownloadService.getDownloadDisbursalReports({
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });

    await auditLogModel.createLog({
      activity: `Downloaded Disbursal reports`,
      userId,
      eventType: 'Download',
      clientId,
    });
    return res.status(200).send(
      response.map((item) => ({
        ...item,
        'Personal Email': isAdmin ? item['Personal Email'] : 'XXXXXXXXXX',
        'Office Email': isAdmin ? item['Office Email'] : 'XXXXXXXXXX',
        Mobile: isAdmin ? item.Mobile : 'XXXXXXXXXX',
        'Aadhar Number': isAdmin ? item['Aadhar Number'] : 'XXXXXXXXXX',
        PanCard: isAdmin ? item.PanCard : 'XXXXXXXXXX',
        address: isAdmin ? item.address : 'XXXXXXXXXX',
      })),
    );
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsDownloadRouter.get<
  Record<never, never>,
  getCollectionsReportsType[] | { message: string } | null,
  Record<never, never>,
  {
    search?: string;
    startDate?: string;
    endDate?: string;
  }
>('/download-collection-report', fetchUser, async (req: any, res: any) => {
  try {
    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);
    const userDetails = await userModel.getUser({ userId, clientId });
    const isAdmin = userDetails?.role === 'Admin';

    let response;
    response = await reportsDownloadService.getDownloadCollectionsReport({
      userId,
      searchparam,
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      clientId,
    });
    
    await auditLogModel.createLog({
      activity: `Downloaded Collection reports`,
      userId,
      eventType: 'Download',
      clientId,
    });

    return res.status(200).send(
      response.map((item) => ({
        ...item,
        Mobile: isAdmin ? item.Mobile : 'XXXXXXXXXX',
      })),
    );
    //return res.status(200).send(response);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsDownloadRouter.get<
  Record<never, never>,
  cibilDataType[] | { message: string } | null,
  Record<never, never>,
  {
    searchparam: string;
    startDate: string;
    endDate: string;
  }
>('/download-cibil-data', fetchUser, async (req: any, res: any) => {
  try {
    const searchparam = decodeURIComponent(req.query.searchparam || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userId = req.user.user;

    let cibilData;
    cibilData = await reportsDownloadService.getDownloadCibilData({
      startDate: formatedDates?.newStartDate,
      endDate: formatedDates?.newEndDate,
      searchparam,
      clientId,
    });
    await auditLogModel.createLog({
      activity: `Downloaded CIBIL reports`,
      userId,
      eventType: 'Download',
      clientId,
    });
    return res.status(200).send(cibilData);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});

reportsDownloadRouter.get<
  Record<never, never>,
  downloadPendingLoans[] | { message: string },
  Record<never, never>,
  {
    search?: string;
    startDate?: string;
    endDate?: string;
  }
>('/download-paydaypending', fetchUser, async (req: any, res: any) => {
  try {
    const searchparam = decodeURIComponent(req.query.search || '');
    const startDate = decodeURIComponent(req.query.startDate || '');
    const endDate = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDate, endDate);

    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    let paydayPending;

    const userDetails = await userModel.getUser({ userId, clientId });

    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Accounts' ||
      userDetails?.role === 'Collection_Manager' ||
      userDetails?.role === 'Service'
    ) {
      paydayPending = await reportsDownloadService.downloadAllPendingLoans({
        searchparam,
        startDate: formatedDates?.newStartDate,
        endDate: formatedDates?.newEndDate,
        clientId,
      });
      const response = paydayPending.filter((loan) => {
        if (loan !== null) return loan;
      });
      paydayPending = response;
      await auditLogModel.createLog({
        activity: `Downloaded Payday pending loans`,
        userId,
        eventType: 'Download',
        clientId,
      });

      return res.status(200).send(paydayPending);
    } else {
      return res.status(401).send({ message: 'Unauthorized!' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

reportsDownloadRouter.get<
  Record<never, never>,
  { message: string },
  Record<never, never>,
  { startDate: string; endDate: string }
>('/download-credit-manager-reports', fetchUser, async (req: any, res: any) => {
  try {
    const startDateString = decodeURIComponent(req.query.startDate || '');
    const endDateString = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDateString, endDateString);
    const startDate = formatedDates?.newStartDate;
    const endDate = formatedDates?.newEndDate;

    const response =
      await reportsDownloadService.creditManagersDisbursalWithApproval(
        startDate,
        endDate,
      );

    return res.status(200).send(response);
  } catch (error) {
    console.error('Error downloading credit manager reports:', error);
    return res.status(500).send({ message: 'Some error occurred!' });
  }
});

reportsDownloadRouter.get<
  Record<never, never>,
  { message: string },
  Record<never, never>,
  { startDate: string; endDate: string }
>('/download-accured-interest', fetchUser, async (req: any, res: any) => {
  try {
    const startDateString = decodeURIComponent(req.query.startDate || '');
    const endDateString = decodeURIComponent(req.query.endDate || '');
    const formatedDates = handleFilterDate(startDateString, endDateString);
    const startDate = formatedDates?.newStartDate;
    const endDate = formatedDates?.newEndDate;

    const response = await reportsDownloadService.getAccuredInterestReport({
      startDate,
      endDate,
    });

    return res.status(200).send(response);
  } catch (error) {
    console.error('Error downloading credit manager reports:', error);
    return res.status(500).send({ message: 'Some error occurred!' });
  }
});
