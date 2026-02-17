import { lead_status } from '@prisma/client';
import { userModel } from '../user/user.model';
import { collectionModel } from './collection.model';
import { collectionAdminModel } from './collection.model.admin';
import { userReporteeModel } from '../user-reportee/user-reportee.model';
import { customerModel } from '../customer/customer.model';
import { employerModel } from '../employer/employer.model';
import { leadsModel } from '../leads/leads.model';
import { differenceInCalendarDays, format, parse } from 'date-fns';
import { loanModel } from '../loan/loan.model';
import { allCollections } from './collection.routes';
import { approvalModel } from '../approval/approval.model';
// import { getCurrentRepayAmount, getSignedURLForS3 } from '../../utils';
import { getCurrentRepayAmount, processInBatch } from '../../utils';

import { clientModel } from '../clients/clients.model';
import { referenceModel } from '../reference/reference.model';
import { prisma } from '../../prisma-client';
import { logger } from '../../logger';
import moment from 'moment-timezone';
import { calculateTotalPages, getKnexInstance } from '../../knexUtils';
import xlsx from 'xlsx';
import { loanKnexModel } from '../loan/loan.knex.model';
import { approvalKnexModel } from '../approval/approval.knex.model';
import { mandateKnexModel } from '../mandate/mandate.knex.model';
import { leadsKnexModel } from '../leads/leads.knex.model';
import { LeadStatus } from '../leads/leads.enums';
import { MandateStatus } from '../mandate/mandate.enums';
import { sendCustomEmail } from '../email/send-email';
import path from 'path';
import fs from 'fs';
import { s3UploadKnexModel } from '../email/s3Upload.knex.model';
import { UploadType } from '../email/s3Upload.enum';
import { AutoNashFileUpload } from './collection.interface';
import { v4 as uuid } from 'uuid';
import { IS3Upload } from '../email/s3Upload.interface';
import { Knex } from 'knex';
import { nachTrackPayload } from '../cron-jobs/auto-nash.interface';
import { autoNashTrackingKnexModel } from '../cron-jobs/auto-nash.knex.model';

const getCollections = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const collections = await collectionModel.getCollections({
    leadId,
    clientId,
  });

  if (collections.length === 0) return null;

  const collectionData = collections.map(async (collection: any) => {
    const collectedBy = await userModel.getUser({
      userId: collection.collected_by,
      clientId,
    });

    return {
      id: collection.collection_id,
      loanNo: collection.loan_no,
      collectionAmount: collection.collected_amount,
      referenceNo: collection.reference_no,
      collectionMode: collection.collected_mode,
      collectionDate: collection.collected_date,
      collectionTime: collection.collection_time,
      discountAmount: collection.discount_amount,
      penaltyAmount: collection.penalty_amount || 0,
      settlementAmount: collection.settlement_amount,
      status: collection.status,
      remarks: collection.remark,
      collectedBy: collectedBy?.name || '',
      createdAt: collection.created_at,
    };
  });

  return Promise.all(collectionData);
};

const getAllCollections = async ({
  limit,
  offset,
  collectionFilter,
  userId,
  filterBy,
  searchparam,
  clientId,
  startDate,
  endDate,
}: {
  limit: number;
  offset: number;
  collectionFilter: lead_status;
  userId: string;
  filterBy: string;
  searchparam?: string;
  clientId: string;
  startDate?: Date;
  endDate?: Date;
}) => {
  const userDetails = await userModel.getUser({ userId, clientId });
  let collectedLeads;
  let collectedLeadsCount;

  // * only admin and accounts can view all collections
  if (userDetails?.role === 'Admin' || userDetails?.role === 'Accounts') {
    collectedLeads = await collectionAdminModel.getAllCollections({
      limit,
      offset,
      collectionFilter,
      filterBy,
      searchparam,
      clientId,
      startDate,
      endDate,
    });
    collectedLeadsCount = await collectionAdminModel.getAllCollectionsCount({
      collectionFilter,
      filterBy,
      searchparam,
      clientId,
      startDate,
      endDate,
    });
  } else if (userDetails?.role === 'Collection_Manager') {
    const teleCallers = await userModel.getAllUsersByRole({
      userRole: 'Tele_Caller',
      branch: userDetails?.branch,
      clientId,
    });
    const reporteeUserIds = await userReporteeModel.getUserReportees({
      userId,
      clientId,
    });
    collectedLeads = await collectionModel.getFilteredCollections({
      limit,
      offset,
      collectionFilter,
      reporteeUserIds,
      teleCallers,
      filterBy,
      userId,
      searchparam,
      clientId,
      startDate,
      endDate,
    });
    collectedLeadsCount = await collectionModel.getFilteredCollectionsCount({
      collectionFilter,
      reporteeUserIds,
      teleCallers,
      userId,
      filterBy,
      searchparam,
      clientId,
      startDate,
      endDate,
    });
  } else if (
    userDetails?.role === 'Tele_Caller' ||
    userDetails?.role === 'Collection_Executive'
  ) {
    collectedLeads = await collectionModel.getFilteredCollectionsAssignedToUser(
      {
        limit,
        offset,
        collectionFilter,
        userId,
        filterBy,
        clientId,
        startDate,
        endDate,
      },
    );
    collectedLeadsCount =
      await collectionModel.getFilteredCollectionsAssignedToUserCount({
        collectionFilter,
        userId,
        filterBy,
        clientId,
        startDate,
        endDate,
      });
  } else {
    const reporteeUserIds = await userReporteeModel.getUserReportees({
      userId,
      clientId,
    });
    collectedLeads = await collectionModel.getFilteredCollections({
      limit,
      offset,
      collectionFilter,
      reporteeUserIds,
      filterBy,
      userId,
      clientId,
      startDate,
      endDate,
    });
    collectedLeadsCount = await collectionModel.getFilteredCollectionsCount({
      collectionFilter,
      reporteeUserIds,
      userId,
      filterBy,
      clientId,
      startDate,
      endDate,
    });
  }

  let collections: allCollections[] = [];

  await Promise.all(
    collectedLeads.map(async (collectedLead: any) => {
      const customer = await customerModel.getCustomerById({
        customer_id: collectedLead.customer_id,
        clientId,
      });

      let employerName: string = '';
      const employerData = await employerModel.getEmployerLatest({
        customerId: collectedLead.customer_id,
        clientId,
      });

      if (employerData.length === 0) {
        employerName = '';
      } else {
        employerName = employerData[0].employer_name;
      }

      let collectionUserName = 'None';
      if (collectedLead.collection_user_id !== null) {
        const collectionUser = await userModel.getUser({
          userId: collectedLead.collection_user_id,
          clientId,
        });
        collectionUserName = collectionUser?.name || '';
      }

      const collectionInfo = collectedLead.collection.map(
        (collectionInfo: any) => {
          return {
            id: collectionInfo.collection_id,
            leadId: collectedLead.lead_id,
            loanNo: collectedLead.approval?.loan_no || '',
            collectionUser: collectionUserName,
            name: customer?.name || '',
            email: customer?.email || '',
            phoneNo: customer?.mobile || '',
            repayDate: collectedLead.approval?.repay_date || new Date(),
            paymentAmount: collectionInfo.collected_amount,
            paymentMode: collectionInfo.collected_mode,
            paymentDate: collectionInfo.collected_date,
            referenceNo: collectionInfo.reference_no,
            discountAmount: collectionInfo.discount_amount,
            settlementAmount: collectionInfo.settlement_amount,
            status: collectedLead.status,
            createdAt: collectionInfo.created_at,
            employerName: employerName,
          };
        },
      );

      collections = collections.concat(collectionInfo);
    }),
  );

  const collectionData = {
    collections,
    collectedLeadsCount,
  };
  return collectionData;
};

