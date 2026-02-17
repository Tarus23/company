import { addMonths, differenceInCalendarDays, format, parse } from 'date-fns';
import { approvalService } from '../approval/approval.service';
import { leadsModel } from '../leads/leads.model';
import { loanModel } from '../loan/loan.model';
import { userModel } from '../user/user.model';
import { disbursalModel } from './disbursal.model';
import { v4 as uuid } from 'uuid';
import { emiModel } from '../emi/emi.model';
import { customerModel } from '../customer/customer.model';

export interface emiDataType {
  emi_id: string;
  loan_id: string; // UUID
  branch?: string;
  state?: string;
  loan_no: string; // VARCHAR(255)
  emi_date: Date; // Timestamp
  customer_name: string;
  loan_amount: number; // Float
  emi_amount: number; // Float
  roi_percent: number; // Int
  tenure: number; // Int
  loan_disburse_date: Date; // Timestamp
  emi_count: number; // Int
  principal_due: number; // Float
  int_due: number; // Float
  penal_due: number; // Float
  total_due: number; // Float
  principal_waiver: number; // Float
  interest_waiver: number; // Float
  penal_waiver: number; // Float
  paid_date: Date; // Timestamp
  principal_paid: number; // Float
  int_paid: number; // Float
  penal_paid: number; // Float
  total_paid: number; // Float
  principal_balance: number; // Float
  int_balance: number; // Float (default 0)
  penal_balance: number; // Float (default 0)
  total_balance: number; // Float (default 0)
  opening_principal: number; // Float
  principal_outstanding: number; // Float
  freq: number; // Float
  ref_no?: string; // VARCHAR(255)
  mode_payment: string; // VARCHAR(255)
  customer_id: string; // VARCHAR(255)
  emi_status: string; // VARCHAR(255)
  client_id?: string; // VARCHAR(255)
  created_at: Date; // Timestamp
  updated_at: Date; // Timestamp
}

const getDisbursal = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const disbursalData = await disbursalModel.getDisbursal({
    leadId,
    clientId,
  });
  if (!disbursalData) return null;

  const getDisbursedByName = await userModel.getUser({
    userId: disbursalData.disbursed_by || '',
    clientId,
  });

  let pdDoneBy;
  if (disbursalData.pd_done_by === null) {
    pdDoneBy = 'None';
  } else {
    const getpdDoneByName = await userModel.getUser({
      userId: disbursalData.pd_done_by || '',
      clientId,
    });
    pdDoneBy = getpdDoneByName?.name;
  }

  const disbursalDataReturn = {
    id: disbursalData.loan_id || '',
    disbursalAmount: disbursalData.disbursal_amount || 0,
    companyAccountNo: disbursalData.company_account_no,
    accountNo: disbursalData.account_no,
    accountType: disbursalData.account_type,
    bankName: disbursalData.bank,
    ifscCode: disbursalData.bank_ifsc || null,
    bankBranch: disbursalData.bank_branch,
    chequeNo: disbursalData.cheque_details || null,
    disbursalDate: disbursalData.disbursal_date,
    utrNo: disbursalData.disbursal_reference_no || '',
    finalRemark: disbursalData.remarks,
    disbursedBy: getDisbursedByName?.name || '',
    pdDoneBy: pdDoneBy || '',
    pdDate: disbursalData.pd_date,
  };
  return disbursalDataReturn;
};

