// webhookUtils.ts
import { webhookLogsKnexModel } from '../server/razorpay/webhookLogs.knex.model';
import { sendResponse } from './errorClassification';

export async function handleWebhook(
  res: any,
  webhookName: string,
  handler: (logId: string) => Promise<{ status: number; message: string }>,
) {
  let logEntryId: string | null = null;

  try {
    // Log incoming webhook
    const inserted = await webhookLogsKnexModel.insert({
      webhook_name: webhookName,
      payload: res.req?.body || {},
      headers: res.req?.headers || {},
      created_at: new Date(),
    });
    logEntryId = inserted[0].webhook_log_id || '';

    // Call actual webhook logic
    const { status, message } = await handler(logEntryId);

    // Update log success
    await webhookLogsKnexModel.findOneAndUpdate(
      { webhook_log_id: logEntryId },
      {
        response_status: status,
        response_body: { message },
        processed_at: new Date(),
      },
    );

    return sendResponse(res, status >= 400 ? 'error' : 'success', status, message);
  } catch (error: any) {
    if (logEntryId) {
      await webhookLogsKnexModel.findOneAndUpdate(
        { webhook_log_id: logEntryId },
        {
          response_status: 500,
          error: error.message || 'Unknown error',
          processed_at: new Date(),
        },
      );
    }
    return sendResponse(res, 'error', 500, 'Error processing webhook', error);
  }
}