const getWaiverRequests = async ({
  limit,
  offset,
  searchparam,
  clientId,
}: {
  limit: number;
  offset: number;
  searchparam?: string;
  clientId: string;
}) => {
  const allWaiverRequests = await leadsModel.getWaiverRequests({
    limit,
    offset,
    searchparam,
    clientId,
  });

  const waiverRequestsCount = await leadsModel.getWaiverRequestsCount({
    searchparam,
    clientId,
  });

  const waiverRequests = allWaiverRequests.map(async (waiverRequest: any) => {
    const customer = await customerModel.getCustomerById({
      customer_id: waiverRequest.customer_id,
      clientId,
    });

    const loan = await loanModel.getLoanByLeadId({
      leadId: waiverRequest.lead_id,
      clientId,
    });

    const approvalDetails = await approvalModel.getApproval({
      clientId,
      leadId: waiverRequest.lead_id,
    });

    const clientDetails = await clientModel.getClient({ clientId });

    const collections = await collectionModel.getCollections({
      leadId: waiverRequest.lead_id,
      clientId,
    });

    const principal = approvalDetails?.loan_amt_approved || 0;
    const roi = approvalDetails?.roi || 0;
    const tenure = approvalDetails?.tenure || 0;
    const repayDate = approvalDetails?.repay_date || new Date();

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

    const { currentRepayAmount, penaltyInterest } = getCurrentRepayAmount({
      principal,
      roi,
      tenure,
      currentDate,
      amtApproved: principal,
      collections,
      penaltyRoi,
      disbursalDate: loan?.disbursal_date || new Date(),
      repaymentDate: repayDate,
    });

    const daysPastDue = differenceInCalendarDays(
      new Date(),
      approvalDetails?.repay_date || new Date(),
    );

    return {
      id: waiverRequest.lead_id,
      daysPastDue,
      loanNo: waiverRequest.approval?.loan_no || '',
      name: customer?.name || '',
      approvalAmount: waiverRequest.approval?.loan_amt_approved || 0,
      repayAmount: currentRepayAmount,
      repayDate: approvalDetails?.repay_date || new Date(),
      penalty: Math.round(penaltyInterest * 100) / 100 || 0,
      waiverAmountType: loan?.waiver_request_type || 'Other',
      waiverAmount: loan?.waiver_request_amount || 0,
      actualRepaymentAmount:
        currentRepayAmount - (loan?.waiver_request_amount || 0),
      status: waiverRequest.waiver_approval || 'Requested',
    };
  });

  const waiverRequestData = {
    waiverRequests: await Promise.all(waiverRequests),
    waiverRequestsCount,
  };
  return waiverRequestData;
};

// const getMasterCollectionData = async ({
//   searchparam,
//   limit,
//   offset,
//   startDate,
//   endDate,
//   clientId,
// }: {
//   searchparam: string;
//   limit: number;
//   offset: number;
//   startDate?: Date;
//   endDate?: Date;
//   clientId: string;
// }) => {
//   const allLoans = await loanModel.getAllDisbursedLoan({
//     searchparam,
//     limit,
//     offset,
//     startDate,
//     endDate,
//     clientId,
//   });

//   const collectionsCount = await loanModel.getAllDisbursedLoanCount({
//     startDate,
//     endDate,
//     clientId,
//   });

//   const collections = allLoans.map(async (loan: any) => {
//     const leadDetails = await leadsModel.getLeadById({
//       leadId: loan.lead_id,
//       clientId,
//     });

//     let collectionUserName: string;

//     if (leadDetails?.collection_user_id === null) {
//       collectionUserName = 'None';
//     } else {
//       const collectionUser = await userModel.getUser({
//         userId: leadDetails?.collection_user_id || '',
//         clientId,
//       });
//       collectionUserName = collectionUser?.name || '';
//     }

//     const customerDetails = await customerModel.getCustomerById({
//       customer_id: loan.customer_id,
//       clientId,
//     });

//     const approval = await approvalModel.getApproval({
//       leadId: loan.lead_id,
//       clientId,
//     });

//     const approvalAmount = approval?.loan_amt_approved || 0;
//     const roi = approval?.roi || 0;
//     const repayDate = approval?.repay_date || new Date();
//     const repayAmount =
//       approvalAmount *
//       roi *
//       differenceInCalendarDays(repayDate, loan.disbursal_date) *
//       0.01;

//     let penalty = 0;

//     if (repayDate < new Date() && leadDetails?.status === 'Disbursed') {
//       penalty =
//         approvalAmount *
//         differenceInCalendarDays(new Date(), repayDate) *
//         (roi + 0.25) *
//         0.01;
//     }

//     return {
//       id: loan.lead_id,
//       collectionUser: collectionUserName || '',
//       loanNo: loan.loan_no || '',
//       customerName: customerDetails?.name || '',
//       mobileNo: customerDetails?.mobile || '',
//       loanAmount: approval?.loan_amt_approved || 0,
//       disbursalDate: loan.disbursal_date,
//       repayAmount: Math.round(repayAmount * 100) / 100,
//       repayDate,
//       penalty: Math.round(penalty * 100) / 100 || 0,
//       status:
//         // set as Due if status disbursed and penalty < 0 else Overdue, otherwise status of lead
//         leadDetails?.status === 'Disbursed'
//           ? penalty > 0
//             ? 'Overdue'
//             : 'Due'
//           : leadDetails?.status || 'Disbursed',
//       remarks: loan?.remarks || '',
//     };
//   });

//   return {
//     collections: await Promise.all(collections),
//     collectionsCount,
//   };
// };

