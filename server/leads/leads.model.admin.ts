import { lead_status } from '@prisma/client';
import { prisma } from '../../prisma-client';

//get all leads for admin

// const getAllLeadsAdmin = async ({
//   limit,
//   offset,
//   leadsFilter,
//   searchparam,
//   filterBy,
//   startDate,
//   endDate,
//   assigneeId,
//   clientId,
// }: {
//   limit?: number;
//   offset?: number;
//   leadsFilter?: lead_status;
//   searchparam?: string;
//   filterBy?: string;
//   startDate?: Date;
//   endDate?: Date;
//   assigneeId?: string | null;
//   clientId: string;
// }) => {
//   const response = await prisma.leads.findMany({
//     take: limit,
//     skip: offset,
//     where: {
//       status: leadsFilter,
//       client_id: clientId,
//       user_id: assigneeId,
//       created_at: {
//         gte: startDate,
//         lte: endDate,
//       },
//       OR: [
//         {
//           customers: {
//             name: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//         {
//           customers: {
//             mobile: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//         {
//           customers: {
//             pancard: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//         {
//           customers: {
//             email: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//         {
//           customers: {
//             aadhar_no: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//         {
//           city: {
//             contains: searchparam,
//             mode: 'insensitive',
//           },
//         },
//         {
//           state: {
//             contains: searchparam,
//             mode: 'insensitive',
//           },
//         },
//         {
//           approval: {
//             loan_no: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//       ],
//     },
//     orderBy: {
//       updated_at: 'desc',
//     },
//     include: {
//       approval: {
//         select: {
//           branch: true,
//           loan_type: true,
//           loan_amt_approved: true,
//           tenure: true,
//           roi: true,
//           repay_date: true,
//           processing_fee: true,
//           monthly_income: true,
//           cibil: true,
//           credited_by: true,
//           status: true,
//           updated_at: true,
//         },
//       },
//     },
//   });

//   return response;
// };

// const getAllLeadsAdmin = async ({
//   limit,
//   offset,
//   leadsFilter,
//   searchparam,
//   filterBy,
//   startDate,
//   endDate,
//   assigneeId,
//   creditManagerId,
//   clientId,
// }: {
//   limit?: number;
//   offset?: number;
//   leadsFilter?: lead_status;
//   searchparam?: string;
//   filterBy?: string;
//   startDate?: Date;
//   endDate?: Date;
//   assigneeId?: string | null;
//   creditManagerId?: string | null;
//   clientId: string;
// }) => {
//   const response = await prisma.leads.findMany({
//     take: limit,
//     skip: offset,
//     where: {
//       status: leadsFilter,
//       client_id: clientId,
//       user_id: assigneeId,
//       credit_manager_id: creditManagerId,
//       created_at: {
//         gte: startDate,
//         lte: endDate,
//       },
//       OR: [
//         {
//           customers: {
//             mobile: {
//               contains: searchparam,
//               mode: "insensitive",
//             },
//           },
//         },
//         {
//           approval: {
//             loan_no: {
//               contains: searchparam,
//               mode: "insensitive",
//             },
//           },
//         },
//       ],
//     },
//     orderBy: {
//       updated_at: "desc",
//     },
//     include: {
//       approval: {
//         select: {
//           branch: true,
//           loan_type: true,
//           loan_amt_approved: true,
//           tenure: true,
//           roi: true,
//           repay_date: true,
//           processing_fee: true,
//           monthly_income: true,
//           cibil: true,
//           credited_by: true,
//           status: true,
//           updated_at: true,
//         },
//       },
//     },
//   });

//   return response;
// };

const getAllLeadsAdmin = async ({
  limit = 10, // Default value to prevent full table scans
  offset = 0,
  leadsFilter,
  searchparam,
  filterBy,
  startDate,
  endDate,
  assigneeId,
  creditManagerId,
  clientId,
}: {
  limit?: number;
  offset?: number;
  leadsFilter?: lead_status;
  searchparam?: string;
  filterBy?: string;
  startDate?: Date;
  endDate?: Date;
  assigneeId?: string | null;
  creditManagerId?: string | null;
  clientId: string;
}) => {
  // Build the where conditions incrementally
  const whereConditions: any = {
    client_id: clientId,
  };

  // Add optional filters only if they exist
  if (leadsFilter) whereConditions.status = leadsFilter;
  if (assigneeId) whereConditions.user_id = assigneeId;
  if (creditManagerId) whereConditions.credit_manager_id = creditManagerId;

  // Date range condition
  // if (startDate || endDate) {
  //   whereConditions.created_at = {};
  //   if (startDate) whereConditions.created_at.gte = startDate;
  //   if (endDate) whereConditions.created_at.lte = endDate;
  // }
  if (startDate || endDate) {
    whereConditions.created_at = {};

    if (startDate) {
      const start = new Date(startDate);
      start.setUTCHours(0, 0, 0, 0);
      whereConditions.created_at.gte = start;
    }

    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      whereConditions.created_at.lte = end;
    }
  }

  // Search condition only if searchparam exists
  if (searchparam) {
    whereConditions.OR = [
      { customers: { mobile: { contains: searchparam, mode: 'insensitive' } } },
      { approval: { loan_no: { contains: searchparam, mode: 'insensitive' } } },
    ];
  }

  // Select only needed fields from approval
  const approvalSelect = {
    branch: true,
    loan_type: true,
    loan_amt_approved: true,
    tenure: true,
    roi: true,
    repay_date: true,
    processing_fee: true,
    monthly_income: true,
    cibil: true,
    credited_by: true,
    status: true,
    updated_at: true,
  };

  const response = await prisma.leads.findMany({
    take: limit,
    skip: offset,
    where: whereConditions,
    orderBy: {
      updated_at: 'desc', // Ensure there's an index on this field
    },
    include: {
      approval: {
        select: approvalSelect,
      },
    },
  });

  return response;
};

