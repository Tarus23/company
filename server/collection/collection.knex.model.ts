import {
  InsertData,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { logger } from '../../logger';
import { getKnexInstance } from '../../knexUtils';
import { ICollection  , TSelectCollection } from './collection.interface'

export default class CollectionKnexModel {
  private table = 'collection';

  async insert(data: InsertData<ICollection>, trx?: any): Promise<string[]> {
    let db = trx || getKnexInstance();
    return await db(this.table).insert(data);
  }

  public async findOneAndUpdate(
    where: WhereQuery<ICollection>,
    update: Partial<ICollection>,
    trx?: any,
  ): Promise<void | null> {
    try {
      let db = trx || getKnexInstance();
      await db(this.table)
        .where(where)
        .update({ ...update });
    } catch (error) {
      logger.error('Error Inside users.ts findOneAndUpdate function', error);
    }
  }

  async findOneCollection(
    where: WhereQuery<ICollection>,
    trx?: any,
    select: SelectFields<TSelectCollection> = ['*'],
    order?: SortCriteria<ICollection>,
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

  async findCollections(
    where?: WhereQuery<ICollection>,
    trx?: any,
    select: SelectFields<TSelectCollection> = ['*'],
    order?: SortCriteria<ICollection>,
    limit?: number,
    offset?: number,
  ) {
    const db = trx || getKnexInstance();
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

export const collectionKnexModel = new CollectionKnexModel();
