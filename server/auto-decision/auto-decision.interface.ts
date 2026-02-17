export interface IAutoDecision {
  decision_id: string;
  lead_id: string;
  customer_id: string;
  inquiry_id?: string | null;
  reference_id?: string | null;
  cbs_stpl_v1?: string | null;
  cbs_monthly_affordability_v1?: string | null;
  cbs_risk_grade_v1?: string | null;
  is_risky_customer: boolean;
  score: number;
  income_calculated: number;
  data?: any | null;
  created_at: Date;
  updated_at: Date;
  client_id: string;
  decision?: string | null;
  loan_amount?: string | null;
  bre_amt_to_give?: number | null;
  bre_mask_approve_bank?: number | null;
}


export type TSelectAutoDecision = keyof IAutoDecision;

export interface ICreateAutoDecision {
  decision_id?: string;
  lead_id: string;
  customer_id: string;
  inquiry_id?: string;
  reference_id?: string;
  cbs_stpl_v1?: string;
  cbs_monthly_affordability_v1?: string;
  cbs_risk_grade_v1?: string;
  is_risky_customer?: boolean;
  score?: number;
  income_calculated?: number;
  data?: any;
  client_id: string;
  decision?: string;
  loan_amount?: string;
  bre_amt_to_give?: number;
  bre_mask_approve_bank?: number;
}

export interface IUpdateAutoDecision {
  inquiry_id?: string;
  reference_id?: string;
  cbs_stpl_v1?: string;
  cbs_monthly_affordability_v1?: string;
  cbs_risk_grade_v1?: string;
  is_risky_customer?: boolean;
  score?: number;
  income_calculated?: number;
  data?: any;
  decision?: string;
  loan_amount?: string;
  bre_amt_to_give?: number;
  bre_mask_approve_bank?: number;
  updated_at?: Date;
}
