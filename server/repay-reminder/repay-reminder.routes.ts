import { Router } from 'express';
import {repayReminderController} from './repay-reminder.controller';
import { fetchUser } from '../middleware/auth.middleware';

const repayReminderRouter = Router();

repayReminderRouter.get(
  '/list',
  fetchUser,
  repayReminderController.repayReminderList
);

// repayReminderRouter.post(
//   '/send-sms',
//   fetchUser,
//   repayReminderController.repayReminderSms
// );

repayReminderRouter.get(
  '/log-list',
  fetchUser,
  repayReminderController.repayReminderLogList
);

repayReminderRouter.get(
  '/payment-link-log',
  fetchUser,
  repayReminderController.paymentLinkLog
);

repayReminderRouter.get(
  '/download-s3-file',
  fetchUser,
  repayReminderController.downloadByS3Key
);

export default repayReminderRouter;
