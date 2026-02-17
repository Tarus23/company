import {
  InsertData,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { logger } from '../../logger';
import { getKnexInstance } from '../../knexUtils';
import {IWebhookLog, TSelectWebhookLog} from "./razorpay.interface";


export default class WebhookLogsKnexModel {
  private table = 'webhook_logs';


 async insert(
      data: InsertData<IWebhookLog>,
    ): Promise<IWebhookLog[]> {
      let db = getKnexInstance();
      const query = await db(this.table).insert(data).returning('webhook_log_id');
      return query;
    }

  public async findOneAndUpdate(
    where: WhereQuery<IWebhookLog>,
    update: Partial<IWebhookLog>,
  ): Promise<void | null> {
    try {
      let db = getKnexInstance();
      await db(this.table)
        .where(where)
        .update({ ...update, processed_at: new Date() });
    } catch (error) {
      logger.error('Error Inside users.ts findOneAndUpdate function', error);
    }
  }

  public async findAndUpdate(
    where: WhereQuery<IWebhookLog>,
    update: UpdateQuery<IWebhookLog>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table)
      .where(where)
      .update({ ...update, updated_at: new Date() });
  }

  async findOneCollection(
    where: WhereQuery<IWebhookLog>,
    select: SelectFields<TSelectWebhookLog> = ['*'],
    order?: SortCriteria<IWebhookLog>,
  ) {
    const db = getKnexInstance();
    let query = db
      .table(this.table)
      .where(where)
      .select(...select);

    if (order) {
      query.orderBy(order as any);
    }

    return await query.first();
  }

  async findCollections(
    where?: WhereQuery<IWebhookLog>,
    select: SelectFields<TSelectWebhookLog> = ['*'],
    order?: SortCriteria<IWebhookLog>,
    limit?: number,
    offset?: number,
  ) {
    const db = getKnexInstance();
    let query = db.table(this.table).select(...select);

    if (where) {
      query.where(where);
    }

    if (order) {
      query.orderBy(order as any);
    }

    if (limit) {
      query.limit(limit);
    }

    if (offset) {
      query.offset(offset);
    }

    return await query;
  }
}

export const webhookLogsKnexModel = new WebhookLogsKnexModel();