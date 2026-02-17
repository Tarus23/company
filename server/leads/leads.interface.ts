import {
  LeadStatus,
  LoanType,
  WaiverApprovalStatus,
} from "./leads.enums";

export interface ILead {
  lead_id?: string;
  customer_id: string;
  user_id?: string | null;
  collection_user_id?: string | null;
  purpose: string;
  loan_required: number;
  tenure: number;
  monthly_income: number;
  salary_mode?: string | null;
  city: string;
  state: string;
  pincode: string;
  status: LeadStatus;
  utm_source?: string;
  domain_name?: string | null;
  ip: string;
  created_at?: string;
  updated_at?: string;
  waiver_approval?: WaiverApprovalStatus;
  client_id: string;
  gclid?: string | null;
  conversion_time?: string | null;
  conversion_name?: string | null;
  credit_manager_id?: string | null;
  loan_type: LoanType;
  Company_name?: string | null;
  Office_Address?: string | null;
  aadhar_link_mobile?: string | null;
  alternate_mobile?: string | null;
  clid?: string | null;
  designation?: string | null;
  education_qualification?: string | null;
  income_Received_In?: string | null;
  is_running_loan: boolean;
  kyc_terms_And_Conditions?: Record<string, any> | null;
  lead_source?: string | null;
  medium?: string | null;
  ppc_Campaign?: string | null;
  ppc_Source?: string | null;
  residence_type?: string | null;
  steps: number;
  terms_And_Conditions?: string | null;
  third_party?: string | null;
  work_experience?: string | null;
  process?: string | null;
  salary_date?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
}
export type TSelectLead = keyof ILead;

export interface bulkAssignOverdueLeadsPayload {
  leadIds: string[]
  executiveId: string
  clientId?: string
}