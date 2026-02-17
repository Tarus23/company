import { ICustomer, TSelectCustomer } from './customer.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class CustomerKnexModel {
  private table = 'customers';

  async find(
    where: WhereQuery<ICustomer>,
    select: SelectFields<TSelectCustomer> = ['*'],
    orderBy?: SortCriteria<ICustomer>,
  ): Promise<ICustomer> {
    let db = getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  public async insert(data: InsertData<ICustomer>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<ICustomer>,
    update: UpdateQuery<ICustomer>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(
    params: KnexFindParams<ICustomer, TSelectCustomer>,
  ): Promise<number> {
    const { where, whereNot } = params;
    let db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]['count(*)'] as number;
  }
}

export const customerKnexModel = new CustomerKnexModel();
