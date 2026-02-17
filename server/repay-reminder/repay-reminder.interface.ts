export interface repayReminderListPayload {
  repayDate?: string
  startDate?: string
  endDate?: string
  offset: number
  limit: number
}

export interface repayReminderSmsPayload {
  repayDate: string
  templateId: string
  user_id: string
}

export interface IRepayReminderLogs {
  id?: string
  user_id: string
  repay_date: Date
  total_count: number
  template_id: string
  message?: string | null
  created_at?: Date
  updated_at?: Date
}

export type TSelectRepayReminderLogs = keyof IRepayReminderLogs;

export interface paymentLinkCreationPayload {
  repayDate: string
  user_id: string
  client_id: string
}

export interface paymentLinkLogPayload {
  repayDate?: string
  client_id?: string
  offset: number
  limit: number
}
