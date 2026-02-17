import express, { Router } from 'express';
//import { logger } from '../../logger';
import { fetchUser } from '../middleware/auth.middleware';
import { disbursalModel } from './disbursal.model';
import { userModel } from '../user/user.model';
import { approvalModel } from '../approval/approval.model';
import { disbursalService } from './disbursal.service';
import { differenceInCalendarDays, format, parse } from 'date-fns';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { loanModel } from '../loan/loan.model';
import { JWT } from 'google-auth-library';
import { clientModel } from '../clients/clients.model';
import { clientService } from '../clients/clients.service';
import { emitEvent } from '../../server';
import { PrismaClient, loan_status } from '@prisma/client';
import { leadsService } from '../leads/leads.service';
import { customerModel } from '../customer/customer.model';
import multer from 'multer';
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { uploadToS3 } from '../email/send-email';
import moment from 'moment-timezone';

const prisma = new PrismaClient();

export const disbursalRouter: Router = express.Router();

type disbursalDataType = {
  companyAccountNo: string;
  accountNo: string;
  accountType: string;
  bankName: string;
  ifscCode: string;
  bankBranch: string;
  chequeNo: string;
  disbursalDate: string;
  pdDoneBy: string;
  pdDoneDate: string;
  finalRemark: string;
};

type updateDisbursalType = {
  companyAccountNo: string;
  accountNo: string;
  bankName: string;
  bankBranch: string;
  ifscCode: string;
  disbursalDate: string;
  accountType: string;
};

export type getDisbursalType = {
  id: string;
  disbursalAmount: number;
  companyAccountNo: string;
  accountNo: string;
  accountType: string;
  bankName: string;
  ifscCode: string | null;
  bankBranch: string;
  chequeNo: string | null;
  disbursalDate: Date;
  utrNo: string;
  finalRemark: string;
  disbursedBy: string;
  pdDoneBy: string;
  pdDate: string;
};

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

//add disbursal
disbursalRouter.post<
  { leadId: string },
  { message: string },
  disbursalDataType
>('/add/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const checkDisbursalAlreadyExist = await disbursalModel.getDisbursal({
      leadId,
      clientId,
    });
    if (checkDisbursalAlreadyExist !== null) {
      res
        .status(301)
        .send({ message: 'Loan already disbursed for this lead!' });
    } else {
      const userId = req.user.user;
      const userDetails = await userModel.getUser({ userId, clientId });
      const approvalData = await approvalModel.getApproval({
        leadId,
        clientId,
      });
      const approvedAmount = approvalData?.loan_amt_approved || 0;
      const pf = approvalData?.processing_fee || 0;
      const gstPercent = approvalData?.gst || 0;
      const gst = pf * gstPercent * 0.01;

      const disbursalAmount = approvedAmount - (pf + gst);

      const pdDoneBy = req.body.pdDoneBy === 'null' ? null : req.body.pdDoneBy;

      //*Note: only credit manager and admin can create disbursal
      if (
        userDetails?.role === 'Credit_Manager' ||
        userDetails?.role === 'Admin' ||
        userDetails?.role === 'Loan_Officer' ||
        userDetails?.role === 'Disbursal_Officer'
      ) {
        const approval = await approvalModel.getApproval({ leadId, clientId });

        const clientDetails = await clientModel.getClient({ clientId });

        const repayDate = moment.tz(
          approvalData?.repay_date ? String(approvalData.repay_date) : '',
          'Asia/Kolkata',
        );

        const today = moment.tz('Asia/Kolkata');

        if (!repayDate.isValid()) {
          return res.status(400).send({
            message: 'Repay date is invalid or missing.',
          });
        }

        const diffInDays = repayDate.diff(today, 'days');

        if (diffInDays < 15 || diffInDays > 45) {
          return res.status(400).send({
            message: 'Repay date must be between 15 and 45 days from today.',
          });
        }

        // const googleSheetKeyUrl = clientDetails?.google_sheet_key_url || '';
        // if (googleSheetKeyUrl) {
        //   // const googleSheetKeySignedUrl = await getSignedURLForS3(
        //   //   clientDetails?.google_sheet_key_url || '',
        //   // );
        //   const googleSheetKeySignedUrl = '';

        //   const googleSheetId = clientDetails?.google_sheet_id || '';

        //   const creds: any = await axios.get(googleSheetKeySignedUrl);

        //   const jwt = new JWT({
        //     email: creds.data.client_email,
        //     key: creds.data.private_key,
        //     scopes: SCOPES,
        //   });

        //   const doc = new GoogleSpreadsheet(googleSheetId, jwt);
        //   await doc.loadInfo();
        //   const sheet = doc.sheetsByIndex[0];

        //   const customerName = await customerService.getCustomerByLeadId({
        //     leadId,
        //     clientId,
        //   });

        //   await sheet.addRow({
        //     ['Time']: format(new Date(), 'dd-MM-yy hh:mm aa'),
        //     ['Loan No']: approval?.loan_no || '',
        //     ['Customer Name']: customerName?.customerName,
        //     ['Approval Amount']: approval?.loan_amt_approved || 0,
        //     ['Bank']: req.body.bankName,
        //     ['Bank Branch']: req.body.bankBranch,
        //     ['Account Number']: req.body.accountNo,
        //     ['IFSC']: req.body.ifscCode,
        //     ['Disbursal Amount']: disbursalAmount,
        //     ['Disbursal Date']: req.body.disbursalDate,
        //     ['Disbursed By']: userDetails?.name,
        //     utrNo: '',
        //     status: 'Pending',
        //   });
        // }

        await disbursalModel.addDisbursal({
          userId,
          leadId,
          disbursalAmount,
          customerId: approvalData?.customer_id || '',
          processingFee: approvalData?.processing_fee || 0,
          ...req.body,
          disbursalDate: parse(
            req.body.disbursalDate,
            'dd-MM-yyyy',
            new Date(),
          ),
          pdDoneBy,
          loanNo: approval?.loan_no || '',
          loanType: clientDetails?.loan_type || 'payday',
          clientId,
        });
        const approvalRepayDate = approvalData?.repay_date || new Date();
        //calculating tenure of loan
        const loanTenure = differenceInCalendarDays(
          approvalRepayDate,
          parse(req.body.disbursalDate, 'dd-MM-yyyy', new Date()),
        );
        await approvalModel.updateTenure({
          leadId,
          tenure: loanTenure,
          clientId,
        });

        await auditLogModel.createLog({
          activity: `Inititated disbursal for lead id: ${leadId}`,
          userId,
          eventType: 'Add',
          clientId,
        });
        emitEvent('disbursed', 'True');

        res.status(200).send({ message: 'Disbursal added!' });
      } else {
        res.status(401).send({ message: 'Not authorized to add disbursal!' });
      }
    }
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

