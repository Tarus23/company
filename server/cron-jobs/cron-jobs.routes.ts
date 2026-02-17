import { Router } from 'express';
import { TaskController } from './cron-jobs.controller';
import { TaskSchedulerService } from './cron-jobs.service';

const cronJobRouter = Router();
const taskController = new TaskController();
const taskService = new TaskSchedulerService();

// Route to schedule a task with a user-provided time (e.g., "12:10 PM")
cronJobRouter.post('/schedule', taskController.scheduleTasks.bind(taskController));

cronJobRouter.get('/start-hourly-razorpay-cron', (req, res) => {
  taskService.runHourlyRazorpayTaskForAPITesting();
  res
    .status(200)
    .send('Hourly Razorpay cron job started. Check server logs for details.');
});

cronJobRouter.get('/start-daily-enash-cron', (req, res) => {
  taskService.runDailyEnashTaskForAPITesting();
  res
    .status(200)
    .send('Daily Enash job started. Check server logs for details.');
});


export default cronJobRouter;
