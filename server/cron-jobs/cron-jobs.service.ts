import { PrismaClient } from '@prisma/client';
import { loanService } from '../loan/loan.service';
import * as cron from 'node-cron';
import { parse, format, differenceInCalendarDays } from 'date-fns';
import { getCurrentRepayAmount } from '../../utils';
import { collectionModel } from '../collection/collection.model';
import { clientModel } from '../clients/clients.model';
import { logger } from '../../logger';
import axios from 'axios';
import { collectionKnexModel } from '../collection/collection.knex.model';
import { OrderStatus, PaymentStatus } from '../razorpay/razorpay.interface';
import * as crypto from 'crypto';
import { razorpayOrderKnexModel } from '../razorpay/razorpay.knex.order.model';
import { leadsKnexModel } from '../leads/leads.knex.model';
import { loanKnexModel } from '../loan/loan.knex.model';
import { razorpayPaymentKnexModel } from '../razorpay/razorpay.knex.payment.model';
import { approvalKnexModel } from '../approval/approval.knex.model';
import { emiKnexModel } from '../emi/emi.knex.model';
import { emiModel } from '../emi/emi.model';
import { getKnexInstance } from '../../knexUtils';
import { LeadStatus } from '../leads/leads.enums';

import { callHistoryKnexModel } from '../call-history/call-history.knex.model';
import { v4 as uuid } from 'uuid';
import { s3UploadKnexModel } from '../email/s3Upload.knex.model';
import { UploadType } from '../email/s3Upload.enum';
import { sendCustomEmail } from '../email/send-email';
import * as XLSX from 'xlsx';
import { customerKnexModel } from '../customer/customer.knex.model';
import Razorpay from 'razorpay';
import { mandateKnexModel } from '../mandate/mandate.knex.model';
import { MandateStatus } from '../mandate/mandate.enums';
import { autoNashTrackingKnexModel } from './auto-nash.knex.model';
import { IAutoNashTracking } from './auto-nash.interface';

const prisma = new PrismaClient();

type LoanForSms = {
  name: string;
  mobile: string;
  repay_date: Date;
  repayAmount: number;
  dpd: number;
};

let razorpay: Razorpay | null = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
} else {
  console.warn('Razorpay credentials not found in environment variables. Razorpay functionality will be disabled.');
}

export class TaskSchedulerService {
  // Function to print the message
  private printMessage(): void {
    //console.log('HELLO WORLD');
  }

  // Schedule a task with a dynamic cron expression
  public scheduleTask(cronExpression: string, type: string): void {
    cron.schedule(
      cronExpression,
      async () => {
        //console.log('Starting scheduled task...');

        try {
          if (type === 'main') {
            //console.log('Type:', type);

            const dpdRanges = await prisma.scheduled_job_log.findMany({
              where: {
                action: 'start',
              },
              select: {
                dpd_range: true,
                content: true,
                schedule_time: true,
              },
            });

            if (!dpdRanges.length) {
              //console.log('No scheduled job logs found.');
              return;
            }

            // console.log('DPD Ranges:', dpdRanges);

            for (const { dpd_range, content, schedule_time } of dpdRanges) {
              try {
                // console.log(`Processing DPD Range: ${dpd_range}`);
                const result = await this.processLoansForDPDRange(
                  dpd_range,
                  content,
                  schedule_time,
                );
                // console.log(`Result for DPD Range (${dpd_range}): ${content}`);
              } catch (error) {
                console.error(
                  `Error processing DPD Range (${dpd_range}):`,
                  error,
                );
              }
            }
          } else {
            console.log('Type:', type);
          }

          this.printMessage();
          console.log(
            `Task completed at: ${new Date().toLocaleString('en-US', {
              timeZone: 'Asia/Kolkata',
            })}`,
          );
        } catch (error) {
          console.error('Error during scheduled task execution:', error);
        }
      },
      {
        scheduled: true,
        timezone: 'Asia/Kolkata',
      },
    );
  }

  // private async processLoansForDPDRange(
  //   dpdRange: any,
  //   content: any,
  //   scheduleTime: any
  // ): Promise<any> {
  //   let minDays: number | undefined;
  //   let maxDays: number | undefined;

  //   // Parse DPD range
  //   if (/^D[-+]\d+$/.test(dpdRange)) {
  //     const days = parseInt(dpdRange.slice(1), 10);
  //     minDays = days;
  //     maxDays = days;
  //   } else if (/^D\+\d+ to D\+\d+$/.test(dpdRange)) {
  //     const [start, end] = dpdRange.match(/\d+/g).map((num: string) => parseInt(num, 10));
  //     minDays = start;
  //     maxDays = end;
  //   } else if (/^D-\d+ to D-\d+$/.test(dpdRange)) {
  //     const [start, end] = dpdRange
  //       .match(/-?\d+/g)
  //       .map((num: string) => parseInt(num, 10));
  //     minDays = Math.min(start, end);
  //     maxDays = Math.max(start, end);
  //   } else {
  //     throw new Error(`Invalid DPD Range format: ${dpdRange}`);
  //   }

