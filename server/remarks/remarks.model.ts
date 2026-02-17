import { prisma } from '../../prisma-client';
import { v4 as uuid } from 'uuid';
import { leadsModel } from '../leads/leads.model';
import { callHistoryModel } from '../call-history/call-history.model';

export type CreateRemarkParams = {
  customerId: string;
  leadId: string;
  userId: string;
  remarkType: string;
  remarkOne: string;
  remarkTwo?: string; // Optional notes
};

const createRemark = async ({
  customerId,
  leadId,
  userId,
  remarkType,
  remarkOne,
  remarkTwo,
}: CreateRemarkParams) => {
  const response = await (prisma as any).remarks.create({
    data: {
      remark_id: uuid(),
      customer_id: customerId,
      lead_id: leadId,
      user_id: userId,
      remark_type: remarkType,
      remark_one: remarkOne,
      remark_two: remarkTwo,
    },
  });

  // Also log into Call Logs as per requirement
  const lead = await leadsModel.getLeadById({ leadId, clientId: process.env.CLIENT_ID as string});
  const userDetails = await (prisma as any).users.findFirst({
    where: { user_id: userId }
  });
  
  // await callHistoryModel.createCallHistory({
  //   customer_id: customerId,
  //   leadId,
  //   email: lead?.customers.email || '',
  //   name: lead?.customers.name || '',
  //   called_by: userId,
  //   call_type: `Added remarks by ${userDetails?.role || 'User'}`,
  //   status: (lead?.status as any) || ('Fresh_Lead' as any),
  //   remark: `${remarkOne}${remarkTwo ? ` - ${remarkTwo}` : ''}`,
  //   clientId: process.env.CLIENT_ID as string,
  // });

  return response;
};

const listRemarksByLead = async ({
  leadId,
  clientId,
  limit = 10,
  offset = 0,
}: {
  leadId: string;
  clientId: string;
  limit?: number;
  offset?: number;
}) => {
  const [items, total] = await Promise.all([
    (prisma as any).remarks.findMany({
      where: { lead_id: leadId },
      orderBy: { created_at: 'desc' },
      skip: offset,
      take: limit,
      select: {
        remark_id: true,
        customer_id: true,
        lead_id: true,
        user_id: true,
        remark_type: true,
        remark_one: true,
        remark_two: true,
        created_at: true,
        updated_at: true,
        users: { select: { name: true, role: true } },
      },
    }),
    (prisma as any).remarks.count({ where: { lead_id: leadId } }),
  ]);

  return { items, total };
};

export const remarksModel = { createRemark, listRemarksByLead }; 