const getMasterCollectionData = async ({
  searchparam,
  limit,
  offset,
  startDate,
  endDate,
  clientId,
}: {
  searchparam: string;
  limit: number;
  offset: number;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  try {
    const [allLoans, collectionsCount] = await Promise.all([
      loanModel.getAllDisbursedLoan({
        searchparam,
        limit,
        offset,
        startDate,
        endDate,
        clientId,
      }),
      loanModel.getAllDisbursedLoanCount({
        startDate,
        endDate,
        clientId,
      }),
    ]);

    const leadIds = allLoans.map((loan) => loan.lead_id);
    const customerIds = allLoans.map((loan) => loan.customer_id);
    const userIds = allLoans.map((loan) => loan.disbursed_by);

    const [
      leadDetailsList,
      customerDetailsList,
      userDetailsList,
      approvalsList,
      referencesList,
      addressesList,
      autoDecisionsList,
      collectionsList,
      mandatesList,
      customerOtpList,
      documentsList,
    ] = await Promise.all([
      customerModel.getLeadsByIds({ leadIds, clientId }),
      customerModel.getCustomersByIds({ customerIds, clientId }),
      userModel.getUsersByIds({ userIds, clientId }),
      prisma.approval
        .findMany({
          where: {
            lead_id: { in: leadIds },
            client_id: clientId,
          },
        })
        .catch((error) => {
          console.warn('approval query failed:', error.message);
          return [];
        }),
      prisma.reference
        .findMany({
          where: {
            customer_id: { in: customerIds },
          },
        })
        .catch((error) => {
          console.warn('reference query failed:', error.message);
          return [];
        }),
      prisma.address
        .findMany({
          where: {
            customer_id: { in: customerIds },
          },
        })
        .catch((error) => {
          console.warn('address query failed:', error.message);
          return [];
        }),
      // Try bulk query first, fallback to individual queries if needed
      (async () => {
        logger.info(
          `[getMasterCollectionData] Fetching auto_decision for ${leadIds.length} leads`,
        );
        try {
          // Try bulk query first
          const autoDecisions = await prisma.auto_decision.findMany({
            where: {
              lead_id: { in: leadIds },
              client_id: clientId,
            },
            select: {
              lead_id: true,
              client_id: true,
              cbs_risk_grade_v1: true,
              bre_mask_approve_bank: true,
              bre_amt_to_give: true,
            },
          });
          logger.info(
            `[getMasterCollectionData] Bulk auto_decision query successful: ${autoDecisions.length} records found`,
          );
          return autoDecisions;
        } catch (bulkError: any) {
          logger.warn(
            `[getMasterCollectionData] Bulk auto_decision query failed: ${bulkError.message}`,
          );
          logger.info(
            `[getMasterCollectionData] Falling back to individual queries for auto_decision`,
          );

          // Fallback to individual queries
          const results = await Promise.allSettled(
            leadIds.map(async (leadId) => {
              try {
                logger.debug(
                  `[getMasterCollectionData] Fetching auto_decision for lead_id: ${leadId}`,
                );
                const autoDecision = await prisma.auto_decision.findFirst({
                  where: {
                    lead_id: leadId,
                    client_id: clientId,
                  },
                  select: {
                    lead_id: true,
                    client_id: true,
                    cbs_risk_grade_v1: true,
                    bre_mask_approve_bank: true,
                    bre_amt_to_give: true,
                  },
                });
                if (autoDecision) {
                  logger.debug(
                    `[getMasterCollectionData] Found auto_decision for lead_id ${leadId}`,
                  );
                } else {
                  logger.debug(
                    `[getMasterCollectionData] No auto_decision found for lead_id ${leadId}`,
                  );
                }
                return autoDecision;
              } catch (error: any) {
                logger.error(
                  `[getMasterCollectionData] auto_decision query failed for lead_id ${leadId}:`,
                  {
                    message: error.message,
                    code: error.code,
                    stack: error.stack?.split('\n')[0],
                  },
                );
                return null;
              }
            }),
          );

          const successfulResults = results
            .filter(
              (result): result is PromiseFulfilledResult<any> =>
                result.status === 'fulfilled' && result.value !== null,
            )
            .map((result) => result.value);

          logger.info(
            `[getMasterCollectionData] Individual auto_decision queries completed: ${successfulResults.length}/${leadIds.length} successful`,
          );
          return successfulResults;
        }
      })(),
      prisma.collection
        .findMany({
          where: {
            lead_id: { in: leadIds },
          },
          select: {
            lead_id: true,
            collected_date: true,
            penal_paid: true,
            collected_amount: true,
            created_at: true,
            reference_no: true,
          },
          orderBy: {
            created_at: 'desc',
          },
        })
        .catch((error) => {
          console.warn('collection query failed:', error.message);
          return [];
        }),
      prisma.mandate
        .findMany({
          where: {
            customer_id: { in: customerIds },
          },
          select: {
            customer_id: true,
            token_id: true,
          },
        })
        .catch((error) => {
          console.warn('mandate query failed:', error.message);
          return [];
        }),
      Promise.resolve([]),
      prisma.document
        .findMany({
          where: {
            lead_id: { in: leadIds },
            document_type: { in: ['Bank_Statement', 'Aa_Bank_Statement'] },
            status: 'Verified',
          },
          select: {
            lead_id: true,
            document_type: true,
            status: true,
          },
        })
        .catch((error: any) => {
          console.warn('documents query failed:', error.message);
          return [];
        }),
    ]);

    const approvalsMap = new Map(
      approvalsList.map((approval) => [approval.lead_id, approval]),
    );
    const referencesMap = new Map();
    referencesList.forEach((ref) => {
      if (!referencesMap.has(ref.customer_id)) {
        referencesMap.set(ref.customer_id, []);
      }
      referencesMap.get(ref.customer_id).push(ref);
    });
    const addressesMap = new Map();
    addressesList.forEach((addr) => {
      if (!addressesMap.has(addr.customer_id)) {
        addressesMap.set(addr.customer_id, []);
      }
      addressesMap.get(addr.customer_id).push(addr);
    });
    const autoDecisionsMap = new Map(
      autoDecisionsList.map((decision: any) => [decision.lead_id, decision]),
    );
    const collectionsMap = new Map();
    const collectionsAmountMap = new Map();
    collectionsList.forEach((collection) => {
      if (!collectionsMap.has(collection.lead_id)) {
        collectionsMap.set(collection.lead_id, []);
        collectionsAmountMap.set(collection.lead_id, 0);
      }
      collectionsMap.get(collection.lead_id).push(collection);

      // Sum collected_amount for each lead_id
      const currentTotal = collectionsAmountMap.get(collection.lead_id) || 0;
      collectionsAmountMap.set(
        collection.lead_id,
        currentTotal + (collection.collected_amount || 0),
      );
    });
    const mandatesMap = new Map(
      mandatesList.map((mandate) => [mandate.customer_id, mandate]),
    );
    const documentsMap = new Map();
    documentsList.forEach((doc) => {
      if (!documentsMap.has(doc.lead_id)) {
        documentsMap.set(doc.lead_id, []);
      }
      documentsMap.get(doc.lead_id).push(doc);
    });

    const mobileNumbers = customerDetailsList
      .map((c) => c.mobile)
      .filter(Boolean);
    const customerOtpListActual = await prisma.customer_otp.findMany({
      where: {
        customer_mobile_no: { in: mobileNumbers },
      },
      select: {
        customer_mobile_no: true,
        updatedAt: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });
    const customerOtpMap = new Map(
      customerOtpListActual.map((otp) => [otp.customer_mobile_no, otp]),
    );

    const collections = allLoans.map((loan: any) => {
      const leadDetails = leadDetailsList.find(
        (lead) => lead.lead_id === loan.lead_id,
      );
      const customerDetails = customerDetailsList.find(
        (customer) => customer.customer_id === loan.customer_id,
      );
      const disbursedBy = userDetailsList.find(
        (user) => user.user_id === loan.disbursed_by,
      );

      const approval = approvalsMap.get(loan.lead_id);

      const referenceDetails = referencesMap.get(loan.customer_id) || [];

      const customerAddress = addressesMap.get(loan.customer_id) || [];

      const autoDecision = autoDecisionsMap.get(loan.lead_id);

      const collectionData = collectionsMap.get(loan.lead_id)?.[0];
      const totalCollectedAmount = collectionsAmountMap.get(loan.lead_id) || 0;

      const mandateData = mandatesMap.get(loan.customer_id);

      const bankingDocuments = documentsMap.get(loan.lead_id) || [];
      const hasBankingDocument = bankingDocuments.some(
        (doc: any) =>
          (doc.document_type === 'Bank_Statement' ||
            doc.document_type === 'Aa_Bank_Statement') &&
          doc.status === 'Verified',
      );

      const rawUtmSource = leadDetails?.utm_source || '';
      const utmSource = rawUtmSource === 'reloan' ? 'reloan' : 'fresh';

      const customerOtpData = customerDetails?.mobile
        ? customerOtpMap.get(customerDetails.mobile)
        : undefined;

      const principal = approval?.loan_amt_approved ?? 0;
      const roi = approval?.roi ?? 0;
      // const tenure = approval?.tenure ?? 0;
      const repayDate = approval?.repay_date ?? new Date();

      const tenure =
        differenceInCalendarDays(repayDate, loan.disbursal_date) || 0;

      const calculatedRepayAmount = principal + principal * roi * tenure * 0.01;

      const approvalAmount = approval?.loan_amt_approved || 0;
      const daysPastDue = differenceInCalendarDays(
        new Date(),
        approval?.repay_date || new Date(),
      );
      const repayAmount =
       approvalAmount + (approvalAmount *
        roi *
        differenceInCalendarDays(repayDate, loan.disbursal_date) *
        0.01);

      let penalty = 0;

      if (repayDate < new Date() && leadDetails?.status === 'Disbursed') {
        penalty =
          approvalAmount *
          differenceInCalendarDays(new Date(), repayDate) *
          (roi + 0.25) *
          0.01;
      }
      return {
        id: loan.lead_id,
        loan_id: loan.loan_id,
        collectionUser: leadDetails?.collection_user_id
          ? (userDetailsList.find(
              (u) => u.user_id === leadDetails.collection_user_id,
            )?.name ?? 'None')
          : 'None',
        loanNo: loan.loan_no || '',
        roi: approval?.roi || '',
        credited_by: disbursedBy?.name || '',
        tenure: approval?.tenure || '',
        customerName: customerDetails?.name || '',
        email: customerDetails?.email || '',
        mobileNo: customerDetails?.mobile || '',
        ReferenceName1: referenceDetails[0]?.name || '',
        ReferenceMobile1: referenceDetails[0]?.mobile || '',
        ReferenceName2: referenceDetails[1]?.name || '',
        ReferenceMobile2: referenceDetails[1]?.mobile || '',
        CompanyName: leadDetails?.Company_name || '',
        OfficeAddress: leadDetails?.Office_Address || '',
        CurrentAddress: customerAddress[0]?.address || '',
        PincodeCurr: customerAddress[0]?.pincode || '',
        PincodePer: customerAddress[0]?.pincode || '',
        PermanentAddress: customerAddress[1]?.address || '',
        State: leadDetails?.state || '',
        loanAmount: approval?.loan_amt_approved || 0,
        disbursalDate: loan.disbursal_date
          ? moment
              .parseZone(loan.disbursal_date)
              .tz('Asia/Kolkata')
              .format('YYYY-MM-DD')
          : '',
        DPD: daysPastDue || '',
        repayAmount: Math.round(repayAmount * 100) / 100,
        repayDate: repayDate ? format(new Date(repayDate), 'yyyy-MM-dd') : '',
        penalty: Math.round(penalty * 100) / 100 || 0,
        status:
          // set as Due if status disbursed and penalty < 0 else Overdue, otherwise status of lead
          leadDetails?.status === 'Disbursed'
            ? penalty > 0
              ? 'Overdue'
              : 'Due'
            : leadDetails?.status || 'Disbursed',
        remarks: loan?.remarks || '',
        SalaryMode: leadDetails?.salary_mode || '',
        MonthlySalary: leadDetails?.monthly_income || '',
        ApprovedDate: approval?.created_at
          ? moment
              .parseZone(approval.created_at)
              .tz('Asia/Kolkata')
              .format('YYYY-MM-DD')
          : '',
        RiskGrade: autoDecision?.cbs_risk_grade_v1 || '',
        collectedDate: collectionData?.collected_date
          ? moment
              .parseZone(collectionData.collected_date)
              .tz('Asia/Kolkata')
              .format('YYYY-MM-DD')
          : null,
        token_id: mandateData?.token_id || '',
        utm_source: utmSource,
        repayAmountNotCurrent: calculatedRepayAmount,
        penaltyOverdue: collectionData?.penal_paid || '',
        lastLogin: customerOtpData?.updatedAt
          ? moment
              .parseZone(customerOtpData.updatedAt)
              .tz('Asia/Kolkata')
              .format('YYYY-MM-DD')
          : null,
        bankingAmount: autoDecision?.bre_amt_to_give || '',
        bankingGrade: autoDecision?.bre_mask_approve_bank || 0,
        isBanking: hasBankingDocument,
        totalCollectedAmount: totalCollectedAmount,
        paymentID: collectionData?.reference_no || '',
      };
    });

    return {
      collections,
      collectionsCount,
    };
  } catch (error: any) {
    console.error('[getMasterCollectionData] Fatal error occurred:', {
      message: error.message,
      code: error.code,
      stack: error.stack?.split('\n').slice(0, 5),
    });
    throw error;
  }
};

const getExtensionAmount = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const approvalDetails = await approvalModel.getApproval({ leadId, clientId });

  const loan = await loanModel.getLoanByLeadId({
    leadId,
    clientId,
  });

  const clientDetails = await clientModel.getClient({ clientId });

  const collections = await collectionModel.getCollections({
    leadId,
    clientId,
  });

  const principal = approvalDetails?.loan_amt_approved || 0;
  const processingFees = approvalDetails?.processing_fee || 0;
  const gstFee = processingFees * 0.18;
  const roi = approvalDetails?.roi || 0;
  const tenure = approvalDetails?.tenure || 0;
  const repayDate = approvalDetails?.repay_date || new Date();
  const penaltyRoi = clientDetails?.client_penalty_roi || 0.5; // Corrected penalty rate of interest
  const currentDate =
    collections.at(0)?.status === 'Closed'
      ? parse(
          format(collections.at(0)?.collected_date || new Date(), 'dd-MM-yyyy'),
          'dd-MM-yyyy',
          new Date(),
        )
      : new Date();

  const { currentRepayAmount, penaltyInterest, totalInterest } =
    getCurrentRepayAmount({
      principal,
      roi,
      tenure,
      currentDate,
      amtApproved: principal,
      collections,
      penaltyRoi,
      disbursalDate: loan?.disbursal_date || new Date(),
      repaymentDate: repayDate,
    });

  const extensionAmount =
    totalInterest + penaltyInterest + processingFees + gstFee;

  return {
    approvalAmount: principal,
    currentRepayAmount,
    totalInterest,
    penaltyInterest,
    extensionAmount,
  };
};

const getCollectionDocument = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const documents = await collectionModel.getCollectionDocument({
    leadId,
    clientId,
  });

  const collectionDocuments = documents.map(async (document: any) => {
    // const signedUrl = await getSignedURLForS3(document.document_url);
    const signedUrl = '/HELLOURL';
    return {
      documentId: document.document_id,
      url: signedUrl,
    };
  });

  return await Promise.all(collectionDocuments);
};

