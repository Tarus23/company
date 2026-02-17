import express, { response, Router } from 'express';
import { customerModel } from '../../customer/customer.model';
import { leadsModel } from '../../leads/leads.model';
import { userAssignedModel } from '../../user-assigned/user-assigned.model';
import {
  Prisma,
  address_type,
  document_type,
  employee_types,
  genders,
  lead_status,
  marital_status,
  roles,
  verification_status,
} from '@prisma/client';
import { fetchCustomer } from '../../middleware/customer.auth.middleware';
import { logger } from '../../../logger';
import { documentsModel } from '../../documents/documents.model';
import { clientModel } from '../../clients/clients.model';
import { approvalModel } from '../../approval/approval.model';
import { userModel } from '../../user/user.model';
import { userReporteeModel } from '../../user-reportee/user-reportee.model';
import { emptyUUID } from '../../../constants';
import { addressModel } from '../../address/address.model';
import { employerModel } from '../../employer/employer.model';
import axios from 'axios';
import { createCustomerType } from './public.customer.types';
import { sendCustomEmail } from '../../email/send-email';
import {
  convertToSnakeCase,
  formatDate,
  generateUniqueInquiryRef,
  getCity,
  getCurrentFormattedDate,
  getStateCode,
  maskAadharNumber,
} from '../../credit-inquiry/credit-inquiry.helper';
import {
  sendResponse,
  ErrorType,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../../helper/errorClassification';
import { loanService } from '../../loan/loan.service';
import { prisma } from '../../../prisma-client';
import {
  createAutoDecision,
  getAutoDecisionByLeadId,
  AutoDecision,
} from '../../auto-decision/auto-decision.model';
import {
  createCreditReports,
  getNextRepaymentDate,
  getSalaryDate,
} from '../../auto/auto.helper';
import { customerOtpModel } from '../customer-otp/public.customer-otp.model';

let createCustomerType: createCustomerType[] = [];

type CustomerDetailsType = {
  id: string;
  customerName: string;
  customerPicture: string;
  email: string;
  phoneNo: string;
  gender: genders;
  createdAt: Date;
  pan: string;
  aadhar: string;
  city: string;
  status: lead_status;
};

type CustomerApplicationDetailsType = {
  id: string;
  status: lead_status;
  stepsCompleted: number;
  loanAmountRequired: string;
  repayDate: Date;
  repaymentAmount: number;
  repayAmountTillNow: number;
  approvalAmount: number;
  purpose: string;
};

type CustomerDocumentsType = {
  id: string;
  documentType: document_type;
  documentUrl: string;
  password: string;
  status: verification_status;
};

type UploadDocumentType = {
  documentType: document_type;
  password: string;
  document: File;
  clientId: string;
};

type ApplicationHistoryDataType = {
  id: string;
  loanNo: string;
  status: lead_status;
  loanAmountRequired: string;
  approvedAmount: number;
  repaymentAmount: number;
  repaymentDate: Date;
  collectedAmount: number;
  stepsCompleted: number;
  purpose: string;
  createdAt: Date;
};

export type ReapplyBodyType = {
  monthlyIncome: string;
  loanAmountRequired: string;
  purpose: string;
  state: string;
  city: string;
  pincode: string;
  latestLeadStatus: lead_status;
  clientId: string;
  user?: string;
};

export const customerPublic: Router = express.Router();

const getUtmSourceFromCustomerOtp = async (
  phoneNo: string,
  clientId: string,
): Promise<string> => {
  try {
    const customerOtp = await customerOtpModel.getCustomerByPhone({
      phoneNo,
      clientId,
    });

    if (!customerOtp) {
      return '';
    }

    // Check if the record is within 30 days
    const currentDate = new Date();
    const createdAt = new Date(customerOtp.createdAt);
    const daysDifference = Math.floor(
      (currentDate.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysDifference <= 30) {
      return customerOtp.utm_source || '';
    }

    return '';
  } catch (error) {
    console.error('Error fetching UTM source from customer_otp:', error);
    return '';
  }
};

type CreateLeadsBodyType = {
  customer_id: string;
  name: string;
  gender: genders;
  dob: Date;
  phoneNo: string;
  email: string;
  pan: string;
  aadhaar: string;
  marital_status: marital_status;
  otp: string;
  purpose: string;
  loanAmountRequired: string;
  tenure: number;
  monthlyIncome: string;
  salary_mode: string;
  city: string;
  state: string;
  pincode: string;
  domain_name: string | null;
  ip: string;
  utmSource: string;
  lead_source: string;
  ppc_Campaign: string;
  ppc_Source: string;
  user: string | null;
  clientId: string;
  gclid: string | null;
  conversionName: string | null;
};


customerPublic.get(
  '/steps-count',
  fetchCustomer,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const phoneNo = req.phoneNo.phoneNo;
      const customerDetails: any = await customerModel.getCustomerByPhoneNo({
        phoneNo,
        clientId,
      });
      if (!customerDetails) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.NotFound.status,
          ErrorTypes.NotFound.message,
          [phoneNo],
        );
      }
      let count: any = await leadsModel.getLeadStepsAsCustomerFillForms({
        customerId: customerDetails?.customer_id,
        clientId: clientId,
      });
      let da = count === 100 ? null : count;
      return sendResponse(
        res,
        'success',
        200,
        SuccessStatusCodes[200].name,
        da,
      );
    } catch (error) {
      //    logger.error(error);
      // console.log(error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
        [error],
      );
    }
  },
);


