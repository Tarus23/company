import {
  loan_status,
  approval_status,
  lead_status,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../prisma-client';
import { getCurrentRepayAmount } from '../../utils';
import { endOfDay } from 'date-fns';

type GetDisbursalReportParams = {
  startDate?: Date;
  endDate?: Date;
  clientId: string;
};

// get all loans disbursed in the timespan
const getAllLoan = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.loan.findMany({
    where: {
      client_id: clientId,
      status: loan_status.Disbursed,
      leads: {
        approval: {
          status: approval_status.Approved,
        },
      },
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      leads: {
        select: {
          approval: {
            select: {
              loan_amt_approved: true,
              roi: true,
              tenure: true,
              repay_date: true,
            },
          },
        },
      },
    },
  });
  return response;
};

//get all collections in the timespan
const getCollections = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.collection.findMany({
    where: {
      client_id: clientId,
      collected_date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      collected_date: 'desc',
    },
  });
  return response;
};

const getCollectionsForRepay = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.collection.findMany({
    where: {
      client_id: clientId,
      leads: {
        approval: {
          repay_date: {
            gte: startDate,
            lte: endDate,
          },
        },
      },
    },
    orderBy: {
      collected_date: 'desc',
    },
  });
  return response;
};

//get all collections for loan in the timespan
const getCollectionsForLoans = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate: Date;
  endDate: Date;
  clientId: string;
}) => {
  const response = await prisma.collection.findMany({
    where: {
      client_id: clientId,
      leads: {
        approval: {
          repay_date: {
            gte: startDate,
            lte: endDate,
          },
        },
      },
    },
    select: {
      collected_amount: true,
      leads: {
        select: {
          lead_id: true,
          status: true,
        },
      },
    },
  });
  return response;
};

// get all loans with repay date in the timespan
const getAllRepayLoan = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.loan.findMany({
    where: {
      client_id: clientId,
      status: loan_status.Disbursed,
      leads: {
        approval: {
          repay_date: {
            gte: startDate,
            lte: endDate,
          },
        },
      },
    },
    include: {
      leads: {
        select: {
          approval: {
            select: {
              loan_amt_approved: true,
              roi: true,
              tenure: true,
              repay_date: true,
            },
          },
        },
      },
    },
  });
  return response;
};

const getAllRepayLoanCount = ({
  startDate,
  endDate,
  clientId,
}: {
  startDate: Date;
  endDate: Date;
  clientId: string;
}) => {
  const response = prisma.loan.count({
    where: {
      client_id: clientId,
      status: loan_status.Disbursed,
      leads: {
        approval: {
          repay_date: {
            gte: startDate,
            lte: endDate,
          },
        },
      },
    },
  });
  return response;
};

