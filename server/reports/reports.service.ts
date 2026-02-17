import {
  Prisma,
  genders,
  house_types,
  lead_status,
  roles,
  PrismaClient,
} from '@prisma/client';
import { approvalModel } from '../approval/approval.model';
import { customerModel } from '../customer/customer.model';
import { leadsModel } from '../leads/leads.model';
import { userModel } from '../user/user.model';
import { callHistoryModel } from '../call-history/call-history.model';
import { reportsModel } from './reports.model';
import { disbursalModel } from '../disbursal/disbursal.model';
import { employerModel } from '../employer/employer.model';
import {
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfDay,
  format,
  lastDayOfMonth,
  lastDayOfYear,
  parse,
  startOfDay,
  startOfMonth,
  startOfYear,
} from 'date-fns';
import { sanctionTargetModel } from '../sanction-target/sanction-target.model';
import { userReporteeModel } from '../user-reportee/user-reportee.model';
import { loanModel } from '../loan/loan.model';
import { addressModel } from '../address/address.model';
import { getCurrentRepayAmount, processInBatch } from '../../utils';
import { reportsModelAdmin } from './reports.admin.model';
import { collectionModel } from '../collection/collection.model';
import { clientModel } from '../clients/clients.model';
import items from 'razorpay/dist/types/items';
const prisma = new PrismaClient();

// Define Interfaces for related data
interface Lead {
  customer_id: string;
  purpose?: string;
  loan_required?: string;
  monthly_income?: string;
  salary_mode?: string;
  city?: string;
  state?: string;
  status?: string;
  utm_source?: string;
  lead_source?: string;
  ppc_Campaign?: string;
  gclid?: string;
  clid?: string;
  third_party?: string;
  ppc_Source?: string;
  created_at?: Date;
  updated_at?: Date;
  medium?: string;
  income_Received_In?: string;
  pincode?: string;
  customers?: { mobile?: string };
}

interface Approval {
  customer_id: string;
  loan_amt_approved: number;
}

interface CallHistory {
  customer_id: string;
  remark: string;
}

interface Loan {
  customer_id: string;
  disbursal_amount: number;
}

interface PanKyc {
  customer_id: string;
  pan_number: string;
}

interface FaceMatch {
  customer_id: string;
  face_id: string;
}

interface AadharKyc {
  customer_id: string;
  aadhar_Id: string;
}

interface BankStatement {
  customer_id: string;
}