const getAllLeadsAdminCount = async ({
  leadsFilter,
  filterBy,
  searchparam,
  startDate,
  endDate,
  assigneeId,
  clientId,
  creditManagerId,
}: {
  leadsFilter: lead_status;
  filterBy: string;
  searchparam: string;
  startDate?: Date;
  endDate?: Date;
  assigneeId?: string | null;
  clientId: string;
  creditManagerId?: string;
}) => {
  // Create base where conditions
  const whereConditions: any = {
    client_id: clientId,
    status: leadsFilter,
  };

  // Add optional filters only if they are provided
  if (assigneeId) whereConditions.user_id = assigneeId;
  if (creditManagerId) whereConditions.credit_manager_id = creditManagerId;

  // Date range condition
  if (startDate || endDate) {
    whereConditions.created_at = {};
    if (startDate) whereConditions.created_at.gte = startDate;
    if (endDate) whereConditions.created_at.lte = endDate;
  }

  // Only add search conditions if searchparam is provided
  if (searchparam) {
    whereConditions.OR = [
      { customers: { name: { contains: searchparam, mode: 'insensitive' } } },
      { approval: { loan_no: { contains: searchparam, mode: 'insensitive' } } },
    ];
  }

  // Use select for count to reduce data transfer
  const response = await prisma.leads.count({
    where: whereConditions,
  });

  return response;
};

//get count of all leads
// const getAllLeadsAdminCount = async ({
//   leadsFilter,
//   filterBy,
//   searchparam,
//   startDate,
//   endDate,
//   assigneeId,
//   clientId,
//   creditManagerId
// }: {
//   leadsFilter: lead_status;
//   filterBy: string;
//   searchparam: string;
//   startDate?: Date;
//   endDate?: Date;
//   assigneeId?: string | null;
//   clientId: string;
//   creditManagerId?: string
// }) => {
//   const response = await prisma.leads.count({
//     where: {
//       client_id: clientId,
//       status: leadsFilter,
//       user_id: assigneeId,
//       credit_manager_id: creditManagerId,
//       created_at: {
//         gte: startDate,
//         lte: endDate,
//       },
//       OR: [
//         {
//           customers: {
//             name: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },

//         {
//           approval: {
//             loan_no: {
//               contains: searchparam,
//               mode: 'insensitive',
//             },
//           },
//         },
//       ],
//     },
//   });

//   return response;
// };

// getAllLeadsAdminCount({
//   filterBy : '',
//   searchparam : '',
//   leadsFilter: 'Documents_Received',
//   creditManagerId: '05ecc190-3d20-47cd-abad-ed3d5dd82ea2',
//   clientId: process.env.CLIENT_ID as string,
// }).then((data)=>{
//   console.log(data,"data")
// }).catch((err)=>console.log(err));

const leadAssignedCount = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate: Date;
  endDate: Date;
  clientId: string;
}) => {
  const response = await prisma.$queryRaw`
  SELECT COUNT(*) FROM leads
  WHERE created_at <> updated_at 
  AND client_id=${clientId}::UUID
  AND created_at >= ${startDate}
  AND created_at <= ${endDate}
`;
  return response;
};

const getAllLeadsCountDateWise = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate: Date;
  endDate: Date;
  clientId: string;
}) => {
  const response = await prisma.leads.count({
    where: {
      client_id: clientId,
      created_at: {
        gte: startDate,
        lte: endDate,
      },
    },
  });
  return response;
};

export const adminModel = {
  getAllLeadsAdmin,
  getAllLeadsAdminCount,
  getAllLeadsCountDateWise,
  leadAssignedCount,
};
