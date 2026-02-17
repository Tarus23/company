import {
  Prisma,
  house_types,
  genders,
  lead_status,
  PrismaClient,
} from '@prisma/client';
import { differenceInCalendarDays, format, parse } from 'date-fns';
import { getCurrentRepayAmount, processInBatch } from '../../utils';
import { addressModel } from '../address/address.model';
import { approvalModel } from '../approval/approval.model';
import { customerModel } from '../customer/customer.model';
import { disbursalModel } from '../disbursal/disbursal.model';
import { employerModel } from '../employer/employer.model';
import { leadsModel } from '../leads/leads.model';
import { userModel } from '../user/user.model';
import { reportsDownloadModel } from './reports.download.model';
import { collectionModel } from '../collection/collection.model';
import { clientModel } from '../clients/clients.model';
import { referenceModel } from '../reference/reference.model';
import { callHistoryModel } from '../call-history/call-history.model';
import { disbursalService } from '../disbursal/disbursal.service';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { setTimeout } from 'timers/promises'; // For delay control

const prisma = new PrismaClient();

type ManagerStatusCounts = {
  credit_manager_name: string;
  Approved: number;
  Bank_Update: number;
  Rejected: number;
  Total_Case: number;
  Approval_Ratio: number;
  [key: string]: string | number; // Allow both string and number types
};

