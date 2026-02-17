import {
  InsertData,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { logger } from '../../logger';
import { getKnexInstance } from '../../knexUtils';
import { IEmi, TSelectEmi } from './emi.interface';

export default class EmiKnexModel {
  private table = 'emis';

  async insert(data: InsertData<IEmi>): Promise<string[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }

  public async findOneAndUpdate(
    where: WhereQuery<IEmi>,
    update: Partial<IEmi>,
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

  async findOneEmi(
    where: WhereQuery<IEmi>,
    trx?: any,
    select: SelectFields<TSelectEmi> = ['*'],
    order?: SortCriteria<IEmi>,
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

  async findEmis(
    where?: WhereQuery<IEmi>,
    select: SelectFields<TSelectEmi> = ['*'],
    order?: SortCriteria<IEmi>,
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

export const emiKnexModel = new EmiKnexModel();
