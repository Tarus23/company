import { approval_status, lead_status } from '@prisma/client';
import { prisma } from '../../prisma-client';
import { userModel } from '../user/user.model'

//get all leads for admin
// const getAllCreditLeadsAdmin = async ({
//   limit,
//   offset,
//   approvalFilter,
//   searchparam,
//   filterBy,
//   startDate,
//   endDate,
//   clientId,
// }: {
//   limit?: number;
//   offset?: number;
//   approvalFilter?: approval_status;
//   searchparam?: string;
//   filterBy?: string;
//   startDate?: Date;
//   endDate?: Date;
//   clientId: string;
// }) => {
//   const response = await prisma.leads.findMany({
//     take: limit,
//     skip: offset,
//     where: {
//       client_id: clientId,
//       approval: {
//         status: approvalFilter,
//       },
//       //created_at: {
//       updated_at: {
//         gte: startDate,
//         lte: endDate,
//       },
//       status: approvalFilter as lead_status,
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
//           created_at: true,
//           loan_no: true,
//         },
//       },
//     },
//   });

//   return response;
// };

const getAllCreditLeadsAdmin = async ({
  limit,
  offset,
  approvalFilter,
  searchparam,
  filterBy,
  startDate,
  endDate,
  clientId,
}: {
  limit?: number;
  offset?: number;
  approvalFilter?: approval_status;
  searchparam?: string;
  filterBy?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  // Build the where clause incrementally
  const where: any = {
    client_id: clientId,
  };

  // Only add approval status if filter is provided
  if (approvalFilter) {
    where.approval = { status: approvalFilter };
    where.status = approvalFilter as lead_status;
  }

  // Add date range filter if dates are provided
  if (startDate || endDate) {
    where.updated_at = {};
    if (startDate) where.updated_at.gte = startDate;
    if (endDate) where.updated_at.lte = endDate;
  }

  // Add search conditions only if searchparam is provided
  if (searchparam) {
    where.OR = [
      { customers: { name: { contains: searchparam, mode: 'insensitive' } } },
      { customers: { mobile: { contains: searchparam, mode: 'insensitive' } } },
      { approval: { loan_no: { contains: searchparam, mode: 'insensitive' } } },
    ];
  }

  // Select only the fields we need from approval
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
    created_at: true,
    loan_no: true,
  };

  const response = await prisma.leads.findMany({
    take: limit,
    skip: offset,
    where,
    orderBy: {
      updated_at: 'desc',
    },
    include: {
      approval: {
        select: approvalSelect,
      },
    },
  });

  return response;
};
const getAllCreditLeadsAdminCount = async ({
  approvalFilter,
  filterBy,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  approvalFilter: approval_status;
  filterBy: string;
  searchparam: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  // Build the where clause incrementally
  const where: any = {
    client_id: clientId,
  };

  // Only add approval status if filter is provided
  if (approvalFilter) {
    where.approval = { status: approvalFilter };
    where.status = approvalFilter as lead_status;
  }

  // Add date range filter if dates are provided
  if (startDate || endDate) {
    where.created_at = {};
    if (startDate) where.created_at.gte = startDate;
    if (endDate) where.created_at.lte = endDate;
  }

  // Add search conditions only if searchparam is provided
  if (searchparam) {
    where.OR = [
      { customers: { name: { contains: searchparam, mode: 'insensitive' } } },
      { customers: { mobile: { contains: searchparam, mode: 'insensitive' } } },
      { approval: { loan_no: { contains: searchparam, mode: 'insensitive' } } },
    ];
  }

  // Execute count query
  return await prisma.leads.count({ where });
};
// const getAllCreditLeadsAdminCount = async ({
//   approvalFilter,
//   filterBy,
//   searchparam,
//   startDate,
//   endDate,
//   clientId,
// }: {
//   approvalFilter: approval_status;
//   filterBy: string;
//   searchparam: string;
//   startDate?: Date;
//   endDate?: Date;
//   clientId: string;
// }) => {
//   const response = await prisma.leads.count({
//     where: {
//       client_id: clientId,
//       approval: {
//         status: approvalFilter,
//       },
//       created_at: {
//         gte: startDate,
//         lte: endDate,
//       },
//       status: approvalFilter as lead_status,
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

const getLeadsWithoutBankstatementOrProceedToBankAdmin = async ({
  startDate,
  endDate,
  offset = 0,
  limit = 10,
  searchparam,
  filterBy,
  decision,
  userId,
  clientId
}: {
  startDate?: Date;
  endDate?: Date;
  offset?: number;
  limit?: number;
  searchparam?: string;
  filterBy?: string;
  decision?: string;
  userId?: string;
  clientId?: string;
}) => {
  const leads: any = await prisma.leads.findMany({
    where: {
      auto_decision: {
        some: {
          decision: {
            equals: decision,  // Match 'Approve' exactly
            mode: 'insensitive', // Ensure case-insensitivity
          },
        },
      },
      steps: {
        in: [1, 2, 3], // Optional: filter steps if necessary
      },
      OR: [
        {
          customers: {
            name: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            mobile: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            email: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            aadhar_no: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
      ],
      created_at: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      lead_id: true,
      user_id: true,
      customers: {
        select: {
          name: true,
          customer_id: true,
          email: true,
          mobile: true,
        },
      },
      loan_required: true,
      purpose: true,
      tenure: true,
      monthly_income: true,
      salary_mode: true,
      city: true,
      state: true,
      pincode: true,
      utm_source: true,
      domain_name: true,
      status: true,
      ip: true,
      created_at: true,
      updated_at: true,

    },
    orderBy: {
      updated_at: 'desc',
    },
    skip: offset,
    take: limit,
  });
  return leads
}

const getAllAutoLeadsAdmin = async ({
  startDate,
  endDate,
  leadsFilter,
  offset = 0,
  limit = 100000,
  searchparam,
  clientId,
}: {
  limit?: number;
  offset?: number;
  leadsFilter: lead_status;
  searchparam?: string;
  filterBy?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
  }) => {
  const leads: any = await prisma.leads.findMany({
    where: {
      process: "AUTO",
      status: leadsFilter as lead_status, // Filter leads where process is 'AUTO'
      OR: [
        {
          customers: {
            name: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            mobile: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            email: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            aadhar_no: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
      ],
      created_at: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      lead_id: true,
      user_id: true,
      customers: {
        select: {
          name: true,
          customer_id: true,
          email: true,
          mobile: true,
        },
      },
      loan_required: true,
      purpose: true,
      tenure: true,
      monthly_income: true,
      salary_mode: true,
      city: true,
      state: true,
      pincode: true,
      utm_source: true,
      domain_name: true,
      status: true,
      ip: true,
      process: true,
      created_at: true,
      updated_at: true,
    },
    orderBy: {
      updated_at: 'desc',
    },
    //skip: offset,
    //take: limit,
  });
  return leads;
};

export const leadsCreditModelAdmin = {
  getAllCreditLeadsAdmin,
  getAllCreditLeadsAdminCount,
  getLeadsWithoutBankstatementOrProceedToBankAdmin,
  getAllAutoLeadsAdmin,
};