  //   const clientId = process.env.CLIENT_ID as string;
  //   const paydayPendingLoans = await prisma.loan.findMany({
  //     where: {
  //       status: "Disbursed",
  //       loan_type: "payday",
  //       leads:{
  //         status:{
  //           not:"Closed"
  //         }
  //       }
  //     },

  //     select: {
  //       lead_id: true,
  //       customer_id: true,
  //       loan_no: true,
  //       disbursal_date: true,
  //       leads: {
  //         select: {
  //           approval: {
  //             select: {
  //               lead_id: true,
  //               repay_date: true,
  //               loan_amt_approved: true,
  //               roi: true,
  //               tenure: true,
  //             },
  //           },
  //         },
  //       },
  //       customers: {
  //         select: {
  //           name: true,
  //           mobile: true,
  //         },
  //       },
  //     },
  //   });

  //   const batchSize = 200;
  //   const batches = Math.ceil(paydayPendingLoans.length / batchSize);

  //   const results = [];
  //   const loansForSms: LoanForSms[] = []; // Explicitly typed array

  //   for (let i = 0; i < batches; i++) {
  //     const batchLoans = paydayPendingLoans.slice(i * batchSize, (i + 1) * batchSize);
  //     const clientDetails = await clientModel.getClient({ clientId });

  //     const response = await Promise.all(
  //       batchLoans.map(async (loan) => {
  //         const loanApproval = loan.leads?.approval;
  //         const customer = loan.customers;
  //         const loanNo = loan.loan_no;

  //         if (!loanNo || !loanApproval || !customer) return null;

  //         const collections = await collectionModel.getCollections({
  //           leadId: loan.lead_id,
  //           clientId,
  //         });

  //         const { repay_date, loan_amt_approved, roi, tenure } = loanApproval;
  //         const { name, mobile } = customer;
  //         const penaltyRoi = clientDetails?.client_penalty_roi || 0.5;

  //         const currentDate = new Date();

  //         const principal = loan_amt_approved || 0;
  //         const interest = principal * (roi || 0) * (tenure || 0) * 0.01;

  //         const { currentRepayAmount } = getCurrentRepayAmount({
  //           principal,
  //           roi,
  //           tenure,
  //           currentDate,
  //           amtApproved: principal,
  //           collections,
  //           penaltyRoi,
  //           disbursalDate: loan.disbursal_date || new Date(),
  //           repaymentDate: repay_date,
  //         });

  //         const repayAmount = Math.round(currentRepayAmount * 100) / 100;
  //         const daysPastDue = differenceInCalendarDays(new Date(), repay_date || new Date());

  //         if (
  //           (minDays !== undefined && daysPastDue < minDays) ||
  //           (maxDays !== undefined && daysPastDue > maxDays)
  //         ) {
  //           return null;
  //         }

  //         const loanData = {
  //           lead_id: loan.lead_id,
  //           loan_no: loanNo,
  //           repay_date,
  //           repayAmount,
  //           daysPastDue,
  //           name,
  //           mobile,
  //         };

  //         loansForSms.push({
  //           name: loanData.name,
  //           mobile: loanData.mobile,
  //           repay_date: loanData.repay_date,
  //           repayAmount: loanData.repayAmount,
  //           dpd: loanData.daysPastDue,
  //         });

  //         return loanData;
  //       })
  //     );

  //     const filteredLoans = response.filter((loan) => loan !== null);
  //           try {
  //       console.log(content,loansForSms,"data")
  //       // const bulksms = await loanService.sendSms(content, loansForSms);
  //       // console.log(`Batch ${i + 1} SMS sent successfully:`, bulksms.data);
  //     } catch (error: any) {
  //       console.error(`Error sending SMS for batch ${i + 1}:`, error.message);
  //     }
  //     results.push(...filteredLoans);
  //   }

  //   return {
  //     dpdRange,
  //     loansCount: results.length,
  //     loans: results,
  //     loansms: loansForSms,
  //   };
  // }

