import {
  IAutoNashTracking,
  TSelectAutoNashTracking,
} from './auto-nash.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class AutoNashTrackingKnexModel {
  private table = 'auto_nash_tracking';

  async find(
    where: WhereQuery<IAutoNashTracking>,
    select: SelectFields<TSelectAutoNashTracking> = ['*'],
    orderBy?: SortCriteria<IAutoNashTracking>,
  ): Promise<IAutoNashTracking> {
    let db = getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  async findMany(
    where: { loan_no?: string; created_after?: Date } = {},
    select: string[] = ['*'],
    orderBy?: { column: string; order: 'asc' | 'desc' },
  ): Promise<IAutoNashTracking[]> {
    const db = getKnexInstance();
    let query = db(this.table).select(...select);

    if (where.loan_no) query = query.where('loan_no', where.loan_no);
    if (where.created_after)
      query = query.where('created_at', '>=', where.created_after);

    if (orderBy) query = query.orderBy(orderBy.column, orderBy.order);

    return query;
  }

  public async insert(
    data: InsertData<IAutoNashTracking>,
  ): Promise<IAutoNashTracking[]> {
    let db = getKnexInstance();
    const query = await db(this.table).insert(data).returning('auto_nash_id');
    return query;
  }
  async findOneAndUpdate(
    where: WhereQuery<IAutoNashTracking>,
    update: UpdateQuery<IAutoNashTracking>,
  ) {
    const db = getKnexInstance();
    await db(this.table).where(where).update(update);
  }

  async count(
    params: KnexFindParams<IAutoNashTracking, TSelectAutoNashTracking>,
  ): Promise<number> {
    const { where, whereNot } = params || {};
    const db = getKnexInstance();

    const query = db(this.table);

    if (where) query.where(where);
    if (whereNot) query.whereNot(whereNot);

    // Always alias the count to a known key
    const result = await query.count<{ total: string }>({ total: '*' });

    // PostgreSQL returns string count
    const total = Number(result?.[0]?.total || 0);

    return total;
  }

  async findAll(
    params: KnexFindParams<IAutoNashTracking, TSelectAutoNashTracking>,
  ): Promise<IAutoNashTracking[]> {
    const db = getKnexInstance();
    let query = db.table(this.table);

    if (params.where) {
      query.where(params.where);
    }

    if (params.select) {
      query.select(...params.select);
    } else {
      query.select('*');
    }

    if (params.order) {
      params.order.forEach((orderItem) => {
        if (typeof orderItem === 'string') {
          query.orderBy(orderItem);
        } else if (
          typeof orderItem === 'object' &&
          orderItem !== null &&
          'column' in orderItem
        ) {
          query.orderBy(orderItem.column as string, orderItem.order || 'asc');
        }
      });
    }

    if (params.whereIn) {
      params.whereIn.forEach((whereIn) => {
        query.whereIn(whereIn.column as string, whereIn.value);
      });
    }

    if (params.whereRaw) {
      params.whereRaw.forEach((whereRaw) => {
        query.whereRaw(whereRaw.rawQuery, whereRaw.values);
      });
    }

    if (params.whereNotNull) {
      params.whereNotNull.forEach((column) => {
        query.whereNotNull(column as string);
      });
    }

    if (params.whereNot) {
      query.whereNot(params.whereNot);
    }
    if (params.paginate) {
      query.limit(params.paginate.perPage).offset(params.paginate.page);
    }

    return await query;
  }

  async findRecords(
    where: WhereQuery<IAutoNashTracking>,
    select: SelectFields<TSelectAutoNashTracking> = ['*'],
    orderBy?: SortCriteria<IAutoNashTracking>,
  ): Promise<IAutoNashTracking[]> {
    let db = getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query;
  }
}

export const autoNashTrackingKnexModel = new AutoNashTrackingKnexModel();
