import {  IMandateLog, TSelectMandateLog } from './mandateLog.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class MandateLogKnexModel {
  private table = 'mandate_logs';

  async find(
    where: WhereQuery<IMandateLog>,
    trx?: any,
    select: SelectFields<TSelectMandateLog> = ['*'],
    orderBy?: SortCriteria<IMandateLog>,
  ): Promise<IMandateLog> {
    let db = trx || getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  public async insert(data: InsertData<IMandateLog>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<IMandateLog>,
    update: UpdateQuery<IMandateLog>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(
    params: KnexFindParams<IMandateLog, TSelectMandateLog>,
  ): Promise<number> {
    const { where, whereNot } = params;
    let db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]['count(*)'] as number;
  }



  /**
   * Get the latest mandate log entry for a specific customer.
   */
  async getLatestByCustomerId(customer_id: string): Promise<IMandateLog | undefined> {
    const db = getKnexInstance();
    return await db<IMandateLog>(this.table)
      .where({ customer_id })
      .orderBy('created_at', 'desc')
      .first();
  }

  /**
   * Get the latest mandate log entry overall (no filter).
   */
  async getLatest(): Promise<IMandateLog | undefined> {
    const db = getKnexInstance();
    return await db<IMandateLog>(this.table)
      .orderBy('created_at', 'desc')
      .first();
  }
}

export const mandateLogKnexModel = new MandateLogKnexModel();