const getCollectionOverview = async ({
  month,
  year,
  clientId,
  userId,
}: {
  month: string;
  year: number;
  clientId: string;
  userId: string;
}) => {
  try {
    let db = getKnexInstance();

    const userDetails = await userModel.getUser({ userId, clientId });

    // * only admin and accounts can view all collections
    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Service' ||
      userDetails?.role === 'Collection_Manager'
    ) {
      function getMonthStartDate(
        monthName: string,
        year: number = new Date().getFullYear(),
      ): string {
        // Convert month name to number
        const monthIndex = new Date(`${monthName} 1, ${year}`).getMonth(); // 0-based (0=Jan)

        // Format to YYYY-MM-01
        const month = (monthIndex + 1).toString().padStart(2, '0');
        return `${year}-${month}-01`;
      }

      const startDate = getMonthStartDate(month, year);

      //     const query = await db
      //       .with('date_series', (qb) => {
      //         qb.select(
      //           db.raw(
      //             `
      //     gs::date AS report_date
      //     FROM generate_series(
      //         date_trunc('month', ?::date),
      //         LEAST(
      //           date_trunc('month', ?::date) + interval '1 month - 1 day'
      //         ),
      //         interval '1 day'
      //     ) gs
      //     `,
      //             [startDate, startDate],
      //           ),
      //         );
      //       })
      //       .select([
      //         db.raw('ds.report_date AS repay_date'),

      //         // Total Disbursed
      //         db.raw('COUNT(DISTINCT l.lead_id) AS total_disbursed'),
      //         db.raw('SUM(a.loan_amt_approved) AS total_disbursed_amt'),

      //         // Collected / Remaining
      //         db.raw(
      //           'SUM(CASE WHEN c.collected_date IS NOT NULL THEN a.loan_amt_approved ELSE 0 END) AS total_collected_amt',
      //         ),
      //         db.raw(
      //           '(SUM(a.loan_amt_approved) - SUM(CASE WHEN c.collected_date IS NOT NULL THEN a.loan_amt_approved ELSE 0 END)) AS total_remaining_amt',
      //         ),
      //         db.raw(
      //           `ROUND((
      //           (100.0 * SUM(CASE WHEN c.collected_date IS NOT NULL THEN a.loan_amt_approved ELSE 0 END)
      //           / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      //       )::numeric, 2) AS percent_total_collected_amt`,
      //         ),
      //         db.raw(
      //           'COUNT(DISTINCT l.lead_id) - COUNT(DISTINCT c.lead_id) AS total_remaining',
      //         ),

      //         // Before Due Date (Amount and Percentage)
      //         db.raw(
      //           `SUM(
      //   CASE
      //     WHEN c.collected_date::date < a.repay_date::date
      //     THEN a.loan_amt_approved ELSE 0
      //   END
      // ) AS collected_before_due`,
      //         ),
      //         db.raw(
      //           `ROUND(
      //   (100.0 * SUM(
      //     CASE
      //       WHEN c.collected_date::date < a.repay_date::date
      //       THEN a.loan_amt_approved ELSE 0
      //     END
      //   ) / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      // , 2) AS percent_before_due`,
      //         ),

      //         // On Due Date (Amount and Percentage)
      //         db.raw(
      //           `SUM(
      //   CASE
      //     WHEN c.collected_date::date = a.repay_date::date
      //     THEN a.loan_amt_approved ELSE 0
      //   END
      // ) AS collected_day_0`,
      //         ),
      //         db.raw(
      //           `ROUND(
      //   (100.0 * SUM(
      //     CASE
      //       WHEN c.collected_date::date = a.repay_date::date
      //       THEN a.loan_amt_approved ELSE 0
      //     END
      //   ) / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      // , 2) AS percent_day_0`,
      //         ),

      //         // 1–3 Days After Due Date (Amount and Percentage)
      //         db.raw(
      //           `SUM(
      //   CASE
      //     WHEN c.collected_date::date > a.repay_date::date
      //      AND c.collected_date::date <= a.repay_date::date + INTERVAL '3 days'
      //     THEN a.loan_amt_approved ELSE 0
      //   END
      // ) AS collected_day_1_3`,
      //         ),
      //         db.raw(
      //           `ROUND(
      //   (100.0 * SUM(
      //     CASE
      //       WHEN c.collected_date::date > a.repay_date::date
      //        AND c.collected_date::date <= a.repay_date::date + INTERVAL '3 days'
      //       THEN a.loan_amt_approved ELSE 0
      //     END
      //   ) / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      // , 2) AS percent_day_1_3`,
      //         ),

      //         // 4–10 Days After Due Date (Amount and Percentage)
      //         db.raw(
      //           `SUM(
      //   CASE
      //     WHEN c.collected_date::date > a.repay_date::date + INTERVAL '3 days'
      //      AND c.collected_date::date <= a.repay_date::date + INTERVAL '10 days'
      //     THEN a.loan_amt_approved ELSE 0
      //   END
      // ) AS collected_day_4_10`,
      //         ),
      //         db.raw(
      //           `ROUND(
      //   (100.0 * SUM(
      //     CASE
      //       WHEN c.collected_date::date > a.repay_date::date + INTERVAL '3 days'
      //        AND c.collected_date::date <= a.repay_date::date + INTERVAL '10 days'
      //       THEN a.loan_amt_approved ELSE 0
      //     END
      //   ) / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      // , 2) AS percent_day_4_10`,
      //         ),

      //         // 11–40 Days After Due Date (Amount and Percentage)
      //         db.raw(
      //           `SUM(
      //   CASE
      //     WHEN c.collected_date::date > a.repay_date::date + INTERVAL '10 days'
      //      AND c.collected_date::date <= a.repay_date::date + INTERVAL '40 days'
      //     THEN a.loan_amt_approved ELSE 0
      //   END
      // ) AS collected_day_11_40`,
      //         ),
      //         db.raw(
      //           `ROUND(
      //   (100.0 * SUM(
      //     CASE
      //       WHEN c.collected_date::date > a.repay_date::date + INTERVAL '10 days'
      //        AND c.collected_date::date <= a.repay_date::date + INTERVAL '40 days'
      //       THEN a.loan_amt_approved ELSE 0
      //     END
      //   ) / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      // , 2) AS percent_day_11_40`,
      //         ),

      //         db.raw(
      //           `SUM(
      //   CASE
      //     WHEN c.collected_date::date > a.repay_date::date + INTERVAL '40 days'
      //     THEN a.loan_amt_approved ELSE 0
      //   END
      // ) AS collected_day_40_plus`,
      //         ),

      //         db.raw(
      //           `ROUND(
      //   (100.0 * SUM(
      //     CASE
      //       WHEN c.collected_date::date > a.repay_date::date + INTERVAL '40 days'
      //       THEN a.loan_amt_approved ELSE 0
      //     END
      //   ) / NULLIF(SUM(a.loan_amt_approved), 0))::numeric
      // , 2) AS percent_day_40_plus`,
      //         ),
      //       ])
      //       .from('date_series as ds')
      //       .leftJoin(
      //         'approval as a',
      //         db.raw('a.repay_date::date = ds.report_date'),
      //       )
      //       .join('leads as l2', 'l2.lead_id', 'a.lead_id')
      //       .join('loan as l', function () {
      //         this.on('a.lead_id', '=', 'l.lead_id').andOn(
      //           'l.status',
      //           '=',
      //           db.raw("'Disbursed'"),
      //         );
      //       })
      //       .leftJoin('collection as c', 'c.lead_id', 'l.lead_id')
      //       .groupBy('ds.report_date')
      //       .orderBy('ds.report_date', 'asc');

      const query = await db
        .with('approval_unique', (qb) => {
          qb.select(
            'a.approval_id',
            'a.lead_id',
            db.raw('a.repay_date::date AS repay_date'),
            'a.loan_amt_approved',
          )
            .from('approval as a')
            .distinctOn('a.approval_id')
            .orderBy('a.approval_id')
            .orderBy('a.repay_date', 'desc');
        })
        .with('collection_unique', (qb: Knex.QueryBuilder) => {
          qb.select('c.lead_id')
            .max('c.collected_date as collected_date')
            .from((sub: Knex.QueryBuilder) => {
              sub
                .select(
                  db.raw(`
              DISTINCT ON (collection_id)
              collection_id,
              lead_id,
              collected_date::date AS collected_date
            `),
                )
                .from('collection')
                .orderBy('collection_id', 'asc')
                .as('c');
            })
            .groupBy('c.lead_id');
        })
        .with('date_series', (qb) => {
          qb.select(db.raw('gs::date AS report_date')).from(
            db.raw(
              `
          generate_series(
            date_trunc('month', ?::date),
            date_trunc('month', ?::date) + interval '1 month - 1 day',
            interval '1 day'
          ) gs
        `,
              [startDate, startDate],
            ),
          );
        })
        .select([
          'ds.report_date AS repay_date',
          db.raw('COUNT(DISTINCT l.lead_id) AS total_disbursed'),
          db.raw('SUM(au.loan_amt_approved) AS total_disbursed_amt'),
          db.raw(`
        SUM(CASE WHEN cu.collected_date IS NOT NULL THEN au.loan_amt_approved ELSE 0 END) AS total_collected_amt
      `),
          db.raw(`
        (SUM(au.loan_amt_approved) - SUM(CASE WHEN cu.collected_date IS NOT NULL THEN au.loan_amt_approved ELSE 0 END)) AS total_remaining_amt
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE WHEN cu.collected_date IS NOT NULL THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_total_collected_amt
      `),
          db.raw(`
        COUNT(DISTINCT l.lead_id) - COUNT(DISTINCT cu.lead_id) AS total_remaining
      `),
          db.raw(`
        SUM(CASE WHEN cu.collected_date < au.repay_date THEN au.loan_amt_approved ELSE 0 END) AS collected_before_due
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE WHEN cu.collected_date < au.repay_date THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_before_due
      `),
          db.raw(`
        SUM(CASE WHEN cu.collected_date = au.repay_date THEN au.loan_amt_approved ELSE 0 END) AS collected_day_0
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE WHEN cu.collected_date = au.repay_date THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_day_0
      `),
          db.raw(`
        SUM(CASE
          WHEN cu.collected_date > au.repay_date AND cu.collected_date <= au.repay_date + INTERVAL '3 days'
          THEN au.loan_amt_approved ELSE 0 END
        ) AS collected_day_1_3
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE
              WHEN cu.collected_date > au.repay_date AND cu.collected_date <= au.repay_date + INTERVAL '3 days'
              THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_day_1_3
      `),
          db.raw(`
        SUM(CASE
          WHEN cu.collected_date > au.repay_date + INTERVAL '3 days'
           AND cu.collected_date <= au.repay_date + INTERVAL '10 days'
          THEN au.loan_amt_approved ELSE 0 END
        ) AS collected_day_4_10
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE
              WHEN cu.collected_date > au.repay_date + INTERVAL '3 days'
               AND cu.collected_date <= au.repay_date + INTERVAL '10 days'
              THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_day_4_10
      `),
          db.raw(`
        SUM(CASE
          WHEN cu.collected_date > au.repay_date + INTERVAL '10 days'
           AND cu.collected_date <= au.repay_date + INTERVAL '40 days'
          THEN au.loan_amt_approved ELSE 0 END
        ) AS collected_day_11_40
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE
              WHEN cu.collected_date > au.repay_date + INTERVAL '10 days'
               AND cu.collected_date <= au.repay_date + INTERVAL '40 days'
              THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_day_11_40
      `),
          db.raw(`
        SUM(CASE
          WHEN cu.collected_date > au.repay_date + INTERVAL '40 days'
          THEN au.loan_amt_approved ELSE 0 END
        ) AS collected_day_40_plus
      `),
          db.raw(`
        CONCAT(
          ROUND(
            (100.0 * SUM(CASE
              WHEN cu.collected_date > au.repay_date + INTERVAL '40 days'
              THEN au.loan_amt_approved ELSE 0 END)
            / NULLIF(SUM(au.loan_amt_approved), 0))::numeric, 2
          ),
          '%'
        ) AS percent_day_40_plus
      `),
        ])
        .from('date_series as ds')
        .leftJoin('approval_unique as au', 'au.repay_date', 'ds.report_date')
        .innerJoin('leads as l2', 'l2.lead_id', 'au.lead_id')
        .innerJoin('loan as l', function () {
          this.on('au.lead_id', '=', 'l.lead_id').andOn(
            'l.status',
            '=',
            db.raw('?', ['Disbursed']),
          );
        })
        .leftJoin('collection_unique as cu', 'cu.lead_id', 'l.lead_id')
        .groupBy('ds.report_date')
        .orderBy('ds.report_date', 'asc');

      return {
        query,
      };
    } else {
      return {
        message: 'No data found.',
      };
    }
  } catch (error: any) {
    console.error('[getMasterCollectionData] Fatal error occurred:', {
      message: error.message,
      code: error.code,
      stack: error.stack?.split('\n').slice(0, 5),
    });
    throw error;
  }
};

