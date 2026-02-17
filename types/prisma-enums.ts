// Prisma enum types - manually defined to avoid import issues
// These should match the enums in prisma/schema.prisma

export type approval_status = 'Approved' | 'Pending' | 'Rejected';

export type loan_type = 'payday' | 'emi';

export type roles =
  | 'Admin'
  | 'Tele_Caller'
  | 'Credit_Manager'
  | 'Collection_Manager'
  | 'Collection_Executive'
  | 'Accounts'
  | 'Recovery_Team'
  | 'Loan_Officer'
  | 'PD_Team'
  | 'Read_only'
  | 'Service'
  | 'Marketing'
  | 'Customer_Executive'
  | 'Disbursal_Officer';

// Enum values as constants for runtime use
export const ROLES = {
  Admin: 'Admin',
  Tele_Caller: 'Tele_Caller',
  Credit_Manager: 'Credit_Manager',
  Collection_Manager: 'Collection_Manager',
  Collection_Executive: 'Collection_Executive',
  Accounts: 'Accounts',
  Recovery_Team: 'Recovery_Team',
  Loan_Officer: 'Loan_Officer',
  PD_Team: 'PD_Team',
  Read_only: 'Read_only',
  Service: 'Service',
  Marketing: 'Marketing',
  Customer_Executive: 'Customer_Executive',
  Disbursal_Officer: 'Disbursal_Officer',
} as const;

export const LEAD_STATUS = {
  Fresh_Lead: 'Fresh_Lead',
  Callback: 'Callback',
  Interested: 'Interested',
  Not_Interested: 'Not_Interested',
  Wrong_Number: 'Wrong_Number',
  Documents_Received: 'Documents_Received',
  Approved: 'Approved',
  Bank_Update: 'Bank_Update',
  Disbursed: 'Disbursed',
  Closed: 'Closed',
  Part_Payment: 'Part_Payment',
  Settlement: 'Settlement',
  Incomplete_Documents: 'Incomplete_Documents',
  DNC: 'DNC',
  Rejected: 'Rejected',
  Not_Eligible: 'Not_Eligible',
  Duplicate: 'Duplicate',
  Other: 'Other',
  No_Answer: 'No_Answer',
  EMI_Paid: 'EMI_Paid',
} as const;

export type account_status = 'Active' | 'Inactive';

export type address_type = 'Permanent_Address' | 'Current_Address';

export type collection_status =
  | 'Pending'
  | 'Collected'
  | 'Partial'
  | 'Bounced'
  | 'Failed'
  | 'Waived';

export type document_type =
  | 'PAN'
  | 'AADHAR'
  | 'BANK_STATEMENT'
  | 'SALARY_SLIP'
  | 'OTHER';

export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export type OrderStatus = 'CREATED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';

export type priority_status = 'Low' | 'Medium' | 'High' | 'Critical';

export type ticket_status = 'Open' | 'In_Progress' | 'Resolved' | 'Closed';

export type ticket_type = 'Bug' | 'Feature_Request' | 'Support' | 'Other';

export type lead_status =
  | 'Fresh_Lead'
  | 'Callback'
  | 'Interested'
  | 'Not_Interested'
  | 'Wrong_Number'
  | 'Documents_Received'
  | 'Approved'
  | 'Bank_Update'
  | 'Disbursed'
  | 'Closed'
  | 'Part_Payment'
  | 'Settlement'
  | 'Incomplete_Documents'
  | 'DNC'
  | 'Rejected'
  | 'Not_Eligible'
  | 'Duplicate'
  | 'Other'
  | 'No_Answer'
  | 'EMI_Paid';

export type loan_status =
  | 'Applied'
  | 'Under_Review'
  | 'Approved'
  | 'Rejected'
  | 'Disbursed'
  | 'Repaid'
  | 'Defaulted';

export type waiver_approval_status_type = 'None' | 'Requested' | 'Approved' | 'Rejected';

// Add more enums as needed from your schema