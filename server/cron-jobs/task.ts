import cron, { ScheduledTask } from 'node-cron';

export class CronService {
  private currentCronJob: ScheduledTask | null = null;

  configureCronJob(cronExpression: string, message: string): void {
    // Validate cron expression
    if (!cron.validate(cronExpression)) {
      throw new Error('Invalid cron expression');
    }

    // Stop any existing cron job
    if (this.currentCronJob) {
      this.currentCronJob.stop();
    }

    // Create a new cron job
    this.currentCronJob = cron.schedule(cronExpression, () => {
      // console.log(message);
    });
  }

  startCronJob(): void {
    if (!this.currentCronJob) {
      throw new Error('No cron job configured. Please set it up first.');
    }
    //console.log("+++++++++++++++++++++BEFOR STARTING THE CORN_JOB++++++++++++++++++++++++++")
    this.currentCronJob.start();
  }

  stopCronJob(): void {
    if (!this.currentCronJob) {
      throw new Error('No cron job is running.');
    }
    this.currentCronJob.stop();
  }
}
