import { PrismaClient } from '@prisma/client';

let prisma = new PrismaClient();

// Get auto decision by decision_id
export const getAutoDecisionByLeadId = async (leadId: string) => {
  const response = await prisma.auto_decision.findMany({
    where: { lead_id: leadId },
    orderBy: {
      created_at: 'desc', // Assuming you have a `created_at` field
    },
  });
  return response[0];
};
export interface AutoDecision {
  lead_id: string;
  customer_id: string;
  inquiry_id?: string | null;
  reference_id?: string | null;
  cbs_stpl_v1?: string | null;
  cbs_monthly_affordability_v1?: string | null;
  cbs_risk_grade_v1?: string | null;
  decision?: string | null;
  loan_amount?: string | null;
  bre_mask_approve_bank?: number | null;
  bre_amt_to_give?: number | null;
  is_risky_customer: boolean;
  score: number;
  income_calculated: number;
  data?: {};
  client_id: string;
  lead?: {
    lead_id: string;
  };
}
// Create a new auto decision
export const createAutoDecision = async (data: AutoDecision) => {
  try {
    return await prisma.auto_decision.create({
      data: {
        customer_id: data.customer_id,
        inquiry_id: data.inquiry_id,
        reference_id: data.reference_id,
        cbs_stpl_v1: data.cbs_stpl_v1,
        cbs_monthly_affordability_v1: data.cbs_monthly_affordability_v1,
        cbs_risk_grade_v1: data.cbs_risk_grade_v1,
        is_risky_customer: data.is_risky_customer || false,
        score: data.score,
        income_calculated: data.income_calculated,
        data: data?.data || {},
        decision: data.decision,
        loan_amount: data.loan_amount,
        client_id: data.client_id,
        bre_mask_approve_bank: data.bre_mask_approve_bank,
        lead: {
          connect: {
            lead_id: data.lead_id,
          },
        },
      },
      include: {
        lead: true,
      },
    });
  } catch (error) {
    // console.log('Creating AutoDecision with:', data);
    // console.log(error)
    //throw new Error('Error creating auto decision');
  }
};

// Update an auto decision by decision_id
export const updateAutoDecision = async (decisionId: string, data: any) => {
  try {
    return await prisma.auto_decision.update({
      where: { decision_id: decisionId },
      data: data,
    });
  } catch (error) {
    throw new Error('Error updating auto decision');
  }
};

// Delete an auto decision by decision_id
export const deleteAutoDecision = async (decisionId: string) => {
  try {
    return await prisma.auto_decision.delete({
      where: { decision_id: decisionId },
    });
  } catch (error) {
    throw new Error('Error deleting auto decision');
  }
};

export const updateAutoDecisionWithBre = async ({
  leadId,
  clientId,
  maskApproveBank,
  amtToGive,
}: {
  leadId: string;
  clientId: string;
  maskApproveBank?: number | 0;
  amtToGive?: number | 0;
}) => {
  const dbData: any = await prisma.auto_decision.findMany({
    where: {
      lead_id: leadId,
      client_id: clientId,
    },
    orderBy: { updated_at: 'desc' },
    take: 1,
  });
  let updateDecision = await prisma.auto_decision.update({
    where: { decision_id: dbData[0].decision_id },
    data: {
      bre_mask_approve_bank: maskApproveBank,
      bre_amt_to_give: amtToGive,
    },
  });

  return updateDecision;
};