//add utr by loanId
disbursalRouter.put<
  { loanId: string },
  { message: string },
  { disbursalReferenceNo: string; productType: string }
>('/add-utr/:loanId', fetchUser, async (req: any, res: any) => {
  try {
    const { loanId } = req.params;
    const userId = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    let productType = req.body.productType;
    productType = 'payday';
    await disbursalModel.updateDisbursalUTR({
      loanId,
      disbursalReferenceNo: req.body.disbursalReferenceNo,
      userId,
      clientId,
    });

    const clientDetails = await clientService.getClient({ clientId });

    if (clientDetails?.loanType == 'payday' && productType == 'payday') {
      const res = await disbursalService.createEMIsForDisbursalSingleEmi({
        loanId,
        clientId,
      });
    }
    if (clientDetails?.loanType == 'payday' && req.body.productType == 'emi') {
      const res = await disbursalService.createEMIsForDisbursal({
        loanId,
        clientId,
      });
    }

    await auditLogModel.createLog({
      activity: `Updated UTR No. for disbursal for loan id: ${loanId}`,
      userId,
      eventType: 'Update',
      clientId,
    });
    const loanDetails = await loanModel.getLoanByLoanId({ loanId, clientId });
    const customerDetails = await customerModel.getCustomerById({
      customer_id: loanDetails?.customer_id || '',
      clientId: clientId,
    });
    // await sendSms('disbursed', customerDetails?.mobile, customerDetails?.name);
    // await sendWhatsappText(
    //   'disbursed',
    //   customerDetails?.name,
    //   loanDetails?.loan_no,
    //   customerDetails?.mobile,
    // );
    res.status(200).send({ message: 'Disbursal updated!' });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

// edit disbursal by loan id
disbursalRouter.put<
  { loanId: string },
  { message: string },
  updateDisbursalType
>('/edit-disbursal/:loanId', fetchUser, async (req: any, res: any) => {
  try {
    const { loanId } = req.params;

    const {
      accountNo,
      bankName,
      bankBranch,
      ifscCode,
      disbursalDate,
      accountType,
    } = req.body;

    const userId = req.user.user;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;  
    await disbursalModel.updateDisbursal({
      loanId,
      accountNo,
      accountType,
      bankBranch,
      bankName,
      disbursalDate: parse(req.body.disbursalDate, 'dd-MM-yyyy', new Date()),
      ifscCode,
      clientId,
    });

    const loanDetails = await loanModel.getLoan({ loanId, clientId });
    const leadId = loanDetails?.lead_id || '';
    const approvalData = await approvalModel.getApproval({
      leadId,
      clientId,
    });

    const approvalRepayDate = approvalData?.repay_date || new Date();
    //calculating tenure of loan
    const loanTenure = differenceInCalendarDays(
      approvalRepayDate,
      parse(disbursalDate, 'dd-MM-yyyy', new Date()),
    );

    await approvalModel.updateTenure({
      leadId,
      tenure: loanTenure,
      clientId,
    });

    if (loanDetails?.status === 'Disbursed') {
      const disbursalData = await disbursalModel.getDisbursal({
        leadId,
        clientId,
      });
      const prevDisbursalDate = disbursalData?.disbursal_date || new Date();
      // logging disbursal date change event if disbursal is already done
      await auditLogModel.createLog({
        activity: `Updated Disbursal date from ${format(
          prevDisbursalDate,
          'dd-MM-yyyy',
        )} to ${
          req.body.disbursalDate
        } for loan no. - ${loanDetails?.loan_no} and lead id: ${leadId}`,
        userId,
        eventType: 'Update',
        clientId,
      });
    } else {
      // logging disbursal update change
      await auditLogModel.createLog({
        activity: `Updated Disbursal with loan no. - ${loanDetails?.loan_no} for lead id: ${leadId}`,
        userId,
        eventType: 'Update',
        clientId,
      });
    }

    res.status(200).send({ message: 'Disbursal updated!' });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occured!' });
  }
});

//update disbursed by
disbursalRouter.put<
  { leadId: string },
  { message: string },
  { disbursedBy: string }
>('/update-disbursed-by/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const { disbursedBy } = req.body;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userId = req.user.user;

    const userDetails = await userModel.getUser({ userId, clientId });
    if (userDetails?.role === 'Admin') {
      const oldDisbursalDetails = await disbursalModel.getDisbursal({
        leadId,
        clientId,
      });
      const loanDetails = await loanModel.getLoanByLeadId({ leadId, clientId });

      await disbursalModel.updateDisbursedBy({
        loanId: loanDetails?.loan_id || '',
        clientId,
        disbursedBy,
      });

      const prevUserDetails = await userModel.getUser({
        userId: oldDisbursalDetails?.disbursed_by || '',
        clientId,
      });
      const newUserDetails = await userModel.getUser({
        userId: disbursedBy,
        clientId,
      });
      const prevUserName = prevUserDetails?.name;
      const newUserName = newUserDetails?.name;
      await auditLogModel.createLog({
        activity: `Updated disbursed by from ${prevUserName} to ${newUserName} for loan no: ${loanDetails?.loan_no} lead id: ${leadId}`,
        userId: userId,
        eventType: 'Update',
        clientId,
      });
      return res.status(200).send({ message: 'Disbursed by updated!' });
    } else {
      return res.status(401).send({ message: 'Unauthorized!' });
    }
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured!' });
  }
});

//get disbursal by leadId
disbursalRouter.get<
  { leadId: string },
  getDisbursalType | { message: string } | null
>('/get/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const disbursalData = await disbursalService.getDisbursal({
      leadId,
      clientId,
    });
    res.status(200).send(disbursalData);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