//get disbursal report
const getDisbursalsReport = async ({
  limit,
  offset,
  userId,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  limit?: number;
  offset?: number;
  userId?: string;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.loan.findMany({
    take: limit,
    skip: offset,
    where: {
      client_id: clientId,
      status: 'Disbursed',
      disbursed_by: userId,
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
      OR: [
        {
          loan_no: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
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
            email: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            mobile: {
              contains: searchparam,
            },
          },
        },
        {
          leads: {
            approval: {
              branch: {
                contains: searchparam,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          leads: {
            loan: {
              some: {
                disbursal_reference_no: {
                  contains: searchparam,
                  mode: 'insensitive',
                },
              },
            },
          },
        },
      ],
    },
    orderBy: {
      disbursal_date: 'desc',
    },
  });
  return response;
};

const getDisbursalsReportCount = async ({
  userId,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  userId?: string;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.loan.count({
    where: {
      client_id: clientId,
      status: 'Disbursed',
      disbursed_by: userId,
      disbursal_date: {
        gte: startDate,
        lte: endDate,
      },
      OR: [
        {
          loan_no: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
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
            email: {
              contains: searchparam,
              mode: 'insensitive',
            },
          },
        },
        {
          customers: {
            mobile: {
              contains: searchparam,
            },
          },
        },
        {
          leads: {
            approval: {
              branch: {
                contains: searchparam,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          leads: {
            loan: {
              some: {
                disbursal_reference_no: {
                  contains: searchparam,
                  mode: 'insensitive',
                },
              },
            },
          },
        },
      ],
    },
  });
  return response;
};

//get collections report
const getCollectionsReport = async ({
  limit,
  offset,
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  limit?: number;
  offset?: number;
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.collection.findMany({
    take: limit,
    skip: offset,
    where: {
      client_id: clientId,
      collected_date: {
        gte: startDate,
        lte: endDate,
      },
      OR: [
        {
          loan_no: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          leads: {
            customers: {
              name: {
                contains: searchparam,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          leads: {
            customers: {
              email: {
                contains: searchparam,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          leads: {
            customers: {
              mobile: {
                contains: searchparam,
              },
            },
          },
        },
        {
          reference_no: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
      ],
    },
    orderBy: {
      collected_date: 'desc',
    },
  });
  return response;
};

//get collection count by date
const getCollectionsReportCount = async ({
  searchparam,
  startDate,
  endDate,
  clientId,
}: {
  searchparam?: string;
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const response = await prisma.collection.count({
    where: {
      client_id: clientId,
      collected_date: {
        gte: startDate,
        lte: endDate,
      },
      OR: [
        {
          loan_no: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          leads: {
            customers: {
              name: {
                contains: searchparam,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          leads: {
            customers: {
              email: {
                contains: searchparam,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          leads: {
            customers: {
              mobile: {
                contains: searchparam,
              },
            },
          },
        },
        {
          reference_no: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
      ],
    },
  });
  return response;
};

const getCollectionsReportSummary = async ({
  startDate,
  endDate,
  clientId,
}: {
  startDate?: Date;
  endDate?: Date;
  clientId: string;
}) => {
  const validStatuses: lead_status[] = ['Closed', 'Part_Payment'];
  const adjustedEndDate = endDate ? endOfDay(endDate) : undefined;

  const whereClause = {
    client_id: clientId,
    status: {
      in: validStatuses,
    },
    collected_date: {
      gte: startDate,
      lte: adjustedEndDate,
    },
  };

  const aggregations = await prisma.collection.aggregate({
    where: whereClause,
    _sum: {
      collected_amount: true,
      principal_paid: true,
      interest_paid: true,
      penal_paid: true,
    },
    _count: {
      collection_id: true,
    },
  });

  // Prepare the default response with zero values
  const defaultResponse = {
    totalCollectedAmount: 0,
    totalPrincipleCollected: 0,
    totalInterestCollected: 0,
    totalCollectedPenalty: 0,
    noOfCollections: 0,
  };

  // If the query returns data, format it. Otherwise, return the default.
  if (aggregations && aggregations._count.collection_id > 0) {
    return {
      totalCollectedAmount: aggregations._sum.collected_amount || 0,
      totalPrincipleCollected: aggregations._sum.principal_paid || 0,
      totalInterestCollected: aggregations._sum.interest_paid || 0,
      totalCollectedPenalty: Math.round(aggregations._sum.penal_paid || 0),
      noOfCollections: aggregations._count.collection_id,
    };
  }

  return defaultResponse;
};

const getDisbursalReportSummary = async ({
  startDate,
  endDate,
  clientId,
}: GetDisbursalReportParams) => {
  const adjustedEndDate = endDate ? endOfDay(endDate) : undefined;

  const whereClause: Prisma.loanWhereInput = {
    client_id: clientId,
    status: 'Disbursed',
    disbursal_date: {
      gte: startDate,
      lte: adjustedEndDate,
    },
  };

  const aggregations = await prisma.loan.aggregate({
    where: whereClause,
    _sum: {
      disbursal_amount: true,
      processing_fee: true,
    },
    _count: {
      loan_id: true,
    },
  });

  const defaultResponse = {
    totalDisbursed: 0,
    totalProcessingFee: 0,
    totalGstAmount: 0,
    noOfLoanDisbursed: 0,
  };

  if (aggregations && aggregations._count.loan_id > 0) {
    const totalProcessingFee = aggregations._sum.processing_fee || 0;
    const totalGstAmount = totalProcessingFee * 0.18;

    return {
      totalDisbursed: aggregations._sum.disbursal_amount || 0,
      totalProcessingFee: totalProcessingFee,
      totalGstAmount: totalGstAmount,
      noOfLoanDisbursed: aggregations._count.loan_id,
    };
  }

  return defaultResponse;
};

const getCombinedReportSummary = async ({
  startDate,
  endDate,
  clientId,
}: GetDisbursalReportParams) => {
  const [disbursalReport, CollectionReport] = await Promise.all([
    getDisbursalReportSummary({ startDate, endDate, clientId }),
    getCollectionsReportSummary({ startDate, endDate, clientId }),
  ]);

  return {
    disbursalReport,
    CollectionReport,
  };
};
const getLoanOverDueReportSummary = async ({
  startDate,
  endDate,
  clientId,
}: GetDisbursalReportParams) => {
  const adjustedEndDate = endDate ? endOfDay(endDate) : undefined;

  const leadsWithDetails = await prisma.leads.findMany({
    where: {
      client_id: clientId,
      status: {
        in: ['Disbursed', 'Part_Payment'],
      },
      created_at: {
        gte: startDate,
        lte: adjustedEndDate,
      },
      approval: {
        isNot: null,
      },
      loan: {
        some: {},
      },
    },
    include: {
      approval: true,
      loan: true,
      collection: true,
    },
  });

  let loanOverDueSummary = {
    totalRemainingAmount: 0,
    totalRemaingInterest: 0,
    totalRemaingPrincipal: 0,
    totalRemaingPenalty: 0,
  };

  const currentDate = new Date();

  for (const lead of leadsWithDetails) {
    if (!lead.approval || !lead.loan) {
      continue;
    }

    const repaymentResult = getCurrentRepayAmount({
      principal: lead.approval.loan_amt_approved,
      roi: lead.approval.roi,
      tenure: lead.approval.tenure,
      amtApproved: lead.approval.loan_amt_approved,
      disbursalDate: lead.loan[0].disbursal_date,
      repaymentDate: lead.approval.repay_date,
      collections: lead.collection,
      currentDate: currentDate,
      penaltyRoi: 0.5,
    });

    loanOverDueSummary.totalRemainingAmount +=
      repaymentResult.currentRepayAmount;
    loanOverDueSummary.totalRemaingInterest += repaymentResult.totalInterest;
    loanOverDueSummary.totalRemaingPrincipal += repaymentResult.post_principal;
    loanOverDueSummary.totalRemaingPenalty += repaymentResult.penaltyInterest;
  }

  return {
    loanOverDueSummary,
  };
};




const getAgainNoLoanReport = async ({
  limit,
  offset,
  startDATE,
  endDATE,
  clientId,
}: {
  limit?: number;
  offset?: number;
  startDATE?: Date,
  endDATE?: Date,
  clientId: string;
}) => {
  let baseQuery = `
    SELECT 
      c.name,
      c.mobile,
      a.loan_amt_approved AS last_approved_amount,
      (l.updated_at AT TIME ZONE 'Asia/Kolkata')::date AS last_closed_loan_date
    FROM leads l
    JOIN customers c ON l.customer_id = c.customer_id
    JOIN approval a ON a.lead_id = l.lead_id
    WHERE l.status = 'Closed'
      AND l.client_id = $1::uuid
  `;

  const params: any[] = [clientId];
  let paramIndex = 2;

  if (startDATE instanceof Date && !isNaN(startDATE.getTime())) {
    baseQuery += ` AND (l.updated_at AT TIME ZONE 'Asia/Kolkata')::date >= $${paramIndex}`;
    params.push(startDATE);
    paramIndex++;
  }

  if (endDATE instanceof Date && !isNaN(endDATE.getTime())) {
    baseQuery += ` AND (l.updated_at AT TIME ZONE 'Asia/Kolkata')::date <= $${paramIndex}`;
    params.push(endDATE);
    paramIndex++;
  }

  baseQuery += `
    AND NOT EXISTS (
      SELECT 1
      FROM leads l2
      WHERE l2.customer_id = l.customer_id
        AND l2.created_at > l.created_at
    )
    ORDER BY last_closed_loan_date DESC
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
  `;

  params.push(limit, offset);

  const response = await prisma.$queryRawUnsafe<any[]>(baseQuery, ...params);
  return response;
};

// get again no loan report count
const getAgainNoLoanReportCount = async ({
  clientId,
}: {
  clientId: string;
}) => {
  let baseQuery = `
    SELECT COUNT(*)::int AS count
    FROM leads l
    JOIN customers c ON l.customer_id = c.customer_id
    JOIN approval a ON a.lead_id = l.lead_id
    WHERE l.status = 'Closed'
      AND l.client_id = $1::uuid
  `;

  const params: any[] = [clientId];
  let paramIndex = 2;


  baseQuery += `
    AND NOT EXISTS (
      SELECT 1
      FROM leads l2
      WHERE l2.customer_id = l.customer_id
        AND l2.created_at > l.created_at
    );
  `;

  const response = await prisma.$queryRawUnsafe<any[]>(baseQuery, ...params);
  return response?.[0]?.count || 0;
};





export const reportsModelAdmin = {
  getAllLoan,
  getCollections,
  getCollectionsForRepay,
  getCollectionsForLoans,
  getAllRepayLoan,
  getAllRepayLoanCount,
  getDisbursalsReport,
  getDisbursalsReportCount,
  getCollectionsReport,
  getCollectionsReportCount,
  getCollectionsReportSummary,
  getDisbursalReportSummary,
  getLoanOverDueReportSummary,
  getCombinedReportSummary,
  getAgainNoLoanReport,
  getAgainNoLoanReportCount,
};