  private async processLoansForDPDRange(
    dpdRange: any,
    content: any,
    scheduleTime: any,
  ): Promise<any> {
    let minDays: number | undefined;
    let maxDays: number | undefined;

    // Parse DPD range
    if (/^D[-+]\d+$/.test(dpdRange)) {
      const days = parseInt(dpdRange.slice(1), 10);
      minDays = days;
      maxDays = days;
    } else if (/^D\+\d+ to D\+\d+$/.test(dpdRange)) {
      const [start, end] = dpdRange
        .match(/\d+/g)
        .map((num: string) => parseInt(num, 10));
      minDays = start;
      maxDays = end;
    } else if (/^D-\d+ to D-\d+$/.test(dpdRange)) {
      const [start, end] = dpdRange
        .match(/-?\d+/g)
        .map((num: string) => parseInt(num, 10));
      minDays = Math.min(start, end);
      maxDays = Math.max(start, end);
    } else {
      throw new Error(`Invalid DPD Range format: ${dpdRange}`);
    }

    const clientId = process.env.CLIENT_ID as string;
    const paydayPendingLoans = await prisma.loan.findMany({
      where: {
        status: 'Disbursed',
        loan_type: 'payday',
        leads: {
          status: { notIn: ['Closed', 'Rejected', 'Duplicate'] },
        },
      },
      select: {
        lead_id: true,
        customer_id: true,
        loan_no: true,
        disbursal_date: true,
        leads: {
          select: {
            approval: {
              select: {
                lead_id: true,
                repay_date: true,
                loan_amt_approved: true,
                roi: true,
                tenure: true,
              },
            },
          },
        },
        customers: {
          select: {
            name: true,
            mobile: true,
          },
        },
      },
    });

    const clientDetails = await clientModel.getClient({ clientId });
    const batchSize = 200;
    const batches = Math.ceil(paydayPendingLoans.length / batchSize);
    const results = [];
    const loansForSms: LoanForSms[] = [];

    for (let i = 0; i < batches; i++) {
      const batchLoans = paydayPendingLoans.slice(
        i * batchSize,
        (i + 1) * batchSize,
      );
      const response = await Promise.all(
        batchLoans.map(async (loan) => {
          const loanApproval = loan.leads?.approval;
          const customer = loan.customers;
          const loanNo = loan.loan_no;

          if (!loanNo || !loanApproval || !customer) return null;

          const collections = await collectionModel.getCollections({
            leadId: loan.lead_id,
            clientId,
          });

          const { repay_date, loan_amt_approved, roi, tenure } = loanApproval;
          const { name, mobile } = customer;
          const penaltyRoi = clientDetails?.client_penalty_roi || 0.5;

          const currentDate =
            collections.at(0)?.status === 'Closed'
              ? parse(
                  format(
                    collections.at(0)?.collected_date || new Date(),
                    'dd-MM-yyyy',
                  ),
                  'dd-MM-yyyy',
                  new Date(),
                )
              : new Date();

          const principal = loan_amt_approved || 0;
          const interest = principal * (roi || 0) * (tenure || 0) * 0.01;
          const { currentRepayAmount, penaltyInterest } = getCurrentRepayAmount(
            {
              principal,
              roi,
              tenure,
              currentDate,
              amtApproved: principal,
              collections,
              penaltyRoi,
              disbursalDate: loan.disbursal_date || new Date(),
              repaymentDate: repay_date,
            },
          );

          const repayAmount = Math.round(currentRepayAmount * 100) / 100;
          const daysPastDue = differenceInCalendarDays(
            new Date(),
            repay_date || new Date(),
          );

          if (
            (minDays !== undefined && daysPastDue < minDays) ||
            (maxDays !== undefined && daysPastDue > maxDays)
          ) {
            return null;
          }

          const loanData = {
            lead_id: loan.lead_id,
            loan_no: loanNo,
            repay_date,
            repayAmount,
            daysPastDue,
            name,
            mobile,
          };

          loansForSms.push({
            name: loanData.name,
            mobile: loanData.mobile,
            repay_date: loanData.repay_date,
            repayAmount: loanData.repayAmount,
            dpd: loanData.daysPastDue,
          });

          return loanData;
        }),
      );

      const filteredLoans = response.filter((loan) => loan !== null);
      try {
        // console.log(content, loansForSms, 'data');
       // const bulksms = await loanService.sendSms(content, loansForSms);
        // console.log(`Batch ${i + 1} SMS sent successfully:`, bulksms.data);
      } catch (error: any) {
        console.error(`Error sending SMS for batch ${i + 1}:`, error.message);
      }
      results.push(...filteredLoans);
    }

    return {
      dpdRange,
      loansCount: results.length,
      loans: results,
      loansms: loansForSms,
    };
  }

  private async *fetchAllPayments(from: number, to: number, batchSize = 10) {
    let skip = 0;

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      throw new Error('Razorpay credentials not configured');
    }

