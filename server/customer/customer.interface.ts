import {
  customerGender,
  EmployeeType,
  MaritalStatus,
  VerificationStatus,
} from "./customer.enum";

export interface ICustomerLoginPayload {
  phoneNo: number;
}
export interface ICustomerVerifyPayload {
  phoneNo: number;
  otp: number;
  utmSource?: string;
  medium?: string;
  ppc_campaign?: string;
  ppc_source?: string;
}

export interface ICustomer {
  customer_id?: string;
  name: string;
  gender?: customerGender;
  dob: Date;
  mobile: string;
  email: string;
  pancard?: string | null;
  aadhar_no?: string | null;
  marital_status: MaritalStatus;
  is_verified?: VerificationStatus;
  employee_type: EmployeeType;
  client_id: string;
  session_token?: string | null;
  session_created_at?: Date | null;
}

export type TSelectCustomer = keyof ICustomer;
