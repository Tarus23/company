import { ICallHistory, TSelectCallHistory } from './call-history.interface';
import {
  InsertData,
 KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class CallHistoryKnexModel {
  private table = 'call_history';

  async find(
    where: WhereQuery<ICallHistory>,
    trx?: any,
    select: SelectFields<TSelectCallHistory> = ['*'],
    orderBy?: SortCriteria<ICallHistory>,
  ): Promise<ICallHistory> {
    let db = trx || getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  public async insert(data: InsertData<ICallHistory>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<ICallHistory>,
    update: UpdateQuery<ICallHistory>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(params: KnexFindParams<ICallHistory, TSelectCallHistory>): Promise<number> {
    const { where, whereNot } = params;
    let db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]['count(*)'] as number;
  }

  
}

export const callHistoryKnexModel = new CallHistoryKnexModel();
