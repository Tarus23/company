export enum LoanType {
  PAYDAY = 'payday',
  EMI = 'emi'
}

export enum LoanStatus {
  DISBURSED = 'Disbursed',
  BANK_UPDATE = 'Bank Update',
  FAILED = 'Failed',
  REFUND = 'Refund'
}

export interface ILoan {
  loan_id?: string;
  lead_id: string;
  row_no?: number;
  loan_no?: string | null;
  customer_id: string;
  loan_type?: LoanType;
  disbursal_amount: number;
  disbursal_date: Date;
  disbursal_reference_no?: string | null;
  account_no: string;
  account_type: string;
  bank_ifsc: string;
  bank: string;
  bank_branch: string;
  cheque_details?: string | null;
  pd_date: string;
  pd_done_by?: string | null;
  processing_fee?: number;
  deduction?: number;
  remarks: string;
  status: LoanStatus;
  company_account_no?: string;
  disbursed_by: string;
  created_at?: Date;
  updated_at?: Date;
  waiver_request_amount?: number;
  client_id: string;
  waiver_request_type?: string | null;
  conversion_fee?: number;
}

export type TSelectLoan = keyof ILoan;

export interface ILoanCreatePayload {
  lead_id: string;
  customer_id: string;
  loan_type?: LoanType;
  disbursal_amount: number;
  disbursal_date: Date;
  disbursal_reference_no?: string;
  account_no: string;
  account_type: string;
  bank_ifsc: string;
  bank: string;
  bank_branch: string;
  cheque_details?: string;
  pd_date: string;
  pd_done_by?: string;
  processing_fee?: number;
  deduction?: number;
  remarks: string;
  status: LoanStatus;
  company_account_no?: string;
  disbursed_by: string;
  waiver_request_amount?: number;
  client_id: string;
  waiver_request_type?: string;
  conversion_fee?: number;
}

export interface ILoanUpdatePayload {
  loan_no?: string;
  loan_type?: LoanType;
  disbursal_amount?: number;
  disbursal_date?: Date;
  disbursal_reference_no?: string;
  account_no?: string;
  account_type?: string;
  bank_ifsc?: string;
  bank?: string;
  bank_branch?: string;
  cheque_details?: string;
  pd_date?: string;
  pd_done_by?: string;
  processing_fee?: number;
  deduction?: number;
  remarks?: string;
  status?: LoanStatus;
  company_account_no?: string;
  disbursed_by?: string;
  waiver_request_amount?: number;
  waiver_request_type?: string;
  conversion_fee?: number;
}