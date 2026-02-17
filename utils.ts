import crypto from 'crypto';
import { differenceInCalendarDays, format, parse } from 'date-fns';

const secretKey = Buffer.from(process.env.AES_SECRET_KEY || '', 'hex');
import BULK_SMS_CONFIG from './server/loan/loan.config';
import axios from 'axios';
import { customerService } from './server/customer/customer.service';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuid } from 'uuid';
import { addHours, addMinutes } from 'date-fns';
import { Request } from 'express';
import { logger } from './logger';
import { messageType } from './messageTemplate';
import { Lenders } from './server/leads/leads.enums';

const {
  BULK_SMS_URL,
  BULK_SMS_USER,
  BULK_SMS_PASSWORD,
  BULK_SMS_SENDER_ID,
  BULK_SMS_CHANNEL,
  WHATSAPP_URL,
  TYPE,
  WHATSAPP_TOKEN,
} = BULK_SMS_CONFIG;

// Define types for function parameters and return values

interface Collection {
  collected_date: Date;
  collected_amount: number;
}

interface RepaymentParams {
  principal: number;
  tenure: number;
  roi: number;
  penaltyRoi: number;
  amtApproved: number;
  disbursalDate: Date;
  repaymentDate: Date;
  currentDate: Date;
  collections: Collection[];
}

interface RepaymentResult {
  totalInterest: number;
  currentRepayAmount: number;
  penaltyInterest: number;
  penaltyDays: number;
}

interface EncryptionResult {
  iv: string;
  encryptedData: string;
  authTag: string;
}

// Function to generate random OTP
export const generateOTP = (): number => {
  // console.log(Math.floor(1000 + Math.random() * 9000));
  return Math.floor(1000 + Math.random() * 9000);
};

// Format number as Indian currency
export const formatIndianNumber = (number: number): string => {
  const numStr = number.toFixed(1).toString();
  const [integerPart, decimalPart] = numStr.split('.');
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formattedNumber = decimalPart
    ? `${formattedInteger}.${decimalPart}`
    : formattedInteger;
  return '₹' + formattedNumber + '/-';
};

// Convert number to Indian words
export const convertToIndianWords = (number: number): string => {
  const units: string[] = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
  ];
  const teens: string[] = [
    '',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens: string[] = [
    '',
    'Ten',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  const convertChunk = (num: number): string => {
    let words = '';
    if (num >= 100) {
      words += units[Math.floor(num / 100)] + ' Hundred ';
      num %= 100;
    }
    if (num >= 11 && num <= 19) {
      words += teens[num - 10] + ' ';
    } else if (num === 10 || num >= 20) {
      words += tens[Math.floor(num / 10)] + ' ';
      num %= 10;
    }
    if (num >= 1 && num <= 9) {
      words += units[num] + ' ';
    }
    return words;
  };

  if (number === 0) {
    return 'Zero';
  }

  let words = '';
  if (number >= 1e9) {
    words += convertChunk(Math.floor(number / 1e9)) + 'Billion ';
    number %= 1e9;
  }
  if (number >= 1e7) {
    words += convertChunk(Math.floor(number / 1e7)) + 'Crore ';
    number %= 1e7;
  }
  if (number >= 1e5) {
    words += convertChunk(Math.floor(number / 1e5)) + 'Lakh ';
    number %= 1e5;
  }
  if (number >= 1e3) {
    words += convertChunk(Math.floor(number / 1e3)) + 'Thousand ';
    number %= 1e3;
  }
  words += convertChunk(number);
  return words.trim();
};

// Process items in batches
export const processInBatch = async <T, R>(
  items: T[],
  processFunc: (item: T) => Promise<R>,
  BATCH_SIZE: number,
): Promise<R[]> => {
  let results: R[] = [];
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(batch.map(processFunc));
    results = results.concat(batchResults);
  }
  return results;
};

// Encrypt data
export const encrypt = (text: string): EncryptionResult => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', secretKey, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    encryptedData: encrypted,
    authTag: tag.toString('hex'),
  };
};

