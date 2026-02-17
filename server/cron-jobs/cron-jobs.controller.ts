import { Request, Response } from 'express';
import { TaskSchedulerService } from './cron-jobs.service';
import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';
import { lead_status, PrismaClient } from '@prisma/client';
import * as cron from 'node-cron';
import { logger } from '../../logger';

const prisma = new PrismaClient();
const BATCH_SIZE = 500;
//const CRON_SCHEDULE = '*/5 * * * *';

const CRON_SCHEDULE = '15 0 * * *';

export class TaskController {
  private taskSchedulerService: TaskSchedulerService;

  constructor() {
    this.taskSchedulerService = new TaskSchedulerService();
  }

  public convertToCronExpression(time: string): string {
    const [hourMinute, period] = time.split(' '); // "12:10" and "PM"
    const [hour, minute] = hourMinute.split(':'); // 12, 10

    let cronHour = parseInt(hour, 10);
    // If it's PM and the hour is not 12, convert to 24-hour format
    if (period === 'PM' && cronHour !== 12) {
      cronHour += 12;
    }

    // If it's AM and the hour is 12, convert to 00 (midnight)
    if (period === 'AM' && cronHour === 12) {
      cronHour = 0;
    }

    // Cron expression format: minute hour * * *
    return `${minute} ${cronHour} * * *`;
  }

  public scheduleTasks(req: Request, res: Response) {
    try {
      const { time = '' } = req.body;
      if (!time) {
        return sendResponse(
          res,
          'error',
          ErrorTypes.BadRequest.status,
          ErrorTypes.BadRequest.message,
          [{ message: 'Time is required.' }],
        );
      }
      const cronExpression = this.convertToCronExpression(time);
      this.taskSchedulerService.scheduleTask(cronExpression, '');
      return sendResponse(
        res,
        'success',
        200,
        SuccessStatusCodes[200].meaning,
        [
          {
            message: 'Task scheduled successfully.',
            cronExpression: cronExpression,
            scheduledTime: time,
            timezone: 'Asia/Kolkata',
          },
        ],
      );
    } catch (error: any) {
      // console.log(error);
      const errorMessage =
        error instanceof Error ? error.message : 'An unexpected error occurred';
      // console.log(errorMessage);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        ErrorTypes.InternalServerError.message,
        [error || 'An unexpected error occurred'],
      );
    }
  }

  public async processAutoWithdrawal(): Promise<void> {
    // console.log(
    //   '🚀 Starting auto withdrawal process at',
    //   new Date().toISOString(),
    // );

    try {
      let skip = 0;
      let hasMoreRecords = true;

      while (hasMoreRecords) {
        const leads: any = await prisma.$queryRaw`
        SELECT l.lead_id, l.customer_id, l.client_id
        FROM leads l
        JOIN approval a ON l.lead_id = a.lead_id
        WHERE l.status = 'Approved'
          AND a.status = 'Approved'
          AND a.created_at < NOW() - INTERVAL '10 days'
          AND NOT EXISTS (SELECT 1 FROM loan lo WHERE lo.lead_id = l.lead_id)
        ORDER BY a.created_at
        LIMIT ${BATCH_SIZE} OFFSET ${skip}
      `;

        if (leads.length === 0) {
          hasMoreRecords = false;
          continue;
        }

        const leadIds = leads.map((lead: { lead_id: any }) => lead.lead_id);

        await prisma.$transaction(async (tx) => {
          await tx.leads.updateMany({
            where: { lead_id: { in: leadIds } },
            data: { status: 'Auto_Withdrawal' },
          });

          await tx.approval.updateMany({
            where: { lead_id: { in: leadIds } },
            data: { status: 'Pending' },
          });

          await tx.call_history.createMany({
            data: leads.map(
              (lead: { customer_id: any; lead_id: any; client_id: any }) => ({
                customer_id: lead?.customer_id || '',
                lead_id: lead?.lead_id,
                called_by:
                  process.env.USER_ID || '9ffccd4d-b20b-48e0-b979-0b8ee96f7609',
                call_type: 'AutoWithdrawal',
                status: lead_status.Auto_Withdrawal,
                remark: 'Auto withdrawn after 10 days with no loan',
                client_id: lead?.client_id,
              }),
            ),
          });
        });

        skip += BATCH_SIZE;
        // console.log(
        //   `✅ Processed batch of ${leads.length} records. Total: ${skip}`,
        // );
      }
    } catch (error) {
      console.error('Error in auto withdrawal process:', error);
      // Consider adding error reporting here (Sentry, etc.)
    } finally {
      await prisma.$disconnect();
    }
  }

  public startAutoWithdrawalCron() {
    cron.schedule(CRON_SCHEDULE, this.processAutoWithdrawal, {
      scheduled: true,
      timezone: 'Asia/Kolkata',
    });
    // console.log('Auto withdrawal cron scheduled (12:15 AM IST daily)');
  }

  public startHourlyRazorpayCron() {
    const CRON_EVERY_HOUR_END = '58 * * * *';

    cron.schedule(
      CRON_EVERY_HOUR_END,
      async () => {
        try {
          await this.taskSchedulerService.runHourlyRazorpayTask();
        } catch (error) {
          logger.info('❌ Error in hourly cron job:', error);
        }
      },
      {
        scheduled: true,
        timezone: 'Asia/Kolkata',
      },
    );
  }


public startDailyEnashCron() {
   // CRON format: minute hour day-of-month month day-of-week
  // Runs at 00:59 (12:59 AM) every day
  const CRON_DAILY_0059 = '59 0 * * *';

  cron.schedule(
    CRON_DAILY_0059,
    async () => {
      try {
        await this.taskSchedulerService.runDailyEnashTask();
      } catch (error) {
        logger.info('❌ Error in daily cron job:', error);
      }
    },
    {
      scheduled: true,
      timezone: 'Asia/Kolkata', // ensures it runs at 11 PM IST
    },
  );
}


}