customerPublic.get<
  Record<never, never>,
  { id: string; token: string; name: string } | { message: string },
  CreateLeadsBodyType
>('/aadhar-address', fetchCustomer, async (req: any, res: any) => {
  try {
    const phoneNo: string = req.phoneNo.phoneNo;
    const clientId: string = req.clientId
      ? req.clientId
      : process.env.CLIENT_ID;
    const customerDetails: any = await customerModel.getCustomerByPhoneNo({
      phoneNo,
      clientId,
    });
    const address: any = await addressModel.getAddressByCustomerId({
      customerId: customerDetails?.customer_id,
      type: address_type.Permanent_Address,
      clientId: customerDetails?.client_id,
    });
    sendResponse(res, 'success', 200, SuccessStatusCodes[200].name, [
      { address },
    ]);
  } catch (error) {
    //    logger.error(error);
    return sendResponse(
      res,
      'error',
      ErrorTypes.InternalServerError.status,
      ErrorTypes.InternalServerError.message,
      [error],
    );
  }
});

customerPublic.post<
  Record<never, never>,
  { id: string; token: string; name: string } | { message: string },
  CreateLeadsBodyType
>('/update-address', fetchCustomer, async (req: any, res: any) => {
  try {
    const phoneNo: string = req.phoneNo.phoneNo;
    const clientId: string = req.clientId
      ? req.clientId
      : process.env.CLIENT_ID;
    const {
      isSameAsAadhar = '',
      address = '',
      city = '',
      state = '',
      pincode = '',
      houseType = '',
    } = req.body;
    const customerDetails: any = await customerModel.getCustomerByPhoneNo({
      phoneNo,
      clientId,
    });
    let add: any = await addressModel.getAddressByCustomerId({
      customerId: customerDetails?.customer_id,
      type: address_type.Permanent_Address,
      clientId: customerDetails?.client_id,
    });
    let addressUser: any = '';
    if (isSameAsAadhar == false) {
      addressUser = await addressModel.addAddress({
        customerId: customerDetails?.customer_id,
        userId: clientId,
        type: address_type.Current_Address,
        address: address || '',
        city: city || '',
        state: state || '',
        pincode: pincode || '',
        houseType: houseType,
        status: verification_status.Not_Verified,
        clientId: clientId,
      });
    } else {
      addressUser = await addressModel.addAddress({
        customerId: customerDetails?.customer_id,
        userId: clientId,
        type: address_type.Current_Address,
        address: add[0]?.address || '',
        city: add[0]?.city || '',
        state: add[0]?.state || '',
        pincode: add[0]?.pincode || '',
        houseType: add[0]?.house_type || '',
        status: verification_status.Verified,
        clientId: clientId,
      });
    }
    let leadDetails = await leadsModel.getLatestLeadByCustomerId({
      customerId: customerDetails?.customer_id,
      clientId,
    });
    await leadsModel.updateLeadStepsAsCustomerFillForms({
      leadId: leadDetails.lead_id,
      clientId: clientId,
      steps: 2,
    });
    return sendResponse(res, 'success', 200, SuccessStatusCodes[200].name, [
      { steps: 2, Address: { permanent: add, current: addressUser } },
    ]);
  } catch (error) {
    //    logger.error(error);
    return sendResponse(
      res,
      'error',
      ErrorTypes.InternalServerError.status,
      ErrorTypes.InternalServerError.message,
      [error],
    );
  }
});