// Decrypt data
export const decrypt = (hash: EncryptionResult): string => {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    secretKey,
    Buffer.from(hash.iv, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(hash.authTag, 'hex'));
  let decrypted = decipher.update(hash.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

export const getCurrentRepayAmount = ({
  principal,
  roi,
  penaltyRoi,
  amtApproved,
  disbursalDate,
  repaymentDate,
  currentDate,
  collections,
}: RepaymentParams): RepaymentResult & {
  principal_paid: number;
  interest_paid: number;
  penal_paid: number;
  prev_principal: number;
  post_principal: number;
} => {
  let remainingPrincipal = amtApproved;
  let prev_principal = amtApproved;

  let totalInterest = 0;
  let penaltyInterest = 0;
  let penaltyDays = 0;

  let principal_paid = 0;
  let interest_paid = 0;
  let penal_paid = 0;
  let post_principal = amtApproved;

  const disbursal = new Date(disbursalDate);
  const repayBy = new Date(repaymentDate);
  const today = new Date(currentDate);

  // Total normal interest accrued from disbursal to current date
  const totalDays = differenceInCalendarDays(today, disbursal);
  totalInterest = principal * roi * totalDays * 0.01;

  // Sort collections chronologically
  const sortedCollections = collections.sort(
    (a, b) =>
      new Date(a.collected_date).getTime() -
      new Date(b.collected_date).getTime(),
  );

  let principalForPenalty = principal;
  let penaltyStartDate = repayBy;

  for (const collection of sortedCollections) {
    const collectionDate = new Date(collection.collected_date);
    let amount = collection.collected_amount;

    // 1️⃣ FIRST: Pay Principal
    if (amount > 0 && remainingPrincipal > 0) {
      const principalPart = Math.min(amount, remainingPrincipal);
      remainingPrincipal -= principalPart;
      amount -= principalPart;
      principal_paid += principalPart;
    }

    // 2️⃣ SECOND: Pay Interest
    if (amount > 0 && totalInterest > 0) {
      const interestPart = Math.min(amount, totalInterest);
      totalInterest -= interestPart;
      amount -= interestPart;
      interest_paid += interestPart;
    }

    // 3️⃣ Check if this collection triggers penalty accrual
    if (collectionDate > repayBy && penaltyStartDate < collectionDate) {
      const days = differenceInCalendarDays(collectionDate, penaltyStartDate);
      const penalAccrued = principalForPenalty * penaltyRoi * days * 0.01;
      penaltyInterest += penalAccrued;
      penaltyDays += days;
      penaltyStartDate = collectionDate;
    }

    // 4️⃣ THIRD: Pay Penalty (charges)
    if (amount > 0 && penaltyInterest > 0) {
      const penalPart = Math.min(amount, penaltyInterest);
      penaltyInterest -= penalPart;
      amount -= penalPart;
      penal_paid += penalPart;
    }

    principalForPenalty = remainingPrincipal;
  }

  // Accrue penalty interest till today if still pending
  if (today > penaltyStartDate) {
    const days = differenceInCalendarDays(today, penaltyStartDate);
    const penalPart = principalForPenalty * penaltyRoi * days * 0.01;
    penaltyInterest += penalPart;
    penaltyDays += days;
  }

  // Round off for final report
  totalInterest = Math.round(totalInterest);
  penaltyInterest = Math.round(penaltyInterest);
  remainingPrincipal = Math.round(remainingPrincipal);
  post_principal = remainingPrincipal;

  const currentRepayAmount =
    totalInterest + remainingPrincipal + penaltyInterest;

  return {
    totalInterest,
    currentRepayAmount,
    penaltyInterest,
    penaltyDays,
    principal_paid,
    interest_paid,
    penal_paid,
    prev_principal,
    post_principal,
  };
};

export interface LoanDetails {
  principal: number;
  roi: number; // annual % rate of interest
  penaltyRoi: number; // annual % rate of penalty
  disbursalDate: Date;
  repaymentDate: Date;
}

export interface Collections {
  collection_id: string;
  customer_id: string;
  loan_no: string;
  collected_amount: number;
  collected_mode: string;
  collected_date: Date;
  collection_time: string;
  reference_no: string;
  discount_amount: number;
  settlement_amount: number;
  status: string;
  remark: string;
  collected_by: string;
  created_at: Date;
  client_id: string;
}

// Get due date
export const getDueDate = (
  startDate: Date | string,
  tenure: number,
): Date | null => {
  if (!startDate) return null;
  const parsedDate =
    typeof startDate === 'string'
      ? parse(startDate, 'dd-MM-yyyy', new Date())
      : startDate;
  return new Date(parsedDate.getTime() + tenure * 24 * 60 * 60 * 1000);
};

// Format date
export const formatDate = (date: Date | string): string => {
  const parsedDate =
    typeof date === 'string' ? parse(date, 'yyyy-MM-dd', new Date()) : date;
  return format(parsedDate, 'dd-MM-yyyy');
};

// Generate ticket ID (Placeholder function)
export const generateTicketID = (randnum: any): string => {
  return '';
};

export function generateCibilExcel(data: any[]) {
  const workbook = XLSX.utils.book_new();

  const sheetData: any[][] = [];

  // Add headers
  sheetData.push([
    'Loan No',
    'Lead ID',
    'Consumer Name',
    'Date Of Birth',
    'Gender',
    'Aadhar No',
    'Pan Number',
    'Mobile',
    'Email',
    'Address',
    'State',
    'Pincode',
    'Address Category',
    'Account No',
    'Account Type',
    'Disbursal Date',
    'Last Payment Date',
    'Closed Date',
    'Repayment Date',
    'ROI',
    'Tenure (Months)',
    'Sanctioned Amount',
    'Current Balance',
    'Amount Overdue',
    'Days Past Due',
    'Collection #',
    'Collected Amount',
    'Penalty Amount',
    'Discount Amount',
    'Settlement Amount',
    'Collection Status',
    'Collected Date',
  ]);

  for (const record of data) {
    const baseData = [
      record['loan no'],
      record['lead id'],
      record['Consumer Name'],
      record['Date Of Birth'],
      record['Gender'],
      record['Universal Id Number'],
      record['Pan Number'],
      record['Mobile'],
      record['Email ID 1'],
      record['Address Line 1'],
      record['State Code 1'],
      record['PIN Code 1'],
      record['Address Category 1'],
      record['Curr/New Account No'],
      record['Account Type'],
      record['Date Opened/Disbursed'],
      record['Date Of Last Payment'],
      record['Date Closed'],
      record['repayment Date'],
      record['roi'],
      record['tenure'],
      record['Hight Credit/Sanctioned Amt'],
      record['Current Balance'],
      record['Amt Overdue'],
      record['No Of Days Past Due'],
    ];

    if (
      record['collection details'] &&
      record['collection details'].length > 0
    ) {
      record['collection details'].forEach(
        (collection: CollectionDetails, idx: number) => {
          sheetData.push([
            ...baseData,
            idx + 1,
            collection['collected amount'],
            collection['penalty amount'],
            collection['discount amount'],
            collection['settlement amount'],
            collection['status'],
            collection['collected date'],
          ]);
        },
      );
    } else {
      // No collection records
      sheetData.push([...baseData, '', '', '', '', '', '', '']);
    }
  }

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'CIBIL Report');

  // File save logic
  const uploadDir = path.join(__dirname, './server/reports/uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const fileName = `CIBIL_Report_${uuid()}.xlsx`;
  const filePath = path.join(uploadDir, fileName);
  XLSX.writeFile(workbook, filePath);

  //console.log(`Excel file saved at: ${filePath}`);
  return filePath;
}

// Define CollectionDetails interface outside the loop
interface CollectionDetails {
  'collected amount': number;
  'penalty amount': number;
  'discount amount': number;
  'settlement amount': number;
  status: string;
  'collected date': string;
}

// export const getISTDate = (): Date => {
//   const date = new Date();
//   if (date.getTimezoneOffset() === -330) {
//     return date; // Server is IST
//   } else {
//     // Convert to IST
//     return addMinutes(addHours(date, 5), 30);
//   }
// };

export const getISTDate = (): Date => {
  const now = new Date();

  // Get UTC time and then add IST offset (5:30)
  // const utc = new Date(now.getTime() + now.getTimezoneOffset() * 60000);
  // return new Date(utc.getTime() + 5.5 * 60 * 60 * 1000); // Add 5.5 hours
  return now;
};

export const validateCustomerKYC = async (
  customerId: string,
  pancard: string,
  aadhaar_number: string,
): Promise<boolean> => {
  try {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();

    const panKyc = await prisma.pan_kyc.findFirst({
      where: {
        customer_id: customerId,
        pan_number: pancard,
        status: 'active',
      },
    });

    const aadharKyc = await prisma.aadharkyc.findFirst({
      where: {
        customer_id: customerId,
        aadhar_number: aadhaar_number,
        status: 'active',
      },
    });

    const facematch = await prisma.facematch.findFirst({
      where: {
        customer_id: customerId,
        status: 'APPROVED',
      },
    });

    await prisma.$disconnect();

    return !!(panKyc && aadharKyc && facematch);
  } catch (error) {
    console.error('Error validating customer KYC:', error);
    return false;
  }
};
export const getClientIp = async (req: Request): Promise<string> => {
  let ipAddress =
    (req.headers['cf-connecting-ip'] as string) ||
    (req.headers['x-forwarded-for'] as string) ||
    (req.headers['x-real-ip'] as string) ||
    req.ip ||
    req.socket?.remoteAddress ||
    '';

  console.log('All IP headers:', {
    'cf-connecting-ip': req.headers['cf-connecting-ip'],
    'x-forwarded-for': req.headers['x-forwarded-for'],
    'x-real-ip': req.headers['x-real-ip'],
    'req.ip': req.ip,
    remoteAddress: req.socket?.remoteAddress,
  });

  if (ipAddress.includes(',')) {
    ipAddress = ipAddress.split(',')[0].trim();
  }

  if (ipAddress.startsWith('::ffff:')) {
    ipAddress = ipAddress.replace('::ffff:', '');
  }

  if (ipAddress === '::1') {
    ipAddress = '127.0.0.1';
  }

  return ipAddress;

  // let ipAddress =
  //   req.headers['x-client-ip'] ||
  //   req.headers['x-forwarded-for'] ||
  //   req.headers['x-forwarded'] ||
  //   req.headers['forwarded-for'] ||
  //   req.headers['forwarded'] ||
  //   req.socket.remoteAddress ||
  //   req.socket.remoteAddress ||
  //   '0';

  // if (Array.isArray(ipAddress)) {
  //   ipAddress = ipAddress[0];
  // }

  // if (typeof ipAddress === 'string' && ipAddress.includes(',')) {
  //   ipAddress = ipAddress.split(',')[0].trim();
  // }
  // if (ipAddress === '::1') {
  //   ipAddress = '127.0.0.1';
  // }

  // return ipAddress;
};
