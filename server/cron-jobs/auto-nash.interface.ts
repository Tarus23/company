export interface IAutoNashTracking {
  auto_nash_id?: string;
  s3_upload_id: string; // UUID referencing s3_uploads
  loan_no: string;      // UUID
  lead_id: string;      // UUID
  customer_id: string;  // UUID
  client_id: string;    // UUID
  razorpay_order_id: string; // required
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  recurring_status?: string;
  recurring_api_response?: JSON;
  created_at?: Date;
  updated_at?: Date;
}

export type TSelectAutoNashTracking = keyof IAutoNashTracking;

export interface nachTrackPayload {
  leadId: string
  clientId?: string
}