    const authToken = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
    ).toString('base64');

    while (true) {
      const url = `${process.env.RAZORPAY_API_URL}/payments?from=${from}&to=${to}&count=${batchSize}&skip=${skip}`;
      const response = await axios.get(url, {
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/json',
        },
      });

      const payments = response.data.items || [];

      if (payments.length === 0) break;

      yield payments;

      if (payments.length < batchSize) break; // last page reached

      skip += batchSize;
    }
  }

  public async runHourlyRazorpayTask() {
    logger.info('🚀 Running hourly job logic...');

    // Calculate the end of the last hour
    const endOfHour = new Date();
    endOfHour.setMinutes(0, 0, 0); // set to start of current hour
    endOfHour.setMilliseconds(-1); // one millisecond before the hour starts → last moment of previous hour

    // Start of the last hour
    const startOfHour = new Date(endOfHour);
    startOfHour.setHours(endOfHour.getHours() - 1);
    startOfHour.setMinutes(0, 0, 0); // start of that hour

    // Convert to UNIX timestamp in seconds for Razorpay
    const from = Math.floor(startOfHour.getTime() / 1000);
    const to = Math.floor(endOfHour.getTime() / 1000);

    // const oneWeekAgo = new Date();
    // oneWeekAgo.setDate(new Date().getDate() - 7);

    // // Convert to UNIX timestamps (seconds)
    // const from = Math.floor(oneWeekAgo.getTime() / 1000);
    // const to = Math.floor(new Date().getTime() / 1000);

    for await (const batch of this.fetchAllPayments(from, to, 100)) {
      const capturedPayments = batch.filter(
        (p: any) => p.captured === true && p.amount > 0,
      );

      for (const payment of capturedPayments) {
        const checkExistingCollection =
          await collectionKnexModel.findOneCollection({
            reference_no: payment?.id,
          });

        if (checkExistingCollection) {
          continue;
        }

        const razorpayOrderData = await razorpayOrderKnexModel.findOne({
          razorpay_order_id: payment?.order_id,
        });

        if (!razorpayOrderData) {
          continue;
        }

        const leadData = await leadsKnexModel.find({
          lead_id: razorpayOrderData?.lead_id,
        });

        if (!leadData) {
          continue;
        }

        const loanData = await loanKnexModel.findOne({
          lead_id: leadData?.lead_id,
        });

        try {
          const body = `${payment?.order_id}|${payment?.id}`;
          const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
            .update(body)
            .digest('hex');
          const razorpay_signature = expectedSignature;

          await razorpayOrderKnexModel.findOneAndUpdate(
            {
              razorpay_order_id: payment?.order_id,
            },
            {
              status: OrderStatus.PAID,
            },
          );

          await razorpayPaymentKnexModel.insert({
            razorpay_order_id: payment?.order_id,
            amount: payment?.amount,
            razorpay_signature,
            razorpay_payment_id: payment?.id,
            status: PaymentStatus.CAPTURED,
            payment_method: payment?.method || 'upi',
          });

          await collectionKnexModel.insert({
            lead_id: leadData?.lead_id || '',
            customer_id: leadData?.customer_id || '',
            collected_by: process.env.USER_ID as string,
            loan_no: loanData?.loan_no || '',
            collected_amount: Number(payment?.amount / 100),
            collection_time: format(
              new Date(payment?.created_at * 1000),
              'dd-MM-yyyy',
            ),
            collected_date: new Date(payment?.created_at * 1000).toISOString(),
            penalty_amount: 0,
            collected_mode: 'online',
            reference_no: payment?.id,
            discount_amount: 0,
            settlement_amount: 0,
            status: 'Part Payment',
            remark: `By Cron`,
            client_id: leadData?.client_id || '',
          });

          const approvalData = await approvalKnexModel.findOneApproval({
            lead_id: leadData?.lead_id || '',
            client_id: leadData?.client_id || '',
          });

          if (!approvalData) {
            continue;
          }

          const collections = await collectionKnexModel.findCollections({
            lead_id: leadData?.lead_id || '',
            client_id: leadData?.client_id || '',
          });

          if (!collections) {
            continue;
          }

          const principal = approvalData?.loan_amt_approved || 0;
          const tenure = approvalData?.tenure || 0;
          const roi = approvalData?.roi || 0;
          const repayDate = approvalData?.repay_date || new Date();

          const penaltyRoi = 0.5; // Corrected penalty rate of interest
          const currentDate =
            collections[0]?.status === 'Closed'
              ? collections[0]?.collected_date || new Date()
              : new Date(payment?.created_at * 1000);
          const totalRepayAmount = principal + principal * roi * tenure * 0.01;

          const {
            totalInterest,
            currentRepayAmount,
            penaltyInterest,
            penaltyDays,
            principal_paid,
            interest_paid,
            penal_paid,
            prev_principal,
            post_principal,
          } = getCurrentRepayAmount({
            principal,
            roi,
            tenure,
            amtApproved: principal,
            currentDate,
            penaltyRoi,
            collections,
            repaymentDate: repayDate,
            disbursalDate: loanData?.disbursal_date || new Date(),
          });

          await collectionKnexModel.findOneAndUpdate(
            {
              collection_id: collections[0]?.collection_id || '',
            },
            {
              principal_paid: principal_paid || 0,
              interest_paid: interest_paid || 0,
              penal_paid: penal_paid || 0,
              prev_principal: prev_principal || 0,
              post_principal: post_principal || 0,
              status:
                currentRepayAmount < payment?.amount / 100
                  ? 'Closed'
                  : 'Part Payment',
            },
          );

          await leadsKnexModel.findOneAndUpdate(
            {
              lead_id: leadData?.lead_id || '',
              client_id: leadData?.client_id || '',
            },
            {
              status:
                currentRepayAmount < payment?.amount / 100
                  ? LeadStatus.CLOSED
                  : LeadStatus.PART_PAYMENT,
            },
          );

          await callHistoryKnexModel.insert({
            call_history_id: uuid(),
            customer_id: leadData?.customer_id || '',
            lead_id: leadData?.lead_id || '',
            called_by: process.env.USER_ID as string,
            call_type: 'Auto close by cron',
            status: LeadStatus.CLOSED,
            remark: 'By Cron',
            client_id: leadData?.client_id || '',
          });

          const emiData = await emiKnexModel.findOneEmi({
            loan_no: loanData?.loan_no || '',
            client_id: leadData?.client_id || '',
          });

          if (!emiData) {
            continue;
          }
          await emiModel.updateEmiPayment({
            emiId: emiData?.emi_id as string,
            amount: Number(payment?.amount / 100),
            paidDate: new Date().toISOString(),
            transactionId: payment?.id,
            modePayment: payment?.method || 'upi',
          });
        } catch (error) {
          logger.info(
            `Error processing payment-------------------------------------------------------- ${payment.id}:`,
            error,
          );
          continue;
        }
      }
    }
  }

  public async runHourlyRazorpayTaskForAPITesting() {
    logger.info('🚀 Running hourly job logic...');

    // // Calculate the end of the last hour
    // const endOfHour = new Date();
    // endOfHour.setMinutes(0, 0, 0); // set to start of current hour
    // endOfHour.setMilliseconds(-1); // one millisecond before the hour starts → last moment of previous hour

    // // Start of the last hour
    // const startOfHour = new Date(endOfHour);
    // startOfHour.setHours(endOfHour.getHours() - 1);
    // startOfHour.setMinutes(0, 0, 0); // start of that hour

    // // Convert to UNIX timestamp in seconds for Razorpay
    // const from = Math.floor(startOfHour.getTime() / 1000);
    // const to = Math.floor(endOfHour.getTime() / 1000);

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(new Date().getDate() - 7);

    // Convert to UNIX timestamps (seconds)
    const from = Math.floor(oneWeekAgo.getTime() / 1000);
    const to = Math.floor(new Date().getTime() / 1000);

    for await (const batch of this.fetchAllPayments(from, to, 100)) {
      const capturedPayments = batch.filter(
        (p: any) => p.captured === true && p.amount > 0,
      );

      for (const payment of capturedPayments) {
        const checkExistingCollection =
          await collectionKnexModel.findOneCollection({
            reference_no: payment?.id,
          });

        if (checkExistingCollection) {
          continue;
        }

        const razorpayOrderData = await razorpayOrderKnexModel.findOne({
          razorpay_order_id: payment?.order_id,
        });

        if (!razorpayOrderData) {
          continue;
        }

        const leadData = await leadsKnexModel.find({
          lead_id: razorpayOrderData?.lead_id,
        });

        if (!leadData) {
          continue;
        }

        const loanData = await loanKnexModel.findOne({
          lead_id: leadData?.lead_id,
        });

        try {
          const body = `${payment?.order_id}|${payment?.id}`;
          const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
            .update(body)
            .digest('hex');
          const razorpay_signature = expectedSignature;

          await razorpayOrderKnexModel.findOneAndUpdate(
            {
              razorpay_order_id: payment?.order_id,
            },
            {
              status: OrderStatus.PAID,
            },
          );

          await razorpayPaymentKnexModel.insert({
            razorpay_order_id: payment?.order_id,
            amount: payment?.amount,
            razorpay_signature,
            razorpay_payment_id: payment?.id,
            status: PaymentStatus.CAPTURED,
            payment_method: payment?.method || 'upi',
          });

          await collectionKnexModel.insert({
            lead_id: leadData?.lead_id || '',
            customer_id: leadData?.customer_id || '',
            collected_by: process.env.USER_ID as string,
            loan_no: loanData?.loan_no || '',
            collected_amount: Number(payment?.amount / 100),
            collection_time: format(
              new Date(payment?.created_at * 1000),
              'dd-MM-yyyy',
            ),
            collected_date: new Date(payment?.created_at * 1000).toISOString(),
            penalty_amount: 0,
            collected_mode: 'online',
            reference_no: payment?.id,
            discount_amount: 0,
            settlement_amount: 0,
            status: 'Part Payment',
            remark: `By Cron`,
            client_id: leadData?.client_id || '',
          });

          const approvalData = await approvalKnexModel.findOneApproval({
            lead_id: leadData?.lead_id || '',
            client_id: leadData?.client_id || '',
          });

          if (!approvalData) {
            continue;
          }

          const collections = await collectionKnexModel.findCollections({
            lead_id: leadData?.lead_id || '',
            client_id: leadData?.client_id || '',
          });

          if (!collections) {
            continue;
          }

          const principal = approvalData?.loan_amt_approved || 0;
          const tenure = approvalData?.tenure || 0;
          const roi = approvalData?.roi || 0;
          const repayDate = approvalData?.repay_date || new Date();

          const penaltyRoi = 0.5; // Corrected penalty rate of interest
          const currentDate =
            collections[0]?.status === 'Closed'
              ? collections[0]?.collected_date || new Date()
              : new Date(payment?.created_at * 1000);
          const totalRepayAmount = principal + principal * roi * tenure * 0.01;

          const {
            totalInterest,
            currentRepayAmount,
            penaltyInterest,
            penaltyDays,
            principal_paid,
            interest_paid,
            penal_paid,
            prev_principal,
            post_principal,
          } = getCurrentRepayAmount({
            principal,
            roi,
            tenure,
            amtApproved: principal,
            currentDate,
            penaltyRoi,
            collections,
            repaymentDate: repayDate,
            disbursalDate: loanData?.disbursal_date || new Date(),
          });

          await collectionKnexModel.findOneAndUpdate(
            {
              collection_id: collections[0]?.collection_id || '',
            },
            {
              principal_paid: principal_paid || 0,
              interest_paid: interest_paid || 0,
              penal_paid: penal_paid || 0,
              prev_principal: prev_principal || 0,
              post_principal: post_principal || 0,
              status:
                currentRepayAmount < payment?.amount / 100
                  ? 'Closed'
                  : 'Part Payment',
            },
          );

          await leadsKnexModel.findOneAndUpdate(
            {
              lead_id: leadData?.lead_id || '',
              client_id: leadData?.client_id || '',
            },
            {
              status:
                currentRepayAmount < payment?.amount / 100
                  ? LeadStatus.CLOSED
                  : LeadStatus.PART_PAYMENT,
            },
          );

          await callHistoryKnexModel.insert({
            call_history_id: uuid(),
            customer_id: leadData?.customer_id || '',
            lead_id: leadData?.lead_id || '',
            called_by: process.env.USER_ID as string,
            call_type: 'Auto close by cron',
            status: LeadStatus.CLOSED,
            remark: 'By Cron',
            client_id: leadData?.client_id || '',
          });

          const emiData = await emiKnexModel.findOneEmi({
            loan_no: loanData?.loan_no || '',
            client_id: leadData?.client_id || '',
          });

          if (!emiData) {
            continue;
          }
          await emiModel.updateEmiPayment({
            emiId: emiData?.emi_id as string,
            amount: Number(payment?.amount / 100),
            paidDate: new Date().toISOString(),
            transactionId: payment?.id,
            modePayment: payment?.method || 'upi',
          });
        } catch (error) {
          logger.info(
            `Error processing payment-------------------------------------------------------- ${payment.id}:`,
            error,
          );
          continue;
        }
      }
    }
  }

  public async runDailyEnashTask() {
       logger.info('🚀 Running daily job logic...');

    const autoNashData = await s3UploadKnexModel.find(
      {
        type: UploadType.AUTO_NASH,
        cron_processed: false,
      },
      [
        's3_upload_id',
        'original_key',
        'success_key',
        'failed_key',
        'uploaded_by',
        'type',
        'total_count',
        'success_count',
        'failed_count',
        'created_at',
        'updated_at',
        'cron_processed',
        'cron_processed_at',
      ],
      [{ column: 'created_at', order: 'desc' }],
    );

    if (!autoNashData) {
      logger.info('No unprocessed autoNash data found.');
      return [];
    }

    const presignedUrl = await sendCustomEmail.getSignedUrlForKey(
      autoNashData.success_key || '',
    );
    logger.info(`🔗 Presigned URL generated: ${presignedUrl}`);

    const response = await axios.get(presignedUrl, {
      responseType: 'arraybuffer',
    });

    const workbook = XLSX.read(response.data, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    const rows: any[] = XLSX.utils.sheet_to_json(worksheet);
    logger.info(`✅ Loaded ${rows.length} rows from ${sheetName}`);

    for (const row of rows) {
      try {
        logger.info(`Processing row: ${JSON.stringify(row)}`);

        const loanData = await loanKnexModel.findOne({
          loan_no: row?.loan_no,
        });

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const existingAutoNashHits = await autoNashTrackingKnexModel.findMany({
          loan_no: row?.loan_no,
          created_after: thirtyDaysAgo,
        });

        if (existingAutoNashHits.length >= 3) {
          logger.info(
            `Skipping loan ${row?.loan_no}: already processed ${existingAutoNashHits.length} times in the last 30 days.`,
          );
          continue;
        }

        const leadData = await leadsKnexModel.find({
          lead_id: loanData?.lead_id || '',
        });

        if (
          ![LeadStatus.DISBURSED, LeadStatus.PART_PAYMENT].includes(
            leadData.status,
          )
        ) {
          continue;
        }

        const clientId = process.env.CLIENT_ID;

        const razorpayConfig = {
          key_id: process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET,
        };
        if (!razorpayConfig.key_id || !razorpayConfig.key_secret) {
          continue;
        }

        const customer = await customerKnexModel.find(
          { customer_id: leadData?.customer_id },
          ['customer_id', 'name', 'email', 'mobile'],
        );

        if (!customer) {
          continue;
        }

        const mandate = await mandateKnexModel.find({
          customer_id: leadData?.customer_id || '',
          status: MandateStatus.CAPTURED,
        });

        if (!mandate) {
          continue;
        }

        const receipt = `${customer?.mobile}_`;

        const options = {
          amount: row?.amount * 100,
          currency: 'INR',
          receipt: receipt + Date.now(),
          payment_capture: 1,
          partial_payment: false,
          notes: { merchant_order_id: `${receipt}_${Date.now()}` },
        };

        if (!razorpay) {
          throw new Error('Razorpay not configured');
        }
        const razorpayOrder = await razorpay.orders.create(options);

        await razorpayOrderKnexModel.insert({
          razorpay_order_id: razorpayOrder.id,
          amount: row?.amount,
          currency: razorpayOrder.currency,
          status: OrderStatus.CREATED,
          receipt: options.receipt,
          client_id: clientId,
          notes: { merchant_order_id: options.notes.merchant_order_id },
          customer_id: leadData?.customer_id,
          lead_id: leadData?.lead_id || '',
        });

        const autoNashInsertData: IAutoNashTracking = {
          s3_upload_id: autoNashData.s3_upload_id || '',
          loan_no: loanData?.loan_no,
          lead_id: leadData?.lead_id || '',
          customer_id: leadData?.customer_id,
          client_id: clientId || '',
          razorpay_order_id: razorpayOrder.id,
        };

        const autoNashTableData =
          await autoNashTrackingKnexModel.insert(autoNashInsertData);

        // ------------------------
        // Hit Razorpay recurring API
        // ------------------------
        const recurringData = {
          email: customer?.email ?? '',
          contact: customer?.mobile ?? '',
          customer_id: mandate?.mandate_customer_id,
          amount: row?.amount * 100,
          currency: 'INR',
          order_id: razorpayOrder.id,
          token: mandate?.token_id ?? 'token_XYZ',
          recurring: '1',
          description: customer?.name ?? '',
          notes: {
            notes_key_1: customer?.name ?? '',
            notes_key_2: customer?.name ?? '',
          },
        };

        const razorpayAuth = Buffer.from(
          `${razorpayConfig.key_id}:${razorpayConfig.key_secret}`,
        ).toString('base64');

        const recurringResponse = await axios.post(
          `${process.env.RAZORPAY_API_URL}/payments/create/recurring/`,
          recurringData,
          {
            headers: {
              Authorization: `Basic ${razorpayAuth}`,
              'Content-Type': 'application/json',
            },
          },
        );

        await autoNashTrackingKnexModel.findOneAndUpdate(
          {
            auto_nash_id: autoNashTableData[0].auto_nash_id,
          },
          {
            razorpay_payment_id: recurringResponse?.data?.razorpay_payment_id,
            razorpay_signature: recurringResponse?.data?.razorpay_signature,
            recurring_status: 'CREATED',
          },
        );
      } catch (err) {
        logger.error(`❌ Error processing row: ${err}`);
      }
    }

    await s3UploadKnexModel.findOneAndUpdate(
      {
        s3_upload_id: autoNashData?.s3_upload_id,
      },
      {
        cron_processed: true,
        cron_processed_at: new Date()
      },
    );
  }

  public async runDailyEnashTaskForAPITesting() {
    logger.info('🚀 Running daily job logic...');

    const autoNashData = await s3UploadKnexModel.find(
      {
        type: UploadType.AUTO_NASH,
        cron_processed: false,
      },
      [
        's3_upload_id',
        'original_key',
        'success_key',
        'failed_key',
        'uploaded_by',
        'type',
        'total_count',
        'success_count',
        'failed_count',
        'created_at',
        'updated_at',
        'cron_processed',
        'cron_processed_at',
      ],
      [{ column: 'created_at', order: 'desc' }],
    );

    if (!autoNashData) {
      logger.info('No unprocessed autoNash data found.');
      return [];
    }

    const presignedUrl = await sendCustomEmail.getSignedUrlForKey(
      autoNashData.success_key || '',
    );
    logger.info(`🔗 Presigned URL generated: ${presignedUrl}`);

    const response = await axios.get(presignedUrl, {
      responseType: 'arraybuffer',
    });

    const workbook = XLSX.read(response.data, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    const rows: any[] = XLSX.utils.sheet_to_json(worksheet);
    logger.info(`✅ Loaded ${rows.length} rows from ${sheetName}`);
  
    for (const row of rows) {
      try {
        logger.info(`Processing row: ${JSON.stringify(row)}`);

        const loanData = await loanKnexModel.findOne({
          loan_no: row?.loan_no,
        });

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const existingAutoNashHits = await autoNashTrackingKnexModel.findMany({
          loan_no: row?.loan_no,
          created_after: thirtyDaysAgo,
        });

        if (existingAutoNashHits.length >= 3) {
          logger.info(
            `Skipping loan ${row?.loan_no}: already processed ${existingAutoNashHits.length} times in the last 30 days.`,
          );
          continue;
        }

        const leadData = await leadsKnexModel.find({
          lead_id: loanData?.lead_id || '',
        });

        if (
          ![LeadStatus.DISBURSED, LeadStatus.PART_PAYMENT].includes(
            leadData.status,
          )
        ) {
          continue;
        }

        const clientId = process.env.CLIENT_ID;

        const razorpayConfig = {
          key_id: process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET,
        };
        if (!razorpayConfig.key_id || !razorpayConfig.key_secret) {
          continue;
        }

        const customer = await customerKnexModel.find(
          { customer_id: leadData?.customer_id },
          ['customer_id', 'name', 'email', 'mobile'],
        );

        if (!customer) {
          continue;
        }

        const mandate = await mandateKnexModel.find({
          customer_id: leadData?.customer_id || '',
          status: MandateStatus.CAPTURED,
        });

        if (!mandate) {
          continue;
        }

        const receipt = `${customer?.mobile}_`;

        const options = {
          amount: row?.amount * 100,
          currency: 'INR',
          receipt: receipt + Date.now(),
          payment_capture: 1,
          partial_payment: false,
          notes: { merchant_order_id: `${receipt}_${Date.now()}` },
        };

        if (!razorpay) {
          throw new Error('Razorpay not configured');
        }
        const razorpayOrder = await razorpay.orders.create(options);

        await razorpayOrderKnexModel.insert({
          razorpay_order_id: razorpayOrder.id,
          amount: row?.amount,
          currency: razorpayOrder.currency,
          status: OrderStatus.CREATED,
          receipt: options.receipt,
          client_id: clientId,
          notes: { merchant_order_id: options.notes.merchant_order_id },
          customer_id: leadData?.customer_id,
          lead_id: leadData?.lead_id || '',
        });

        const autoNashInsertData: IAutoNashTracking = {
          s3_upload_id: autoNashData.s3_upload_id || '',
          loan_no: loanData?.loan_no,
          lead_id: leadData?.lead_id || '',
          customer_id: leadData?.customer_id,
          client_id: clientId || '',
          razorpay_order_id: razorpayOrder.id,
        };

        const autoNashTableData =
          await autoNashTrackingKnexModel.insert(autoNashInsertData);

        // ------------------------
        // Hit Razorpay recurring API
        // ------------------------
        const recurringData = {
          email: customer?.email ?? '',
          contact: customer?.mobile ?? '',
          customer_id: mandate?.mandate_customer_id,
          amount: row?.amount * 100,
          currency: 'INR',
          order_id: razorpayOrder.id,
          token: mandate?.token_id ?? 'token_XYZ',
          recurring: '1',
          description: customer?.name ?? '',
          notes: {
            notes_key_1: customer?.name ?? '',
            notes_key_2: customer?.name ?? '',
          },
        };

        const razorpayAuth = Buffer.from(
          `${razorpayConfig.key_id}:${razorpayConfig.key_secret}`,
        ).toString('base64');

        const recurringResponse = await axios.post(
          `${process.env.RAZORPAY_API_URL}/payments/create/recurring/`,
          recurringData,
          {
            headers: {
              Authorization: `Basic ${razorpayAuth}`,
              'Content-Type': 'application/json',
            },
          },
        );

        await autoNashTrackingKnexModel.findOneAndUpdate(
          {
            auto_nash_id: autoNashTableData[0].auto_nash_id,
          },
          {
            razorpay_payment_id: recurringResponse?.data?.razorpay_payment_id,
            razorpay_signature: recurringResponse?.data?.razorpay_signature,
            recurring_status: 'CREATED',
            recurring_api_response: recurringResponse?.data
          },
        );
      } catch (err) {
        logger.error(`❌ Error processing row: ${err}`);
      }
    }

    await s3UploadKnexModel.findOneAndUpdate(
      {
        s3_upload_id: autoNashData?.s3_upload_id,
      },
      {
        cron_processed: true,
        cron_processed_at: new Date()
      },
    );
  }
}