const getDisbursalOverview = async ({
  month,
  year,
  clientId,
  userId,
  utm_source,
}: {
  month: string;
  year: number;
  clientId: string;
  userId: string;
  utm_source: string;
}) => {
  try {
    let db = getKnexInstance();

    const userDetails = await userModel.getUser({ userId, clientId });

    // * only admin and accounts can view all collections
    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Service' ||
      userDetails?.role === 'Collection_Manager'
    ) {
      const monthIndex = new Date(`${month} 1, ${year}`).getMonth(); // 0-based
      const startDate = moment({ year, month: monthIndex, day: 1 });

      // If it's the current month → end at today, otherwise end at month's last day
      let endDate;
      if (moment().year() === year && moment().month() === monthIndex) {
        endDate = moment(); // today
      } else {
        endDate = startDate.clone().endOf('month'); // last day of month
      }

      const query = db
        .select([
          db.raw("date_trunc('day', l.created_at)::date as lead_created_date"),
          db.raw('COUNT(DISTINCT l.lead_id) AS total_leads'),
          db.raw(
            'COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END) AS total_approved_leads',
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT l.lead_id), 0), 2
            )::TEXT || '%' AS percent_approved_from_total_leads`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' THEN l.lead_id END) AS total_disbursed_leads`,
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END), 0), 2
            )::TEXT || '%' AS percent_disbursed_from_approved`,
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT l.lead_id), 0), 2
            )::TEXT || '%' AS percent_disbursed_from_leads`,
          ),
          // Day-wise approved and disbursed
          db.raw(
            `COUNT(DISTINCT CASE WHEN a.created_at::date = l.created_at::date THEN l.lead_id END) AS approved_day_0`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND a.created_at::date = l2.disbursal_date::date THEN l.lead_id END) AS disbursed_day_0`,
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND a.created_at::date = l2.disbursal_date::date THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END), 0), 2
            )::TEXT || '%' AS percent_disbursed_day_0_total`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN (a.created_at::date - l.created_at::date) BETWEEN 1 AND 3 THEN l.lead_id END) AS approved_day_1_3`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND (l2.disbursal_date::date - a.created_at::date) BETWEEN 1 AND 3 THEN l.lead_id END) AS disbursed_day_1_3`,
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND (l2.disbursal_date::date - a.created_at::date) BETWEEN 1 AND 3 THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END), 0), 2
            )::TEXT || '%' AS percent_disbursed_day_1_3_total`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN (a.created_at::date - l.created_at::date) BETWEEN 4 AND 10 THEN l.lead_id END) AS approved_day_4_10`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND (l2.disbursal_date::date - a.created_at::date) BETWEEN 4 AND 10 THEN l.lead_id END) AS disbursed_day_4_10`,
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND (l2.disbursal_date::date - a.created_at::date) BETWEEN 4 AND 10 THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END), 0), 2
            )::TEXT || '%' AS percent_disbursed_day_4_10_total`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN (a.created_at::date - l.created_at::date) BETWEEN 11 AND 30 THEN l.lead_id END) AS approved_day_11_30`,
          ),
          db.raw(
            `COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND (l2.disbursal_date::date - a.created_at::date) BETWEEN 11 AND 30 THEN l.lead_id END) AS disbursed_day_11_30`,
          ),
          db.raw(
            `ROUND(
              COUNT(DISTINCT CASE WHEN l2.status = 'Disbursed' AND (l2.disbursal_date::date - a.created_at::date) BETWEEN 11 AND 30 THEN l.lead_id END) * 100.0
              / NULLIF(COUNT(DISTINCT CASE WHEN a.lead_id IS NOT NULL THEN l.lead_id END), 0), 2
            )::TEXT || '%' AS percent_disbursed_day_11_30_total`,
          ),
        ])
        .from('customers as c')
        .join('leads as l', 'c.customer_id', 'l.customer_id')
        .leftJoin('approval as a', 'a.lead_id', 'l.lead_id')
        .leftJoin('loan as l2', 'l2.lead_id', 'l.lead_id')

        .whereRaw(`l.created_at::date BETWEEN ? AND ?`, [
          startDate.format('YYYY-MM-DD'),
          endDate.format('YYYY-MM-DD'),
        ])
        .groupByRaw("date_trunc('day', l.created_at)::date")
        .orderByRaw("date_trunc('day', l.created_at)::date ASC");

      // if (utm_source) {
      //   query.andWhere('l.utm_source', '=', utm_source);
      // }

      const result = await query;

      return {
        result,
      };
    } else {
      return {
        message: 'No data found.',
      };
    }
  } catch (error: any) {
    console.error('[getMasterCollectionData] Fatal error occurred:', {
      message: error.message,
      code: error.code,
      stack: error.stack?.split('\n').slice(0, 5),
    });
    throw error;
  }
};

const getDailyDisbursalAndCollection = async ({
  month,
  year,
  clientId,
  userId,
}: {
  month: string;
  year: number;
  clientId: string;
  userId: string;
}) => {
  try {
    let db = getKnexInstance();

    const userDetails = await userModel.getUser({ userId, clientId });

    // * only admin and accounts can view all data
    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Service' ||
      userDetails?.role === 'Collection_Manager'
    ) {
      function getMonthStartDate(
        monthName: string,
        year: number = new Date().getFullYear(),
      ): string {
        const monthIndex = new Date(`${monthName} 1, ${year}`).getMonth(); // 0-based
        const month = (monthIndex + 1).toString().padStart(2, '0');
        return `${year}-${month}-01`;
      }

      const startDate = getMonthStartDate(month, year);

      const query = await db
        .with('date_series', (qb) => {
          qb.select(
            db.raw(
              `
        gs::date AS report_date
        FROM generate_series(
          date_trunc('month', ?::date), 
          date_trunc('month', ?::date) + interval '1 month - 1 day',
          interval '1 day'
        ) gs
      `,
              [startDate, startDate],
            ),
          );
        })
        .with('disb', (qb) => {
          qb.select(
            db.raw('lo.disbursal_date::date AS dt'),
            db.raw('COUNT(DISTINCT lo.lead_id) AS disbursed_cases'),
            db.raw('COALESCE(SUM(ap.loan_amt_approved), 0) AS total_disbursed'),
          )
            .from('loan as lo')
            .join('approval as ap', 'ap.lead_id', 'lo.lead_id')
            .where('lo.status', 'Disbursed')
            .whereBetween('lo.disbursal_date', [
              startDate,
              db.raw(
                "date_trunc('month', ?::date) + interval '1 month - 1 second'",
                [startDate],
              ),
            ])
            .groupBy(db.raw('lo.disbursal_date::date'));
        })
        .with('col', (qb) => {
          qb.select(
            db.raw('c.collected_date::date AS dt'),
            db.raw('COUNT(*) AS collection_count'),
            db.raw('COALESCE(SUM(c.collected_amount), 0) AS total_collected'),
          )
            .from('collection as c')
            .whereNotNull('c.collected_date')
            .groupBy(db.raw('c.collected_date::date'));
        })
        .select([
          db.raw('ds.report_date AS date'),
          db.raw('COALESCE(d.disbursed_cases, 0) AS disbursed_cases'),
          db.raw('COALESCE(d.total_disbursed, 0) AS total_disbursed'),
          db.raw('COALESCE(c.collection_count, 0) AS collection_count'),
          db.raw('COALESCE(c.total_collected, 0) AS total_collected'),
        ])
        .from('date_series as ds')
        .leftJoin('disb as d', 'd.dt', 'ds.report_date')
        .leftJoin('col as c', 'c.dt', 'ds.report_date')
        .orderBy('ds.report_date', 'asc');

      return {
        query,
      };
    } else {
      return {
        message: 'No data found.',
      };
    }
  } catch (error: any) {
    console.error('[getDailyDisbursalAndCollection] Fatal error occurred:', {
      message: error.message,
      code: error.code,
      stack: error.stack?.split('\n').slice(0, 5),
    });
    throw error;
  }
};

const autoNash = async ({
  filePath,
  clientId,
  userId,
}: {
  filePath: string;
  clientId: string;
  userId: string;
}) => {
  try {
    const userDetails = await userModel.getUser({ userId, clientId });

    if (
      userDetails?.role === 'Admin' ||
      userDetails?.role === 'Collection_Manager'
    ) {
      const workbook = xlsx.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows: AutoNashFileUpload[] = xlsx.utils.sheet_to_json(sheet);

      const missingColumns = ['loan_no', 'amount'].filter(
        (col) => !Object.keys(rows[0] || {}).includes(col),
      );
      if (missingColumns.length > 0) {
        throw new Error(
          `Missing columns in Excel: ${missingColumns.join(', ')}`,
        );
      }
      const fileName = path.basename(filePath);

      const originalKey = `autoNash/original${uuid()}`;
      const successKey = `autoNash/success${uuid()}`;
      const failedKey = `autoNash/failed${uuid()}`;

      const originalUrl = await sendCustomEmail.uploadToS3(
        filePath,
        originalKey,
      );

      const successRows: any[] = [];
      const failedRows: any[] = [];

      for (const row of rows) {
        const { loan_no, amount } = row;

        let checkStatus = 'PASSED';
        let reason = '';

        if (!loan_no || !amount) {
          checkStatus = 'FAILED';
          reason = 'Missing loan_no or amount';
          failedRows.push({ ...row, check_status: checkStatus, reason });
          continue;
        }

        const loanData = await loanKnexModel.findOne({
          loan_no,
          client_id: clientId,
        });

        if (!loanData) {
          checkStatus = 'FAILED';
          reason = 'Loan not found';
          failedRows.push({ ...row, check_status: checkStatus, reason });
          continue;
        }

        const leadData = await leadsKnexModel.find({
          lead_id: loanData?.lead_id || '',
          client_id: clientId,
        });

        if (
          ![LeadStatus.DISBURSED, LeadStatus.PART_PAYMENT].includes(
            leadData.status,
          )
        ) {
          checkStatus = 'FAILED';
          reason = `Invalid lead status: ${leadData.status}`;
          failedRows.push({ ...row, check_status: checkStatus, reason });
          continue;
        }

        const approval = await approvalKnexModel.findOneApproval({
          lead_id: loanData?.lead_id || '',
          client_id: clientId,
        });

        if (!approval) {
          checkStatus = 'FAILED';
          reason = 'Approval record not found';
          failedRows.push({ ...row, check_status: status, reason });
          continue;
        }

        if (approval?.loan_amt_approved * 3 < amount) {
          checkStatus = 'FAILED';
          reason = 'Amount exceeds 3x approved limit';
          failedRows.push({ ...row, check_status: checkStatus, reason });
          continue;
        }

        const mandate = await mandateKnexModel.find({
          customer_id: loanData?.customer_id || '',
        });

        if (!mandate) {
          checkStatus = 'FAILED';
          reason = 'Mandate not found';
          failedRows.push({ ...row, check_status: checkStatus, reason });
          continue;
        }

        if (mandate?.status !== MandateStatus.CAPTURED) {
          checkStatus = 'FAILED';
          reason = `Mandate not captured (status: ${mandate.status})`;
          failedRows.push({ ...row, check_status: checkStatus, reason });
          continue;
        }

        successRows.push({ ...row, checkStatus, reason });
      }

      const baseName = path.basename(filePath, path.extname(filePath));
      const successPath = `${path.dirname(filePath)}/${baseName}_success.xlsx`;
      const failedPath = `${path.dirname(filePath)}/${baseName}_failed.xlsx`;
      const successFileName = `${baseName}_success.xlsx`;
      const failedFileName = `${baseName}_failed.xlsx`;

      const writeExcel = (rows: any[], file: string) => {
        const ws = xlsx.utils.json_to_sheet(rows);
        const wb = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(wb, ws, 'Results');
        xlsx.writeFile(wb, file);
      };

      writeExcel(successRows, successPath);
      writeExcel(failedRows, failedPath);

      await Promise.all([
        sendCustomEmail.uploadToS3(successPath, successKey),
        sendCustomEmail.uploadToS3(failedPath, failedKey),
      ]);

      [filePath, successPath, failedPath].forEach((p) => {
        fs.existsSync(p) && fs.unlinkSync(p);
      });

      await s3UploadKnexModel.insert({
        original_key: `${originalKey}/${fileName}`,
        success_key: `${successKey}/${successFileName}`,
        failed_key: `${failedKey}/${failedFileName}`,
        total_count: rows.length,
        success_count: successRows.length,
        failed_count: failedRows.length,
        uploaded_by: userId,
        type: UploadType.AUTO_NASH,
        client_id: clientId,
      });

      return {
        message: 'Excel processed and uploaded successfully',
      };
    }
  } catch (error: any) {
    console.error('[autoNash] Fatal error:', {
      message: error.message,
      code: error.code,
      stack: error.stack?.split('\n').slice(0, 5),
    });
    throw error.message;
  }
};

const getAutoNash = async ({
  clientId,
  userId,
  limit,
  offset,
  startDate,
  endDate,
}: {
  clientId: string;
  userId: string;
  limit: number;
  offset: number;
  startDate?: Date;
  endDate?: Date;
}) => {
  const db = getKnexInstance();

  const userDetails = await userModel.getUser({ userId, clientId });

  if (
    userDetails?.role === 'Admin' ||
    userDetails?.role === 'Collection_Manager'
  ) {
    let baseQuery = db('s3_uploads').where({ type: UploadType.AUTO_NASH });

    if (startDate) {
      baseQuery = baseQuery.where('created_at', '>=', startDate);
    }
    if (endDate) {
      baseQuery = baseQuery.where('created_at', '<=', endDate);
    }

    const totalCountResult = await baseQuery
      .clone()
      .count<{ count: string }[]>('* as count');
    const totalCount = parseInt(totalCountResult[0].count, 10);

    const autoNashData = await baseQuery
      .clone()
      .select(
        'original_key',
        'success_key',
        'failed_key',
        'uploaded_by',
        'type',
        'total_count',
        'success_count',
        'failed_count',
        'created_at',
        'updated_at',
        'cron_processed',
        'cron_processed_at',
      )
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);

    if (!autoNashData || autoNashData.length === 0) {
      return { message: 'No data found.' };
    }

    const keyFields: (keyof IS3Upload)[] = [
      'original_key',
      'success_key',
      'failed_key',
    ];

    const autoNashDataWithUrls = await Promise.all(
      autoNashData.map(async (record) => {
        const newRecord = { ...record } as Record<string, any>;
        if (record.uploaded_by) {
          const uploader = await userModel.getUser({
            userId: record.uploaded_by,
            clientId,
          });
          newRecord.uploaded_by = uploader?.name || 'Unknown';
        }

        return newRecord;
      }),
    );

    const res = {
      result: autoNashDataWithUrls,
      totalCount: Number(totalCount ?? 0),
      totalPages: calculateTotalPages(Number(totalCount ?? 0), limit),
    };

    return res;
  }
};

const nachTrack = async (
  payload: nachTrackPayload
) => {

  const { leadId } = payload;

  const nachData = await autoNashTrackingKnexModel.findRecords(
    { lead_id: leadId },
    ['loan_no','lead_id','customer_id', 'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature', 'recurring_status', 'created_at', 'updated_at' ],
    [{ column: "auto_nash_id", order: "desc" }],
  );

  const res = nachData.map((item) => {
    return{
      ...item,
      created_at: moment(item.created_at).format("DD-MM-YYYY"),
      updated_at: moment(item.updated_at).format("DD-MM-YYYY")
    }
  })

  return res
};

export const collectionService = {
  getCollections,
  getAllCollections,
  getWaiverRequests,
  getMasterCollectionData,
  getExtensionAmount,
  getCollectionDocument,
  getCollectionOverview,
  getDisbursalOverview,
  getDailyDisbursalAndCollection,
  autoNash,
  getAutoNash,
  nachTrack,
};
