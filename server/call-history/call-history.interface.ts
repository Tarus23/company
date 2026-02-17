export interface ICallHistory {
  call_history_id?: string;
  customer_id: string;
  lead_id: string;
  call_type: string;
  status: string;
  remark: string;
  callback_time?: Date | null;
  called_by: string;
  created_at?: Date;
  updated_at?: Date;
  client_id: string;
}

export type TSelectCallHistory = keyof ICallHistory;