disbursalRouter.get<
  { leadId: string },
  getDisbursalType | { message: string } | null
>('/get-existing/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const disbursalData = await disbursalService.getExisitingDisbursal({
      leadId,
      clientId,
    });
    res.status(200).send(disbursalData);
  } catch (error) {
    //    logger.error(error);
    return res.status(500).send({ message: 'Some error occured' });
  }
});

disbursalRouter.delete<{ leadId: string }, { message: string }>(
  '/delete-disbursal/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;

      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userId = req.user.user;

      const loanDetails = await loanModel.getLoanByLeadId({ leadId, clientId });
      await disbursalModel.deleteDisbursal({
        loanId: loanDetails?.loan_id || '',
        leadId,
        clientId,
      });

      await auditLogModel.createLog({
        userId,
        activity: `Deleted disbursal for loan no: ${loanDetails?.loan_no} lead id: ${leadId}`,
        eventType: 'Delete',
        clientId,
      });
      res.status(200).send({ message: 'Disbursal Deleted!' });
    } catch (error) {
      //    logger.error(error);
      return res.status(500).send({ message: 'Some error occured' });
    }
  },
);

disbursalRouter.get<
  { leadId: string },
  getDisbursalType | { message: string } | null
>('/get-bankDetails/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;

    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const CustomerId = await leadsService.getLeadsByLeadID({ leadId: leadId });
    // const customerId = CustomerId.length > 0 ? CustomerId[0].customer_id : null;
    const BankData = await leadsService.getLeadsBankDetails({
      customerId: CustomerId,
    });
    res.status(200).send(BankData);
  } catch (error: any) {
    console.error(error);
    return res.status(500).send({ message: error.message });
  }
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `bulk-utr-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.xlsx', '.xls', '.csv'];
    const fileExtension = path.extname(file.originalname).toLowerCase();

    if (allowedTypes.includes(fileExtension)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel (.xlsx, .xls) and CSV files are allowed'));
    }
  },
});

disbursalRouter.post(
  '/bulk-add-utr-payday',
  fetchUser,
  upload.single('file'),
  async (req: any, res: any) => {
    let filePath: string | null = null;
    let errorFilePath: string | null = null;

    try {
      const userId = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userDetails = await userModel.getUser({ userId, clientId });
      if (
        userDetails?.role != 'Admin' &&
        userDetails?.role != 'Disbursal_Officer'
      ) {
        return res.status(400).send({
          message: 'Not Allowed',
          processedCount: 0,
          errorCount: 0,
          errors: [],
          inputFileS3Url: null,
          errorFileS3Url: null,
        });
      }

      const results = {
        processedCount: 0,
        errorCount: 0,
        errors: [] as Array<{ loanNo: string; error: string }>,
      };

      if (!req.file) {
        return res.status(400).send({
          message: 'No file uploaded. Please upload an Excel or CSV file.',
          processedCount: 0,
          errorCount: 0,
          errors: [],
          inputFileS3Url: null,
          errorFileS3Url: null,
        });
      }

      filePath = req.file.path;
      const fileExtension = path.extname(req.file.originalname).toLowerCase();

      // Upload input file to S3
      let inputFileS3Url: string | null = null;
      try {
        inputFileS3Url = await uploadToS3(filePath!);
        //console.log('Input file uploaded to S3:', inputFileS3Url);
      } catch (s3Error) {
        console.error('Error uploading input file to S3:', s3Error);
        // Continue processing even if S3 upload fails
      }

      let bulkData: any[] = [];

      try {
        if (fileExtension === '.csv') {
          const csvData = fs.readFileSync(filePath!, 'utf8');
          const lines = csvData.split('\n');
          const headers = lines[0]
            .split(',')
            .map((h) => h.trim().replace(/"/g, ''));

          for (let i = 1; i < lines.length; i++) {
            if (lines[i].trim()) {
              const values = lines[i]
                .split(',')
                .map((v) => v.trim().replace(/"/g, ''));
              const record: any = {};
              headers.forEach((header, index) => {
                record[header] = values[index] || '';
              });
              bulkData.push(record);
            }
          }
        } else {
          const workbook = XLSX.readFile(filePath!);
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          bulkData = XLSX.utils.sheet_to_json(worksheet);
        }
      } catch (parseError: any) {
        return res.status(400).send({
          message: `Error parsing file: ${parseError.message}`,
          processedCount: 0,
          errorCount: 0,
          errors: [],
          inputFileS3Url,
          errorFileS3Url: null,
        });
      }

      // Validate file has data
      if (!bulkData || bulkData.length === 0) {
        return res.status(400).send({
          message: 'File is empty or has no valid data.',
          processedCount: 0,
          errorCount: 0,
          errors: [],
          inputFileS3Url,
          errorFileS3Url: null,
        });
      }

      const requiredHeaders = [
        'Beneficiary Account Number',
        'IFSC',
        'Amount',
        'Remarks',
        'UTR Number',
        'Status',
      ];
      const firstRecord = bulkData[0];
      const missingHeaders = requiredHeaders.filter(
        (header) => !(header in firstRecord),
      );

      if (missingHeaders.length > 0) {
        return res.status(400).send({
          message: `Missing required headers: ${missingHeaders.join(', ')}. Expected headers: ${requiredHeaders.join(', ')}`,
          processedCount: 0,
          errorCount: 0,
          errors: [],
          inputFileS3Url,
          errorFileS3Url: null,
        });
      }

      for (const record of bulkData) {
        try {
          // Extract data from new header structure
          const loanNo = record['Remarks']?.toString().trim();
          const accountNumber = record['Beneficiary Account Number']
            ?.toString()
            .trim();
          const UTRNumber = record['UTR Number']?.toString().trim();
          const status = record['Status']?.toString().trim().toUpperCase();

          if (!loanNo || !accountNumber || !UTRNumber || !status) {
            results.errorCount++;
            results.errors.push({
              loanNo: loanNo || 'Unknown',
              error:
                'Missing required fields: loanNo (Remarks), accountNumber (Beneficiary Account Number), UTRNumber (UTR Number), or Status',
            });
            continue;
          }

          // Only process records with SUCCESS status
          if (status !== 'SUCCESS') {
            results.errorCount++;
            results.errors.push({
              loanNo,
              error: `Invalid status: ${status}. Only SUCCESS status records are processed.`,
            });
            continue;
          }

          // First, get loan details using loanNo to retrieve leadId
          const loanDetails = await prisma.loan.findFirst({
            where: {
              loan_no: loanNo,
              client_id: clientId,
            },
          });

          if (!loanDetails) {
            results.errorCount++;
            results.errors.push({
              loanNo,
              error: 'Loan not found with this loan number',
            });
            continue;
          }

          // Get leadId from loanDetails
          const leadId = loanDetails.lead_id;

          // Validate account number matches
          if (loanDetails.account_no !== accountNumber) {
            results.errorCount++;
            results.errors.push({
              loanNo,
              error: `Account number mismatch. Expected: ${loanDetails.account_no}, Found: ${accountNumber}`,
            });
            continue;
          }

          // Validate loan status conditions using the loan record we already have
          const validationResult = await validateLoanStatusForUTR({
            leadId,
            clientId,
          });

          if (!validationResult.isValid) {
            results.errorCount++;
            results.errors.push({
              loanNo,
              error: `${validationResult.error} | Debug: LoanId=${loanDetails.loan_id}, LeadId=${leadId}`,
            });
            continue;
          }

          await disbursalModel.updateDisbursalUTR({
            loanId: loanDetails.loan_id,
            disbursalReferenceNo: String(UTRNumber),
            userId,
            clientId,
          });

          await disbursalService.createEMIsForDisbursalSingleEmi({
            loanId: loanDetails.loan_id,
            clientId,
          });

          await auditLogModel.createLog({
            activity: `Bulk UTR update for payday loan no: ${loanNo}, UTR: ${UTRNumber}`,
            userId,
            eventType: 'Update',
            clientId,
          });

          // const customerDetails = await customerModel.getCustomerById({
          //   customer_id: loanDetails.customer_id,
          //   clientId: clientId,
          // });

          // Uncomment if SMS/WhatsApp is needed
          // await sendSms('disbursed', customerDetails?.mobile, customerDetails?.name);
          // await sendWhatsappText('disbursed', customerDetails?.name, loanDetails.loan_no, customerDetails?.mobile);

          results.processedCount++;
        } catch (recordError: any) {
          results.errorCount++;
          results.errors.push({
            loanNo: record.loanNo || 'Unknown',
            error: recordError.message || 'Unknown error occurred',
          });
        }
      }

      // Create and upload error file to S3 if there are errors
      let errorFileS3Url: string | null = null;
      if (results.errors.length > 0) {
        try {
          // Create error file
          const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
          const errorFileName = `bulk-utr-errors-${timestamp}.xlsx`;
          errorFilePath = path.join(__dirname, '../../uploads', errorFileName);

          const errorWorkbook = XLSX.utils.book_new();

          // Prepare error data for Excel
          const errorData = [
            ['Loan No', 'Error'], // Header
            ...results.errors.map((err) => [err.loanNo, err.error]),
          ];

          // Create worksheet from data
          const errorWorksheet = XLSX.utils.aoa_to_sheet(errorData);

          // Add worksheet to workbook
          XLSX.utils.book_append_sheet(errorWorkbook, errorWorksheet, 'Errors');

          // Write Excel file
          XLSX.writeFile(errorWorkbook, errorFilePath);

          // Upload error file to S3
          errorFileS3Url = await uploadToS3(errorFilePath);
          //console.log('Error file uploaded to S3:', errorFileS3Url);
        } catch (errorFileError) {
          console.error('Error creating/uploading error file:', errorFileError);
        }
      }

      // Insert log into update_utr_logs table
      try {
        await prisma.update_utr_logs.create({
          data: {
            input_file_s3_url: inputFileS3Url,
            error_file_s3_url: errorFileS3Url,
            uploaded_by: userId,
          },
        });
        //console.log('UTR update log inserted successfully');
      } catch (logError) {
        console.error('Error inserting UTR update log:', logError);
        // Continue execution even if logging fails
      }

      const message = `Bulk UTR update completed. Processed: ${results.processedCount}, Errors: ${results.errorCount}`;

      res.status(200).send({
        message,
        processedCount: results.processedCount,
        errorCount: results.errorCount,
        errors: results.errors,
        inputFileS3Url,
        errorFileS3Url,
      });
    } catch (error: any) {
      console.error('Bulk UTR update error:', error);
      res.status(500).send({
        message: 'Internal server error during bulk UTR update',
        processedCount: 0,
        errorCount: 0,
        errors: [],
        inputFileS3Url: null,
        errorFileS3Url: null,
      });
    } finally {
      // Clean up uploaded files
      if (filePath && fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (cleanupError) {
          console.error('Error cleaning up input file:', cleanupError);
        }
      }

      if (errorFilePath && fs.existsSync(errorFilePath)) {
        try {
          fs.unlinkSync(errorFilePath);
        } catch (cleanupError) {
          console.error('Error cleaning up error file:', cleanupError);
        }
      }
    }
  },
);

async function validateLoanStatusForUTR({
  leadId,
  clientId,
}: {
  leadId: string;
  clientId: string;
}): Promise<{ isValid: boolean; error: string }> {
  try {
    const loanDetails = await prisma.loan.findFirst({
      where: {
        lead_id: leadId,
        client_id: clientId,
      },
    });

    if (!loanDetails) {
      return { isValid: false, error: 'Loan not found for this lead' };
    }

    if (loanDetails.status !== loan_status.Bank_Update) {
      return {
        isValid: false,
        error: `Loan status is '${loanDetails.status}', expected 'Bank Update'`,
      };
    }

    const approvalDetails = await prisma.approval.findFirst({
      where: {
        lead_id: leadId,
        client_id: clientId,
      },
    });

    if (!approvalDetails) {
      return {
        isValid: false,
        error: 'Approval record not found for this lead',
      };
    }

    if (approvalDetails.status !== 'Approved') {
      return {
        isValid: false,
        error: `Approval status is '${approvalDetails.status}', expected 'Approved'`,
      };
    }

    const leadDetails = await prisma.leads.findFirst({
      where: {
        lead_id: leadId,
        client_id: clientId,
      },
    });

    if (!leadDetails) {
      return { isValid: false, error: 'Lead not found' };
    }

    if (leadDetails.status !== 'Auto_Disbursal') {
      return {
        isValid: false,
        error: `Lead status is '${leadDetails.status}', expected 'Auto Disbursal'`,
      };
    }

    return { isValid: true, error: '' };
  } catch (error: any) {
    return {
      isValid: false,
      error: `Validation error: ${error.message}`,
    };
  }
}

disbursalRouter.get('/utr-logs', fetchUser, async (req: any, res: any) => {
  try {
    const userId = req.user.user;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userDetails = await userModel.getUser({ userId, clientId });
    if (
      userDetails?.role !== 'Admin' &&
      userDetails?.role !== 'Disbursal_Officer'
    ) {
      return res.status(403).send({
        message:
          'Access denied. Only Admin and Disbursal Officers can view UTR logs.',
        data: [],
      });
    }

    // Fetch latest 50 records with user details
    const utrLogs = await prisma.update_utr_logs.findMany({
      take: 50,
      orderBy: {
        created_at: 'desc',
      },
      include: {
        user: {
          select: {
            user_id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    const formattedLogs = utrLogs.map((log) => ({
      id: log.id,
      inputFileS3Url: log.input_file_s3_url,
      errorFileS3Url: log.error_file_s3_url,
      uploadedBy: {
        userId: log.user.user_id,
        name: log.user.name,
        email: log.user.email,
        role: log.user.role,
      },
      createdAt: log.created_at,
      updatedAt: log.updated_at,
    }));

    res.status(200).send({
      message: 'UTR logs fetched successfully',
      count: formattedLogs.length,
      data: formattedLogs,
    });
  } catch (error: any) {
    console.error('Error fetching UTR logs:', error);
    res.status(500).send({
      message: 'Internal server error while fetching UTR logs',
      error: error.message,
      data: [],
    });
  }
});