//get loan
customerPublic.get<{ leadId: string } | { message: string } | null>(
  '/repayment-amount/:leadId',
  fetchCustomer,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const loanData = await loanService.getLoan({ leadId, clientId });
      sendResponse(res, 'success', 200, SuccessStatusCodes[200].name, [
        { RepaymentAmount: loanData?.currentRepayAmount },
      ]);
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured' });
    }
  },
);

// Define an interface for the user data
interface UserData {
  companyName: string;
  designation: string;
  email: string;
  aadharLinkedNumber: string;
  officeAddress: string;
  educationalQualification: string;
  maritalStatus: string;
  workExperience: string;
}

// Define a type for the validation errors
type ValidationErrors = Partial<Record<keyof UserData, string>>;

// Function to validate user fields
function validateFields(data: UserData): ValidationErrors {
  const errors: ValidationErrors = {};

  // Validate companyName
  if (!data.companyName || data.companyName.length < 2) {
    errors.companyName = 'Company name must be at least 2 characters long.';
  }

  // Validate designation
  if (!data.designation || data.designation.length < 2) {
    errors.designation = 'Designation must be at least 2 characters long.';
  }

  // Validate email
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!data.email || !emailRegex.test(data.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  // Validate aadharLinkedNumber (assuming it's a 12-digit number)
  const aadharRegex = /^\d{10}$/;
  if (!data.aadharLinkedNumber || !aadharRegex.test(data.aadharLinkedNumber)) {
    errors.aadharLinkedNumber =
      'Aadhar linked number must be a 12-digit number.';
  }

  // Validate officeAddress
  if (!data.officeAddress || data.officeAddress.length < 5) {
    errors.officeAddress = 'Office address must be at least 5 characters long.';
  }

  // Validate educationalQualification
  if (
    !data.educationalQualification ||
    data.educationalQualification.length < 2
  ) {
    errors.educationalQualification =
      'Educational qualification must be at least 2 characters long.';
  }

  // Validate maritalStatus (assuming it should be 'Married', 'Single', etc.)
  const validMaritalStatuses = [
    'Married',
    'Unmarried',
    'Divorced',
    'Separated',
  ];
  if (
    !data.maritalStatus ||
    !validMaritalStatuses.includes(data.maritalStatus)
  ) {
    errors.maritalStatus = `Marital status must be one of: ${validMaritalStatuses.join(', ')}.`;
  }

  // Validate workExperience (assuming it should contain a valid number or format)
  const workExperienceRegex =
    /^(\d+(\.\d+)?)(\s*[-+]\s*\d+(\.\d+)?)?(\s*years?)?$/; // e.g., "3 years", "5+", "2-3 years"
  if (!data.workExperience || !workExperienceRegex.test(data.workExperience)) {
    errors.workExperience =
      "Work experience must be a valid format, e.g., '3 years', '5+'.";
  }

  return errors;
}

function checkAge(dob: string): boolean {
  const birthDate = new Date(dob);
  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  // Adjust age if the birthday hasn't occurred yet this year
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }
  return age >= 21 ? true : false;
}


//get loan
customerPublic.get<{ leadId: string } | { message: string } | null>(
  '/repayment-amount/:leadId',
  fetchCustomer,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const loanData = await loanService.getLoan({ leadId, clientId });
      return sendResponse(res, 'success', 200, SuccessStatusCodes[200].name, [
        { RepaymentAmount: loanData?.currentRepayAmount },
      ]);
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured' });
    }
  },
);
