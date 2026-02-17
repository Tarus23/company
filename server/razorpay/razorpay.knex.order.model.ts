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
import {IRazorpayOrder , TSelectRazorpayOrder} from "./razorpay.interface";



export default class RazorpayOrderKnexModel {
  private table = 'razorpay_orders';

  async insert(data: InsertData<IRazorpayOrder>): Promise<string[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }

  public async findOneAndUpdate(
    where: WhereQuery<IRazorpayOrder>,
    update: Partial<IRazorpayOrder>,
    trx?: any
  ): Promise<void | null> {
    try {
      let db =  trx || getKnexInstance();
      await db(this.table)
        .where(where)
        .update({ ...update, updated_at: new Date() });
    } catch (error) {
      logger.error('Error Inside razorpay order.ts findOneAndUpdate function', error);
    }
  }


  async findOne(
    where: WhereQuery<IRazorpayOrder>,
    trx?: any,
    select: SelectFields<TSelectRazorpayOrder> = ['*'],
    order?: SortCriteria<IRazorpayOrder>,
  ) {
    const db = trx || getKnexInstance();
    let query = db
      .table(this.table)
      .where(where)
      .select(...select);

    if (order) {
      query.orderBy(order as any);
    }

    return await query.first();
  }

  async findAll(
    where?: WhereQuery<IRazorpayOrder>,
    select: SelectFields<TSelectRazorpayOrder> = ['*'],
    order?: SortCriteria<IRazorpayOrder>,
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

export const razorpayOrderKnexModel = new RazorpayOrderKnexModel();
