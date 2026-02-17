import { paymentLinkCreationPayload, paymentLinkLogPayload, repayReminderListPayload, repayReminderSmsPayload } from './repay-reminder.interface';
import { repayReminderKnexModel } from './repay-reminder.knex.model';
// import {
//   createpaymentLink,
//   createRazorpayOrder,
//   createRazorpayPayment,
// } from '../razorpay/razorpay.Model';
import { PaymentStatus } from '@prisma/client';
import { calculateTotalPages, getKnexInstance } from "../../knexUtils";
import { SMS_TEMPLATES } from "./repay-reminder.constant";
import moment from 'moment';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuid } from 'uuid';
import * as XLSX from "xlsx";
import { s3UploadKnexModel } from '../email/s3Upload.knex.model';
import { UploadType } from '../email/s3Upload.enum';
import { userModel } from '../user/user.model';
import { loanService } from '../loan/loan.service';
import { sendCustomEmail } from '../email/send-email';

class RepayReminderService {

  private readonly repayReminderKnexModel = repayReminderKnexModel;

  async repayReminderList(payload: repayReminderListPayload): Promise<any> {

    let { repayDate, startDate, endDate, offset, limit } = payload;

    const db = getKnexInstance();

    const baseQuery = db("approval as a")
      .join("leads as l", "a.lead_id", "l.lead_id")
      .whereIn("l.status", ["Disbursed", "Part Payment"]);

    // Apply filters
    if (repayDate) {
      baseQuery.whereRaw("DATE(a.repay_date) = ?", [repayDate]);
    } else {
      baseQuery
        .whereRaw("DATE(a.repay_date) >= ?", [startDate])
        .andWhereRaw("DATE(a.repay_date) <= ?", [endDate]);
    }

    const groupedQuery = db
      .select(db.raw('repay_day, COUNT(*) AS total_records'))
      .from(
        baseQuery
          .clone()
          .select(db.raw('DATE(a.repay_date) AS repay_day'))
          .as('sub'),
      )
      .groupBy('repay_day');

    const totalCountResult = await db
      .from(groupedQuery.clone().as('count_query'))
      .count('* as totalCount')
      .first();

    const totalCount = Number(totalCountResult?.totalCount || 0);

    const paginatedData = await groupedQuery
      .clone()
      .orderBy('repay_day')
      .limit(limit)
      .offset(offset);

    const resultData = paginatedData.map((item) => ({
      ...item,
      repay_day: moment(item.repay_day).format('DD-MM-YYYY'),
    }));

    return {
      result: resultData,
      totalCount,
      totalPages: calculateTotalPages(totalCount, limit),
      smsTemplate: SMS_TEMPLATES,
    };
    
  }

  // async repayReminderSms(payload: repayReminderSmsPayload): Promise<any> {

  //   let { repayDate, templateId, user_id } = payload;

  //   const db = getKnexInstance();

  //   const result = await db("approval as a")
  //     .join("leads as l", "a.lead_id", "l.lead_id")
  //     .join("customers as c", "a.customer_id", "c.customer_id")
  //     .select(
  //       db.raw("DATE(a.repay_date) as repay_day"),
  //       db.raw("array_agg(c.mobile ORDER BY c.mobile) as mobiles"),
  //       db.raw("count(*) as total_records")
  //     )
  //     .whereIn("l.status", ["Disbursed", "Part Payment"])
  //     .modify((qb) => {
  //       if (repayDate) {
  //         qb.whereRaw("DATE(a.repay_date) = ?", [repayDate]);
  //       }
  //     })
  //     .groupByRaw("DATE(a.repay_date)")
  //     .orderBy("repay_day");

  //   if (result.length > 0 && result[0].mobiles.length > 0) {
  //     let successCount = 0;
  //     let failedCount = 0;
  //     for (const item of result[0].mobiles) {
  //       const response = await this.smsSend(item, templateId);
  //       if (
  //         response?.data?.ErrorCode === "000" &&
  //         response?.data?.ErrorMessage === "Done"
  //       ) {
  //         successCount++;
  //       } else {
  //         failedCount++;
  //       }
  //     }
  //     await this.repayReminderKnexModel.insert({
  //       user_id: user_id,
  //       repay_date: moment(repayDate, "YYYY-MM-DD").toDate(),
  //       total_count: result[0].total_records,
  //       template_id: templateId,
  //       message: `Success: ${successCount}, Failed: ${failedCount}`,
  //     });
  //   }