//get disbursal report
const getDownloadDisbursalReports = async ({
  userId,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  userId: string;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  const BATCH_SIZE = 100;

  let disbursalData = [];
  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Accounts' ||
    userDetails?.role === 'Service' ||
    userDetails?.role === 'Credit_Manager'
  ) {
    disbursalData = await reportsDownloadModel.getDisbursalsForDownload({
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  } else {
    disbursalData = await reportsDownloadModel.getDisbursalsByUserIdForDownload(
      {
        userId,
        searchparam,
        startDate,
        endDate,
        clientId,
      },
    );
  }

  async function processDisbursedData(
    disbursal: Prisma.PromiseReturnType<
      typeof reportsDownloadModel.getDisbursalsForDownload
    >[0],
  ) {
    const [approvalData, leadDetails] = await Promise.all([
      approvalModel.getApprovalByLeadId({
        leadId: disbursal.lead_id,
        clientId,
      }),
      leadsModel.getLeadById({ leadId: disbursal.lead_id, clientId }),
    ]);

    let [customerDetails, creditedByDetails, addressDetails]: [
      any,
      any,
      any[],
    ] = await Promise.all([
      customerModel.getCustomerById({
        customer_id: leadDetails?.customer_id || '',
        clientId,
      }),
      userModel.getUser({ userId: approvalData?.credited_by || '', clientId }),
      addressModel.getAddressByCustomerId({
        customerId: leadDetails?.customer_id || '',
        clientId,
      }),
    ]);

    if (addressDetails.length === 0) {
      addressDetails = [
        {
          address: 'No Address found',
          city: 'N/A',
          state: 'N/A',
          pincode: 'N/A',
          house_type: house_types?.Owned,
        },
      ];
    }

    return {
      ['Lead Id']: disbursal?.lead_id || '',
      ['Loan No']: disbursal.loan_no || '',
      ['Branch']: approvalData?.branch || '',
      ['Loan Type']: disbursal.loan_type,
      ['Name']: customerDetails?.name || '',
      ['Credit Manager']: creditedByDetails?.name || '',
      ['Gender']: customerDetails?.gender || genders.Male,
      ['DOB']: format(customerDetails?.dob || new Date(), 'dd-MM-yyyy'),
      ['Personal Email']: customerDetails?.email || '',
      ['Office Email']: approvalData?.official_email || '',
      ['Mobile']: customerDetails?.mobile || '',
      address: addressDetails[0]?.address,
      city: addressDetails[0]?.city,
      state: addressDetails[0]?.state,
      pincode: addressDetails[0]?.pincode,
      ['Address Category']: addressDetails[0]?.house_type || house_types?.Owned,
      ['Aadhar Number']: customerDetails?.aadhar_no || '',
      ['PanCard']: customerDetails?.pancard || '',
      ['Loan Amount']: approvalData?.loan_amt_approved || 0,
      ['Approval Date']: format(
        approvalData?.updated_at || new Date(),
        'dd-MM-yyyy',
      ),
      ['Repay Date']: format(
        approvalData?.repay_date || new Date(),
        'dd-MM-yyyy',
      ),
      ['Disbursal Amount']: disbursal.disbursal_amount || 0,
      ['Tenure']: approvalData?.tenure || 0,
      ['ROI']: approvalData?.roi || 0,
      ['Disbursal Date']: format(disbursal.disbursal_date, 'dd-MM-yyyy'),
      ['Account No']: disbursal.account_no || '',
      ['Account Type']: disbursal.account_type || '',
      ['IFSC']: disbursal.bank_ifsc || '',
      ['Bank']: disbursal.bank || '',
      ['Bank Branch']: disbursal.bank_branch || '',
      ['Disbursal ReferenceNo']: disbursal.disbursal_reference_no || '',
      ['Processing Fee']: approvalData?.processing_fee || 0,
      ['Monthly Income']: approvalData?.monthly_income || 0,
      ['Cibil']: approvalData?.cibil || 0,
      ['GST Fee']:
        (approvalData?.processing_fee || 0) * 0.01 * (approvalData?.gst || 0),
      ['utm Source']: leadDetails?.utm_source || '',
      status: leadDetails?.status || lead_status.Disbursed,
      ['created at']: disbursal.created_at || '',
      ['updated at']: disbursal.updated_at || '',
    };
  }

  const processedLoans = await processInBatch(
    disbursalData,
    processDisbursedData,
    BATCH_SIZE,
  );

  return processedLoans;
};

//get collection report
const getDownloadCollectionsReport = async ({
  userId,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  userId: string;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  const BATCH_SIZE = 100;

  let collections = [];
  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Accounts' ||
    userDetails?.role === 'Service'
  ) {
    collections = await reportsDownloadModel.getCollectionsForDownload({
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  } else {
    collections = await reportsDownloadModel.getCollectionsByUserIdForDownload({
      userId,
      searchparam,
      startDate,
      endDate,
      clientId,
    });
  }

  async function processCollectionData(
    collection: Prisma.PromiseReturnType<
      typeof reportsDownloadModel.getCollectionsForDownload
    >[0],
  ) {
    const disbursalData = await disbursalModel.getDisbursal({
      leadId: collection.lead_id,
      clientId,
    });

    const leadDetails = await leadsModel.getLeadById({
      leadId: disbursalData?.lead_id || '',
      clientId,
    });

    const [customerDetails, approvalData, employerData] = await Promise.all([
      customerModel.getCustomerById({
        customer_id: leadDetails?.customer_id || '',
        clientId,
      }),
      approvalModel.getApproval({
        leadId: disbursalData?.lead_id || '',
        clientId,
      }),
      employerModel.getEmployerLatest({
        customerId: collection.customer_id,
        clientId,
      }),
    ]);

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
    let employerName;
    if (employerData.length === 0) {
      employerName = '';
    } else {
      employerName = employerData[0].employer_name;
    }

    const collectedDate = collection.collected_date
      ? new Date(collection.collected_date.getTime() + 5.5 * 60 * 60 * 1000)
      : new Date();

    const formattedDate = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(collectedDate);

    return {
      ['Lead Id']: leadDetails?.lead_id || '',
      ['Loan No']: disbursalData?.loan_no || '',
      ['Name']: customerDetails?.name || '',
      ['Mobile']: customerDetails?.mobile || '',
      ['State']: leadDetails?.state || '',
      ['Loan Amount']: approvalData?.loan_amt_approved || 0,
      ['Processing Fee']: approvalData?.processing_fee || 0,
      ['Disbursal Date']: format(
        disbursalData?.disbursal_date || new Date(),
        'dd-MM-yyyy',
      ),
      ['Repay Date']: format(
        approvalData?.repay_date || new Date(),
        'dd-MM-yyyy',
      ),
      ['Collected Amount']: collection.collected_amount || 0,
      ['Penalty']: collection.penalty_amount || 0,
      ['Collected Mode']: collection.collected_mode,
      ['Collection Date']: formattedDate,
      ['Collection Time']: collection.collection_time || '',
      ['Reference No']: collection.reference_no || '',
      ['Total Collection']: totalCollectionAmount,
      ['Status']: leadDetails?.status || lead_status.Other,
      ['Remark']: collection.remark || '',
      ['Created At']: format(collection.created_at, 'dd-MM-yyyy  hh:mm:ss'),
      ['Employer Name']: employerName,
      ['Penalty Interest']: collection?.penal_paid,           
      ['Intrest Paid']: collection?.interest_paid,
      ['Principal Paid']: collection?.principal_paid,
      ['Post Principal']: collection?.post_principal,
      ['Previous Principal']: collection?.prev_principal,
    };
  }

  const totalCollections = await processInBatch(
    collections,
    processCollectionData,
    BATCH_SIZE,
  );

  return totalCollections;
};

const getDownloadCibilData = async ({
  startDate,
  endDate,
  searchparam,
  clientId,
}: {
  startDate?: Date;
  endDate?: Date;
  searchparam: string;
  clientId: string;
}) => {
  const BATCH_SIZE = 100;
  const disbursedLoans =
    await reportsDownloadModel.getAllDisbursedLoanForDownload({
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

  async function processLoans(
    loan: Prisma.PromiseReturnType<
      typeof reportsDownloadModel.getAllDisbursedLoanForDownload
    >[0],
  ) {
    let address, state, pincode, city;

    const [
      customerDetails,
      customerAddress,
      approvalData,
      leadDetails,
      collectionsOnLead,
    ] = await Promise.all([
      customerModel.getCustomerById({
        customer_id: loan.customer_id,
        clientId,
      }),
      addressModel.getAddressByCustomerId({
        customerId: loan.customer_id,
        clientId,
      }),
      approvalModel.getApprovalByLeadId({
        leadId: loan.lead_id,
        clientId: loan.client_id,
      }),
      leadsModel.getLeadById({
        leadId: loan?.lead_id,
        clientId,
      }),
      collectionModel.getCollections({
        leadId: loan?.lead_id || '',
        clientId,
      }),
    ]);

    const closureDate =
      collectionsOnLead.length !== 0 && leadDetails?.status === 'Closed'
        ? format(
            collectionsOnLead.at(0)?.collected_date || new Date(),
            'dd-MM-yyyy',
          )
        : '';

    const daysPastDue = differenceInCalendarDays(
      collectionsOnLead.length !== 0
        ? collectionsOnLead.at(0)?.collected_date || new Date()
        : new Date(),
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

    // Fetch client details and collections concurrently
    const [clientDetails, collections] = await Promise.all([
      clientModel.getClient({ clientId }),
      collectionModel.getCollections({
        leadId: loan?.lead_id || '',
        clientId,
      }),
    ]);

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
      ['Name']: customerDetails?.name || '',
      ['DOB']: format(customerDetails?.dob || new Date(), 'dd-MM-yyyy'),
      ['Gender']: customerDetails?.gender || '',
      ['PAN']: customerDetails?.pancard || '',
      ['Aadhar']: customerDetails?.aadhar_no || '',
      ['Mobile No.']: customerDetails?.mobile || '',
      ['Email']: customerDetails?.email || '',
      ['Address']: address,
      ['City']: city,
      ['State']: state,
      ['Pincode']: pincode,
      ['Loan No.']: loan?.loan_no || '',
      ['Loan Amount']: approvalData?.loan_amt_approved || 0,
      ['Disbursal Date']: format(
        loan?.disbursal_date || new Date(),
        'dd-MM-yyyy',
      ),
      ['Repay Date']: format(
        approvalData?.repay_date || new Date(),
        'dd-MM-yyyy',
      ),
      ['Collection Status']:
        getCollectionStatus(leadDetails?.status || '') || '',
      ['Closure Date']: closureDate,
      ['Current Balance']: approvalData?.loan_amt_approved || 0,
      ['Amount Overdue']: currentRepayAmount,
      ['Over Due days']: daysPastDue,
    };
  }

  const cibilData = await processInBatch(
    disbursedLoans,
    processLoans,
    BATCH_SIZE,
  );

  return await Promise.all(cibilData);
};

// const downloadAllPendingLoans = async ({
//   searchparam,
//   filterBy,
//   startDate,
//   endDate,
//   clientId,
//   assigneeId,
// }: {
//   searchparam?: string;
//   filterBy?: string;
//   startDate?: Date;
//   endDate?: Date;
//   clientId: string;
//   assigneeId?: string;
// }) => {
//   let allLoans;
//   const BATCH_SIZE = 100;

//   // * only Admin and Accounts can see all pending loans
//   allLoans = await reportsDownloadModel.getAllLoanPendingForDownload({
//     searchparam,
//     filterBy,
//     startDate,
//     endDate,
//     clientId,
//     assigneeId: assigneeId?.length ? assigneeId : undefined,
//   });

//   async function processLoan(
//     loan: Prisma.PromiseReturnType<
//       typeof reportsDownloadModel.getAllLoanPendingForDownload
//     >[0],
//   ) {
//     const loanApproval = await approvalModel.getApproval({
//       leadId: loan.lead_id,
//       clientId,
//     });
//     const disbursedBy = await userModel.getUser({
//       userId: loan.disbursed_by,
//       clientId,
//     });

//     let collectionUserName: string;

//     if (loanApproval?.leads.collection_user_id === null) {
//       collectionUserName = 'None';
//     } else {
//       const collectionUser = await userModel.getUser({
//         userId: loanApproval?.leads.collection_user_id || '',
//         clientId,
//       });
//       collectionUserName = collectionUser?.name || '';
//     }

//     const customerInfo = await customerModel.getCustomerById({
//       customer_id: loanApproval?.customer_id || '',
//       clientId,
//     });

//     // calculations for interest amount, repay amount, penalty interest
//     const clientDetails = await clientModel.getClient({ clientId });

//     // Calculations for interest amount, repay amount, penalty interest
//     const principal = loanApproval?.loan_amt_approved || 0;
//     const roi = loanApproval?.roi || 0;
//     const tenure = loanApproval?.tenure || 0;
//     const repayDate = loanApproval?.repay_date || new Date();
//     const collections = await collectionModel.getCollections({
//       leadId: loan.lead_id,
//       clientId,
//     });

//     const penaltyRoi = clientDetails?.client_penalty_roi || 0.5; // Corrected penalty rate of interest
//     const currentDate =
//       collections.at(0)?.status === 'Closed'
//         ? parse(
//             format(
//               collections.at(0)?.collected_date || new Date(),
//               'dd-MM-yyyy',
//             ),
//             'dd-MM-yyyy',
//             new Date(),
//           )
//         : new Date();
//     const { currentRepayAmount, penaltyInterest } = getCurrentRepayAmount({
//       principal,
//       roi,
//       tenure,
//       currentDate,
//       amtApproved: principal,
//       collections,
//       penaltyRoi,
//       disbursalDate: loan?.disbursal_date || new Date(),
//       repaymentDate: repayDate,
//     });

//     const daysPastDue = differenceInCalendarDays(
//       new Date(),
//       loanApproval?.repay_date || new Date(),
//     );

//     const repayAmount = principal + principal * roi * tenure * 0.01;

//     return {
//       ['Loan Id']: loan.loan_id,
//       ['Lead Id']: loan.lead_id,
//       ['Collection User']: collectionUserName || '',
//       ['Days Past Due']: daysPastDue,
//       ['Loan No.']: loan.loan_no || '',
//       ['Name']: customerInfo?.name || '',
//       ['Phone No.']: customerInfo?.mobile || '',
//       ['Email']: customerInfo?.email || '',
//       ['Loan Amount']: loanApproval?.loan_amt_approved || 0,
//       ['Tenure']: loanApproval?.tenure || 0,
//       ['ROI']: loanApproval?.roi || 0,
//       ['Repayment Amount']: Math.round(repayAmount * 100) / 100 || 0,
//       ['Current Repayment Amount']:
//         Math.round(currentRepayAmount * 100) / 100 || 0,
//       ['Repay Date']: format(
//         loanApproval?.repay_date || new Date(),
//         'dd-MM-yyyy',
//       ),
//       ['Penalty Interest']: Math.round(penaltyInterest * 100) / 100 || 0,
//       ['Status']:
//         loan?.status === 'Disbursed'
//           ? penaltyInterest > 0
//             ? 'Overdue'
//             : 'Due'
//           : loan?.status || 'Disbursed',
//       ['Credited By']: disbursedBy?.name || '',
//       ['Remarks']: loan.remarks || '',
//     };
//   }

//   const processedLoans = await processInBatch(
//     allLoans,
//     processLoan,
//     BATCH_SIZE,
//   );

//   return processedLoans;
// };

// const downloadAllPendingLoans = async ({
//   searchparam,
//   filterBy,
//   startDate,
//   endDate,
//   clientId,
//   assigneeId,
// }: {
//   searchparam?: string;
//   filterBy?: string;
//   startDate?: Date;
//   endDate?: Date;
//   clientId: string;
//   assigneeId?: string;
// }) => {
//   const BATCH_SIZE = 100;

//   const allLoans = await reportsDownloadModel.getAllLoanPendingForDownload({
//     searchparam,
//     filterBy,
//     startDate,
//     endDate,
//     clientId,
//     assigneeId: assigneeId?.length ? assigneeId : undefined,
//   });

//   if (!allLoans?.length) return [];

//   const processLoan = async (
//     loan: Prisma.PromiseReturnType<typeof reportsDownloadModel.getAllLoanPendingForDownload>[0]
//   ) => {
//     try {
//       const [
//         loanApproval,
//         disbursedBy,
//         leadDetails,
//         clientDetails,
//       ] = await Promise.all([
//         approvalModel.getApproval({ leadId: loan.lead_id, clientId }),
//         userModel.getUser({ userId: loan.disbursed_by, clientId }),
//         leadsModel.getLeadById({ leadId: loan.lead_id, clientId }),
//         clientModel.getClient({ clientId }),
//       ]);

//       const collectionUserId = loanApproval?.leads?.collection_user_id;
//       const collectionUser = collectionUserId
//         ? await userModel.getUser({ userId: collectionUserId, clientId })
//         : null;

//       const [
//         customerInfo,
//         referenceDetails,
//         selfie,
//         customerAddress,
//         collections,
//         breDetails,
//       ] = await Promise.all([
//         customerModel.getCustomerById({
//           customer_id: loanApproval?.customer_id ?? '',
//           clientId,
//         }),
//         referenceModel.getReferencesByCustomerId({
//           customerId: leadDetails?.customer_id ?? '',
//         }),
//         prisma.facematch.findMany({
//           where: { customer_id: loanApproval?.customer_id, status: 'APPROVED' },
//         }),
//         prisma.address.findMany({
//           where: { customer_id: loanApproval?.customer_id },
//         }),
//         collectionModel.getCollections({ leadId: loan.lead_id, clientId }),
//         prisma.auto_decision.findMany({
//           where: { lead_id: loan.lead_id },
//           select: {
//             cbs_monthly_affordability_v1: true,
//             cbs_risk_grade_v1: true,
//             is_risky_customer: true,
//             decision: true,
//             loan_amount: true,
//             bre_amt_to_give: true,
//             bre_mask_approve_bank: true,
//           },
//         }),
//       ]);

//       const principal = loanApproval?.loan_amt_approved ?? 0;
//       const roi = loanApproval?.roi ?? 0;
//       const tenure = loanApproval?.tenure ?? 0;
//       const repayDate = loanApproval?.repay_date ?? new Date();

//       const penaltyRoi = clientDetails?.client_penalty_roi ?? 0.5;

//       const collectionDate = collections.at(0)?.collected_date;
//       const isClosed = collections.at(0)?.status === 'Closed';
//       const currentDate = isClosed
//         ? parse(format(collectionDate ?? new Date(), 'dd-MM-yyyy'), 'dd-MM-yyyy', new Date())
//         : new Date();

//       const { currentRepayAmount, penaltyInterest } = getCurrentRepayAmount({
//         principal,
//         roi,
//         tenure,
//         currentDate,
//         amtApproved: principal,
//         collections,
//         penaltyRoi,
//         disbursalDate: loan.disbursal_date ?? new Date(),
//         repaymentDate: repayDate,
//       });

//       const daysPastDue = differenceInCalendarDays(new Date(), repayDate);
//       const repayAmount = principal + principal * roi * tenure * 0.01;
//       const bre = breDetails[0] || {};
//       const customerAddr = customerAddress ?? [];

//       return {
//         ['Loan Id']: loan.loan_id,
//         ['Lead Id']: loan.lead_id,
//         ['Collection User']: collectionUser?.name ?? 'None',
//         ['Days Past Due']: daysPastDue,
//         ['Loan No.']: loan.loan_no ?? '',
//         ['Name']: customerInfo?.name ?? '',
//         ['Phone No.']: customerInfo?.mobile ?? '',
//         ['Email']: customerInfo?.email ?? '',
//         ['Loan Amount']: principal,
//         ['Tenure']: tenure,
//         ['ROI']: roi,
//         ['Repayment Amount']: Math.round(repayAmount * 100) / 100,
//         ['Current Repayment Amount']: Math.round(currentRepayAmount * 100) / 100,
//         ['Repay Date']: format(repayDate, 'dd-MM-yyyy'),
//         ['Penalty Interest']: Math.round(penaltyInterest * 100) / 100,
//         ['Status']:
//           loan.status === 'Disbursed'
//             ? penaltyInterest > 0
//               ? 'Overdue'
//               : 'Due'
//             : loan.status ?? 'Disbursed',
//         ['Credited By']: disbursedBy?.name ?? '',
//         ['Remarks']: loan.remarks ?? '',
//         ['Reference Name 1']: referenceDetails?.[0]?.name ?? '',
//         ['Reference Mobile 1']: referenceDetails?.[0]?.mobile ?? '',
//         ['Reference Name 2']: referenceDetails?.[1]?.name ?? '',
//         ['Reference Mobile 2']: referenceDetails?.[1]?.mobile ?? '',
//         ['Company Name']: leadDetails?.Company_name ?? '',
//         ['Office Address']: leadDetails?.Office_Address ?? '',
//         ['State']: leadDetails?.state ?? '',
//         ['Selfie']: selfie?.[0]?.selfie_one ?? '',
//         ['Current Address']: customerAddr?.[0]?.address ?? '',
//         ['Pincode Curr']: customerAddr?.[0]?.pincode ?? '',
//         ['Pincode Per']: customerAddr?.[1]?.pincode ?? '',
//         ['Permanent Address']: customerAddr?.[1]?.address ?? '',
//         ['Customer Status']: leadDetails?.utm_source === 'reloan' ? 'reloan' : 'Fresh',
//         ['bre decision']: bre.decision ?? '',
//         ['bre loan amount']: bre.loan_amount ?? 0,
//         ['bre approve amount']: bre.bre_amt_to_give ?? 0,
//         ['bearue monthly affordability']: bre.cbs_monthly_affordability_v1 ?? 0,
//         ['bearue risk grade']: bre.cbs_risk_grade_v1 ?? 0,
//         ['bearue risky customer']: bre.is_risky_customer ?? 0,
//         ['bearue mask approve bank']: bre.bre_mask_approve_bank ?? 0,

//       };
//     } catch (err) {
//       console.error(`Error processing loan ID ${loan.loan_id}`, err);
//       return null;
//     }
//   };

//   const processed = await processInBatch(allLoans, processLoan, BATCH_SIZE);
//   return processed.filter(Boolean); // remove failed/null entries
// };

const downloadAllPendingLoans = async ({
  searchparam,
  filterBy,
  startDate,
  endDate,
  clientId,
  assigneeId,
}: {
  searchparam?: string;
  filterBy?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
  assigneeId?: string;
}) => {
  const BATCH_SIZE = 100;

  const allLoans = await reportsDownloadModel.getAllLoanPendingForDownload({
    searchparam,
    filterBy,
    startDate,
    endDate,
    clientId,
    assigneeId: assigneeId?.length ? assigneeId : undefined,
  });

  if (!allLoans?.length) return [];

  const processLoan = async (
    loan: Prisma.PromiseReturnType<
      typeof reportsDownloadModel.getAllLoanPendingForDownload
    >[0],
  ) => {
    try {
      const [loanApproval, disbursedBy, leadDetails, clientDetails] =
        await Promise.all([
          approvalModel.getApproval({ leadId: loan.lead_id, clientId }),
          userModel.getUser({ userId: loan.disbursed_by, clientId }),
          leadsModel.getLeadById({ leadId: loan.lead_id, clientId }),
          clientModel.getClient({ clientId }),
        ]);

      const collectionUserId = loanApproval?.leads?.collection_user_id;
      const collectionUser = collectionUserId
        ? await userModel.getUser({ userId: collectionUserId, clientId })
        : null;

      const [
        customerInfo,
        referenceDetails,
        selfie,
        customerAddress,
        collections,
        breDetails,
      ] = await Promise.all([
        customerModel.getCustomerById({
          customer_id: loanApproval?.customer_id ?? '',
          clientId,
        }),
        referenceModel.getReferencesByCustomerId({
          customerId: leadDetails?.customer_id ?? '',
        }),
        prisma.facematch.findMany({
          where: { customer_id: loanApproval?.customer_id, status: 'APPROVED' },
        }),
        prisma.address.findMany({
          where: { customer_id: loanApproval?.customer_id },
        }),
        collectionModel.getCollections({ leadId: loan.lead_id, clientId }),
        prisma.auto_decision.findMany({
          where: { lead_id: loan.lead_id },
          select: {
            cbs_monthly_affordability_v1: true,
            cbs_risk_grade_v1: true,
            is_risky_customer: true,
            decision: true,
            loan_amount: true,
            bre_amt_to_give: true,
            bre_mask_approve_bank: true,
          },
        }),
      ]);

      const principal = loanApproval?.loan_amt_approved ?? 0;
      const roi = loanApproval?.roi ?? 0;
      // const tenure = loanApproval?.tenure ?? 0;
      const repayDate = loanApproval?.repay_date ?? new Date();
      const tenure = differenceInCalendarDays(repayDate, loan.disbursal_date) || 0;

      const penaltyRoi = clientDetails?.client_penalty_roi ?? 0.5;

      const collectionDate = collections.at(0)?.collected_date;
      const isClosed = collections.at(0)?.status === 'Closed';
      const currentDate = isClosed
        ? parse(
            format(collectionDate ?? new Date(), 'dd-MM-yyyy'),
            'dd-MM-yyyy',
            new Date(),
          )
        : new Date();

      const { currentRepayAmount, penaltyInterest } = getCurrentRepayAmount({
        principal,
        roi,
        tenure,
        currentDate,
        amtApproved: principal,
        collections,
        penaltyRoi,
        disbursalDate: loan.disbursal_date ?? new Date(),
        repaymentDate: repayDate,
      });

      const daysPastDue = differenceInCalendarDays(new Date(), repayDate);
      const repayAmount = principal + principal * roi * tenure * 0.01;
      const bre = breDetails[0] || {};
      const customerAddr = customerAddress ?? [];

      return {
        ['Loan Id']: loan.loan_id,
        ['Lead Id']: loan.lead_id,
        ['Collection User']: collectionUser?.name ?? 'None',
        ['Days Past Due']: daysPastDue,
        ['Loan No.']: loan.loan_no ?? '',
        ['Name']: customerInfo?.name ?? '',
        ['Phone No.']: customerInfo?.mobile ?? '',
        ['Email']: customerInfo?.email ?? '',
        ['Loan Amount']: principal,
        ['Tenure']: tenure,
        ['ROI']: roi,
        ['Repayment Amount']: Math.round(repayAmount * 100) / 100,
        ['Current Repayment Amount']:
          Math.round(currentRepayAmount * 100) / 100,
        ['Repay Date']: format(repayDate, 'dd-MM-yyyy'),
        ['Penalty Interest']: Math.round(penaltyInterest * 100) / 100,
        ['Status']:
          loan.status === 'Disbursed'
            ? penaltyInterest > 0
              ? 'Overdue'
              : 'Due'
            : (loan.status ?? 'Disbursed'),
        ['Credited By']: disbursedBy?.name ?? '',
        ['Remarks']: loan.remarks ?? '',
        ['Reference Name 1']: referenceDetails?.[0]?.name ?? '',
        ['Reference Mobile 1']: referenceDetails?.[0]?.mobile ?? '',
        ['Reference Name 2']: referenceDetails?.[1]?.name ?? '',
        ['Reference Mobile 2']: referenceDetails?.[1]?.mobile ?? '',
        ['Company Name']: leadDetails?.Company_name ?? '',
        ['Office Address']: leadDetails?.Office_Address ?? '',
        ['State']: leadDetails?.state ?? '',
        ['Selfie']: selfie?.[0]?.selfie_one ?? '',
        ['Current Address']: customerAddr?.[0]?.address ?? '',
        ['Pincode Curr']: customerAddr?.[0]?.pincode ?? '',
        ['Pincode Per']: customerAddr?.[1]?.pincode ?? '',
        ['Permanent Address']: customerAddr?.[1]?.address ?? '',
        ['Customer Status']:
          leadDetails?.utm_source === 'reloan' ? 'reloan' : 'Fresh',
        ['bre decision']: bre.decision ?? '',
        ['bre loan amount']: bre.loan_amount ?? 0,
        ['bre approve amount']: bre.bre_amt_to_give ?? 0,
        ['bearue monthly affordability']: bre.cbs_monthly_affordability_v1 ?? 0,
        ['bearue risk grade']: bre.cbs_risk_grade_v1 ?? 0,
        ['bearue risky customer']: bre.is_risky_customer ?? 0,
        ['bearue mask approve bank']: bre.bre_mask_approve_bank ?? 0,
      };
    } catch (err) {
      console.error(`Error processing loan ID ${loan.loan_id}`, err);
      return null;
    }
  };

  const processed = await processInBatch(allLoans, processLoan, BATCH_SIZE);
  return processed.filter(Boolean); // remove failed/null entries
};

const getCreditManagerLeads = async (
  startDate: Date,
  endDate: Date,
): Promise<ManagerStatusCounts[]> => {
  try {
    // Fetch leads directly with aggregated data
    const leadsAggregation = await prisma.leads.groupBy({
      by: ['credit_manager_id', 'status'],
      where: {
        credit_manager_id: { not: null },
        updated_at: {
          gte: startDate,
          lte: endDate,
        },
      },
      _count: {
        status: true,
      },
    });

    if (leadsAggregation.length === 0) return []; // Return empty array if no leads found

    // Extract unique credit manager IDs, excluding null
    const creditManagerIds: string[] = Array.from(
      new Set(
        leadsAggregation
          .map((lead) => lead.credit_manager_id)
          .filter((id): id is string => id !== null), // Ensure type is string
      ),
    );

    // Fetch credit manager details in a single query
    const creditManagers = await prisma.users.findMany({
      where: {
        user_id: { in: creditManagerIds },
      },
      select: {
        user_id: true,
        name: true,
      },
    });

    // Create a map for credit manager names by their IDs
    const creditManagerMap: Record<string, string> = Object.fromEntries(
      creditManagers.map((manager) => [manager.user_id, manager.name]),
    );

    // Initialize result map
    const managerCountsMap: Record<string, ManagerStatusCounts> = {};

    // Aggregate statuses and map to manager names
    leadsAggregation.forEach((aggregation) => {
      const managerName = creditManagerMap[aggregation.credit_manager_id || ''];
      if (!managerName) return;

      // Initialize the manager's record if not already present
      if (!managerCountsMap[managerName]) {
        managerCountsMap[managerName] = {
          credit_manager_name: managerName,
          Approved: 0,
          Bank_Update: 0,
          Rejected: 0,
          Total_Case: 0,
          Approval_Ratio: 0,
        };
      }

      // Increment the count for the specific status
      const statusKey = aggregation.status as keyof ManagerStatusCounts; // Ensure statusKey is a valid key
      if (statusKey) {
        managerCountsMap[managerName][statusKey] =
          (Number(managerCountsMap[managerName][statusKey]) || 0) +
          aggregation._count.status;
      }
    });

    // Calculate Total_Case and Approval_Ratio
    Object.values(managerCountsMap).forEach((managerData) => {
      const { Approved, Bank_Update, Rejected } = managerData;

      // Total cases
      managerData.Total_Case = Approved + Bank_Update + Rejected;

      // Approval ratio
      managerData.Approval_Ratio =
        managerData.Total_Case > 0
          ? (Approved + Bank_Update) / managerData.Total_Case
          : 0;
    });

    // Convert result map to array
    return Object.values(managerCountsMap).map(
      ({
        Fresh_Lead,
        Documents_Received,
        Disbursed,
        Incomplete_Documents,
        Closed,
        No_Answer,
        Not_Interested,
        ...rest
      }) => rest,
    );
  } catch (error) {
    console.error('Error fetching credit manager leads:', error);
    throw error;
  }
};

const batchSize = 1000;

const getBatchApprovalCounts = async (
  userIds: string[],
  startDate: Date,
  endDate: Date,
) => {
  return prisma.approval.groupBy({
    by: ['credited_by'],
    where: {
      credited_by: { in: userIds },
      created_at: { gte: startDate, lte: endDate },
    },
    _count: {
      credited_by: true,
    },
    _sum: {
      loan_amt_approved: true,
    },
  });
};

const getBatchDisbursalCounts = async (
  userIds: string[],
  startDate: Date,
  endDate: Date,
) => {
  return prisma.loan.groupBy({
    by: ['disbursed_by'],
    where: {
      disbursed_by: { in: userIds },
      created_at: { gte: startDate, lte: endDate },
    },
    _count: {
      disbursed_by: true,
    },
    _sum: {
      disbursal_amount: true,
    },
  });
};

const getUsers = async (userIds: string[]) => {
  return prisma.users.findMany({
    where: { user_id: { in: userIds } },
    select: {
      user_id: true,
      name: true,
    },
  });
};

interface Approval {
  lead_id: string;
  credited_by: string;
  created_at: Date;
  loan_amt_approved: number;
}

// const creditManagersDisbursalWithApproval = async (startDate: Date, endDate: Date) => {
//   // Group approvals by credited_by
//   const approvalCounts = await prisma.approval.groupBy({
//     by: ['credited_by'],
//     where: {
//       created_at: {
//         gte: startDate,
//         lte: endDate,
//       },
//     },
//     _count: {
//       credited_by: true,
//     },
//   });

//   // Group disbursals by disbursed_by
//   const disbursalCounts = await prisma.loan.groupBy({
//     by: ['disbursed_by'],
//     where: {
//       disbursal_date: {
//         gte: startDate,
//         lte: endDate,
//       },
//     },
//     _count: {
//       disbursed_by: true,
//     },
//   });

//   // Get all user IDs involved in approval and disbursal
//   const approvalUserIds = approvalCounts.map(entry => entry.credited_by);
//   const disbursalUserIds = disbursalCounts.map(entry => entry.disbursed_by);

//   // Fetch user details
//   const users = await prisma.users.findMany({
//     where: {
//       user_id: {
//         in: [...new Set([...approvalUserIds, ...disbursalUserIds])],
//       },
//     },
//     select: {
//       user_id: true,
//       name: true,
//     },
//   });

//   const userMap = new Map(users.map(user => [user.user_id, user.name]));

//   // Fetch loans with lead_id
//   const loans = await prisma.loan.findMany({
//     where: {
//       disbursal_date: {
//         gte: startDate,
//         lte: endDate,
//       },
//     },
//     select: {
//       lead_id: true,
//       disbursed_by: true,
//     },
//   });

//   // Fetch approvals for the corresponding lead_ids & include loan_amt_approved
//   const approvals: Approval[] = await prisma.approval.findMany({
//     where: {
//       lead_id: {
//         in: loans.map(loan => loan.lead_id),
//       },
//     },
//     select: {
//       lead_id: true,
//       credited_by: true,
//       created_at: true,
//       loan_amt_approved: true, // Fetching loan amount from approval table
//     },
//   });

//   // Map approvals by lead_id for quick lookup
//   const approvalMap = new Map<string, Approval[]>();
//   approvals.forEach(approval => {
//     if (!approvalMap.has(approval.lead_id)) {
//       approvalMap.set(approval.lead_id, []);
//     }
//     approvalMap.get(approval.lead_id)?.push(approval);
//   });

//   // Construct the final result
//   const result = disbursalCounts.map(entry => {
//     const userName = userMap.get(entry.disbursed_by) || 'Unknown';

//     // Get loans disbursed by this user
//     const userLoans = loans.filter(loan => loan.disbursed_by === entry.disbursed_by);

//     // Calculate the total sum of approved loan amounts
//     const totalSum = userLoans.reduce((sum, loan) => {
//       const approvedAmount = approvalMap.get(loan.lead_id)?.reduce((amt, approval) => amt + approval.loan_amt_approved, 0) || 0;
//       return sum + approvedAmount;
//     }, 0);

//     return {
//       user_id: entry.disbursed_by,
//       name: userName,
//       approval_count: approvalCounts.find(a => a.credited_by === entry.disbursed_by)?._count.credited_by || 0,
//       disbursal_count: entry._count.disbursed_by,
//       total_sum: totalSum,
//     };
//   });

//   return result;
// };

const batchesSize = 100; // Adjust batch size as needed

const creditManagersDisbursalWithApproval = async (
  startDate: Date,
  endDate: Date,
) => {
  // Group approvals by credited_by
  const approvalCounts = await prisma.approval.groupBy({
    by: ['credited_by'],
    where: {
      created_at: {
      ...(startDate ? { gte: startDate } : {}),
      ...(endDate ? { lte: endDate } : {}),
      },
    },
    _count: {
      credited_by: true,
    },
  });

  // Group disbursals by disbursed_by
  const disbursalCounts = await prisma.loan.groupBy({
    by: ['disbursed_by'],
    where: {
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    _count: {
      disbursed_by: true,
    },
  });

  // Get all user IDs involved in approval and disbursal
  const approvalUserIds = approvalCounts.map((entry) => entry.credited_by);
  const disbursalUserIds = disbursalCounts.map((entry) => entry.disbursed_by);

  // Fetch users in batches
  const allUserIds = [...new Set([...approvalUserIds, ...disbursalUserIds])];
  const userMap = new Map<string, string>(); // Map of user_id to user name

  for (let i = 0; i < allUserIds.length; i += batchesSize) {
    const userBatch = allUserIds.slice(i, i + batchesSize);
    const users = await prisma.users.findMany({
      where: {
        user_id: {
          in: userBatch,
        },
      },
      select: {
        user_id: true,
        name: true,
      },
    });

    users.forEach((user) => {
      userMap.set(user.user_id, user.name);
    });
  }

  // Fetch loans with lead_id in batches
  const loans = await prisma.loan.findMany({
    where: {
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      lead_id: true,
      disbursed_by: true,
    },
  });

  // Fetch approvals for corresponding lead_ids in batches
  const leadIds = loans.map((loan) => loan.lead_id);
  const approvals: Approval[] = await prisma.approval.findMany({
    where: {
      lead_id: {
        in: leadIds,
      },
    },
    select: {
      lead_id: true,
      credited_by: true,
      created_at: true,
      loan_amt_approved: true,
    },
  });

  // Map approvals by lead_id for quick lookup
  const approvalMap = new Map<string, Approval[]>();
  approvals.forEach((approval) => {
    if (!approvalMap.has(approval.lead_id)) {
      approvalMap.set(approval.lead_id, []);
    }
    approvalMap.get(approval.lead_id)?.push(approval);
  });

  // Construct the final result in batches
  const resultPromises = disbursalCounts.map(async (entry) => {
    const userName = userMap.get(entry.disbursed_by) || 'Unknown';

    // Get loans disbursed by this user
    const userLoans = loans.filter(
      (loan) => loan.disbursed_by === entry.disbursed_by,
    );

    // Calculate the total sum of approved loan amounts
    const totalSum = userLoans.reduce((sum, loan) => {
      const approvedAmount =
        approvalMap
          .get(loan.lead_id)
          ?.reduce((amt, approval) => amt + approval.loan_amt_approved, 0) || 0;
      return sum + approvedAmount;
    }, 0);

    return {
      user_id: entry.disbursed_by,
      name: userName,
      approval_count:
        approvalCounts.find((a) => a.credited_by === entry.disbursed_by)?._count
          .credited_by || 0,
      disbursal_count: entry._count.disbursed_by,
      total_sum: totalSum,
    };
  });

  // Wait for all promises to resolve
  const result = await Promise.all(resultPromises);

  return result;
};

const creditManagersDisbursalPerfomance = async (
  startDate: Date,
  endDate: Date,
) => {
  // console.log(startDate, endDate, 'dates@@@@@@@@@@@@@@@@@@');
  // Group approvals by credited_by
  const approvalCounts = await prisma.approval.groupBy({
    by: ['credited_by'],
    where: {
      created_at: {
        gte: startDate,
        lte: endDate,
      },
    },
    _count: {
      credited_by: true,
    },
  });

  // Group disbursals by disbursed_by
  const disbursalCounts = await prisma.loan.groupBy({
    by: ['disbursed_by'],
    where: {
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    _count: {
      disbursed_by: true,
    },
  });

  // Get all user IDs involved in approval and disbursal
  const approvalUserIds = approvalCounts.map((entry) => entry.credited_by);
  const disbursalUserIds = disbursalCounts.map((entry) => entry.disbursed_by);

  // Fetch users in batches
  const allUserIds = [...new Set([...approvalUserIds, ...disbursalUserIds])];
  const userMap = new Map<string, string>(); // Map of user_id to user name

  for (let i = 0; i < allUserIds.length; i += batchesSize) {
    const userBatch = allUserIds.slice(i, i + batchesSize);
    const users = await prisma.users.findMany({
      where: {
        user_id: {
          in: userBatch,
        },
      },
      select: {
        user_id: true,
        name: true,
      },
    });

    users.forEach((user) => {
      userMap.set(user.user_id, user.name);
    });
  }

  // Fetch loans with lead_id in batches
  const loans = await prisma.loan.findMany({
    where: {
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      lead_id: true,
      disbursed_by: true,
    },
  });

  // Fetch approvals for corresponding lead_ids in batches
  const leadIds = loans.map((loan) => loan.lead_id);
  const approvals: Approval[] = await prisma.approval.findMany({
    where: {
      lead_id: {
        in: leadIds,
      },
    },
    select: {
      lead_id: true,
      credited_by: true,
      created_at: true,
      loan_amt_approved: true,
    },
  });

  // Map approvals by lead_id for quick lookup
  const approvalMap = new Map<string, Approval[]>();
  approvals.forEach((approval) => {
    if (!approvalMap.has(approval.lead_id)) {
      approvalMap.set(approval.lead_id, []);
    }
    approvalMap.get(approval.lead_id)?.push(approval);
  });

  // Construct the final result in batches
  const resultPromises = disbursalCounts.map(async (entry) => {
    const userName = userMap.get(entry.disbursed_by) || 'Unknown';

    // Get loans disbursed by this user
    const userLoans = loans.filter(
      (loan) => loan.disbursed_by === entry.disbursed_by,
    );

    // Calculate the total sum of approved loan amounts
    const totalSum = userLoans.reduce((sum, loan) => {
      const approvedAmount =
        approvalMap
          .get(loan.lead_id)
          ?.reduce((amt, approval) => amt + approval.loan_amt_approved, 0) || 0;
      return sum + approvedAmount;
    }, 0);

    return {
      name: userName,
      total_sum: totalSum,
      approval_count:
        approvalCounts.find((a) => a.credited_by === entry.disbursed_by)?._count
          .credited_by || 0,
      disbursal_count: entry._count.disbursed_by,
    };
  });

  // Wait for all promises to resolve
  const result = await Promise.all(resultPromises);

  return result;
};

const getRejectedLeadsData = async ({
  clientId,
  startDate,
  endDate,
  limit = 50,
  offset = 0,
}: {
  clientId: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}) => {
  // Fetch lead IDs from call_history where status = 'Rejected'
  const rejectedLeadIds = await prisma.call_history.findMany({
    where: {
      client_id: clientId,
      status: 'Rejected',
      created_at:
        startDate && endDate ? { gte: startDate, lte: endDate } : undefined,
    },
    select: {
      lead_id: true,
      called_by: true,
    },
  });

  const leadIds = rejectedLeadIds.map((entry) => entry.lead_id);
  const calledByIds = [
    ...new Set(rejectedLeadIds.map((entry) => entry.called_by)),
  ];
  if (leadIds.length === 0) {
    return { count: 0, data: [] };
  }
  // Fetch user details for all `called_by` IDs
  const users = await prisma.users.findMany({
    where: {
      user_id: { in: calledByIds },
    },
    select: {
      user_id: true,
      name: true,
    },
  });
  // Create a map for quick lookup of user names by user_id
  const userMap: Record<string, string> = users.reduce(
    (acc, user) => {
      acc[user.user_id] = user.name; // Map user_id to name
      return acc;
    },
    {} as Record<string, string>,
  );

  // Fetch total count of leads based on lead IDs
  const totalCount = await prisma.leads.count({
    where: {
      client_id: clientId,
      lead_id: { in: leadIds },
    },
  });

  // Fetch lead details from leads table
  const leads = await prisma.leads.findMany({
    where: {
      client_id: clientId,
      lead_id: { in: leadIds },
    },
    orderBy: { updated_at: 'desc' },
    select: {
      income_Received_In: true,
      lead_id: true,
      purpose: true,
      loan_required: true,
      monthly_income: true,
      city: true,
      state: true,
      status: true,
      utm_source: true,
      ppc_Source: true,
      created_at: true,
      updated_at: true,
      medium: true,
      salary_mode: true,
      customers: {
        select: {
          name: true,
          mobile: true,
        },
      },
    },
    take: limit,
    skip: offset,
  });

  const leadsData = leads.map((lead) => {
    const relatedCallHistory = rejectedLeadIds.find(
      (entry) => entry.lead_id === lead.lead_id,
    );
    const calledByName = relatedCallHistory
      ? userMap[relatedCallHistory.called_by]
      : '';
    return {
      customerName: lead.customers?.name || '',
      lead_id: lead.lead_id || '',
      mobile: lead.customers?.mobile || '',
      purpose: lead.purpose || '',
      loanAmount: lead.loan_required || '',
      monthlyIncome: lead.monthly_income || '',
      salary: lead.salary_mode || '',
      city: lead.city || '',
      state: lead.state || '',
      status: lead.status || '',
      utm_source: lead.utm_source || '',
      ppc_source: lead.ppc_Source || '',
      created_at: lead.created_at || '',
      updated_at: lead.updated_at || '',
      medium: lead.medium || '',
      SalaryMode: lead.income_Received_In || '',
      calledByName, // Name of the user who made the call
    };
  });

  return { count: totalCount, data: leadsData };
};

const getAccuredInterestReport = async ({
  startDate,
  endDate,
}: {
  startDate?: Date;
  endDate?: Date;
}) => {
  const batchSize = 1000;
  let skip = 0;
  let allLoans: any[] = [];

  while (true) {
    const batch = await prisma.loan.findMany({
      where: {
        client_id: clientId,
        created_at: {
      ...(startDate ? { gte: startDate } : {}),
      ...(endDate ? { lte: endDate } : {}),
        },
      },
      skip,
      take: batchSize,
      select: {
        loan_id: true,
        lead_id: true,
        row_no: true,
        loan_no: true,
        customer_id: true,
        loan_type: true,
        disbursal_amount: true,
        disbursal_date: true,
        account_no: true,
        account_type: true,
        status: true,
        bank_ifsc: true,
        bank_branch: true,
        pd_date: true,
        pd_done_by: true,
        processing_fee: true,
        disbursed_by: true,
        created_at: true,
        updated_at: true,
        client_id: true,
        waiver_request_amount: true,
        conversion_fee: true,
        remarks: true,
        deduction: true,
        cheque_details: true,
      },
    });

    if (batch.length === 0) break;

    allLoans.push(...batch);
    skip += batchSize;
  }

  // Transform the data to desired format if needed
  const result = allLoans.map((loan) => ({
    ['lead id']: loan.lead_id || '',
    ['loan id']: loan.loan_id || '',
    ['loan no']: loan.loan_no || '',
    ['row no']: loan.row_no || '',
    ['customer id']: loan.customer_id || '',
    ['loan type']: loan.loan_type || '',
    ['disbursal amount']: loan.disbursal_amount || 0,
    ['disbursal date']: loan.disbursal_date || '',
    ['account number']: loan.account_no || '',
    ['account type']: loan.account_type || '',
    ['loan status']: loan.status || '',
    ['bank ifsc']: loan.bank_ifsc || '',
    ['status']: loan.status || '',
    ['pd date']: loan.pd_date || '',
    ['pd done by']: loan.pd_done_by || '',
    ['processing fee']: loan.processing_fee || 0,
    ['cheque details']: loan.cheque_details || '',
    ['dedution']: loan.deduction || 0,
    ['remarks']: loan.remarks || '',
    ['disbursed by']: loan.disbursed_by || '',
    ['created at']: loan.created_at || '',
    ['updated at']: loan.updated_at || '',
    ['client id']: loan.client_id || '',
    ['waiver request amount']: loan.waiver_request_amount || 0,
    ['conversion fee']: loan.conversion_fee || 0,
  }));

  return result;
};

// const downloadAllPendingLoans = async ({
//   searchparam,
//   filterBy,
//   startDate,
//   endDate,
//   clientId,
//   assigneeId,
// }: {
//   searchparam?: string;
//   filterBy?: string;
//   startDate?: Date;
//   endDate?: Date;
//   clientId: string;
//   assigneeId?: string;
// }) => {
//   const BATCH_SIZE = 100;

//   const allLoans = await reportsDownloadModel.getAllLoanPendingForDownload({
//     searchparam,
//     filterBy,
//     startDate,
//     endDate,
//     clientId,
//     assigneeId: assigneeId?.length ? assigneeId : undefined,
//   });

//   if (!allLoans?.length) return [];

//   const processLoan = async (
//     loan: Prisma.PromiseReturnType<typeof reportsDownloadModel.getAllLoanPendingForDownload>[0]
//   ) => {
//     try {
//       const [
//         loanApproval,
//         disbursedBy,
//         leadDetails,
//         clientDetails,
//       ] = await Promise.all([
//         approvalModel.getApproval({ leadId: loan.lead_id, clientId }),
//         userModel.getUser({ userId: loan.disbursed_by, clientId }),
//         leadsModel.getLeadById({ leadId: loan.lead_id, clientId }),
//         clientModel.getClient({ clientId }),
//       ]);

//       const collectionUserId = loanApproval?.leads?.collection_user_id;
//       const collectionUser = collectionUserId
//         ? await userModel.getUser({ userId: collectionUserId, clientId })
//         : null;

//       const [
//         customerInfo,
//         referenceDetails,
//         selfie,
//         customerAddress,
//         collections,
//         breDetails,
//       ] = await Promise.all([
//         customerModel.getCustomerById({
//           customer_id: loanApproval?.customer_id ?? '',
//           clientId,
//         }),
//         referenceModel.getReferencesByCustomerId({
//           customerId: leadDetails?.customer_id ?? '',
//         }),
//         prisma.facematch.findMany({
//           where: { customer_id: loanApproval?.customer_id, status: 'APPROVED' },
//         }),
//         prisma.address.findMany({
//           where: { customer_id: loanApproval?.customer_id },
//         }),
//         collectionModel.getCollections({ leadId: loan.lead_id, clientId }),
//         prisma.auto_decision.findMany({
//           where: { lead_id: loan.lead_id },
//           select: {
//             cbs_monthly_affordability_v1: true,
//             cbs_risk_grade_v1: true,
//             is_risky_customer: true,
//             decision: true,
//             loan_amount: true,
//             bre_amt_to_give: true,
//             bre_mask_approve_bank: true,
//           },
//         }),
//       ]);

//       const principal = loanApproval?.loan_amt_approved ?? 0;
//       const roi = loanApproval?.roi ?? 0;
//       const tenure = loanApproval?.tenure ?? 0;
//       const repayDate = loanApproval?.repay_date ?? new Date();

//       const penaltyRoi = clientDetails?.client_penalty_roi ?? 0.5;

//       const collectionDate = collections.at(0)?.collected_date;
//       const isClosed = collections.at(0)?.status === 'Closed';
//       const currentDate = isClosed
//         ? parse(format(collectionDate ?? new Date(), 'dd-MM-yyyy'), 'dd-MM-yyyy', new Date())
//         : new Date();

//       const { currentRepayAmount, penaltyInterest } = getCurrentRepayAmount({
//         principal,
//         roi,
//         tenure,
//         currentDate,
//         amtApproved: principal,
//         collections,
//         penaltyRoi,
//         disbursalDate: loan.disbursal_date ?? new Date(),
//         repaymentDate: repayDate,
//       });

//       const daysPastDue = differenceInCalendarDays(new Date(), repayDate);
//       const repayAmount = principal + principal * roi * tenure * 0.01;
//       const bre = breDetails[0] || {};
//       const customerAddr = customerAddress ?? [];

//       return {
//         ['Loan Id']: loan.loan_id,
//         ['Lead Id']: loan.lead_id,
//         ['Collection User']: collectionUser?.name ?? 'None',
//         ['Days Past Due']: daysPastDue,
//         ['Loan No.']: loan.loan_no ?? '',
//         ['Name']: customerInfo?.name ?? '',
//         ['Phone No.']: customerInfo?.mobile ?? '',
//         ['Email']: customerInfo?.email ?? '',
//         ['Loan Amount']: principal,
//         ['Tenure']: tenure,
//         ['ROI']: roi,
//         ['Repayment Amount']: Math.round(repayAmount * 100) / 100,
//         ['Current Repayment Amount']: Math.round(currentRepayAmount * 100) / 100,
//         ['Repay Date']: format(repayDate, 'dd-MM-yyyy'),
//         ['Penalty Interest']: Math.round(penaltyInterest * 100) / 100,
//         ['Status']:
//           loan.status === 'Disbursed'
//             ? penaltyInterest > 0
//               ? 'Overdue'
//               : 'Due'
//             : loan.status ?? 'Disbursed',
//         ['Credited By']: disbursedBy?.name ?? '',
//         ['Remarks']: loan.remarks ?? '',
//         ['Reference Name 1']: referenceDetails?.[0]?.name ?? '',
//         ['Reference Mobile 1']: referenceDetails?.[0]?.mobile ?? '',
//         ['Reference Name 2']: referenceDetails?.[1]?.name ?? '',
//         ['Reference Mobile 2']: referenceDetails?.[1]?.mobile ?? '',
//         ['Company Name']: leadDetails?.Company_name ?? '',
//         ['Office Address']: leadDetails?.Office_Address ?? '',
//         ['State']: leadDetails?.state ?? '',
//         ['Selfie']: selfie?.[0]?.selfie_one ?? '',
//         ['Current Address']: customerAddr?.[0]?.address ?? '',
//         ['Pincode Curr']: customerAddr?.[0]?.pincode ?? '',
//         ['Pincode Per']: customerAddr?.[1]?.pincode ?? '',
//         ['Permanent Address']: customerAddr?.[1]?.address ?? '',
//         ['Customer Status']: leadDetails?.utm_source === 'reloan' ? 'reloan' : 'Fresh',
//         ['bre decision']: bre.decision ?? '',
//         ['bre loan amount']: bre.loan_amount ?? 0,
//         ['bre approve amount']: bre.bre_amt_to_give ?? 0,
//         ['bearue monthly affordability']: bre.cbs_monthly_affordability_v1 ?? 0,
//         ['bearue risk grade']: bre.cbs_risk_grade_v1 ?? 0,
//         ['bearue risky customer']: bre.is_risky_customer ?? 0,
//         ['bearue mask approve bank']: bre.bre_mask_approve_bank ?? 0,

//       };
//     } catch (err) {
//       console.error(`Error processing loan ID ${loan.loan_id}`, err);
//       return null;
//     }
//   };

//   const processed = await processInBatch(allLoans, processLoan, BATCH_SIZE);
//   return processed.filter(Boolean); // remove failed/null entries
// };

const loansToUpdate: any = [
  {
    loan_no: 'CLN-10000081104',
    utr_no: 'YESIG51460088954',
  },
  {
    loan_no: 'CLN-10000081086',
    utr_no: 'YESIG51460100938',
  },
  {
    loan_no: 'CLN-10000081103',
    utr_no: 'YESIG51460088950',
  },
  {
    loan_no: 'CLN-10000081057',
    utr_no: 'YESIG51460088944',
  },
  {
    loan_no: 'CLN-10000080940',
    utr_no: 'YESIG51460088951',
  },
  {
    loan_no: 'CLN-10000081102',
    utr_no: 'YESIG51460100936',
  },
  {
    loan_no: 'CLN-10000080332',
    utr_no: 'YESIG51460100939',
  },
  {
    loan_no: 'CLN-10000080060',
    utr_no: 'YESIG51460088955',
  },
  {
    loan_no: 'CLN-10000081071',
    utr_no: 'YESIG51460100943',
  },
  {
    loan_no: 'CLN-10000080992',
    utr_no: 'YESIG51460100956',
  },
  {
    loan_no: 'CLN-10000077196',
    utr_no: 'YESIG51460100934',
  },
  {
    loan_no: 'CLN-10000080956',
    utr_no: 'YESIG51460100958',
  },
  {
    loan_no: 'CLN-10000080296',
    utr_no: 'YESIG51460100961',
  },
  {
    loan_no: 'CLN-10000081038',
    utr_no: 'YESIG51460100950',
  },
  {
    loan_no: 'CLN-10000080991',
    utr_no: 'YESIG51460100967',
  },
  {
    loan_no: 'CLN-10000080867',
    utr_no: 'YESIG51460101016',
  },
  {
    loan_no: 'CLN-10000080936',
    utr_no: 'YESIG51460088947',
  },
  {
    loan_no: 'CLN-10000080905',
    utr_no: 'YESIG51460100931',
  },
  {
    loan_no: 'CLN-10000079874',
    utr_no: 'YESIG51460088946',
  },
  {
    loan_no: 'CLN-10000081003',
    utr_no: 'YESIG51460100948',
  },
  {
    loan_no: 'CLN-10000081031',
    utr_no: 'YESIG51460100953',
  },
  {
    loan_no: 'CLN-10000080981',
    utr_no: 'YESIG51460100968',
  },
  {
    loan_no: 'CLN-10000081025',
    utr_no: 'YESIG51460100942',
  },
  {
    loan_no: 'CLN-10000080886',
    utr_no: 'YESIG51460100945',
  },
  {
    loan_no: 'CLN-10000080990',
    utr_no: 'YESIG51460100969',
  },
  {
    loan_no: 'CLN-10000080999',
    utr_no: 'YESIG51460100973',
  },
  {
    loan_no: 'CLN-10000080989',
    utr_no: 'YESIG51460088966',
  },
  {
    loan_no: 'CLN-10000079342',
    utr_no: 'YESIG51460100986',
  },
  {
    loan_no: 'CLN-10000080340',
    utr_no: 'YESIG51460100998',
  },
  {
    loan_no: 'CLN-10000080934',
    utr_no: 'YESIG51460100974',
  },
  {
    loan_no: 'CLN-10000080885',
    utr_no: 'YESIG51460100989',
  },
  {
    loan_no: 'CLN-10000080926',
    utr_no: 'YESIG51460100978',
  },
  {
    loan_no: 'CLN-10000031100',
    utr_no: 'YESIG51460100993',
  },
  {
    loan_no: 'CLN-10000080196',
    utr_no: 'YESIG51460100984',
  },
  {
    loan_no: 'CLN-10000080739',
    utr_no: 'YESIG51460100970',
  },
  {
    loan_no: 'CLN-10000074549',
    utr_no: 'YESIG51460100995',
  },
  {
    loan_no: 'CLN-10000079066',
    utr_no: 'YESIG51460101021',
  },
  {
    loan_no: 'CLN-10000071963',
    utr_no: 'YESIG51460101027',
  },
  {
    loan_no: 'CLN-10000080193',
    utr_no: 'YESIG51460101034',
  },
  {
    loan_no: 'CLN-10000081018',
    utr_no: 'YESIG51460101035',
  },
  {
    loan_no: 'CLN-10000080849',
    utr_no: 'YESIG51460101038',
  },
  {
    loan_no: 'CLN-10000078789',
    utr_no: 'YESIG51460101039',
  },
  {
    loan_no: 'CLN-10000081068',
    utr_no: 'YESIG51460100952',
  },
  {
    loan_no: 'CLN-10000067561',
    utr_no: 'YESIG51460100965',
  },
  {
    loan_no: 'CLN-10000080685',
    utr_no: 'YESIG51460100964',
  },
  {
    loan_no: 'CLN-10000081002',
    utr_no: 'YESIG51460100972',
  },
  {
    loan_no: 'CLN-10000080941',
    utr_no: 'YESIG51460100992',
  },
  {
    loan_no: 'CLN-10000080090',
    utr_no: 'YESIG51460088967',
  },
  {
    loan_no: 'T25052687752196',
    utr_no: 'YESIG51460088942',
  },
  {
    loan_no: 'CLN-10000080338',
    utr_no: 'YESIG51460101014',
  },
  {
    loan_no: 'CLN-10000080723',
    utr_no: 'YESIG51460100981',
  },
  {
    loan_no: 'CLN-10000080421',
    utr_no: 'YESIG51460100985',
  },
  {
    loan_no: 'CLN-10000076897',
    utr_no: 'YESIG51460100959',
  },
  {
    loan_no: 'CLN-10000080995',
    utr_no: 'YESIG51460088958',
  },
  {
    loan_no: 'CLN-10000080972',
    utr_no: 'YESIG51460100982',
  },
  {
    loan_no: 'CLN-10000080916',
    utr_no: 'YESIG51460100996',
  },
  {
    loan_no: 'CLN-10000079929',
    utr_no: 'YESIG51460100990',
  },
  {
    loan_no: 'CLN-10000080998',
    utr_no: 'YESIG51460100980',
  },
  {
    loan_no: 'CLN-10000079569',
    utr_no: 'YESIG51460101002',
  },
  {
    loan_no: 'CLN-10000080904',
    utr_no: 'YESIG51460100999',
  },
  {
    loan_no: 'CLN-10000080996',
    utr_no: 'YESIG51460088969',
  },
  {
    loan_no: 'CLN-10000063567',
    utr_no: 'YESIG51460088970',
  },
  {
    loan_no: 'CLN-10000080667',
    utr_no: 'YESIG51460101024',
  },
  {
    loan_no: 'CLN-10000080978',
    utr_no: 'YESIG51460101041',
  },
  {
    loan_no: 'CLN-10000080973',
    utr_no: 'YESIG51460100946',
  },
  {
    loan_no: 'CLN-10000080874',
    utr_no: 'YESIG51460088960',
  },
  {
    loan_no: 'CLN-10000007448',
    utr_no: 'YESIG51460088963',
  },
  {
    loan_no: 'CLN-10000080903',
    utr_no: 'YESIG51460088964',
  },
  {
    loan_no: 'CLN-10000080906',
    utr_no: 'YESIG51460101009',
  },
  {
    loan_no: 'CLN-10000080920',
    utr_no: 'YESIG51460101006',
  },
  {
    loan_no: 'CLN-10000080987',
    utr_no: 'YESIG51460088953',
  },
  {
    loan_no: 'CLN-10000080979',
    utr_no: 'YESIG51460088952',
  },
  {
    loan_no: 'CLN-10000004928',
    utr_no: 'YESIG51460088949',
  },
  {
    loan_no: 'CLN-10000080373',
    utr_no: 'YESIG51460100935',
  },
  {
    loan_no: 'CLN-10000077186',
    utr_no: 'YESIG51460100932',
  },
  {
    loan_no: 'CLN-10000080349',
    utr_no: 'YESIG51460100933',
  },
  {
    loan_no: 'CLN-10000080876',
    utr_no: 'YESIG51460100940',
  },
  {
    loan_no: 'CLN-10000080865',
    utr_no: 'YESIG51460100987',
  },
  {
    loan_no: 'CLN-10000080982',
    utr_no: 'YESIG51460100971',
  },
  {
    loan_no: 'CLN-10000080829',
    utr_no: 'YESIG51460100994',
  },
  {
    loan_no: 'CLN-10000055668',
    utr_no: 'YESIG51460101000',
  },
  {
    loan_no: 'CLN-10000080938',
    utr_no: 'YESIG51460100997',
  },
  {
    loan_no: 'CLN-10000078861',
    utr_no: 'YESIG51460101001',
  },
  {
    loan_no: 'CLN-10000080921',
    utr_no: 'YESIG51460101007',
  },
  {
    loan_no: 'CLN-10000078783',
    utr_no: 'YESIG51460101010',
  },
  {
    loan_no: 'CLN-10000080711',
    utr_no: 'YESIG51460100991',
  },
  {
    loan_no: 'CLN-10000080890',
    utr_no: 'YESIG51460101004',
  },
  {
    loan_no: 'CLN-10000080897',
    utr_no: 'YESIG51460101012',
  },
  {
    loan_no: 'CLN-10000080912',
    utr_no: 'YESIG51460101005',
  },
  {
    loan_no: 'CLN-10000078173',
    utr_no: 'YESIG51460101008',
  },
  {
    loan_no: 'CLN-10000080968',
    utr_no: 'YESIG51460101037',
  },
  {
    loan_no: 'CLN-10000067889',
    utr_no: 'YESIG51460100949',
  },
  {
    loan_no: 'CLN-10000080300',
    utr_no: 'YESIG51460100988',
  },
  {
    loan_no: 'CLN-10000080832',
    utr_no: 'YESIG51460101003',
  },
  {
    loan_no: 'CLN-10000080759',
    utr_no: 'YESIG51460101013',
  },
  {
    loan_no: 'T25052687752158',
    utr_no: 'YESIG51460088941',
  },
  {
    loan_no: 'CLN-10000080889',
    utr_no: 'YESIG51460101011',
  },
  {
    loan_no: 'CLN-10000080878',
    utr_no: 'YESIG51460101015',
  },
  {
    loan_no: 'CLN-10000081098',
    utr_no: 'YESIG51460101017',
  },
  {
    loan_no: 'CLN-10000081082',
    utr_no: 'YESIG51460101018',
  },
  {
    loan_no: 'CLN-10000081073',
    utr_no: 'YESIG51460088968',
  },
  {
    loan_no: 'CLN-10000080666',
    utr_no: 'YESIG51460101019',
  },
  {
    loan_no: 'CLN-10000080640',
    utr_no: 'YESIG51460101020',
  },
  {
    loan_no: 'CLN-10000081062',
    utr_no: 'YESIG51460101022',
  },
  {
    loan_no: 'CLN-10000081088',
    utr_no: 'YESIG51460101023',
  },
  {
    loan_no: 'CLN-10000014072',
    utr_no: 'YESIG51460101025',
  },
  {
    loan_no: 'CLN-10000080663',
    utr_no: 'YESIG51460101026',
  },
  {
    loan_no: 'CLN-10000080986',
    utr_no: 'YESIG51460101028',
  },
  {
    loan_no: 'CLN-10000075324',
    utr_no: 'YESIG51460101029',
  },
  {
    loan_no: 'CLN-10000069707',
    utr_no: 'YESIG51460101030',
  },
  {
    loan_no: 'CLN-10000075381',
    utr_no: 'YESIG51460101031',
  },
  {
    loan_no: 'CLN-10000078911',
    utr_no: 'YESIG51460101032',
  },
  {
    loan_no: 'CLN-10000081027',
    utr_no: 'YESIG51460101033',
  },
  {
    loan_no: 'CLN-10000053162',
    utr_no: 'YESIG51460101036',
  },
  {
    loan_no: 'CLN-10000081007',
    utr_no: 'YESIG51460101040',
  },
  {
    loan_no: 'CLN-10000080994',
    utr_no: 'YESIG51460088943',
  },
  {
    loan_no: 'CLN-10000080993',
    utr_no: 'YESIG51460088945',
  },
  {
    loan_no: 'CLN-10000080985',
    utr_no: 'YESIG51460088948',
  },
  {
    loan_no: 'CLN-10000080911',
    utr_no: 'YESIG51460088962',
  },
  {
    loan_no: 'CLN-10000080725',
    utr_no: 'YESIG51460100977',
  },
  {
    loan_no: 'CLN-10000080984',
    utr_no: 'YESIG51460100937',
  },
  {
    loan_no: 'CLN-10000079951',
    utr_no: 'YESIG51460100941',
  },
  {
    loan_no: 'CLN-10000080314',
    utr_no: 'YESIG51460100944',
  },
  {
    loan_no: 'CLN-10000080952',
    utr_no: 'YESIG51460100947',
  },
  {
    loan_no: 'CLN-10000060189',
    utr_no: 'YESIG51460100951',
  },
  {
    loan_no: 'CLN-10000080828',
    utr_no: 'YESIG51460100954',
  },
  {
    loan_no: 'CLN-10000076050',
    utr_no: 'YESIG51460100955',
  },
  {
    loan_no: 'CLN-10000080923',
    utr_no: 'YESIG51460100957',
  },
  {
    loan_no: 'CLN-10000052815',
    utr_no: 'YESIG51460100960',
  },
  {
    loan_no: 'CLN-10000080893',
    utr_no: 'YESIG51460100962',
  },
  {
    loan_no: 'CLN-10000079623',
    utr_no: 'YESIG51460100963',
  },
  {
    loan_no: 'CLN-10000007949',
    utr_no: 'YESIG51460100966',
  },
  {
    loan_no: 'CLN-10000080908',
    utr_no: 'YESIG51460088956',
  },
  {
    loan_no: 'CLN-10000080932',
    utr_no: 'YESIG51460088957',
  },
  {
    loan_no: 'CLN-10000080847',
    utr_no: 'YESIG51460088959',
  },
  {
    loan_no: 'CLN-10000079229',
    utr_no: 'YESIG51460088961',
  },
  {
    loan_no: 'CLN-10000063531',
    utr_no: 'YESIG51460100975',
  },
  {
    loan_no: 'CLN-10000080891',
    utr_no: 'YESIG51460088965',
  },
  {
    loan_no: 'CLN-10000080380',
    utr_no: 'YESIG51460100976',
  },
  {
    loan_no: 'CLN-10000058125',
    utr_no: 'YESIG51460100979',
  },
  {
    loan_no: 'CLN-10000077769',
    utr_no: 'YESIG51460100983',
  },
];

type LoanUTRInput = {
  loan_no: string;
  utr_no: string;
};
function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}
async function updateStep(lead_id: string, loan_id: string) {
  try {
    if (!lead_id) {
      console.error('Missing lead_id:', lead_id);
      return;
    }
    const response = await prisma.leads.update({
      where: { lead_id },
      data: {
        status: 'Disbursed',
        steps: 0,
      },
    });
    // console.log(
    //   'Step updated for lead_id:',
    //   response.lead_id,
    //   'Status:',
    //   response.status,
    // );
  } catch (error) {
    console.error('Error updating step for lead_id', lead_id, ':', error);
  }
}
async function updateUTRAndStepForLoan(loanData: LoanUTRInput[]) {
  const userId = process.env.USER_ID as string;
  const clientId = process.env.CLIENT_ID as string;
  const batches = chunkArray(loanData, 50);
  for (const batch of batches) {
    await Promise.all(
      batch.map(async ({ loan_no, utr_no }) => {
        try {
          if (!loan_no || !utr_no) {
            console.error('Missing loan_no or utr_no:', { loan_no, utr_no });
            return;
          }
          // let stringUtr = String(utr_no)
          const loan = await prisma.loan.findUnique({
            where: { loan_no },
            select: { loan_id: true, lead_id: true, customer_id: true },
          });
          if (!loan) {
            console.error(`Loan not found for loan_no: ${loan_no}`);
            return;
          }
          await disbursalModel.updateDisbursalUTR({
            loanId: loan.loan_id,
            disbursalReferenceNo: utr_no,
            userId,
            clientId,
          });
          const customerDetails = await customerModel.getCustomerById({
            customer_id: loan.customer_id,
            clientId,
          });
          //  await sendSms("disbursed", customerDetails?.mobile, customerDetails?.name);
          //   await sendWhatsappText("disbursed", customerDetails?.name, customerDetails?.mobile)
          // console.log(`UTR number updated for loan_no ${loan_no}:`, utr_no);
          await updateStep(loan.lead_id, loan.loan_id);

          await disbursalService.createEMIsForDisbursal({
            loanId: loan.loan_id,
            clientId,
          });
          await disbursalService.createEMIsForDisbursalSingleEmi({
            loanId: loan.loan_id,
            clientId,
          });
          await auditLogModel.createLog({
            activity: `Updated UTR No. for disbursal for loan id: ${loan.loan_id}`,
            userId,
            eventType: 'Update',
            clientId,
          });
        } catch (error) {
          console.error(`Error processing loan_no ${loan_no}:`, error);
        }
      }),
    );
  }
}

// updateUTRAndStepForLoan(loansToUpdate).then((data)=>{
//   console.log(data)
// }).catch((err)=>{

//   console.log(err,"err")
// });

const startDate = parse(
  `12-02-2025 00:00:00`,
  'dd-MM-yyyy HH:mm:ss',
  new Date(),
);
const endDate = parse(`12-02-2025 23:59:59`, 'dd-MM-yyyy HH:mm:ss', new Date());
const clientId = process.env.CLIENT_ID as string;

export const reportsDownloadService = {
  getDownloadDisbursalReports,
  getDownloadCollectionsReport,
  getDownloadCibilData,
  downloadAllPendingLoans,
  getCreditManagerLeads,
  creditManagersDisbursalWithApproval,
  creditManagersDisbursalPerfomance,
  getRejectedLeadsData,
  getAccuredInterestReport,
};