const getExisitingDisbursal = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
  if (!leadDetails) return null;
  const disbursalData = await disbursalModel.getExisitingDisbursal({
    customerId: leadDetails?.customer_id,
    clientId,
  });

  if (!disbursalData) return null;

  const getDisbursedByName = await userModel.getUser({
    userId: disbursalData.disbursed_by || '',
    clientId,
  });

  let pdDoneBy;
  if (disbursalData.pd_done_by === null) {
    pdDoneBy = 'None';
  } else {
    const getpdDoneByName = await userModel.getUser({
      userId: disbursalData.pd_done_by || '',
      clientId,
    });
    pdDoneBy = getpdDoneByName?.name;
  }

  const disbursalDataReturn = {
    id: disbursalData.loan_id || '',
    disbursalAmount: disbursalData.disbursal_amount || 0,
    companyAccountNo: disbursalData.company_account_no,
    accountNo: disbursalData.account_no,
    accountType: disbursalData.account_type,
    bankName: disbursalData.bank,
    ifscCode: disbursalData.bank_ifsc || null,
    bankBranch: disbursalData.bank_branch,
    chequeNo: disbursalData.cheque_details || null,
    disbursalDate: disbursalData.disbursal_date,
    utrNo: disbursalData.disbursal_reference_no || '',
    finalRemark: disbursalData.remarks,
    disbursedBy: getDisbursedByName?.name || '',
    pdDoneBy: pdDoneBy || '',
    pdDate: disbursalData.pd_date,
  };
  return disbursalDataReturn;
};

