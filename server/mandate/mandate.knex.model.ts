import { IMandate, TSelectMandate } from './mandate.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class MandateKnexModel {
  private table = 'mandate';

  async find(
    where: WhereQuery<IMandate>,
    trx?: any,
    select: SelectFields<TSelectMandate> = ['*'],
    orderBy?: SortCriteria<IMandate>,
  ): Promise<IMandate> {
    let db = trx || getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  public async insert(data: InsertData<IMandate>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<IMandate>,
    update: UpdateQuery<IMandate>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(params: KnexFindParams<IMandate, TSelectMandate>): Promise<number> {
    const { where, whereNot } = params;
    let db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]['count(*)'] as number;
  }

  
}

export const mandateKnexModel = new MandateKnexModel();
