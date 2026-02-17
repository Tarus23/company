export interface AutoNashFileUpload {
  loan_no: string;
  amount: number;
  [key: string]: any;
}

export interface ICollection {
  collection_id?: string;
  lead_id: string;
  customer_id: string;
  collected_by: string;
  loan_no: string;
  collected_amount: number;
  collection_time: string;
  collected_date: string | Date;
  penalty_amount: number;
  collected_mode: string;
  reference_no: string;
  discount_amount: number;
  settlement_amount: number;
  status: string;
  remark: string;
  client_id: string;
  principal_paid?: number;
  interest_paid?: number;
  penal_paid?: number;
  prev_principal?: number;
  post_principal?: number;
  created_at?: Date;
  updated_at?: Date;
}

export type TSelectCollection = keyof ICollection;