export enum PaymentStatus {
  AUTHORIZED = "authorized",
  CAPTURED = "captured",
  FAILED = "failed",
  CREATED = "created",
}

export interface IRazorpayPayment {
  payment_id?: string;
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature?: string | null;
  amount: number;
  status: PaymentStatus;
  payment_method?: string | null;
  error_code?: string | null;
  error_description?: string | null;
  created_at?: Date;
  updated_at?: Date;
}


export enum OrderStatus {
  CREATED = "created",
  ATTEMPTED = "attempted",
  PAID = "paid",
  FAILED = "failed",
  CANCELLED = "cancelled",
  ISSUED = "issued",
  PARTIALLY_PAID = "partially_paid",
  EXPIRED = "expired",
  DELETED = "deleted",
}

export interface IRazorpayOrder {
  order_id?: string;
  razorpay_order_id: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  created_at?: Date;
  updated_at?: Date;
  lead_id: string;
  customer_id: string;
  client_id?: string | null;
  receipt?: string | null;
  notes?: object | null;
}

export interface IWebhookLog {
  webhook_log_id?: string;
  webhook_name: string;
  payload: any;
  headers?: any;
  response_status?: number;
  response_body?: any;
  error?: string;
  created_at: Date;
  processed_at?: Date;
}

export type TSelectRazorpayOrder = keyof IRazorpayOrder;

export type TSelectRazorpayPayment = keyof IRazorpayPayment;

export type TSelectWebhookLog = keyof IWebhookLog;