const createEMIsForDisbursal = async ({
  loanId,
  clientId,
}: {
  loanId: string;
  clientId: string;
}) => {
  const loanDetails: any = await loanModel.getLoan({ loanId, clientId });

  let { loan_id = '', loan_type = '', disbursal_date = '' } = loanDetails;

  const approvalData: any = await approvalService.getapproval({
    leadId: loanDetails?.lead_id || '',
    clientId,
  });
  const custDetails: any = await customerModel.getCustomerById({
    customer_id: approvalData?.customer_id,
    clientId,
  });
  let {
    approvalAmount,
    loanTenure = '',
    roi = '',
    repayDate = '',
    loanNo = '',
    emiTenure = 0,
    emiStartDate = '',
  } = approvalData;
  let emiData: emiDataType[] = [];

  // repayDate = new Date('2024-10-01')
  // disbursal_date = new Date('2024-10-01')
  let tempApprovalAmount = approvalAmount;
  loanTenure = emiTenure;
  let brokenPeriod = differenceInCalendarDays(
    parse(emiStartDate, 'dd-MM-yyyy', new Date()),
    disbursal_date,
  );
  if (brokenPeriod > 30) {
    brokenPeriod = brokenPeriod - 30;
  }
  //console.log(approvalData, brokenPeriod, emiStartDate, 'HELLO');

  if (brokenPeriod !== 0) {
    roi = roi * (365 / 1200);
    const emiAmount = parseFloat(
      ((approvalAmount * roi) / (1 - Math.pow(1 + roi, -loanTenure))).toFixed(
        2,
      ),
    );
    let brokeAmount = (approvalAmount / 100) * brokenPeriod;
    let finalEmi = Math.floor(emiAmount + brokeAmount / loanTenure);
    emiData = [];
    let principalBalance = approvalAmount;
    // Start from the disbursal date
    let principalDue, interestDue;
    for (let index = 0; index < loanTenure; index++) {
      interestDue = Math.floor(
        (principalBalance * 365) / 1200 + brokeAmount / loanTenure,
      );
      principalDue = finalEmi - interestDue;
      principalBalance = Math.floor(principalBalance - principalDue);
      if (index === loanTenure - 1) {
        interestDue = Math.floor(finalEmi - (principalBalance + principalDue));
        principalDue = finalEmi - interestDue;
        principalBalance = 0;
      }
      // EMI Date for the current month
      const emiDate = addMonths(new Date(emiStartDate), index);

      emiData.push({
        emi_id: uuid(),
        loan_id,
        loan_no: loanNo, //approvalData?.loanNo || '',
        emi_date: emiDate, //addMonths(new Date(), index + 1),
        emi_amount: finalEmi, //+ (brokeAmount / tenure),
        emi_status: 'Pending',
        branch: approvalData?.branch, //loanDetails?.branch || '',
        state: approvalData?.branch,
        customer_name: custDetails?.name || '', //loanDetails?.customer_name || '',
        loan_amount: approvalAmount,
        principal_due: principalDue,
        int_due: interestDue, // + (brokeAmount / tenure),
        penal_due: 0, // Penal Due is assumed to be 0 for now
        total_due: principalDue + interestDue,
        principal_waiver: 0, // Assuming no waiver
        interest_waiver: 0, // Assuming no waiver
        penal_waiver: 0, // Assuming no waiver
        paid_date: new Date(0), // Not paid yet
        principal_paid: 0, // Not paid yet
        int_paid: 0, // Not paid yet
        penal_paid: 0, // Not paid yet
        total_paid: 0, // Not paid yet
        principal_balance: 0,
        int_balance: 0, // Interest balance (approximated)
        penal_balance: 0, // Penal balance
        total_balance: 0, //principalBalance + (principalBalance * roi),
        opening_principal: tempApprovalAmount,
        principal_outstanding: principalBalance,
        freq: 1, //'Monthly', // Frequency of EMI
        ref_no: 'loan reference', // Reference number as loan ID
        mode_payment: '', // Payment mode not defined yet
        customer_id: loanDetails?.customer_id,
        client_id: clientId,
        roi_percent: 1,
        tenure: loanTenure,
        loan_disburse_date: disbursal_date,
        emi_count: index + 1,
        created_at: new Date(),
        updated_at: new Date(),
      });
      tempApprovalAmount = principalBalance;
    }
  } else {
    roi = 365 / 1200;
    if (roi == 0.8) {
      roi = (365 / 1200) * roi;
    }
    roi = roi * (365 / 1200);
    const emiAmount = parseFloat(
      ((approvalAmount * roi) / (1 - Math.pow(1 + roi, -loanTenure))).toFixed(
        2,
      ),
    );
    let finalEmi = Math.floor(emiAmount);
    emiData = [];
    let principalBalance = approvalAmount;
    // Start from the disbursal date
    const disbursalDate = approvalData?.disbursalDate || new Date();
    let principalDue, interestDue;
    for (let index = 0; index < loanTenure; index++) {
      interestDue = Math.floor((principalBalance * 365) / 1200);
      principalDue = finalEmi - interestDue;
      principalBalance = Math.floor(principalBalance - principalDue);
      if (index === loanTenure - 1) {
        interestDue = Math.floor(finalEmi - (principalBalance + principalDue));
        principalDue = finalEmi - interestDue;
        principalBalance = 0;
      }
      // EMI Date for the current month
      const emiDate = addMonths(new Date(emiStartDate), index);

      emiData.push({
        emi_id: uuid(),
        loan_id,
        loan_no: loanNo, //approvalData?.loanNo || '',
        emi_date: emiDate, //addMonths(new Date(), index + 1),
        emi_amount: finalEmi, //+ (brokeAmount / tenure),
        emi_status: 'Pending',
        branch: approvalData?.branch, //loanDetails?.branch || '',
        state: approvalData?.branch,
        customer_name: custDetails?.name || '', //loanDetails?.customer_name || '',
        loan_amount: approvalAmount,
        principal_due: principalDue,
        int_due: interestDue, // + (brokeAmount / tenure),
        penal_due: 0, // Penal Due is assumed to be 0 for now
        total_due: principalDue + interestDue,
        principal_waiver: 0, // Assuming no waiver
        interest_waiver: 0, // Assuming no waiver
        penal_waiver: 0, // Assuming no waiver
        paid_date: new Date(0), // Not paid yet
        principal_paid: 0, // Not paid yet
        int_paid: 0, // Not paid yet
        penal_paid: 0, // Not paid yet
        total_paid: 0, // Not paid yet
        principal_balance: 0,
        int_balance: 0, // Interest balance (approximated)
        penal_balance: 0, // Penal balance
        total_balance: 0, //principalBalance + (principalBalance * roi),
        opening_principal: tempApprovalAmount,
        principal_outstanding: principalBalance,
        freq: 1, //'Monthly', // Frequency of EMI
        ref_no: 'loan reference', // Reference number as loan ID
        mode_payment: '', // Payment mode not defined yet
        customer_id: loanDetails?.customer_id,
        client_id: clientId,
        roi_percent: 1,
        tenure: loanTenure,
        loan_disburse_date: disbursal_date,
        emi_count: index + 1,
        created_at: new Date(),
        updated_at: new Date(),
      });
      tempApprovalAmount = principalBalance;
    }
  }
  // Save the EMI data to the database
  const response = await emiModel.createEMI({ emiData });
  //console.log("_++++++++++++++++++++++++", loanTenure, emiData);
  return response;
};

