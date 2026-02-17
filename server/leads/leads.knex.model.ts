import { ILead, TSelectLead } from './leads.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class LeadsKnexModel {
  private table = 'leads';

  async find(
    where: WhereQuery<ILead>,
    trx?: any,
    select: SelectFields<TSelectLead> = ['*'],
    orderBy?: SortCriteria<ILead>,
  ): Promise<ILead> {
    let db = trx || getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }

  public async insert(data: InsertData<ILead>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<ILead>,
    update: UpdateQuery<ILead>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(params: KnexFindParams<ILead, TSelectLead>): Promise<number> {
    const { where, whereNot } = params;
    let db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]['count(*)'] as number;
  }

  
}

export const leadsKnexModel = new LeadsKnexModel();
