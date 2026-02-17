import {
  InsertData,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { logger } from '../../logger';
import { getKnexInstance } from '../../knexUtils';
import { Roles, LeadStatus } from '../leads/leads.enums';
import {IRazorpayPayment, TSelectRazorpayPayment} from "./razorpay.interface";


export default class RazorpayPaymentKnexModel {
  private table = 'razorpay_payments';

  async insert(data: InsertData<IRazorpayPayment> , trx?: any): Promise<string[]> {
    let db = trx || getKnexInstance();
    return await db(this.table).insert(data);
  }

  public async findOneAndUpdate(
    where: WhereQuery<IRazorpayPayment>,
    update: Partial<IRazorpayPayment>,
  ): Promise<void | null> {
    try {
      let db = getKnexInstance();
      await db(this.table)
        .where(where)
        .update({ ...update, updated_at: new Date() });
    } catch (error) {
      logger.error('Error Inside users.ts findOneAndUpdate function', error);
    }
  }

  public async findAndUpdate(
    where: WhereQuery<IRazorpayPayment>,
    update: UpdateQuery<IRazorpayPayment>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table)
      .where(where)
      .update({ ...update, updated_at: new Date() });
  }

  async findOneCollection(
    where: WhereQuery<IRazorpayPayment>,
    select: SelectFields<TSelectRazorpayPayment> = ['*'],
    order?: SortCriteria<IRazorpayPayment>,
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
    where?: WhereQuery<IRazorpayPayment>,
    select: SelectFields<TSelectRazorpayPayment> = ['*'],
    order?: SortCriteria<IRazorpayPayment>,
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

export const razorpayPaymentKnexModel = new RazorpayPaymentKnexModel();