  //   return result;
  // }


  async repayReminderLogList(payload: repayReminderListPayload): Promise<any> {

    let { repayDate, startDate, endDate, offset, limit } = payload;
    let whereCondition: any = {};

    if (repayDate) {
      // Single date filter
      whereCondition = { repay_date: moment(repayDate, "YYYY-MM-DD").toDate() };
    } else if (startDate && endDate) {
      // Date range filter
      whereCondition = (qb: any) => {
        qb.whereBetween("repay_date", [
          moment(startDate, "YYYY-MM-DD").toDate(),
          moment(endDate, "YYYY-MM-DD").toDate(),
        ]);
      };
    }

    const paginatedData = await this.repayReminderKnexModel.findRepayReminderLogs({
      where: whereCondition,
      order: [{ column: "id", order: "asc" }],
      paginate: {
        page: offset,
        perPage: limit,
      },
    });
    const totalCountResult = await this.repayReminderKnexModel.count(
      whereCondition
    );
    const resultData = paginatedData.map(item => {
      return {
        ...item,
        repay_date: moment(item.repay_date).format("DD-MM-YYYY"),
      };
    });    

    const res = {
      result: resultData,
      totalCount: Number(totalCountResult ?? 0),
      totalPages: calculateTotalPages(Number(totalCountResult ?? 0), limit),
    }

    return res;
  }

  // async paymentLinkCreation(payload: paymentLinkCreationPayload): Promise<any> {
  //   const { repayDate, user_id, client_id } = payload;
  //   const db = getKnexInstance();
  
  //   // Fetch repay leads
  //   const result: any = await db("approval as a")
  //     .join("leads as l", "a.lead_id", "l.lead_id")
  //     .join("customers as c", "a.customer_id", "c.customer_id")
  //     .select(
  //       "a.loan_no",
  //       "l.lead_id",
  //       "c.customer_id",
  //       "c.mobile",
  //       "c.name",
  //       "c.email",
  //       db.raw("DATE(a.repay_date) AS repay_day")
  //     )
  //     .whereIn("l.status", ["Disbursed", "Part Payment"])
  //     .whereRaw("DATE(a.repay_date) = ?", [repayDate]);
  
  //   if (result.length === 0) {
  //     return { message: "No records found for the given repayDate", count: 0 };
  //   }
  //   const processedData: any[] = [];
  
  //   for (const item of result) {
  //     try {  
  //       const loanData = await loanService.getLoan({
  //         leadId: item?.lead_id,
  //         clientId: client_id,
  //       });
  
  //       if (!loanData?.currentRepayAmount) {    
  //         processedData.push({
  //           LoanNo: item.loan_no,
  //           leadID: item.lead_id,
  //           Amount: 0,
  //           paymentLink: "N/A",
  //           Validity: "",
  //           Status: "Error: Loan Data Missing",
  //         });
    
  //         continue;
  //       }
  //       // Create Razorpay payment link
  //       const response = await createpaymentLink({
  //         leadId: item?.lead_id,
  //         clientId: client_id,
  //         customer_id: item?.customer_id,
  //         mobile: item?.mobile,
  //         name: item?.name,
  //         email: item?.email,
  //         amount: loanData?.currentRepayAmount,
  //       });
  
  //       // Create Razorpay order
  //       const createOrders = await createRazorpayOrder({
  //         razorpay_order_id: response?.id,
  //         amount: Number(response?.amount),
  //         currency: response?.currency || "INR",
  //         receipt: response?.short_url,
  //         client_id,
  //         notes: { message: "link created for payment" },
  //         customer_id: item?.customer_id || "",
  //         lead_id: item?.lead_id,
  //         status: "created",
  //       });
  
