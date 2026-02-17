export enum SurePassApiUrl {
  PAN_COMPREHENSIVE = "/api/v1/pan/pan-comprehensive",
  AADHAR_SEND_OTP = "/api/v1/aadhaar-v2/generate-otp",
  AADHAR_SUBMIT = "/api/v1/aadhaar-v2/submit-otp",
  PAN_AADHAR_LINK_API_ENDPOINT = "/api/v1/pan/pan-aadhaar-link-check",
  FACE_MATCH = "/api/v1/face/face-match",
}

export enum VerificationStatus {
  VERIFIED = "Verified",
  NOT_VERIFIED = "Not Verified",
  REJECTED = "Rejected",
}

export enum AddressType {
  CURRENT = "Current Address",
  PERMANENT = "Permanent Address",
}

export enum HouseType {
  OWNED = "Owned",
  RENTED = "Rented",
  COMPANY_PROVIDED = "Company Provided",
  PARENTAL = "PARENTAL",
}

export enum DocumentType {
  PAN_CARD = "PAN Card",
  AADHAR_CARD = "Aadhar Card",
  VOTER_ID = "Voter ID",
  DRIVING_LICENSE = "Driving License",
  PASSPORT = "Passport",
  BANK_STATEMENT = "Bank Statement",
  PAY_SLIP = "Pay Slip",
  SELFIE = "Selfie",
  ID_CARD = "ID Card",
  CHEQUE = "Cheque",
  ELECTRICITY_BILL = "Electricity Bill",
  MOBILE_BILL = "Mobile Bill",
  OTHER = "Other",
  VIDEO = "Video",
  ZIP = "ZIP",
  COLLECTION_DOCUMENT = "Collection Document",
  SANCTION_LETTER = "Sanction Letter",
  AA_BANK_STATEMENT = "AA Bank Statement",
  DIGI_BANK_STATEMENT = "Digi Bank Statement",
  SMS_ANALYSIS_STATEMENT = "Sms Analysis Statement",
}

export enum LeadStatus {
  FRESH_LEAD = "Fresh Lead",
  CALLBACK = "Callback",
  INTERESTED = "Interested",
  NOT_INTERESTED = "Not Interested",
  WRONG_NUMBER = "Wrong Number",
  DOCUMENTS_RECEIVED = "Documents Received",
  APPROVED = "Approved",
  BANK_UPDATE = "Bank Update",
  DISBURSED = "Disbursed",
  CLOSED = "Closed",
  PART_PAYMENT = "Part Payment",
  SETTLEMENT = "Settlement",
  INCOMPLETE_DOCUMENTS = "Incomplete Documents",
  DNC = "DNC",
  REJECTED = "Rejected",
  NOT_ELIGIBLE = "Not Eligible",
  DUPLICATE = "Duplicate",
  OTHER = "Other",
  NO_ANSWER = "No Answer",
  EMI_PAID = "EMI Paid",
  LESS_SALARY = "Less Salary",
  OUT_OF_RANGE = "Out of Range",
  EMI_PRECLOSE = "EMI PRECLOSE",
  SANCTION_ACCEPTED = "Sanction Accepted By Customer",
  SANCTION_REJECTED = "Sanction Rejected By Customer",
  AUTO_DISBURSAL = "Auto Disbursal",
  AUTO_WITHDRAWAL = "Auto Withdrawal",
}

export enum WaiverApprovalStatus {
  NONE = "None",
  REQUESTED = "Requested",
  REJECTED = "Rejected",
  ACCEPTED = "Accepted",
}

export enum LoanType {
  PAYDAY = "payday",
  EMI = "emi",
}

export enum Roles {
  ADMIN = "Admin",
  TELE_CALLER = "Tele Caller",
  CREDIT_MANAGER = "Credit Manager",
  COLLECTION_MANAGER = "Collection Manager",
  COLLECTION_EXECUTIVE = "Collection Executive",
  ACCOUNTS = "Accounts",
  RECOVERY_TEAM = "Recovery Team",
  LOAN_OFFICER = "Loan Officer",
  PD_TEAM = "PD Team",
  READ_ONLY = "Read only",
  SERVICE = "Service",
  MARKETING = "Marketing",
  CUSTOMER_EXECUTIVE = "Customer Executive",
  DISBURSAL_OFFICER = "Disbursal Officer",
}

export enum LoanPurposeEnum {
  DEBT_CONSOLIDATION = "Debt Consolidation",
  HOME_RENOVATION = "Home Renovation",
  MEDICAL_EXPENSES = "Medical Expenses",
  EDUCATION_EXPENSES = "Education Expenses",
  WEDDING_EXPENSES = "Wedding Expenses",
  TRAVEL_AND_VACATIONS = "Travel and Vacations",
  EMERGENCY_EXPENSES = "Emergency Expenses",
  BUYING_GADGETS = "Buying Gadgets",
  OTHERS = "Others",
}

export enum EmploymentType {
  SALARIED = "Salaried",
  SELF_EMPLOYED = "Self Employee",
}

export enum SalaryReceived {
  BANK = "Bank",
  CASH = "Cash",
  CHEQUE = "Cheque",
}
export enum IgnosisApiUrl {
  IGNOSIS_GENERATING_URL_ENDPOINT = "/web/multi-consent/initiate/phone-number",
  IGNOSIS_RETRIEVAL_ENDPOINT = `/web/fetch/analytics/`,
  IGNOSIS_FIP_API = `/web/fip`,
}

export enum Lenders {
  company = '',
  nbfc = ''
}
