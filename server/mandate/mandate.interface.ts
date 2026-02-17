import { MandateStatus } from "./mandate.enums";

export interface IMandate {
  mandate_id?: string;
  customer_id: string;
  mandate_customer_id?: string;
  min_amount: number;
  max_amount: number;
  status?: MandateStatus;
  order_id?: string;
  invoice_number?: string;
  short_url?: string;
  issued_at?: Date;
  expire_by?: Date;
  valid_until: Date;
  remarks?: string;
  token_id?: string;
  token_status?: string;
  token_error?: string;
  created_at?: Date;
  updated_at?: Date;
  account_no?: string;
  bank_ifsc?: string;
}

export type TSelectMandate = keyof IMandate;

export interface IMandateCreatePayload {
  customer_id: string;
  mandate_customer_id?: string;
  min_amount: number;
  max_amount: number;
  valid_until: Date;
  status?: MandateStatus;
  order_id?: string;
  invoice_number?: string;
  remarks?: string;
  account_no?: string;
  bank_ifsc?: string;
}

export interface IMandateUpdatePayload {
  mandate_customer_id?: string;
  min_amount?: number;
  max_amount?: number;
  status?: MandateStatus;
  order_id?: string;
  invoice_number?: string;
  short_url?: string;
  expire_by?: Date;
  valid_until?: Date;
  remarks?: string;
  token_id?: string;
  token_status?: string;
  token_error?: string;
  account_no?: string;
  bank_ifsc?: string;
}