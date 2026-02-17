import { prisma } from '../../prisma-client';
import { emiDataType } from '../disbursal/disbursal.service';
import { differenceInCalendarDays, addDays, parseISO } from 'date-fns';

const createEMI = async ({ emiData }: { emiData: emiDataType[] }) => {
  const response = await prisma.emis.createMany({
    data: emiData,
  });

  return response;
};

const getEMIsByCustomerId = async ({
  customerId,
  clientId,
}: {
  customerId: string;
  clientId: string;
}) => {
  const response = await prisma.emis.findMany({
    where: {
      customer_id: customerId,
      client_id: clientId,
    },
    orderBy: {
      emi_date: 'asc',
    },
    select: {
      emi_id: true,
      loan_no: true,
      emi_date: true,
      loan_amount: true,
      emi_amount: true,
      emi_count: true,
      emi_status: true,
      ref_no: true,
    },
  });
  return response;
};

const getEMIsForLoanNo = async ({
  loanNo,
  clientId,
}: {
  loanNo: string;
  clientId: string;
}) => {
  const response = await prisma.emis.findMany({
    where: {
      loan_no: loanNo,
      client_id: clientId,
    },
    orderBy: {
      emi_date: 'asc',
    },
  });
  return response;
};

const getEMILoansForCustomer = async ({
  customerId,
  clientId,
}: {
  customerId: string;
  clientId: string;
}) => {
  const response = await prisma.loan.findMany({
    where: {
      customer_id: customerId,
      loan_type: 'emi',
      client_id: clientId,
    },
    orderBy: {
      created_at: 'desc',
    },
  });

  return response;
};

const updateEmiPaymentAndStatus = async ({
  emiId,
  amount,
  paidDate,
  transactionId,
  modePayment,
}: {
  emiId: string;
  amount: number;
  paidDate: string;
  transactionId: string;
  modePayment: string;
}) => {
  let paid_amount = amount;
  // Check if EMI exists
  const emi: any = await prisma.emis.findUnique({
    where: { emi_id: emiId },
  });

  if (!emi) {
    // console.log({ error: 'EMI record not found' });
  }

  // Check if the EMI status is 'Pending'
  if (emi.emi_status !== 'Pending') {
    // console.log({
    //   error: 'EMI is already marked as paid or has invalid status',
    // });
  }

  // Parse the emi_date and paid_date into Date objects for comparison using date-fns
  // const emiDate = parseISO(emi.emi_date.toISOString());
  // const paidDate = parseISO(`${paid_date}`);

  // Initialize variables for penalty and late days
  let penalty = 0;
  let lateDays = 0;

  // Check if the payment is late
  // if (!isSameDay(emiDate, paidDate)) {
  //   // Calculate the number of days the payment is late using differenceInCalendarDays from date-fns
  //   lateDays = differenceInCalendarDays(paidDate, emiDate); // Positive if late
  //   if (lateDays > 0) {
  //     // Apply 1% penalty per day on the emi_amount for the number of late days
  //     penalty = emi.emi_amount * (1 / 100) * lateDays;
  //   }
  // }

  // Total amount paid including penalty
  const totalPaidWithPenalty = paid_amount + penalty;
  let data = {
    emi_status: totalPaidWithPenalty >= emi.total_due ? 'Paid' : 'Pending',
    paid_date: new Date(paidDate),
    total_paid: { increment: totalPaidWithPenalty }, // Increment total paid by the total paid with penalty
    penal_due: penalty, // Update penal_due with the calculated penalty
    principal_paid: {
      increment: paid_amount * (emi.principal_due / emi.total_due),
    },
    int_paid: {
      increment: Math.round(paid_amount * (emi.int_due / emi.total_due)),
    },
    penal_paid: { increment: penalty }, // Penal amount paid
    ref_no: transactionId,
    mode_payment: modePayment,
    principal_balance: 0, //emi.principal_balance - (paid_amount * (emi.principal_due / emi.total_due)),
    int_balance: 0, //emi.int_balance - (paid_amount * (emi.int_due / emi.total_due)),
    penal_balance: emi.penal_balance - penalty, // Update penal balance after payment
    total_balance: 0, //emi.total_balance - totalPaidWithPenalty,
    updated_at: new Date(),
  };
  const updatedEmi = await prisma.emis.update({
    where: { emi_id: emiId },
    data: data,
  });

  return updatedEmi;
};

const updateEmiPayment = async ({
  emiId,
  amount,
  paidDate,
  transactionId,
  modePayment,

}: {
  emiId: string;
  amount: number;
  paidDate: string;
  transactionId: string;
  modePayment: string;
  trx?: any
}) => {


  let paid_amount = amount;

  const emi: any = await prisma.emis.findUnique({
    where: { emi_id: emiId },
  });

  if (emi.emi_status !== 'Pending') {
    // console.log({
    //   error: 'EMI is already marked as paid or has invalid status',
    // });
    return;
  }

  // Parse dates
  const disbursalDate = new Date(emi.loan_disburse_date);
  const paymentDate = new Date(paidDate);
  const maturityDate = addDays(disbursalDate, emi.tenure);

  // Calculate penal days and penalty
  let penalDays = differenceInCalendarDays(paymentDate, maturityDate);
  if (penalDays < 0) penalDays = 0;

  const penalty = Math.round(emi.principal_due * 0.015 * penalDays); // 1.5% per day

  // Start payment allocation
  let remaining = paid_amount;
  let interestPaid = 0,
    principalPaid = 0,
    penaltyPaid = 0;

  // Step 1: Pay interest
  interestPaid = Math.min(remaining, emi.int_due);
  remaining -= interestPaid;

  // Step 2: Pay principal
  principalPaid = Math.min(remaining, emi.principal_due);
  remaining -= principalPaid;

  // Step 3: Pay penalty
  penaltyPaid = Math.min(remaining, penalty);
  remaining -= penaltyPaid;

  // Totals and balances
  const totalPaid = interestPaid + principalPaid + penaltyPaid;
  const principalBalance = emi.principal_due - principalPaid;
  const interestBalance = emi.int_due - interestPaid;
  const penaltyBalance = penalty - penaltyPaid;
  const totalBalance = principalBalance + interestBalance + penaltyBalance;

  const updatedData = {
    emi_status: amount >= emi.emi_amount ? 'Paid' : 'Pending',
    paid_date: paymentDate,
    total_paid: amount, //{ increment: totalPaid },
    int_paid: { increment: interestPaid },
    principal_paid: { increment: principalPaid },
    penal_paid: { increment: penaltyPaid },
    penal_due: penalty,
    ref_no: transactionId,
    mode_payment: modePayment,
    principal_balance: principalBalance,
    int_balance: interestBalance,
    penal_balance: penaltyBalance,
    total_balance: totalBalance,
    updated_at: new Date(),
  };
  const updatedEmi = await prisma.emis.update({
    where: { emi_id: emiId },
    data: updatedData,
  });

  return updatedEmi;
};

const getEMIByLoanNo = async ({
  loanNo,
  clientId,
}: {
  loanNo: string;
  clientId: string;
}) => {
  const response = await prisma.emis.findFirst({
    where: {
      loan_no: loanNo,
      client_id: clientId,
    },
    orderBy: {
      created_at: 'desc',
    },
    select: {
      emi_id: true,
    },
  });
  return response;
};

export const emiModel = {
  createEMI,
  getEMIsForLoanNo,
  getEMIsByCustomerId,
  getEMILoansForCustomer,
  updateEmiPaymentAndStatus,
  updateEmiPayment,
  getEMIByLoanNo,
};