//get disbursal report
const getDisbursalReports = async ({
  limit,
  offset,
  userId,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  limit: number;
  offset: number;
  userId: string;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  let disbursalData;
  let count: number;
  const userDetails = await userModel.getUser({ userId, clientId });
  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Accounts' ||
    userDetails?.role === 'Service' ||
    userDetails?.role === 'Credit_Manager'
  ) {
    disbursalData = await reportsModelAdmin.getDisbursalsReport({
      limit,
      offset,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
    count = await reportsModelAdmin.getDisbursalsReportCount({
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  } else {
    disbursalData = await reportsModelAdmin.getDisbursalsReport({
      limit,
      offset,
      userId,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
    count = await reportsModelAdmin.getDisbursalsReportCount({
      userId,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  }

  if (disbursalData.length === 0) return null;

  const response = disbursalData.map(async (disbursal: any) => {
    const approvalData = await approvalModel.getApproval({
      leadId: disbursal.lead_id,
      clientId,
    });
    const leadDetails = await leadsModel.getLeadById({
      leadId: disbursal.lead_id,
      clientId,
    });
    const customerDetails = await customerModel.getCustomerById({
      customer_id: leadDetails?.customer_id || '',
      clientId,
    });
    const creditedByDetails = await userModel.getUser({
      userId: approvalData?.credited_by || '',
      clientId,
    });
    let addressDetails;
    addressDetails = await addressModel.getAddressByCustomerId({
      customerId: leadDetails?.customer_id || '',
      clientId,
    });

    if (!addressDetails) {
      addressDetails = [
        {
          address: '',
          city: '',
          state: '',
          pincode: '',
          house_types: house_types?.Owned,
        },
      ];
    }

    return {
      id: disbursal.loan_id || '',
      leadId: disbursal?.lead_id || '',
      loanNo: disbursal.loan_no || '',
      branch: approvalData?.branch || '',
      loanType: disbursal.loan_type,
      name: customerDetails?.name || '',
      creditManager: creditedByDetails?.name || '',
      gender: customerDetails?.gender || genders.Male,
      dob: customerDetails?.dob || new Date(),
      personalEmail: customerDetails?.email || '',
      officeEmail: approvalData?.official_email || '',
      mobile: customerDetails?.mobile || '',
      address: addressDetails[0]?.address,
      city: addressDetails[0]?.city,
      state: addressDetails[0]?.state,
      pincode: addressDetails[0]?.pincode,
      addressCategory: addressDetails[0]?.house_type || house_types?.Owned,
      aadharNumber: customerDetails?.aadhar_no || '',
      panCard: customerDetails?.pancard || '',
      loanAmount: approvalData?.loan_amt_approved || 0,
      approvalDate: approvalData?.updated_at || new Date(),
      disbursalAmount: disbursal.disbursal_amount || 0,
      tenure: approvalData?.tenure || 0,
      roi: approvalData?.roi || 0,
      disbursalDate: disbursal.disbursal_date,
      accountNo: disbursal.account_no || '',
      accountType: disbursal.account_type || '',
      ifsc: disbursal.bank_ifsc || '',
      bank: disbursal.bank || '',
      bankBranch: disbursal.bank_branch || '',
      disbursalReferenceNo: disbursal.disbursal_reference_no || '',
      processingFee: approvalData?.processing_fee || 0,
      monthlyIncome: approvalData?.monthly_income || 0,
      cibil: approvalData?.cibil || 0,
      gstFee:
        (approvalData?.processing_fee || 0) * 0.01 * (approvalData?.gst || 0),
      utmSource: leadDetails?.utm_source || '',
      status: leadDetails?.status || lead_status.Disbursed,
    };
  });
  const allDisbursalData = {
    disbursalReports: await Promise.all(response),
    count,
  };
  return allDisbursalData;
};

//get collection report
const getCollectionsReport = async ({
  userId,
  limit,
  offset,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  userId: string;
  limit: number;
  offset: number;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  let allCollections;
  let count: number;

  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Accounts' ||
    userDetails?.role === 'Service'
  ) {
    allCollections = await reportsModelAdmin.getCollectionsReport({
      limit,
      offset,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
    count = await reportsModelAdmin.getCollectionsReportCount({
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  } else {
    allCollections = await reportsModel.getCollectionsReport({
      limit,
      offset,
      userId,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
    count = await reportsModel.getCollectionsReportCount({
      userId,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  }
  if (allCollections.length === 0) return null;

  const collectionsReport = allCollections.map(async (collection: any) => {
    const disbursalData = await disbursalModel.getDisbursal({
      leadId: collection.lead_id,
      clientId,
    });
    const leadDetails = await leadsModel.getLeadById({
      leadId: disbursalData?.lead_id || '',
      clientId,
    });
    const customerDetails = await customerModel.getCustomerById({
      customer_id: leadDetails?.customer_id || '',
      clientId,
    });
    const approvalData = await approvalModel.getApproval({
      leadId: disbursalData?.lead_id || '',
      clientId,
    });
    let employerName;
    const employerData = await employerModel.getEmployerLatest({
      customerId: collection.customer_id,
      clientId,
    });

    const allCollections = await collectionModel.getCollections({
      leadId: collection.lead_id,
      clientId,
    });

    const totalCollectionAmount = allCollections.reduce(
      (acc: any, collection: any) => {
        return acc + collection.collected_amount;
      },
      0,
    );

    if (employerData.length === 0) {
      employerName = '';
    } else {
      employerName = employerData[0].employer_name;
    }

    return {
      id: collection?.collection_id || '',
      leadId: leadDetails?.lead_id || '',
      loanNo: disbursalData?.loan_no || '',
      name: customerDetails?.name || '',
      mobile: customerDetails?.mobile || '',
      loanAmount: approvalData?.loan_amt_approved || 0,
      processingFee: approvalData?.processing_fee || 0,
      disbursalDate: disbursalData?.disbursal_date || new Date(),
      collectedAmount: collection.collected_amount || 0,
      penalty: collection.penalty_amount || 0,
      collectedMode: collection.collected_mode,
      collectionDate: collection.collected_date ? new Date(collection.collected_date.getTime() + (5.5 * 60 * 60 * 1000)) : new Date(),
      collectionTime: collection.collection_time || '',
      referenceNo: collection.reference_no || '',
      totalCollectionAmount,
      status: leadDetails?.status || lead_status.Other,
      remark: collection.remark || '',
      createdAt: collection.created_at ? new Date(collection.created_at.getTime() + (5.5 * 60 * 60 * 1000)) : new Date(),
      employerName: employerName,
    };
  });

  const collectionsReportData = {
    collectionsReport: await Promise.all(collectionsReport),
    count,
  };
  return collectionsReportData;
};

//all credit manager stats
const creditManagerStats = async ({
  userId,
  year,
  month,
  day,
  clientId,
}: {
  userId: string;
  year: number;
  month: number;
  day: number;
  clientId: string;
}) => {
  //check if month if 0 or not
  //if zero then the user is asking for full year data month wise
  //if zero then return that particular month data

  let startDate: Date;
  let endDate: Date;

  // get stats for monthly data
  if (month !== 0) {
    startDate = startOfMonth(new Date(year, month - 1, 1));
    endDate = lastDayOfMonth(new Date(startDate));
    // for daily stats
  } else if (day != 0) {
    const today = new Date();
    startDate = startOfDay(today);
    endDate = endOfDay(today);
    // for yearly stats
  } else {
    startDate = startOfYear(new Date(year, 1, 1));
    endDate = lastDayOfYear(new Date(startDate));
  }

  const BATCH_SIZE = 1000; // Adjust this batch size as needed

  // FUNCTIONS TO BATCH PROCESS START

  async function processDisbursal(
    loan: Prisma.PromiseReturnType<typeof loanModel.getAllLoanByCredited>[0],
  ) {
    const prevLoan = await loanModel.getDisbursedLoansCountByCustomerId({
      customerId: loan.customer_id,
      clientId,
      currentLoanId: loan.loan_id,
    });

    return {
      type: prevLoan === 0 ? 'fresh' : 'reloan',
      amount: loan.leads.approval?.loan_amt_approved || 0,
    };
  }

  async function processRepay(
    loan: Prisma.PromiseReturnType<
      typeof reportsModel.getAllLoanCollectedByUserId
    >[0],
  ) {
    const loanApproval = await approvalModel.getApproval({
      leadId: loan.lead_id,
      startDate,
      endDate,
      clientId,
    });
    const interestAmount =
      (loanApproval?.loan_amt_approved || 0) *
      (loanApproval?.tenure || 0) *
      0.01 *
      (loanApproval?.roi || 0);

    return (loanApproval?.loan_amt_approved || 0) + interestAmount;
  }

  // FUNCTIONS TO BATCH PROCESS END

  // find disbursals
  const disbursals = await loanModel.getAllLoanByCredited({
    userId,
    startDate,
    endDate,
    clientId,
  });

  // fresh vs reloan disbursal
  const disbursalResults = await processInBatch(
    disbursals,
    (loan) => processDisbursal(loan),
    BATCH_SIZE,
  );
  const totalDisbursalMonth = disbursalResults.reduce(
    (acc, curr) => acc + curr.amount,
    0,
  );
  const freshLoanDisbursal = disbursalResults
    .filter((r) => r.type === 'fresh')
    .reduce((acc, curr) => acc + curr.amount, 0);
  const reloanDisbursal = disbursalResults
    .filter((r) => r.type === 'reloan')
    .reduce((acc, curr) => acc + curr.amount, 0);

  // get target for the timeframe
  const targetMonthAndYear =
    format(startDate, 'MMMM') + ' ' + startDate.getFullYear();
  const sanctionTarget = await sanctionTargetModel.getSanctionTargetByUserId({
    userId,
    monthAndYear: targetMonthAndYear,
    clientId,
  });
  let delta = 0;
  if (sanctionTarget) {
    delta = Math.floor((totalDisbursalMonth / sanctionTarget.target) * 100);
  }

  // find all collections that have been made in the time period for the cases approved by the user
  const collections = await reportsModel.getCollectionsByApprovedBy({
    startDate,
    endDate,
    userId,
    clientId,
  });

  const totalcollectionMonth = collections.reduce(
    (accumulator: any, collection: any) => {
      return accumulator + collection.collected_amount;
    },
    0,
  );

  //find loans with repay date in given time interval
  const repayLoans = await reportsModel.getAllLoanCollectedApprovedByUserId({
    userId: userId,
    startDate,
    endDate,
    clientId,
  });

  //calculate total amount to repay
  const repayResults = await processInBatch(
    repayLoans,
    processRepay,
    BATCH_SIZE,
  );
  const totalTarget = repayResults.reduce((acc, amount) => acc + amount, 0);

  let delta2 = 0;
  if (repayResults) {
    delta2 = Math.floor((totalcollectionMonth / totalTarget) * 100);
  }
  const response = [
    {
      title: 'Total Disbursal',
      metric: totalDisbursalMonth,
      progress: delta,
      target: sanctionTarget?.target || 0,
      deltaType: 'moderateIncrease',
    },
    {
      title: 'Fresh Disbursal',
      metric: freshLoanDisbursal,
      progress: 0,
      target: 0,
      deltaType: 'moderateIncrease',
    },
    {
      title: 'Reloan Disbursal',
      metric: reloanDisbursal,
      progress: 0,
      target: 0,
      deltaType: 'moderateIncrease',
    },
    {
      title: 'Collection',
      metric: totalcollectionMonth,
      progress: delta2,
      target: totalTarget || 0,
      deltaType: 'moderateIncrease',
    },
  ];
  return response;
};

//all collection Manager stats
const collectionManagerStats = async ({
  userId,
  year,
  month,
  day,
  clientId,
}: {
  userId: string;
  year: number;
  month: number;
  day: number;
  clientId: string;
}) => {
  //check if month if 0 or not
  //if zero then the user is asking for full year data month wise
  //if zero then return that particular month data

  let startDate: Date;
  let endDate: Date;
  // Monthly stats
  if (month !== 0) {
    startDate = startOfMonth(new Date(year, month - 1, 1));
    endDate = lastDayOfMonth(new Date(startDate));
    // Daily stats
  } else if (day != 0) {
    const today = new Date();
    startDate = startOfDay(today);
    endDate = endOfDay(today);
    // yearly
  } else {
    startDate = startOfYear(new Date(year, 1, 1));
    endDate = lastDayOfYear(new Date(startDate));
  }

  // BATCH PROCESSING UNTIL FUNCTIONS START
  const BATCH_SIZE = 1000; // You can adjust this based on performance

  const userDetails = await userModel.getUser({ userId, clientId });

  const allReportess = await userReporteeModel.getUserReportees({
    userId,
    clientId,
  });

  const allTeleCallers = await userModel.getAllUsersByRole({
    userRole: 'Tele_Caller',
    branch: userDetails?.branch || '',
    clientId,
  });

  allTeleCallers.map((teleCaller: any) => {
    allReportess.push({
      id: teleCaller.user_id,
      user_reportee_id: teleCaller.user_id,
      user_id: userId,
      client_id: clientId,
    });
  });

  //collection for cases to be repaid in this month
  const collections = await reportsModelAdmin.getCollectionsForRepay({
    startDate,
    endDate,
    clientId,
  });

  //calculate total collection
  const totalCollectedAmount = collections.reduce(
    (accumulator: any, collection: any) => {
      return accumulator + collection.collected_amount;
    },
    0,
  );

  //find all loans with repay date in the given time span
  const repayLoans = await reportsModelAdmin.getAllRepayLoan({
    startDate,
    endDate,
    clientId,
  });

  //Process in batch function start

  async function calculateRepaymentForLoan(
    loan: Prisma.PromiseReturnType<typeof reportsModelAdmin.getAllRepayLoan>[0],
  ) {
    const loanApproval = await approvalModel.getApproval({
      leadId: loan.lead_id,
      startDate,
      endDate,
      clientId,
    });
    const interestAmount =
      (loanApproval?.loan_amt_approved || 0) *
      (loanApproval?.tenure || 0) *
      0.01 *
      (loanApproval?.roi || 0);

    return (loanApproval?.loan_amt_approved || 0) + interestAmount;
  }

  const targetTotal = await processInBatch(
    repayLoans,
    calculateRepaymentForLoan,
    BATCH_SIZE,
  );

  const target = targetTotal.reduce((acc, amount) => acc + amount, 0);
  let delta = 0;
  if (target) {
    delta = Math.floor((totalCollectedAmount / target) * 100);
  }

  const assignedLeads = await reportsModel.getLeadByCollectionUserIdCount({
    userId,
    reporteeUserIds: allReportess,
    status: lead_status.Disbursed,
    startDate,
    endDate,
    clientId,
  });
  const closedLeads = await reportsModel.getLeadByCollectionUserIdCount({
    userId,
    reporteeUserIds: allReportess,
    status: lead_status.Closed,
    startDate,
    endDate,
    clientId,
  });
  let delta2 = 0;
  if (closedLeads) {
    delta2 = Math.floor((closedLeads / assignedLeads) * 100);
  }

  const response = [
    {
      title: 'Collection',
      metric: totalCollectedAmount,
      progress: delta,
      target,
      deltaType: 'moderateIncrease',
    },
    {
      title: 'Collection Leads',
      metric: closedLeads,
      progress: delta2,
      target: assignedLeads,
      deltaType: 'moderateIncrease',
    },
  ];
  return response;
};

//Telecaller stats
const teleCallerStats = async ({
  userId,
  year,
  month,
  day,
  clientId,
}: {
  userId: string;
  year: number;
  month: number;
  day: number;
  clientId: string;
}) => {
  //check if month if 0 or not
  //if zero then the user is asking for full year data month wise
  //if zero then return that particular month data
  const userDetails = await userModel.getUser({ userId, clientId });

  const BATCH_SIZE = 1000;

  let startDate: Date;
  let endDate: Date;
  // monthly stats
  if (month !== 0) {
    startDate = startOfMonth(new Date(year, month - 1, 1));
    endDate = lastDayOfMonth(new Date(startDate));

    // daily stats
  } else if (day != 0) {
    const today = new Date();
    startDate = startOfDay(today);
    endDate = endOfDay(today);
  } else {
    startDate = startOfYear(new Date(year, 1, 1));
    endDate = lastDayOfYear(new Date(startDate));
  }

  async function calculateRepaymentForLoan(
    loan: Prisma.PromiseReturnType<
      typeof reportsModel.getClosedLoanCollectionByUser
    >[0],
  ) {
    const loanApproval = await approvalModel.getApproval({
      leadId: loan.lead_id,
      startDate,
      endDate,
      clientId,
    });
    const interestAmount =
      (loanApproval?.loan_amt_approved || 0) *
      (loanApproval?.tenure || 0) *
      0.01 *
      (loanApproval?.roi || 0);

    return (loanApproval?.loan_amt_approved || 0) + interestAmount;
  }

  const collections = await reportsModel.getCollectionsReport({
    userId,
    startDate,
    endDate,
    clientId,
  });
  const totalCollectionMonth = collections.reduce(
    (accumulator: any, collection: any) => {
      return accumulator + collection.collected_amount;
    },
    0,
  );
  const repayLoans = await reportsModel.getClosedLoanCollectionByUser({
    userId,
    startDate,
    endDate,
    clientId,
  });

  // Use batch processing for repayment calculation
  const collectionTargets = await processInBatch(
    repayLoans,
    calculateRepaymentForLoan,
    BATCH_SIZE,
  );

  const totalRepayAmount = collectionTargets.reduce(
    (accumulator, amount) => accumulator + amount,
    0,
  );

  let delta = 0;
  if (totalRepayAmount) {
    delta = Math.floor((totalCollectionMonth / totalRepayAmount) * 100);
  }

  const leadAssigned = await leadsModel.getLeadByCollectionUserIdCount({
    userId,
    startDate,
    endDate,
    clientId,
  });
  const closedLeads = await leadsModel.getLeadByCollectionUserIdCountClosed({
    userId,
    startDate,
    endDate,
    clientId,
  });
  let delta2 = 0;
  if (closedLeads) {
    delta2 = Math.floor((closedLeads / leadAssigned) * 100);
  }

  let response = [
    {
      title: 'Collection',
      metric: totalCollectionMonth,
      progress: delta,
      target: totalRepayAmount,
      deltaType: 'moderateIncrease',
    },
    {
      title: 'Collection Leads',
      metric: closedLeads,
      progress: delta2,
      target: leadAssigned,
      deltaType: 'moderateIncrease',
    },
  ];
  if (userDetails?.role === roles.Collection_Executive) {
    return response;
  } else if (userDetails?.role === roles.Tele_Caller) {
    let newObj;
    const leadsWorkedOn: any = await leadsModel.leadAssignedCountByUserId({
      userId,
      startDate,
      endDate,
      clientId,
    });
    const leadAssigned = await leadsModel.getLeadCountByUserId({
      userId,
      startDate,
      endDate,
      clientId,
    });
    const docsReceived = await leadsModel.getLeadsCountByStatus({
      userId,
      startDate,
      endDate,
      clientId,
      status: lead_status.Documents_Received,
    });
    const interested = await leadsModel.getLeadsCountByStatus({
      userId,
      startDate,
      endDate,
      clientId,
      status: lead_status.Interested,
    });

    const totalWorkedOn = parseInt(leadsWorkedOn[0].count, 10);
    let delta3 = 0;
    if (leadsWorkedOn) {
      delta3 = Math.floor((totalWorkedOn / leadAssigned) * 100);
    }
    let docsDelta = 0;
    if (docsReceived) {
      docsDelta = Math.floor((docsReceived / leadAssigned) * 100);
    }
    let interestedDelta = 0;
    if (interested) {
      docsDelta = Math.floor((interested / leadAssigned) * 100);
    }
    newObj = [
      {
        title: 'Leads',
        metric: totalWorkedOn,
        progress: delta3,
        target: leadAssigned,
        deltaType: 'moderateIncrease',
      },
      {
        title: 'Documents Received',
        metric: docsReceived,
        progress: docsReceived,
        target: leadAssigned,
        deltaType: 'moderateIncrease',
      },
      {
        title: 'Interested leads',
        metric: interested,
        progress: interestedDelta,
        target: leadAssigned,
        deltaType: 'moderateIncrease',
      },
    ];
    newObj = newObj.concat(response);
    return newObj;
  }
};

// daily stats of collection manager
const collectionManagerDailyTrack = async ({
  month,
  year,
  userId,
  clientId,
}: {
  month: number;
  year: number;
  userId: string;
  clientId: string;
}) => {
  // initialize first and last date of month
  const firstDateOfMonth = startOfMonth(new Date(year, month - 1, 1));
  const lastDateOfMonth = lastDayOfMonth(new Date(firstDateOfMonth));
  //get all the days of a month array
  const allDaysOfMonth = eachDayOfInterval({
    start: firstDateOfMonth,
    end: lastDateOfMonth,
  });

  // get all collection users
  const collectionUsers = await userReporteeModel.getUserReportees({
    userId,
    clientId,
  });

  const userDetails = await userModel.getUser({ userId, clientId });

  // get all tele callers since they do collection as well
  const allTeleCallers = await userModel.getAllUsersByRole({
    userRole: 'Tele_Caller',
    branch: userDetails?.branch || '',
    clientId,
  });

  allTeleCallers.map((teleCaller: any) => {
    collectionUsers.push({
      id: teleCaller.user_id,
      user_reportee_id: teleCaller.user_id,
      user_id: userId,
      client_id: clientId,
    });
  });

  const response = allDaysOfMonth.map(async (day) => {
    // find all due loans on that date
    const loanCount = await reportsModel.getLoanCountByRepayDate({
      reportees: collectionUsers,
      startDate: startOfDay(day),
      endDate: endOfDay(day),
      clientId,
    });

    // find all loans with repay date on the given day
    const loans = await reportsModel.getLoanByRepayDateAndReportees({
      reportees: collectionUsers,
      startDate: startOfDay(day),
      endDate: endOfDay(day),
      clientId,
    });

    // get collections on date
    const collections = await reportsModelAdmin.getCollectionsForLoans({
      startDate: startOfDay(day),
      endDate: endOfDay(day),
      clientId,
    });

    const partPaymentCases = collections.filter(
      (collection: any) => collection.leads.status === 'Part_Payment',
    );
    const partPayemntCasesSet = new Set(
      partPaymentCases.map((c: any) => c.leads.lead_id),
    );

    const collectedCases = new Set(
      collections.map((collection: any) => collection.leads.lead_id),
    );

    // get total loan amount of the cases to collect on the day
    const totalLoanAmount = loans.reduce((sum: any, loan: any) => {
      return sum + (loan.leads?.approval?.loan_amt_approved || 0);
    }, 0);

    // CURRENTLY ON TOTAL AMOUNT
    const totalRepayAmount = loans.reduce((sum: any, loan: any) => {
      const interest =
        (loan.leads?.approval?.loan_amt_approved || 0) *
        (loan.leads?.approval?.roi || 0) *
        (loan.leads?.approval?.tenure || 0) *
        0.01;
      return sum + ((loan.leads?.approval?.loan_amt_approved || 0) + interest);
    }, 0);

    const totalCollection = collections.reduce((sum: any, collection: any) => {
      return sum + collection.collected_amount;
    }, 0);

    const totalPartPaymentCollection = partPaymentCases.reduce(
      (sum: any, partPayment: any) => {
        return sum + partPayment.collected_amount;
      },
      0,
    );

    return {
      date: format(day, 'dd-MM-yyyy'),
      dueCases: loanCount,
      loanAmount: totalLoanAmount,
      repayAmount: totalRepayAmount,
      collected: totalCollection,
      collectedCases: collectedCases.size,
      collectionPending:
        totalRepayAmount - totalCollection < 0
          ? 0
          : totalRepayAmount - totalCollection,
      partPaymentCases: partPayemntCasesSet.size,
      partPayment: totalPartPaymentCollection,
    };
  });
  return Promise.all(response);
};

// get all collections of a user
const getCollectionByUsers = async ({
  month,
  year,
  clientId,
  userId,
}: {
  month: number;
  year: number;
  clientId: string;
  userId: string;
}) => {
  let startDate: Date;
  let endDate: Date;
  //check if month if 0 or not
  //if zero then the user is asking for full year data month wise
  //if zero then return that particular month data
  if (month != 0) {
    startDate = new Date(year, month - 1, 1);
    endDate = lastDayOfMonth(new Date(startDate));
  } else {
    startDate = new Date(year, 0, 1);
    endDate = lastDayOfYear(new Date(startDate));
  }
  const BATCH_SIZE = 1000;
  // get all collection users
  const collectionUsers = await userReporteeModel.getUserReportees({
    userId,
    clientId,
  });

  const userDetails = await userModel.getUser({ userId, clientId });

  // get all tele callers since they do collection as well
  const allTeleCallers = await userModel.getAllUsersByRole({
    userRole: 'Tele_Caller',
    branch: userDetails?.branch || '',
    clientId,
  });

  allTeleCallers.map((teleCaller: any) => {
    collectionUsers.push({
      id: teleCaller.user_id,
      user_reportee_id: teleCaller.user_id,
      user_id: userId,
      client_id: clientId,
    });
  });

  async function calculateRepaymentForLoan(
    loan: Prisma.PromiseReturnType<
      typeof reportsModel.getAllLoanCollectedByUserId
    >[0],
  ) {
    const loanApproval = await approvalModel.getApproval({
      leadId: loan.lead_id,
      startDate,
      endDate,
      clientId,
    });
    const interestAmount =
      (loanApproval?.loan_amt_approved || 0) *
      (loanApproval?.tenure || 0) *
      0.01 *
      (loanApproval?.roi || 0);

    return (loanApproval?.loan_amt_approved || 0) + interestAmount;
  }

  // map all collection users and find their collection amount and target
  const response = collectionUsers.map(async (collectionUser: any) => {
    const collectionUserDetails = await userModel.getUser({
      userId: collectionUser.user_reportee_id,
      clientId,
    });

    // get all collections made by the collectionUser
    const collections = await reportsModel.getCollectionByReportee({
      userId: collectionUserDetails?.user_id || '',
      userReportees: [],
      clientId,
      startDate,
      endDate,
    });

    const totalCollectionAmount = collections.reduce(
      (acc: any, collection: any) => {
        return acc + collection.collected_amount;
      },
      0,
    );

    //find all loans with repay date in the given time span
    const repayLoans = await reportsModel.getAllLoanCollectedByUserId({
      userReportees: [],
      userId: collectionUserDetails?.user_id || '',
      startDate,
      endDate,
      clientId,
    });

    // Use batch processing for repayment calculation
    const collectionTargets = await processInBatch(
      repayLoans,
      calculateRepaymentForLoan,
      BATCH_SIZE,
    );

    const totalRepayAmount = collectionTargets.reduce(
      (accumulator, amount) => accumulator + amount,
      0,
    );

    return {
      name: collectionUserDetails?.name,
      ['Collection Amount']: Math.round(totalCollectionAmount * 100) / 100,
      ['Collection Target']: Math.round(totalRepayAmount * 100) / 100,
    };
  });
  return Promise.all(response);
};

// TODO: FIX THIS PERFORMANCE STATS
const teleCallerPerformanceDaily = async ({
  userId,
  year,
  month,
  clientId,
}: {
  userId: string;
  year: number;
  month: number;
  clientId: string;
}) => {
  const firstDateOfMonth = startOfMonth(new Date(year, month - 1, 1));
  const lastDateOfMonth = lastDayOfMonth(new Date(firstDateOfMonth));

  //get all the days of a month array
  const allDaysOfMonth = eachDayOfInterval({
    start: firstDateOfMonth,
    end: lastDateOfMonth,
  });

  const response = allDaysOfMonth.map(async (date) => {
    const docsReceived = await leadsModel.getLeadsCountByStatus({
      userId,
      startDate: startOfDay(date),
      endDate: endOfDay(date),
      clientId,
      status: lead_status.Documents_Received,
    });
    const interested = await leadsModel.getLeadsCountByStatus({
      userId,
      startDate: startOfDay(date),
      endDate: endOfDay(date),
      clientId,
      status: lead_status.Interested,
    });
    return {
      date: format(date, 'dd-MM-yyyy'),
      ['Documents Received']: docsReceived,
      ['Interested']: interested,
    };
  });

  return Promise.all(response);
};

//performance history monthly
const teleCallerPerformanceMonthly = async ({
  userId,
  year,
  clientId,
}: {
  userId: string;
  year: number;
  clientId: string;
}) => {
  var month: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const response = month.map(async (month: number) => {
    const firstDateOfMonth = startOfMonth(new Date(year, month - 1, 1));
    const lastDateOfMonth = lastDayOfMonth(new Date(firstDateOfMonth));

    const docsReceived = await leadsModel.getLeadsCountByStatus({
      userId,
      startDate: firstDateOfMonth,
      endDate: lastDateOfMonth,
      clientId,
      status: lead_status.Documents_Received,
    });
    const interested = await leadsModel.getLeadsCountByStatus({
      userId,
      startDate: firstDateOfMonth,
      endDate: lastDateOfMonth,
      clientId,
      status: lead_status.Interested,
    });
    return {
      date: `${format(firstDateOfMonth, 'MMM')}`,
      ['Documents Received']: docsReceived,
      ['Interested']: interested,
    };
  });
  return Promise.all(response);
};

// credit manager reportee daily stats
const creditManagerReporteePerformanceDaily = async ({
  userId,
  year,
  month,
  clientId,
}: {
  userId: string;
  year: number;
  month: number;
  clientId: string;
}) => {
  //check if month if 0 or not
  //if zero then the user is asking for full year data month wise
  //if zero then return that particular month data

  const firstDateOfMonth = startOfMonth(new Date(year, month - 1, 1));
  const lastDateOfMonth = lastDayOfMonth(new Date(firstDateOfMonth));

  //get all the days of a month array
  const allDaysOfMonth = eachDayOfInterval({
    start: firstDateOfMonth,
    end: lastDateOfMonth,
  });

  const response = allDaysOfMonth.map(async (day) => {
    const dailyDisbursal = await reportsModel.getDisbursedLoansByUserId({
      userId,
      clientId,
      startDate: startOfDay(day),
      endDate: endOfDay(day),
    });
    const totalDisbursalDay = dailyDisbursal.reduce(
      (acc: any, curr: any) =>
        acc + (curr.leads.approval?.loan_amt_approved || 0),
      0,
    );
    return {
      day: format(day, 'dd-MM-yyyy'),
      ['Disbursal']: totalDisbursalDay,
    };
  });

  return Promise.all(response);
};

// credit manager reportee monthly stats
const creditManagerReporteePerformanceMonthly = async ({
  year,
  clientId,
  userId,
}: {
  year: number;
  clientId: string;
  userId: string;
}) => {
  var month: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const response = month.map(async (month: number) => {
    const firstDateOfMonth = startOfMonth(new Date(year, month - 1, 1));
    const lastDateOfMonth = lastDayOfMonth(new Date(firstDateOfMonth));

    const dailyDisbursal = await reportsModel.getDisbursedLoansByUserId({
      userId,
      clientId,
      startDate: firstDateOfMonth,
      endDate: lastDateOfMonth,
    });
    const totalDisbursalDay = dailyDisbursal.reduce(
      (acc: any, curr: any) =>
        acc + (curr.leads.approval?.loan_amt_approved || 0),
      0,
    );
    return {
      day: format(firstDateOfMonth, 'MMM'),
      ['Disbursal']: totalDisbursalDay,
    };
  });
  return Promise.all(response);
};

const getCibilData = async ({
  limit,
  offset,
  startDate,
  endDate,
  searchparam,
  clientId,
}: {
  limit: number;
  offset: number;
  startDate?: Date;
  endDate?: Date;
  searchparam: string;
  clientId: string;
}) => {
  const disbursedLoans = await loanModel.getAllDisbursedLoan({
    limit,
    offset,
    startDate,
    endDate,
    searchparam,
    clientId,
  });

  const disbursedLoansCount = await loanModel.getAllDisbursedLoanCount({
    startDate,
    endDate,
    searchparam,
    clientId,
  });

  if (disbursedLoans.length === 0) {
    return null;
  }

  function getCollectionStatus(leadStatus: string) {
    if (leadStatus === lead_status.Disbursed) {
      return 'Pending';
    } else if (leadStatus === lead_status.Part_Payment) {
      return 'Partially Paid';
    } else if (leadStatus === lead_status.Closed) {
      return 'Closed';
    }
  }

  const cibilData = disbursedLoans.map(async (loan: any) => {
    const customerDetails = await customerModel.getCustomerById({
      customer_id: loan.customer_id,
      clientId,
    });

    let address, state, pincode, city;
    const customerAddress = await addressModel.getAddressByCustomerId({
      customerId: loan.customer_id,
      clientId,
    });

    const approvalData = await approvalModel.getApprovalByLeadId({
      leadId: loan.lead_id,
      clientId: loan.client_id,
    });

    const leadDetails = await leadsModel.getLeadById({
      leadId: loan?.lead_id,
      clientId,
    });

    const collectionsOnLead = await collectionModel.getCollections({
      leadId: loan?.lead_id || '',
      clientId,
    });

    const closureDate =
      collectionsOnLead.length !== 0 && leadDetails?.status === 'Closed'
        ? format(
            collectionsOnLead.at(0)?.collected_date || new Date(),
            'dd-MM-yyyy',
          )
        : '';

    const daysPastDue = differenceInCalendarDays(
      new Date(),
      approvalData?.repay_date || new Date(),
    );

    if (customerAddress?.length === 0) {
      address = '';
      city = '';
      state = '';
      pincode = '';
    } else {
      address = customerAddress[0]?.address;
      city = customerAddress[0]?.city;
      state = customerAddress[0]?.state;
      pincode = customerAddress[0]?.pincode;
    }

    const principal = approvalData?.loan_amt_approved || 0;
    const roi = approvalData?.roi || 0;
    const tenure = approvalData?.tenure || 0;
    const repayDate = approvalData?.repay_date || new Date();

    const clientDetails = await clientModel.getClient({ clientId });

    const collections = await collectionModel.getCollections({
      leadId: loan?.lead_id || '',
      clientId,
    });

    const penaltyRoi = clientDetails?.client_penalty_roi || 0.5; // Corrected penalty rate of interest
    const currentDate =
      collections.at(0)?.status === 'Closed'
        ? parse(
            format(
              collections.at(0)?.collected_date || new Date(),
              'dd-MM-yyyy',
            ),
            'dd-MM-yyyy',
            new Date(),
          )
        : new Date();

    const { currentRepayAmount } = getCurrentRepayAmount({
      amtApproved: principal,
      roi,
      tenure,
      penaltyRoi,
      currentDate,
      disbursalDate: loan?.disbursal_date || new Date(),
      principal,
      repaymentDate: repayDate,
      collections,
    });

    return {
      id: loan?.lead_id || '',
      name: customerDetails?.name || '',
      dob: customerDetails?.dob || new Date(),
      gender: customerDetails?.gender || '',
      pan: customerDetails?.pancard || '',
      aadhar: customerDetails?.aadhar_no || '',
      mobile: customerDetails?.mobile || '',
      email: customerDetails?.email || '',
      address,
      city,
      state,
      pincode,
      loanNo: loan?.loan_no || '',
      amount: approvalData?.loan_amt_approved || 0,
      disbursalDate: loan?.disbursal_date || new Date(),
      repaymentDate: approvalData?.repay_date || new Date(),
      collectionStatus: getCollectionStatus(leadDetails?.status || '') || '',
      closureDate: closureDate,
      currentBalance: approvalData?.loan_amt_approved || 0,
      amountOverdue: currentRepayAmount,
      overDueDays: daysPastDue,
    };
  });

  return {
    cibilData: await Promise.all(cibilData),
    count: disbursedLoansCount,
  };
};

// const BATCH_SIZE = 500;

// const getLeadsDetails = async ({
//   clientId,
//   startDate,
//   endDate,
// }: {
//   clientId: string;
//   startDate?: Date;
//   endDate?: Date;
// }) => {
//   let allLeads: any[] = [];
//   let skip = 0;
//   let hasMoreData = true;

//   while (hasMoreData) {
//     // Fetch leads in batches
//     const leads = await prisma.leads.findMany({
//       where: {
//         client_id: clientId,
//         created_at: {
//           gte: startDate,
//           lte: endDate,
//         },
//       },
//       orderBy: {
//         updated_at: 'desc',
//       },
//       include: {
//         customers: true,
//       },
//       take: BATCH_SIZE,
//       skip: skip,
//     });

//     if (leads.length === 0) break;

//     // Get all customer IDs from the batch
//     const customerIds = leads.map((lead) => lead.customer_id);

//     // Fetch related data in parallel, but in batches
//     const [panKycData, facematchData, aadharKycData, approvalsData, callHistoryData, loansData] = await Promise.all([
//       prisma.pan_kyc.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, pan_number: true },
//       }),
//       prisma.facematch.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, face_id: true },
//       }),
//       prisma.aadharkyc.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, aadhar_Id: true },
//       }),
//       prisma.approval.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, approval_id: true, loan_amt_approved: true },
//       }),
//       prisma.call_history.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, call_history_id: true, remark: true },
//       }),
//       prisma.loan.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, disbursal_amount: true },
//       }),
//     ]);

//     // Create lookup maps for quick access
//     const panKycMap = Object.fromEntries(panKycData.map((item) => [item.customer_id, item]));
//     const facematchMap = Object.fromEntries(facematchData.map((item) => [item.customer_id, item]));
//     const aadharKycMap = Object.fromEntries(aadharKycData.map((item) => [item.customer_id, item]));
//     const approvalsMap = Object.fromEntries(approvalsData.map((item) => [item.customer_id, item]));
//     const callHistoryMap = Object.fromEntries(callHistoryData.map((item) => [item.customer_id, item]));
//     const loansMap = Object.fromEntries(loansData.map((item) => [item.customer_id, item]));

//     // Process leads data
//     const leadsData = leads.map((lead) => {
//       const customerId = lead.customer_id || '';

//       return {
//         customerId,
//         mobile: lead.customers?.mobile || '',
//         purpose: lead.purpose || '',
//         loanAmount: lead.loan_required || '',
//         monthlyIncome: lead.monthly_income || '',
//         salary: lead.salary_mode || '',
//         city: lead.city || '',
//         state: lead.state || '',
//         status: lead.status || '',
//         utm_source: lead.utm_source || '',
//         lead_source: lead.lead_source || '',
//         ppc_campaign: lead.ppc_Campaign || '',
//         gclid: lead.gclid || '',
//         clid: lead.clid || '',
//         third_party_id: lead.third_party || '',
//         ppc_source: lead.ppc_Source || '',
//         created_at: lead.created_at || '',
//         updated_at: lead.updated_at || '',
//         medium: lead.medium || '',
//         aadhar_Details: !!aadharKycMap[customerId],
//         pan_Details: !!panKycMap[customerId],
//         facematch_Details: !!facematchMap[customerId],
//         approvalAmount: approvalsMap[customerId]?.loan_amt_approved || 0,
//         remarks: callHistoryMap[customerId]?.remark || '',
//         disbursalAmount: loansMap[customerId]?.disbursal_amount || 0,
//         SalaryMode: lead.income_Received_In || '',
//       };
//     });

//     allLeads = [...allLeads, ...leadsData];
//     skip += BATCH_SIZE;
//     hasMoreData = leads.length === BATCH_SIZE;
//   }

//   // console.log(allLeads, 'leadsData');
//   return {
//     count: allLeads.length,
//     data: allLeads,
//   };
// };

// const getLeadsDetails = async ({
//   clientId,
//   startDate,
//   endDate,
//   batchSize = 10000,
// }: {
//   clientId: string;
//   startDate?: Date;
//   endDate?: Date;
//   batchSize?: number;
// }) => {
//   let allLeadsData: any[] = [];
//   let skip = 0;
//   let hasMore = true;

//   while (hasMore) {

//     const leads = await prisma.leads.findMany({
//       where: {
//         client_id: clientId,
//         created_at: { gte: startDate, lte: endDate },
//       },
//       orderBy: { updated_at: "desc" },
//       include: { customers: true },
//       take: batchSize,
//       skip,
//     });

//     if (leads.length === 0) {
//       hasMore = false;
//       break;
//     }

//     const customerIds = leads.map(lead => lead.customer_id);

//     const [panKycData, facematchData, aadharKycData, approvalsData, callHistoryData, loansData,bankdata] = await Promise.all([
//       prisma.pan_kyc.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, pan_number: true },
//       }),
//       prisma.facematch.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, face_id: true },
//       }),
//       prisma.aadharkyc.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, aadhar_Id: true },
//       }),
//       prisma.approval.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, approval_id: true, loan_amt_approved: true },
//       }),
//       prisma.call_history.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, call_history_id: true, remark: true },
//       }),
//       prisma.loan.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: { customer_id: true, disbursal_amount: true },
//       }),
//       prisma.bank_statement.findMany({
//         where: { customer_id: { in: customerIds } },
//         select: {customer_id:true}
//       })
//     ]);

//     const panKycMap = Object.fromEntries(panKycData.map(item => [item.customer_id, item]));
//     const facematchMap = Object.fromEntries(facematchData.map(item => [item.customer_id, item]));
//     const aadharKycMap = Object.fromEntries(aadharKycData.map(item => [item.customer_id, item]));
//     const approvalsMap = Object.fromEntries(approvalsData.map(item => [item.customer_id, item]));
//     const callHistoryMap = Object.fromEntries(callHistoryData.map(item => [item.customer_id, item]));
//     const loansMap = Object.fromEntries(loansData.map(item => [item.customer_id, item]));
//     const bankstatement = Object.fromEntries(bankdata.map(item => [item.customer_id,item]));

//     const leadsData = leads.map(lead => ({
//       leadId:lead.lead_id || '',
//       customerId: lead.customer_id || '',
//       mobile: lead.customers?.mobile || '',
//       purpose: lead.purpose || '',
//       loanAmount: lead.loan_required || '',
//       monthlyIncome: lead.monthly_income || '',
//       salary: lead.salary_mode || '',
//       city: lead.city || '',
//       state: lead.state || '',
//       status: lead.status || '',
//       utm_source: lead.utm_source || '',
//       lead_source: lead.lead_source || '',
//       ppc_campaign: lead.ppc_Campaign || '',
//       gclid: lead.gclid || '',
//       clid: lead.clid || '',
//       third_party_id: lead.third_party || '',
//       ppc_source: lead.ppc_Source || '',
//       created_at: lead.created_at || '',
//       updated_at: lead.updated_at || '',
//       medium: lead.medium || '',
//       aadhar_Details: !!aadharKycMap[lead.customer_id],
//       pan_Details: !!panKycMap[lead.customer_id],
//       facematch_Details: !!facematchMap[lead.customer_id],
//       bankData: !!bankstatement[lead.customer_id],
//       approvalAmount: approvalsMap[lead.customer_id]?.loan_amt_approved || 0,
//       remarks: callHistoryMap[lead.customer_id]?.remark || '',
//       disbursalAmount: loansMap[lead.customer_id]?.disbursal_amount || 0,
//       SalaryMode: lead.income_Received_In || '',
//       pincode:lead.pincode || '',
//       steps:lead.steps || '',
//     }));

//     allLeadsData.push(...leadsData);

//     skip += batchSize;
//   }

//   return { count: allLeadsData.length, data: allLeadsData };
// };

// const getLeadsDetails = async ({
//   clientId,
//   startDate,
//   endDate,
//   limit = 1000,
//   offset = 0,
// }: {
//   clientId: string;
//   startDate?: Date;
//   endDate?: Date;
//   limit?: number;
//   offset?: number;
// }) => {
//   try {
//     // First get the total count for pagination
//     const totalCount = await prisma.leads.count({
//       where: {
//         client_id: clientId,
//         created_at: {
//           gte: startDate,
//           lte: endDate,
//         },
//       },
//     });

//     // Fetch leads with conditional pagination - no limit when date range is provided
//     const queryOptions: any = {
//       where: {
//         client_id: clientId,
//         created_at: {
//           gte: startDate,
//           lte: endDate,
//         },
//       },
//       orderBy: {
//         updated_at: 'desc',
//       },
//       include: {
//         customers: {
//           select: {
//             customer_id: true,
//             mobile: true,
//           },
//         },
//       },
//     };

//     // Only apply pagination if no date range is provided
//     if (!startDate && !endDate) {
//       queryOptions.take = limit;
//       queryOptions.skip = offset;
//     }

//     const leads = await prisma.leads.findMany(queryOptions);

//     if (leads.length === 0) {
//       return {
//         count: 0,
//         data: [],
//         hasMore: false,
//         totalCount,
//       };
//     }

//     // Extract customer and lead IDs for targeted queries
//     const customerIds = leads.map(lead => lead.customer_id);
//     const leadIds = leads.map(lead => lead.lead_id);

//     // Fetch related data with targeted filters and proper error handling
//     const [
//       panKycData,
//       facematchData,
//       aadharKycData,
//       approvalsData,
//       callHistoryData,
//       loansData,
//       bankdata,
//       usersData,
//       autoDecisionData,
//       newDocSign,
//       mandate,
//       reference,
//     ] = await Promise.allSettled([
//       prisma.pan_kyc.findMany({
//         where: {
//           client_id: clientId,
//           customer_id: { in: customerIds },
//           status: 'active' // Only get active records
//         },
//         select: { customer_id: true, pan_number: true },
//       }),
//       prisma.facematch.findMany({
//         where: {
//           client_id: clientId,
//           customer_id: { in: customerIds },
//           status: 'APPROVED' // Only get successful matches
//         },
//         select: { customer_id: true, face_id: true },
//       }),
//       prisma.aadharkyc.findMany({
//         where: {
//           client_id: clientId,
//           customer_id: { in: customerIds },
//           status: 'active' // Only get active records
//         },
//         select: { customer_id: true, aadhar_Id: true },
//       }),
//       prisma.approval.findMany({
//         where: {
//           client_id: clientId,
//           lead_id: { in: leadIds }
//         },
//         select: {
//           customer_id: true,
//           lead_id: true,
//           approval_id: true,
//           loan_amt_approved: true,
//         },
//       }),
//       // Get latest call history for each customer separately
//       Promise.all(
//         customerIds.map(async (customerId) => {
//           const latestCall = await prisma.call_history.findFirst({
//             where: {
//               client_id: clientId,
//               customer_id: customerId
//             },
//             select: {
//               customer_id: true,
//               call_history_id: true,
//               remark: true,
//               called_by: true,
//             },
//             orderBy: { created_at: 'desc' },
//           });
//           return latestCall;
//         })
//       ).then(results => results.filter(Boolean)), // Remove null results
//       prisma.loan.findMany({
//         where: {
//           client_id: clientId,
//           lead_id: { in: leadIds }
//         },
//         select: { customer_id: true, lead_id:true,disbursal_amount: true },
//       }),
//       prisma.bank_statement.findMany({
//         where: {
//           client_id: clientId,
//           lead_id: { in: leadIds },
//           status: { in: ['COMPLETED', 'Completed'] },
//         },
//         select: { customer_id: true,lead_id:true, status: true },
//       }),
//       prisma.users.findMany({
//         where: { client_ids: { has: clientId } },
//         select: { user_id: true, name: true },
//       }),
//       prisma.auto_decision.findMany({
//         where: {
//           client_id: clientId,
//           lead_id: { in: leadIds }
//         },
//         select: { lead_id: true, cbs_risk_grade_v1: true },
//       }),
//       prisma.new_e_sign_docs.findMany({
//         where: {
//           client_id: clientId,
//           lead_id: { in: leadIds },
//           status: { in: ['complete'] }
//         },
//         select: { lead_id: true, customer_id: true, status: true },
//       }),
//       prisma.mandate.findMany({
//         where: {
//           customer_id: { in: customerIds },
//           status: { in: ['captured'] }
//         },
//         select: { customer_id: true },
//       }),
//       prisma.reference.findMany({
//         where: {
//           client_id: clientId,
//           customer_id: { in: customerIds }
//         },
//         select: { customer_id: true },
//       }),
//     ]);

//     // Safe data extraction with error handling
//     const extractData = (result: PromiseSettledResult<any>): any[] => {
//       return result.status === 'fulfilled' ? result.value : [];
//     };

//     // Map data for quick access with fallback to empty arrays
//     const panKycMap = new Map(
//       extractData(panKycData).map((item: any) => [item.customer_id, item])
//     );
//     const facematchMap = new Map(
//       extractData(facematchData).map((item: any) => [item.customer_id, item])
//     );
//     const aadharKycMap = new Map(
//       extractData(aadharKycData).map((item: any) => [item.customer_id, item])
//     );
//     const approvalsMap = new Map(
//       extractData(approvalsData).map((item: any) => [item.lead_id, item])
//     );
//     const callHistoryMap = new Map(
//       extractData(callHistoryData).map((item: any) => [item.customer_id, item])
//     );
//     const loansMap = new Map(
//       extractData(loansData).map((item: any) => [item.lead_id, item])
//     );
//     const bankStatusMap = new Map(
//       extractData(bankdata).map((item: any) => [
//         item.lead_id,
//         item.status === 'Completed',
//       ])
//     );
//     const usersMap = new Map(
//       extractData(usersData).map((item: any) => [item.user_id, item])
//     );
//     const autoDecisionMap = new Map(
//       extractData(autoDecisionData).map((item: any) => [item.lead_id, item])
//     );
//     const newDocSignMap = new Map(
//       extractData(newDocSign).map((item: any) => [item.lead_id, item])
//     );
//     const mandateMap = new Map(
//       extractData(mandate).map((item: any) => [item.customer_id, item])
//     );
//     const referenceMap = new Map(
//       extractData(reference).map((item: any) => [item.customer_id, item])
//     );

//     // Process leads data efficiently
//     const leadsData = leads.map((lead) => {
//       const panDetails = panKycMap.get(lead.customer_id);
//       const facematchDetails = facematchMap.get(lead.customer_id);
//       const aadharDetails = aadharKycMap.get(lead.customer_id);
//       const approvalDetails = approvalsMap.get(lead.lead_id);
//       const callHistoryDetails = callHistoryMap.get(lead.customer_id);
//       const loanDetails = loansMap.get(lead.customer_id);
//       const isBankStatementCompleted = bankStatusMap.get(lead.lead_id) || false;
//       const agentDetails = usersMap.get(callHistoryDetails?.called_by) || null;
//       const autoDecisionDetails = autoDecisionMap.get(lead.lead_id);

//       return {
//         customerId: lead.customer_id || '',
//         leadId: lead.lead_id || '',
//         mobile: (lead as any).customers?.mobile || '',
//         purpose: lead.purpose || '',
//         loanAmount: lead.loan_required || '',
//         monthlyIncome: lead.monthly_income || '',
//         salary: lead.salary_mode || '',
//         city: lead.city || '',
//         state: lead.state || '',
//         status: lead.status || '',
//         utm_source: lead.utm_source || '',
//         lead_source: lead.lead_source || '',
//         ppc_campaign: lead.ppc_Campaign || '',
//         gclid: lead.gclid || '',
//         clid: lead.clid || '',
//         third_party_id: lead.third_party || '',
//         ppc_source: lead.ppc_Source || '',
//         created_at: lead.created_at || '',
//         updated_at: lead.updated_at || '',
//         medium: lead.medium || '',
//        aadhar_Details: !!aadharDetails,
//         pan_Details: !!panDetails,
//         facematch_Details: !!facematchDetails,
//         bankstatement: isBankStatementCompleted,
//         approvalAmount: approvalDetails?.loan_amt_approved || 0,
//         remarks: callHistoryDetails?.remark || '',
//         disbursalAmount: loanDetails?.disbursal_amount || 0,
//         SalaryMode: lead.income_Received_In || '',
//         AgentName: agentDetails?.name || '',
//         cbs_risk_grade_v1: autoDecisionDetails?.cbs_risk_grade_v1 || null,
//         e_sign: newDocSignMap.has(lead.lead_id) ? 'Completed' : 'Pending',
//         emandate: mandateMap.has(lead.customer_id) ? 'Captured' : 'Pending',
//         reference: referenceMap.has(lead.customer_id),
//       };
//     });

//     return {
//       count: leads.length,
//       data: leadsData,
//       hasMore: offset + limit < totalCount,
//       totalCount,
//     };
//   } catch (error) {
//     console.error('Error in getLeadsDetails:', error);

//     // Handle specific Prisma errors
//     if (error instanceof Prisma.PrismaClientKnownRequestError) {
//       if (error.code === 'P2024') {
//         throw new Error('Database connection timeout. Please try with a smaller date range.');
//       }
//       if (error.code === 'P1008') {
//         throw new Error('Database query timeout. Please try with pagination or smaller date range.');
//       }
//     }

//     throw new Error('Failed to fetch leads details. Please try again with a smaller date range or contact support.');
//   }
// };


const getLeadsDetails = async ({
  clientId,
  startDate,
  endDate,
}: {
  clientId: string;
  startDate?: Date;
  endDate?: Date;
}) => {
  // Fetch all leads data based on date and client_id
  const leads = await prisma.leads.findMany({
    where: {
      client_id: clientId,
      created_at: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      updated_at: 'desc',
    },
    include: {
      customers: true,
    },
  });
  // Fetch all necessary data in batch
  const [
    panKycData,
    facematchData,
    aadharKycData,
    approvalsData,
    callHistoryData,
    loansData,
    bankdata,
    usersData,
    autoDecisionData,
    newDocSign,
    mandate,
    reference,
  ] = await Promise.all([
    prisma.pan_kyc.findMany({
      where: { client_id: clientId },
      select: { customer_id: true, pan_number: true },
    }),
    prisma.facematch.findMany({
      where: { client_id: clientId },
      select: { customer_id: true, face_id: true },
    }),
    prisma.aadharkyc.findMany({
      where: { client_id: clientId },
      select: { customer_id: true, aadhar_Id: true },
    }),
    prisma.approval.findMany({
      where: { client_id: clientId },
      select: {
        customer_id: true,
        lead_id: true,
        approval_id: true,
        loan_amt_approved: true,
      },
    }),
    prisma.call_history.findMany({
      where: { client_id: clientId },
      select: {
        customer_id: true,
        call_history_id: true,
        remark: true,
        called_by: true,
      },
    }),
    prisma.loan.findMany({
      where: { client_id: clientId },
      select: { customer_id: true, disbursal_amount: true },
    }),
    prisma.bank_statement.findMany({
      where: {
        client_id: clientId,
        status: { in: ['COMPLETED', 'Completed'] },
      },
      select: { customer_id: true, status: true },
    }),
    prisma.users.findMany({
      where: { client_ids: { has: clientId } },
      select: { user_id: true, name: true },
    }),
    prisma.auto_decision.findMany({
      where: { client_id: clientId },
      select: { lead_id: true, cbs_risk_grade_v1: true },
    }),
    prisma.new_e_sign_docs.findMany({
      where: { client_id: clientId, status: { in: ['complete'] } },
      select: { lead_id: true, customer_id: true, status: true },
    }),
    prisma.mandate.findMany({
      where: { status: { in: ['captured'] }},
      select: { customer_id: true },
    }),
    prisma.reference.findMany({
      where: { client_id: clientId },
      select: { customer_id: true },
    }),
  ]);

  // Map data for quick access
  const panKycMap = Object.fromEntries(
    panKycData.map((item) => [item.customer_id, item]),
  );
  const facematchMap = Object.fromEntries(
    facematchData.map((item) => [item.customer_id, item]),
  );
  const aadharKycMap = Object.fromEntries(
    aadharKycData.map((item) => [item.customer_id, item]),
  );
  const approvalsMap = Object.fromEntries(
    approvalsData.map((item) => [item.lead_id, item]),
  );
  const callHistoryMap = Object.fromEntries(
    callHistoryData.map((item) => [item.customer_id, item]),
  );
  const loansMap = Object.fromEntries(
    loansData.map((item) => [item.customer_id, item]),
  );
  const bankstatement = Object.fromEntries(
    bankdata.map((item) => [item.customer_id, item]),
  );
  const bankStatusMap = Object.fromEntries(
    bankdata.map((item) => [
      item.customer_id,
      item.status === 'COMPLETED' || item.status === 'Completed',
    ]),
  );
  const usersMap = Object.fromEntries(
    usersData.map((item) => [item.user_id, item]),
  );
  const autoDecisionMap = Object.fromEntries(
    autoDecisionData.map((item) => [item.lead_id, item]),
  );
  const newDocSignMap = Object.fromEntries(
    newDocSign.map((item) => [item.lead_id, item]),
  );

  const mandateMap = Object.fromEntries(
    mandate.map((item) => [item.customer_id, item]),
  );

  const referenceMap = Object.fromEntries(
    reference.map((item) => [item.customer_id, item]),
  );
  // Process leads data
  const leadsData = leads.map((lead) => {
    const panDetails = panKycMap[lead.customer_id];
    const facematchDetails = facematchMap[lead.customer_id];
    const aadharDetails = aadharKycMap[lead.customer_id];
    const approvalDetails = approvalsMap[lead.lead_id];
    const callHistoryDetails = callHistoryMap[lead.customer_id];
    const loanDetails = loansMap[lead.customer_id];
    const isBankStatementCompleted = bankStatusMap[lead.customer_id] || false;
    const agentDetails = usersMap[callHistoryDetails?.called_by] || null;
    const autoDecisionDetails = autoDecisionMap[lead.lead_id];
    return {
      customerId: lead.customer_id || '',
      leadId: lead.lead_id || '',
      mobile: lead.customers?.mobile || '',
      purpose: lead.purpose || '',
      loanAmount: lead.loan_required || '',
      monthlyIncome: lead.monthly_income || '',
      salary: lead.salary_mode || '',
      city: lead.city || '',
      state: lead.state || '',
      status: lead.status || '',
      utm_source: lead.utm_source || '',
      lead_source: lead.lead_source || '',
      ppc_campaign: lead.ppc_Campaign || '',
      gclid: lead.gclid || '',
      clid: lead.clid || '',
      third_party_id: lead.third_party || '',
      ppc_source: lead.ppc_Source || '',
      created_at: lead.created_at || '',
      updated_at: lead.updated_at || '',
      medium: lead.medium || '',
      aadhar_Details: !!aadharDetails,
      pan_Details: !!panDetails,
      facematch_Details: !!facematchDetails,
      bankstatement: isBankStatementCompleted,
      approvalAmount: approvalDetails?.loan_amt_approved || 0,
      remarks: callHistoryDetails?.remark || '',
      disbursalAmount: loanDetails?.disbursal_amount || 0,
      SalaryMode: lead.income_Received_In || '',
      AgentName: agentDetails?.name || '',
      cbs_risk_grade_v1: autoDecisionDetails?.cbs_risk_grade_v1 || null,
      e_sign: newDocSignMap[lead.lead_id] ? 'Completed' : 'Pending',
      emandate: !!mandateMap[lead.customer_id],
      reference: !!referenceMap[lead.customer_id],
    };
  });
  return {
    count: leads.length,
    data: leadsData,
  };
};

const getCollectionsReportSummary = async ({
  userId,
  startDate,
  endDate,
  clientId,
}: {
  userId: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  let allCollections: any;

  if (userDetails?.role === 'Admin') {
    allCollections = await reportsModelAdmin.getCombinedReportSummary({
      startDate,
      endDate,
      clientId,
    });
  }
  if (allCollections.length === 0) return null;
  return allCollections;
};

const getDisbursalReportSummary = async ({
  userId,
  startDate,
  endDate,
  clientId,
}: {
  userId: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  let allDisbursal: any;

  if (userDetails?.role === 'Admin') {
    allDisbursal = await reportsModelAdmin.getDisbursalReportSummary({
      startDate,
      endDate,
      clientId,
    });
  }
  if (allDisbursal.length === 0) return null;
  return allDisbursal;
};

const getLoanOverDueReportSummary = async ({
  userId,
  startDate,
  endDate,
  clientId,
}: {
  userId: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  let allOverDue: any;

  if (userDetails?.role === 'Admin') {
    allOverDue = await reportsModelAdmin.getLoanOverDueReportSummary({
      startDate,
      endDate,
      clientId,
    });
  }
  if (allOverDue.length === 0) return null;
  return allOverDue;
};

//get loan officer report
const getLoanOfficerReport = async ({
  userId,
  limit,
  offset,
  searchparam,
  startDate,
  endDate,
  clientId,
  reportFor,
}: {
  userId: string;
  limit: number;
  offset: number;
  searchparam?: string;
  startDate?: any;
  endDate?: any;
  clientId: string;
  reportFor: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });

  let allUsers: any[] = [];
  let allUsersCount: number = 0;

  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Accounts' ||
    userDetails?.role === 'Service' ||
    userDetails?.role === 'Credit_Manager'
  ) {
    allUsers = await userModel.getAllUsersByRoleWithLimit({
      limit,
      offset,
      searchparam,
      userRole: roles.Loan_Officer,
      clientId,
      select: {
        user_id: true,
        name: true,
      },
    });

    allUsersCount = await userModel.getAllUsersCountByRole({
      searchparam,
      userRole: roles.Loan_Officer,
      clientId,
    });
  }

  if (allUsers.length === 0) return null;

  // enrich each user with their call history counts
  const usersWithCounts = await Promise.all(
    allUsers.map(async (user: any) => {
      const counts = await callHistoryModel.getCallHistoryCountsByUser({
        userId: user.user_id,
        clientId,
        startDate,
        endDate,
        reportFor,
      });

      return {
        ...user,
        counts,
      };
    }),
  );

  const creditManagerReportData = {
    allUsers: usersWithCounts,
    allUsersCount,
  };

  return creditManagerReportData;
};

//get again no loan report
const getAgainNoLoanReport = async ({
  limit,
  offset,
  startDATE,
  endDATE,
  userId,
  clientId,
}: {
  limit: number;
  offset: number;
  startDATE: Date,
  endDATE: Date,
  userId: string;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });

  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Credit_Manager' ||
    userDetails?.role === 'Loan_Officer' || userDetails?.role === 'Service'
  ) {
    const againNoLoanData = await reportsModelAdmin.getAgainNoLoanReport({
      limit,
      offset,
      startDATE,
      endDATE,
      clientId,
    });

    const againNoLoanDataCount =
      await reportsModelAdmin.getAgainNoLoanReportCount({
        clientId,
      });

    const againNoLoanReportData = {
      againNoLoanData,
      againNoLoanDataCount,
    };

    return againNoLoanReportData;
  }
};

//get again no loan Download
const getDownloadAgainNoLoan = async ({
  clientId,
  startDATE,
  endDATE
}: {
  clientId: string;
  startDATE: Date
  endDATE: Date
}) => {
  const againNoLoanData = await reportsModelAdmin.getAgainNoLoanReport({
    clientId,
    startDATE,
    endDATE
  });

  return againNoLoanData;
};

export const reportsService = {
  getDisbursalReports,
  getCollectionsReport,
  creditManagerStats,
  collectionManagerStats,
  teleCallerStats,
  collectionManagerDailyTrack,
  getCollectionByUsers,
  teleCallerPerformanceDaily,
  teleCallerPerformanceMonthly,
  creditManagerReporteePerformanceDaily,
  creditManagerReporteePerformanceMonthly,
  getCibilData,
  getLeadsDetails,
  getCollectionsReportSummary,
  getDisbursalReportSummary,
  getLoanOverDueReportSummary,
  getLoanOfficerReport,
  getAgainNoLoanReport,
  getDownloadAgainNoLoan,
};
