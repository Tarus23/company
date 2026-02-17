import {  IAutoDecision, TSelectAutoDecision } from './auto-decision.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class AutoDecisionKnexModel {
  private table = 'auto_decision';

  async find(
    where: WhereQuery<IAutoDecision>,
    trx?: any,
    select: SelectFields<TSelectAutoDecision> = ['*'],
    orderBy?: SortCriteria<IAutoDecision>,
  ): Promise<IAutoDecision> {
    let db = trx || getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  public async insert(data: InsertData<IAutoDecision>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<IAutoDecision>,
    update: UpdateQuery<IAutoDecision>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(
    params: KnexFindParams<IAutoDecision, TSelectAutoDecision>,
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
  async getLatestByCustomerId(customer_id: string): Promise<IAutoDecision | undefined> {
    const db = getKnexInstance();
    return await db<IAutoDecision>(this.table)
      .where({ customer_id })
      .orderBy('created_at', 'desc')
      .first();
  }

  /**
   * Get the latest mandate log entry overall (no filter).
   */
  async getLatest(): Promise<IAutoDecision | undefined> {
    const db = getKnexInstance();
    return await db<IAutoDecision>(this.table)
      .orderBy('created_at', 'desc')
      .first();
  }
}

export const autoDecisionKnexModel = new AutoDecisionKnexModel();