  //       // Create Razorpay payment record
  //       await createRazorpayPayment({
  //         razorpay_order_id: createOrders?.razorpay_order_id,
  //         amount: createOrders?.amount,
  //         razorpay_signature: "",
  //         razorpay_payment_id: createOrders?.razorpay_order_id,
  //         status: PaymentStatus.created,
  //         payment_method: "payment_link",
  //       });

  //       // send sms
  //       await this.linkSmsSend(item?.mobile, loanData?.currentRepayAmount, response.short_url);
        
  //       const todayAt = moment().set({
  //         hour: 23,
  //         minute: 59,
  //         second: 59,
  //         millisecond: 0,
  //       });
        
  //       processedData.push({
  //         LoanNo: item.loan_no,
  //         leadID: item.lead_id,
  //         Amount: loanData?.currentRepayAmount,
  //         paymentLink: response.short_url || "N/A",
  //         Validity: todayAt.format("YYYY-MM-DD HH:mm:ss"),
  //         Status: "Success",
  //       });
  
  //     } catch (error) {  
  //       processedData.push({
  //         LoanNo: item.loan_no,
  //         leadID: item.lead_id,
  //         Amount: 0,
  //         paymentLink: "N/A",
  //         Validity: "",
  //         status: "Error",
  //       });
  //       // continue to next lead
  //       continue;
  //     }
  //   }
  
  //   // Generate Excel locally
  //   const ws = XLSX.utils.json_to_sheet(processedData);
  //   const wb = XLSX.utils.book_new();
  //   XLSX.utils.book_append_sheet(wb, ws, "PaymentLinks");
  
  //   const fileName = `${uuid()}.xlsx`;
  //   const outputFilePath = path.join(process.cwd(), fileName);

  //   XLSX.writeFile(wb, outputFilePath);
  //   // Upload to S3
  //   await sendCustomEmail.uploadToS3(outputFilePath, 'paymentLink');
  //   const key = `paymentLink/${fileName}`

  //   await s3UploadKnexModel.insert({
  //     original_key: 'paymentLink',
  //     success_key: key,
  //     repay_date: moment(repayDate, "YYYY-MM-DD").toDate(),
  //     uploaded_by: user_id,
  //     type: UploadType.PAYMENT_LINK,
  //     total_count: 0,
  //     success_count: 0,
  //     failed_count: 0,
  //   });

  //   await fs.promises.unlink(outputFilePath);

  //   return {
  //     message: "Payment link creation complete",
  //     localFile: outputFilePath,
  //   };
  // }


  async paymentLinkLog(payload: paymentLinkLogPayload): Promise<any> {

    let { repayDate, client_id, offset, limit } = payload;

    const paginatedData = await s3UploadKnexModel.findAll({
      where: { type: UploadType.PAYMENT_LINK, repay_date: moment(repayDate, "YYYY-MM-DD").toDate() },
      select: ["repay_date", "success_key", "uploaded_by", "created_at"],
      order: [{ column: "s3_upload_id", order: "desc" }],
      paginate: {
        page: offset,
        perPage: limit,
      },
    });
    const totalCountResult = await s3UploadKnexModel.count({
      where: { type: UploadType.PAYMENT_LINK, repay_date: moment(repayDate, "YYYY-MM-DD").toDate() }
    });
    const resultData = await Promise.all(
      paginatedData.map(async (item) => {
        let username = null;
    
        if (item.uploaded_by) {
          const userDetails = await userModel.getUser({
            userId: item.uploaded_by,
            clientId: client_id as string,
          });
          username = userDetails?.name || null;
        }
    
        return {
          ...item,
          repay_date: moment(item.repay_date).format("DD-MM-YYYY"),
          username,
        };
      })
    );

    const res = {
      result: resultData,
      totalCount: Number(totalCountResult ?? 0),
      totalPages: calculateTotalPages(Number(totalCountResult ?? 0), limit),
    }

    return res;
  }

  async downloadByS3Key(s3Key: string): Promise<any> {
    const freshUrl = await sendCustomEmail.getSignedUrlForKey(s3Key || '');    
    return freshUrl
  }

}

export const repayReminderService = new RepayReminderService();
