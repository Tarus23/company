import { LoanType } from "../loan/loan.enum";

export enum ApprovalStatus {
  PENDING = "Pending",
  APPROVED = "Approved",
  REJECTED = "Rejected",
}

export interface IApproval {
  approval_id?: string;
  customer_id: string;
  lead_id: string;
  loan_type: LoanType;
  product_type?: string | null;
  branch: string;
  loan_amt_approved: number;
  tenure: number;
  roi: number;
  salary_date?: string | null;
  repay_date: Date;
  processing_fee: number;
  conversion_fees: number;
  gst: number;
  alternate_mobile: string;
  official_email: string;
  monthly_income: number;
  cibil: number;
  status: ApprovalStatus;
  final_remark?: string | null;
  remark?: string | null;
  loan_purpose?: string | null;
  credited_by: string;
  created_at?: Date;
  updated_at?: Date;
  loan_no?: string | null;
  row_no?: number;
  client_id: string;
  processing_fee_percent: number;
  conversion_fee_percent: number;
  emi_start_date?: string | null;
  emi_tenure: number;
}

export type TSelectApproval = keyof IApproval;

