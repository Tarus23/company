import {
  InsertData,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { logger } from '../../logger';
import { getKnexInstance } from '../../knexUtils';
import {ILoan , TSelectLoan , ILoanCreatePayload , ILoanUpdatePayload} from "./loan.interface";



export default class LoanKnexModel {
  private table = 'loan';

  async insert(data: InsertData<ILoanCreatePayload>): Promise<string[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }

  public async findOneAndUpdate(
    where: WhereQuery<ILoan>,
    update: Partial<ILoanUpdatePayload>,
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

  async findOne(
    where: WhereQuery<ILoan>,
    trx?: any,
    select: SelectFields<TSelectLoan> = ['*'],
    order?: SortCriteria<ILoan>,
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
    where?: WhereQuery<ILoan>,
    select: SelectFields<TSelectLoan> = ['*'],
    order?: SortCriteria<ILoan>,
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

export const loanKnexModel = new LoanKnexModel();
