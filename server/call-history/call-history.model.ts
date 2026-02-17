import { lead_status } from '@prisma/client';
import { prisma } from '../../prisma-client';
import { v4 as uuid } from 'uuid';
import { leadsModel } from '../leads/leads.model';
import { novuNotification } from '../novu/novu.model';
import { clientModel } from '../clients/clients.model';
import { report } from 'node:process';
import moment from 'moment';

//create call history
const createCallHistory = async ({
  customer_id,
  leadId,
  email,
  name,
  call_type,
  status,
  remark,
  called_by,
  clientId,
}: {
  customer_id: string;
  leadId: string;
  email?: string;
  name?: string;
  call_type: string;
  status: lead_status;
  remark: string;
  called_by: string;
  clientId: string;
}) => {
  const response = await prisma.call_history.create({
    data: {
      call_history_id: uuid(),
      customer_id,
      lead_id: leadId,
      called_by,
      call_type,
      status,
      remark,
      client_id: clientId,
    },
  });

  const leadStatus = await leadsModel.getLeadById({ leadId, clientId });

  await leadsModel.updateLeadStatus({
    leadId,
    status,
    clientId,
  });

  const clientDetails = await clientModel.getClient({ clientId });

  if (status === 'Interested') {
    if (email) {
      // await novuNotification.sendInterestedEmailToCustomer({
      //   id: customer_id,
      //   applicationNo: leadId,
      //   email,
      //   clientId,
      // });

      if (leadStatus?.gclid?.length !== 0) {
        await leadsModel.addLeadConversionName({
          clientId,
          leadId,
          conversionName: clientDetails?.eligible_leads_conversion_name || '',
        });
      }
    }
  } else if (status === 'Rejected' || status === 'Not_Eligible') {
    if (email) {
      // await novuNotification.sendRejectionEmailToCustomer({
      //   id: customer_id,
      //   email,
      //   clientId,
      // });
    }
  }

  return response;
};

//get all call history of a lead by leadId
const getCallHistoryByLeadId = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const response = await prisma.call_history.findMany({
    where: {
      lead_id: leadId,
      client_id: clientId,
    },
    orderBy: {
      created_at: 'desc',
    },
  });
  return response;
};

// callHistoryModel.ts
// const getCallHistoryCountsByUser = async ({
//   userId,
//   clientId,
//   startDate,
//   endDate,
//   reportFor
// }: {
//   userId: string;
//   clientId: string;
//   startDate?: any;
//   endDate?: any;
//   reportFor?: string;
// }) => {
//   const grouped = await prisma.call_history.groupBy({
//     by: ['status'],
//     where: {
//       called_by: userId,
//       client_id: clientId,
//       ...(startDate && endDate
//         ? {
//             created_at: {
//               gte: startDate,
//               lte: endDate,
//             },
//           }
//         : {}),
//     },
//     _count: {
//       status: true,
//     },
//   });

//   if(reportFor === 'Approved'){

//   let onHold = 0;
//   let autoDisbursal = 0;

//   for (const row of grouped) {
//     if (row.status === lead_status.Approved) onHold = row._count.status;
//     else if (row.status === lead_status.Auto_Disbursal) autoDisbursal = row._count.status;
//   }

//   return {autoDisbursal, onHold };

//   }

//   // build counts
//   let onHold = 0;
//   let approved = 0;
//   let rejected = 0;

//   for (const row of grouped) {
//     if (row.status === lead_status.Documents_Received) onHold = row._count.status;
//     else if (row.status === lead_status.Approved) approved = row._count.status;
//     else if (row.status === lead_status.Rejected) rejected = row._count.status;
//   }

//   return { approved, rejected, onHold };
// };

const getCallHistoryCountsByUser = async ({
  userId,
  clientId,
  startDate,
  endDate,
  reportFor,
}: {
  userId: string;
  clientId: string;
  startDate?: any;
  endDate?: any;
  reportFor?: string;
}) => {
  // Common date filter
  const dateFilter =
    startDate && endDate
      ? {
          created_at: {
            gte: moment(startDate).startOf('day').toDate(),
            lte: moment(endDate).endOf('day').toDate(),
          },
        }
      : {};

  // Always fetch call_history counts
  const groupedCallHistory = await prisma.call_history.groupBy({
    by: ['status'],
    where: {
      called_by: userId,
      client_id: clientId,
      ...dateFilter,
    },
    _count: { status: true },
  });

  // Convert grouped call history into an object for easy lookup
  const callHistoryCounts: Record<string, number> = {};
  for (const row of groupedCallHistory) {
    callHistoryCounts[row.status] = row._count.status;
  }

  // If reportFor is Approved → get Approved count from leads
  if (reportFor === 'Approved') {
    const approvedCount = await prisma.leads.count({
      where: {
        credit_manager_id: userId,
        client_id: clientId,
        status: lead_status.Approved,
      },
    });

    return {
      On_Hold: approvedCount,
      Auto_Disbursal: callHistoryCounts[lead_status.Auto_Disbursal] ?? 0,
    };
  }

  // If reportFor is Documents_Received → get it from leads
  if (reportFor === 'Documents_Received') {
    const docsReceivedCount = await prisma.leads.count({
      where: {
        credit_manager_id: userId,  
        client_id: clientId,
        status: lead_status.Documents_Received,
      },
    });

    return {
      On_Hold: docsReceivedCount,
      Approved: callHistoryCounts[lead_status.Approved] ?? 0,
      Rejected: callHistoryCounts[lead_status.Rejected] ?? 0,
    };
  }

};

export const callHistoryModel = {
  createCallHistory,
  getCallHistoryByLeadId,
  getCallHistoryCountsByUser,
};
