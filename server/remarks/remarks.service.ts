import { remarksModel, CreateRemarkParams } from './remarks.model';
import { leadsModel } from '../leads/leads.model';

const addRemark = async ({
  leadId,
  userId,
  remarkType,
  remarkOne,
  remarkTwo,
  clientId,
}: {
  leadId: string;
  userId: string;
  remarkType: string;
  remarkOne: string;
  remarkTwo?: string;
  clientId: string;
}) => {
  if (!remarkType || !remarkType.trim()) {
    throw new Error('remarkType is required');
  }
  if (!remarkOne || !remarkOne.trim()) {
    throw new Error('remarkOne is required');
  }
  const lead = await leadsModel.getLeadById({ leadId, clientId });
  if (!lead) {
    throw new Error('Lead not found');
  }
  const payload: CreateRemarkParams = {
    customerId: lead.customer_id,
    leadId,
    userId,
    remarkType,
    remarkOne,
    remarkTwo,
  };
  return remarksModel.createRemark(payload);
};

const getRemarks = async ({
  leadId,
  clientId,
  limit,
  offset,
}: {
  leadId: string;
  clientId: string;
  limit?: number;
  offset?: number;
}) => {
  return remarksModel.listRemarksByLead({ leadId, clientId, limit, offset });
};

export const remarksService = { addRemark, getRemarks }; 