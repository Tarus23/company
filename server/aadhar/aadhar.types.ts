export interface AadharVerificationRequest {
  aadharNumber: string;
}
export interface AadharOTPRequest {
  client_id: string;
  otp: string;
  aadharNumber: string;
  customerId: string;
}

export interface AadharVerificationResponse {
  status: string;
}

export interface OTPTriggerResponse {
  otpRequestId: string;
}

export interface ErrorResponse {
  message: string;
  statusCode: number;
}

export interface AadharKYCData {
  customer_id: string;
  aadhar_number: string;
  data_aadhar: any;
  client_id: any;
  status?: string;
  service_type?: string;
}

export interface FaceMatchData {
  customer_id: string;
  selfie_one: string;
  aadhar_Photo: any;
  status: string;
  client_id: string;
}
