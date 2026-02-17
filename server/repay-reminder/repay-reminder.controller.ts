import { Request, Response } from 'express';
import { repayReminderService } from './repay-reminder.service';
import { userModel } from '../user/user.model';
import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';
import moment from 'moment-timezone';
import { paymentLinkCreationPayload, paymentLinkLogPayload, repayReminderListPayload, repayReminderSmsPayload } from './repay-reminder.interface';


class RepayReminderController {
  async repayReminderList(req: any, res: any): Promise<Response> {
    try {
      const userId: string = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userDetails: any = await userModel.getUser({ userId, clientId });      
      const repayDate = req.query?.repayDate;
      const limit = Number(req.query.limit) || 10;
      const offset = Number(req.query.offset) || 0;
      let startDate = decodeURIComponent(req.query.startDate || '');
      let endDate = decodeURIComponent(req.query.endDate || '');
      
      const timezone = 'Asia/Kolkata';
      if (!startDate || !endDate) {
        startDate = moment.tz(timezone).startOf('month').format('YYYY-MM-DD');
        endDate = moment.tz(timezone).endOf('month').format('YYYY-MM-DD');
      }
      if (!moment(startDate, "YYYY-MM-DD", true).isValid() || !moment(endDate, "YYYY-MM-DD", true).isValid()) {
        return sendResponse(res, 'error', 400, 'Invalid date format. Use YYYY-MM-DD', {});
      }
      if (moment(startDate).isAfter(moment(endDate))) {
        return sendResponse(res, 'error', 400, 'startDate must be before or equal to endDate', {});
      }
      if (userDetails?.role !== 'Admin' && userDetails?.role !== 'Collection_Manager') {
        return sendResponse(res, 'error', 400, 'Not Allowed', {});
      }
      let response;
      const payload: repayReminderListPayload = {repayDate, startDate, endDate, offset, limit};
      response = await repayReminderService.repayReminderList(payload);

      return sendResponse(res, 'success', 200, 'Repay reminder fetched successfully', response);

    } catch (error: any) {
      console.error('repayReminder error:', error);
      return sendResponse(res, 'error', 500, 'Something went wrong!', [{ error: error.message || error }]);
    }
  }

  // async repayReminderSms(req: any, res: any): Promise<Response> {
  //   try {
  //     const userId: string = req.user.user;
  //     const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
  //     const userDetails: any = await userModel.getUser({ userId, clientId });      
  //     const templateId = req.body?.templateId;
  //     let repayDate = decodeURIComponent(req.body.repayDate || '');      
  //     if (userDetails?.role !== 'Admin' && userDetails?.role !== 'Collection_Manager') {
  //       return sendResponse(res, 'error', 400, 'Not Allowed', {});
  //     }
  //     if (!templateId || !repayDate) {
  //       return sendResponse(res, 'error', 400, 'templateId and repayDate is required', {});
  //     }
  //     if (!moment(repayDate, "YYYY-MM-DD", true).isValid()) {
  //       return sendResponse(res, 'error', 400, 'Invalid date format. Use YYYY-MM-DD', {});
  //     }
  //     let response;
  //     const payload: repayReminderSmsPayload = {repayDate, templateId, user_id:userId};
  //     response = await repayReminderService.repayReminderSms(payload);

  //     return sendResponse(res, 'success', 200, 'Repay reminder sms send successfully', response);

  //   } catch (error: any) {
  //     console.error('repayReminder error:', error);
  //     return sendResponse(res, 'error', 500, 'Something went wrong!', [{ error: error.message || error }]);
  //   }
  // }

  async repayReminderLogList(req: any, res: any): Promise<Response> {
    try {
      const userId: string = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userDetails: any = await userModel.getUser({ userId, clientId });      
      const repayDate = req.query?.repayDate;
      const limit = Number(req.query.limit) || 10;
      const offset = Number(req.query.offset) || 0;
      let startDate = decodeURIComponent(req.query.startDate || '');
      let endDate = decodeURIComponent(req.query.endDate || '');
      
      const timezone = 'Asia/Kolkata';
      if (!startDate || !endDate) {
        startDate = moment.tz(timezone).startOf('month').format('YYYY-MM-DD');
        endDate = moment.tz(timezone).endOf('month').format('YYYY-MM-DD');
      }
      if (!moment(startDate, "YYYY-MM-DD", true).isValid() || !moment(endDate, "YYYY-MM-DD", true).isValid()) {
        return sendResponse(res, 'error', 400, 'Invalid date format. Use YYYY-MM-DD', {});
      }
      if (moment(startDate).isAfter(moment(endDate))) {
        return sendResponse(res, 'error', 400, 'startDate must be before or equal to endDate', {});
      }
      if (userDetails?.role !== 'Admin' && userDetails?.role !== 'Collection_Manager') {
        return sendResponse(res, 'error', 400, 'Not Allowed', {});
      }
      let response;
      const payload: repayReminderListPayload = {repayDate, startDate, endDate, offset, limit};
      response = await repayReminderService.repayReminderLogList(payload);

      return sendResponse(res, 'success', 200, 'Repay reminder logs fetched successfully', response);

    } catch (error: any) {
      console.error('repayReminder error:', error);
      return sendResponse(res, 'error', 500, 'Something went wrong!', [{ error: error.message || error }]);
    }
  }

  async paymentLinkLog(req: any, res: any): Promise<Response> {
    try {
      const userId: string = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userDetails: any = await userModel.getUser({ userId, clientId });      
      const repayDate = req.query?.repayDate;
      const limit = Number(req.query.limit) || 10;
      const offset = Number(req.query.offset) || 0;
      
      if (!moment(repayDate, "YYYY-MM-DD", true).isValid()) {
        return sendResponse(res, 'error', 400, 'Invalid date format. Use YYYY-MM-DD', {});
      }
      if (userDetails?.role !== 'Admin' && userDetails?.role !== 'Collection_Manager') {
        return sendResponse(res, 'error', 400, 'Not Allowed', {});
      }
      let response;
      const payload: paymentLinkLogPayload = {repayDate, client_id: clientId, offset, limit};
      response = await repayReminderService.paymentLinkLog(payload);

      return sendResponse(res, 'success', 200, 'Payment link logs fetched successfully', response);

    } catch (error: any) {
      console.error('paymentLinkLog error:', error);
      return sendResponse(res, 'error', 500, 'Something went wrong!', [{ error: error.message || error }]);
    }
  }

  async downloadByS3Key(req: any, res: any): Promise<Response> {
    try {
      const userId: string = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const userDetails: any = await userModel.getUser({ userId, clientId });      
      const s3Key = req.query?.s3Key;
      
      if (!s3Key) {
        return sendResponse(res, 'error', 400, 's3Key is required', {});
      }
      let response;
      response = await repayReminderService.downloadByS3Key(s3Key);

      return sendResponse(res, 'success', 200, 'S3 url generate successfully', response);

    } catch (error: any) {
      console.error('downloadByS3Key error:', error);
      return sendResponse(res, 'error', 500, 'Something went wrong!', [{ error: error.message || error }]);
    }
  }

}

export const repayReminderController = new RepayReminderController();