//createEMIsForDisbursal({ loanId: 'c786cc4c-97ea-4fa1-9e8c-5ff569cfb296', clientId: process.env.CLIENT_ID as string })

const createEMIsForDisbursalSingleEmi = async ({
  loanId,
  clientId,
}: {
  loanId: string;
  clientId: string;
}) => {
  const loanDetails: any = await loanModel.getLoan({ loanId, clientId });

  let { loan_id = '', loan_type = '', disbursal_date = '' } = loanDetails;

  const approvalData: any = await approvalService.getapproval({
    leadId: loanDetails?.lead_id || '',
    clientId,
  });
  const custDetails: any = await customerModel.getCustomerById({
    customer_id: approvalData?.customer_id,
    clientId,
  });
  let {
    approvalAmount,
    loanTenure = '',
    roi = '',
    repayDate = '',
    loanNo = '',
  } = approvalData;
  let emiData: emiDataType[] = [];
  let diff = differenceInCalendarDays(repayDate, disbursal_date);
  // console.log('GROUND', diff);
  const interestDue = approvalAmount * roi * loanTenure * 0.01;
  // let finaAmount = Math.floor(interestDue + approvalAmount)
  let finaAmount = interestDue + approvalAmount;
  // console.log(finaAmount);
  emiData = [];

  const emiDate = repayDate; //addMonths(repayDate, 1);

  emiData.push({
    emi_id: uuid(),
    loan_id,
    loan_no: loanNo, //approvalData?.loanNo || '',
    emi_date: emiDate, //addMonths(new Date(), index + 1),
    emi_amount: finaAmount, //+ (brokeAmount / tenure),
    emi_status: 'Pending',
    branch: approvalData?.branch, //loanDetails?.branch || '',
    state: approvalData?.branch,
    customer_name: custDetails?.name || '', //loanDetails?.customer_name || '',
    loan_amount: approvalAmount,
    principal_due: approvalAmount,
    int_due: interestDue, // + (brokeAmount / tenure),
    penal_due: 0, // Penal Due is assumed to be 0 for now
    total_due: approvalAmount + interestDue,
    principal_waiver: 0, // Assuming no waiver
    interest_waiver: 0, // Assuming no waiver
    penal_waiver: 0, // Assuming no waiver
    paid_date: new Date(0), // Not paid yet
    principal_paid: 0, // Not paid yet
    int_paid: 0, // Not paid yet
    penal_paid: 0, // Not paid yet
    total_paid: 0, // Not paid yet
    principal_balance: 0,
    int_balance: 0, // Interest balance (approximated)
    penal_balance: 0, // Penal balance
    total_balance: 0, //principalBalance + (principalBalance * roi),
    opening_principal: approvalAmount,
    principal_outstanding: approvalAmount,
    freq: 1, //'Monthly', // Frequency of EMI
    ref_no: 'loan reference', // Reference number as loan ID
    mode_payment: '', // Payment mode not defined yet
    customer_id: loanDetails?.customer_id,
    client_id: clientId,
    roi_percent: roi,
    tenure: loanTenure,
    loan_disburse_date: disbursal_date,
    emi_count: 1,
    created_at: new Date(),
    updated_at: new Date(),
  });
  //Save the EMI data to the database
  const response = await emiModel.createEMI({ emiData });
  //console.log("_++++++++++++++++++++++++", loanTenure, emiData);
  return response;
};

//createEMIsForDisbursalSingleEmi({ loanId: 'c786cc4c-97ea-4fa1-9e8c-5ff569cfb296', clientId: process.env.CLIENT_ID as string })
export const disbursalService = {
  getDisbursal,
  getExisitingDisbursal,
  createEMIsForDisbursal,
  createEMIsForDisbursalSingleEmi,
};
