import { callHistoryKnexModel } from '../call-history/call-history.knex.model';
import { differenceInCalendarDays } from 'date-fns';
import { leadsModel } from '../leads/leads.model';
import { userModel } from '../user/user.model';
import { approvalModel } from './approval.model';
import { irr } from 'node-irr';
import { documentsModel } from '../documents/documents.model';
import { logger } from '../../logger';
import { LeadStatus } from '../leads/leads.enums';

const getApprovalLetter = async ({
  leadId,
  clientId,
  timeStamp,
  statusParam,
}: {
  leadId: string;
  clientId: string;
  timeStamp?: string | null;
  statusParam?: string | null;
}) => {
  try {
    logger.info('Starting getApprovalLetter process', {
      leadId,
      clientId,
      timeStamp,
      statusParam,
    });

    const lead = await leadsModel.getLeadById({ leadId, clientId });

    if (!lead) {
      logger.error('Lead not found', { leadId, clientId });
      throw new Error(`Lead not found for leadId: ${leadId}`);
    }

    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });

    if (!approvalDetails) {
      logger.error('Approval details not found', { leadId, clientId });
      throw new Error(`Approval details not found for leadId: ${leadId}`);
    }

    logger.info('Retrieved lead and approval details', {
      leadId,
      customerName: lead?.customers?.name,
      approvalAmount: approvalDetails?.loan_amt_approved,
    });

    const processingFees = approvalDetails?.processing_fee || 0;
    const gstPercent = approvalDetails?.gst || 0;
    const approvalAmount = approvalDetails?.loan_amt_approved || 0;
    const roi = approvalDetails?.roi || 0;
    const gstAmount = Math.round(processingFees * gstPercent * 0.01);
    const totalDeductions = processingFees + gstAmount;
    const disbursalAmount = approvalAmount - totalDeductions;

    const tempTenure = differenceInCalendarDays(
      approvalDetails?.repay_date || new Date(),
      approvalDetails?.created_at || new Date(),
    );
    const interestAmount = approvalAmount * tempTenure * roi * 0.01;
    const repaymentAmount = approvalAmount + interestAmount;

    logger.info('Calculated financial details', {
      leadId,
      approvalAmount,
      processingFees,
      gstAmount,
      totalDeductions,
      disbursalAmount,
      tempTenure,
      interestAmount,
      repaymentAmount,
    });

    let isSanctionLetterExist: any;
    try {
      isSanctionLetterExist = await documentsModel.getDocumentByDocumentType({
        documentType: 'Sanction_Letter',
        customerId: lead?.customers?.customer_id || '',
        clientId:
          lead?.customers?.client_id || (process.env.CLIENT_ID as string),
      });
      logger.info('Checked existing sanction letter', {
        leadId,
        customerId: lead?.customers?.customer_id,
        exists: !!isSanctionLetterExist,
      });
    } catch (error) {
      logger.error('Error checking existing sanction letter', {
        leadId,
        customerId: lead?.customers?.customer_id,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }

    let cashFlows: number[] = [];
    let TenureIRR: any = 0;
    let DailyIRR: any = 0;
    let AnnualIRR: any = 0;

    try {
      cashFlows = [-disbursalAmount, repaymentAmount];
      TenureIRR = (irr(cashFlows) * 100).toFixed(2);
      DailyIRR = (TenureIRR / tempTenure).toFixed(2);
      AnnualIRR = ((TenureIRR / tempTenure) * 365).toFixed(2);

      logger.info('Calculated IRR values', {
        leadId,
        TenureIRR,
        DailyIRR,
        AnnualIRR,
      });
    } catch (error) {
      logger.error('Error calculating IRR values', {
        leadId,
        cashFlows,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Set default values if IRR calculation fails
      TenureIRR = '0.00';
      DailyIRR = '0.00';
      AnnualIRR = '0.00';
    }

    const CustomerData: any = {
      customerId: lead?.customers?.customer_id || '',
      clientId: lead?.customers?.client_id || '',
      leadId: leadId,
      userId: approvalDetails?.credited_by,
      customer: {
        clientId: lead?.customers?.client_id || '',
        customerName: lead?.customers.name || '',
        applicationId: approvalDetails?.loan_no || '',
        approvalDate: approvalDetails?.created_at || new Date(),
        approvalAmount,
        roi,
        processingFeesPercent: approvalDetails?.processing_fee_percent || 0,
        processingFees,
        gstAmount,
        totalDeductions,
        disbursalAmount,
        repayDate: approvalDetails?.repay_date || new Date(),
        repayAmount: repaymentAmount,
        interestAmount: interestAmount,
        tenure: tempTenure,
        AnnualIRR: AnnualIRR,
        TenureIRR: TenureIRR,
        DailyIRR: DailyIRR,
      },
    };

    logger.info('Prepared customer data for sanction letter', {
      leadId,
      customerId: CustomerData.customerId,
      customerName: CustomerData.customer.customerName,
      applicationId: CustomerData.customer.applicationId,
    });

    try {
      let createAndSaveSanctionLetter: any;
      logger.info('isSanctionLetterExist value', isSanctionLetterExist);

      if (isSanctionLetterExist === null || lead?.utm_source == 'reloan') {
        logger.info('Creating new sanction letter', {
          leadId,
          isReloan: lead?.utm_source == 'reloan',
          existingLetter: !!isSanctionLetterExist,
        });

        // createAndSaveSanctionLetter =
        //   await documentsModel.createAndSaveSanctionLetter(
        //     CustomerData,
        //     timeStamp || null,
        //     statusParam || null,
        //   );
      } else {
        logger.info('Updating existing sanction letter', {
          leadId,
          existingLetter: !!isSanctionLetterExist,
        });

        // createAndSaveSanctionLetter =
        //   await documentsModel.createAndSaveSanctionLetter(
        //     CustomerData,
        //     timeStamp || null,
        //     statusParam || null,
        //   );
      }

      logger.info('Successfully created/updated sanction letter', {
        leadId,
        customerId: CustomerData.customerId,
        result: createAndSaveSanctionLetter,
      });
    } catch (error) {
      logger.error('Error creating/saving sanction letter', {
        leadId,
        customerId: CustomerData.customerId,
        customerName: CustomerData.customer.customerName,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }

    logger.info('Successfully completed getApprovalLetter process', {
      leadId,
      customerId: CustomerData.customerId,
      AnnualIRR,
    });

    return {
      customerName: lead?.customers.name || '',
      applicationId: approvalDetails?.loan_no || '',
      approvalDate: approvalDetails?.created_at || new Date(),
      approvalAmount,
      roi,
      processingFeesPercent: approvalDetails?.processing_fee_percent || 0,
      processingFees,
      gstAmount,
      totalDeductions,
      disbursalAmount,
      repayDate: approvalDetails?.repay_date || new Date(),
      repayAmount: repaymentAmount,
      interestAmount: interestAmount,
      tenure: tempTenure,
      AnnualIRR: AnnualIRR,
      TenureIRR: TenureIRR,
      DailyIRR: DailyIRR,
    };
  } catch (error) {
    logger.error('Fatal error in getApprovalLetter', {
      leadId,
      clientId,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }
};

const getApprovalLetterV2 = async ({
  leadId,
  clientId,
  timeStamp,
  statusParam,
}: {
  leadId: string;
  clientId: string;
  timeStamp?: string | null;
  statusParam?: string | null;
}) => {
  try {
    logger.info('Starting getApprovalLetter process', {
      leadId,
      clientId,
      timeStamp,
      statusParam,
    });

    const lead = await leadsModel.getLeadById({ leadId, clientId });

    if (!lead) {
      logger.error('Lead not found', { leadId, clientId });
      throw new Error(`Lead not found for leadId: ${leadId}`);
    }

    const approvalDetails = await approvalModel.getApproval({
      leadId,
      clientId,
    });

    if (!approvalDetails) {
      logger.error('Approval details not found', { leadId, clientId });
      throw new Error(`Approval details not found for leadId: ${leadId}`);
    }

    logger.info('Retrieved lead and approval details', {
      leadId,
      customerName: lead?.customers?.name,
      approvalAmount: approvalDetails?.loan_amt_approved,
    });

    const callHistoryData = await callHistoryKnexModel.find(
      {
        lead_id: leadId,
        status: LeadStatus.APPROVED,
      },
      undefined,
      ['*'],
      [{ column: 'created_at', order: 'desc' }],
    );

    const processingFees = approvalDetails?.processing_fee || 0;
    const gstPercent = approvalDetails?.gst || 0;
    const approvalAmount = approvalDetails?.loan_amt_approved || 0;
    const roi = approvalDetails?.roi || 0;
    const gstAmount = Math.round(processingFees * gstPercent * 0.01);
    const totalDeductions = processingFees + gstAmount;
    const disbursalAmount = approvalAmount - totalDeductions;

    const tempTenure = differenceInCalendarDays(
      approvalDetails?.repay_date || new Date(),
      callHistoryData?.created_at || new Date(),
    );
    const interestAmount = approvalAmount * tempTenure * roi * 0.01;
    const repaymentAmount = approvalAmount + interestAmount;

    logger.info('Calculated financial details', {
      leadId,
      approvalAmount,
      processingFees,
      gstAmount,
      totalDeductions,
      disbursalAmount,
      tempTenure,
      interestAmount,
      repaymentAmount,
    });

    let isSanctionLetterExist: any;
    try {
      isSanctionLetterExist = await documentsModel.getDocumentByDocumentType({
        documentType: 'Sanction_Letter',
        customerId: lead?.customers?.customer_id || '',
        clientId:
          lead?.customers?.client_id || (process.env.CLIENT_ID as string),
      });
      logger.info('Checked existing sanction letter', {
        leadId,
        customerId: lead?.customers?.customer_id,
        exists: !!isSanctionLetterExist,
      });
    } catch (error) {
      logger.error('Error checking existing sanction letter', {
        leadId,
        customerId: lead?.customers?.customer_id,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }

    let cashFlows: number[] = [];
    let TenureIRR: any = 0;
    let DailyIRR: any = 0;
    let AnnualIRR: any = 0;

    try {
      cashFlows = [-disbursalAmount, repaymentAmount];
      TenureIRR = (irr(cashFlows) * 100).toFixed(2);
      DailyIRR = (TenureIRR / tempTenure).toFixed(2);
      AnnualIRR = ((TenureIRR / tempTenure) * 365).toFixed(2);

      logger.info('Calculated IRR values', {
        leadId,
        TenureIRR,
        DailyIRR,
        AnnualIRR,
      });
    } catch (error) {
      logger.error('Error calculating IRR values', {
        leadId,
        cashFlows,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Set default values if IRR calculation fails
      TenureIRR = '0.00';
      DailyIRR = '0.00';
      AnnualIRR = '0.00';
    }

    const CustomerData: any = {
      customerId: lead?.customers?.customer_id || '',
      clientId: lead?.customers?.client_id || '',
      leadId: leadId,
      userId: approvalDetails?.credited_by,
      customer: {
        clientId: lead?.customers?.client_id || '',
        customerName: lead?.customers.name || '',
        applicationId: approvalDetails?.loan_no || '',
        approvalDate: approvalDetails?.created_at || new Date(),
        approvalAmount,
        roi,
        processingFeesPercent: approvalDetails?.processing_fee_percent || 0,
        processingFees,
        gstAmount,
        totalDeductions,
        disbursalAmount,
        repayDate: approvalDetails?.repay_date || new Date(),
        repayAmount: repaymentAmount,
        interestAmount: interestAmount,
        tenure: tempTenure,
        AnnualIRR: AnnualIRR,
        TenureIRR: TenureIRR,
        DailyIRR: DailyIRR,
      },
    };

    logger.info('Prepared customer data for sanction letter', {
      leadId,
      customerId: CustomerData.customerId,
      customerName: CustomerData.customer.customerName,
      applicationId: CustomerData.customer.applicationId,
    });

    try {
      let createAndSaveSanctionLetter: any;
      logger.info('isSanctionLetterExist value', isSanctionLetterExist);

      if (isSanctionLetterExist === null || lead?.utm_source == 'reloan') {
        logger.info('Creating new sanction letter', {
          leadId,
          isReloan: lead?.utm_source == 'reloan',
          existingLetter: !!isSanctionLetterExist,
        });

        // createAndSaveSanctionLetter =
        //   await documentsModel.createAndSaveSanctionLetter(
        //     CustomerData,
        //     timeStamp || null,
        //     statusParam || null,
        //   );
      } else {
        logger.info('Updating existing sanction letter', {
          leadId,
          existingLetter: !!isSanctionLetterExist,
        });

        // createAndSaveSanctionLetter =
        //   await documentsModel.createAndSaveSanctionLetter(
        //     CustomerData,
        //     timeStamp || null,
        //     statusParam || null,
        //   );
      }

      logger.info('Successfully created/updated sanction letter', {
        leadId,
        customerId: CustomerData.customerId,
        result: createAndSaveSanctionLetter,
      });
    } catch (error) {
      logger.error('Error creating/saving sanction letter', {
        leadId,
        customerId: CustomerData.customerId,
        customerName: CustomerData.customer.customerName,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }

    logger.info('Successfully completed getApprovalLetter process', {
      leadId,
      customerId: CustomerData.customerId,
      AnnualIRR,
    });

    return {
      customerName: lead?.customers.name || '',
      applicationId: approvalDetails?.loan_no || '',
      approvalDate: approvalDetails?.created_at || new Date(),
      approvalAmount,
      roi,
      processingFeesPercent: approvalDetails?.processing_fee_percent || 0,
      processingFees,
      gstAmount,
      totalDeductions,
      disbursalAmount,
      repayDate: approvalDetails?.repay_date || new Date(),
      repayAmount: repaymentAmount,
      interestAmount: interestAmount,
      tenure: tempTenure,
      AnnualIRR: AnnualIRR,
      TenureIRR: TenureIRR,
      DailyIRR: DailyIRR,
    };
  } catch (error) {
    logger.error('Fatal error in getApprovalLetter', {
      leadId,
      clientId,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }
};

const getapproval = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const approvalData = await approvalModel.getApproval({
    leadId,
    clientId,
  });

  if (!approvalData) return null;
  const userDetails = await userModel.getUser({
    userId: approvalData.credited_by || '',
    clientId,
  });
  const approvalDataReturn = {
    id: approvalData.approval_id || '',
    customer_id: approvalData.customer_id || '',
    loanType: approvalData.loan_type,
    loanNo: approvalData.loan_no || '',
    branch: approvalData.branch || '',
    approvalAmount: approvalData.loan_amt_approved || 0,
    loanTenure: approvalData.tenure || 0,
    roi: approvalData.roi || 0,
    salaryDate: approvalData.salary_date || '',
    repayDate: approvalData.repay_date || new Date(),
    processingFeePercent: approvalData.processing_fee_percent || 0,
    processingFee: approvalData.processing_fee || 0,
    conversionFeesPercent: approvalData?.conversion_fee_percent || 0,
    conversionFees: approvalData.conversion_fees || 0,
    gst: approvalData.gst || 0,
    alternateNumber: approvalData.alternate_mobile || '',
    email: approvalData.official_email || '',
    cibilScore: approvalData.cibil || 0,
    monthlyIncome: approvalData.monthly_income || 0,
    status: approvalData.status,
    creditedBy: userDetails?.name || '',
    approvalDate: approvalData.created_at,
    remark: approvalData.final_remark || '',
    additionalRemark: approvalData.remark || '',
    loanPurpose: approvalData.loan_purpose || '',
    emiStartDate: approvalData.emi_start_date || '',
    emiTenure: approvalData.emi_tenure || 0,
  };
  return approvalDataReturn;
};

const getExisitiingApproval = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  // console.log(leadId, clientId);
  const leadDetails: any = await leadsModel.getLeadById({ leadId, clientId });

  if (!leadDetails) {
    return null;
  }
  const approvalData = await approvalModel.getLatestApproval({
    customerId: leadDetails?.customer_id,
    clientId,
  });

  if (!approvalData) return null;
  const userDetails = await userModel.getUser({
    userId: approvalData.credited_by || '',
    clientId,
  });
  const approvalDataReturn = {
    id: approvalData.approval_id || '',
    loanType: approvalData.loan_type,
    loanNo: approvalData.loan_no || '',
    branch: approvalData.branch || '',
    approvalAmount: approvalData.loan_amt_approved || 0,
    loanTenure: approvalData.tenure || 0,
    roi: approvalData.roi || 0,
    salaryDate: approvalData.salary_date || '',
    repayDate: approvalData.repay_date || new Date(),
    processingFeePercent: approvalData.processing_fee_percent || 0,
    processingFee: approvalData.processing_fee || 0,
    conversionFeesPercent: approvalData?.conversion_fee_percent || 0,
    conversionFees: approvalData.conversion_fees || 0,
    gst: approvalData.gst || 0,
    alternateNumber: approvalData.alternate_mobile || '',
    email: approvalData.official_email || '',
    cibilScore: approvalData.cibil || 0,
    monthlyIncome: approvalData.monthly_income || 0,
    status: approvalData.status,
    creditedBy: userDetails?.name || '',
    approvalDate: approvalData.created_at,
    remark: approvalData.final_remark || '',
    additionalRemark: approvalData.remark || '',
    loanPurpose: approvalData.loan_purpose || '',
  };
  return approvalDataReturn;
};

const getApprovalIfExist = async ({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}) => {
  const leadDetails = await leadsModel.getLeadById({ leadId, clientId });
  if (!leadDetails) return null;
  const approvalData = await approvalModel.getApprovalIfExist({
    customerId: leadDetails.customer_id || '',
    clientId,
  });

  if (!approvalData[0]) return null;
  if (approvalData[0].status !== 'Approved') return null;
  const approvalDataReturn = {
    id: approvalData[0].approval_id || '',
    branch: approvalData[0].branch || '',
    alternateNumber: approvalData[0].alternate_mobile || '',
    email: approvalData[0].official_email || '',
    cibilScore: approvalData[0].cibil || 0,
    monthlyIncome: approvalData[0].monthly_income || 0,
    roi: approvalData[0].roi || 0,
  };
  return approvalDataReturn;
};

export const approvalService = {
  getapproval,
  getApprovalIfExist,
  getApprovalLetter,
  getExisitiingApproval,
  getApprovalLetterV2,
};
