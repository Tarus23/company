export interface AutoDecisionCreateInput {
    lead_id: string;
    customer_id: string;
    inquiry_id: string;
    reference_id: string;
    cbs_stpl_v1: string;
    cbs_monthly_affordability_v1: number;
    cbs_risk_grade_v1: string;
    is_risky_customer?: boolean;
    score: number;
    income_calculated: number;
    data?: any | null;
    client_id: string;
}

export interface AutoDecision {
    id: number;
    lead_id: string;
    customer_id: string;
    inquiry_id: string;
    reference_id: string;
    cbs_stpl_v1: string;
    cbs_monthly_affordability_v1: number;
    cbs_risk_grade_v1: string;
    is_risky_customer: boolean;
    score: number;
    income_calculated: number;
    data: any | null;
    client_id: string;
    created_at: Date;
    updated_at: Date;
}
