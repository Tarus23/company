import { IS3Upload, TSelectS3Upload } from './s3Upload.interface';
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from '../types/model.types';
import { getKnexInstance } from '../../knexUtils';

export default class S3UploadKnexModel {
  private table = 's3_uploads';

  async find(
    where: WhereQuery<IS3Upload>,
    select: SelectFields<TSelectS3Upload> = ['*'],
    orderBy?: SortCriteria<IS3Upload>,
  ): Promise<IS3Upload> {
    let db = getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query.first();
  }


    async findMany(
    where: WhereQuery<IS3Upload>,
    select: SelectFields<TSelectS3Upload> = ['*'],
    orderBy?: SortCriteria<IS3Upload>,
  ): Promise<IS3Upload[]> {
    let db = getKnexInstance();

    const query = db(this.table)
      .where(where)
      .select(...select);

    if (orderBy) query.orderBy(orderBy as any);

    return await query;
  }

  public async insert(data: InsertData<IS3Upload>): Promise<number[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }
  async findOneAndUpdate(
    where: WhereQuery<IS3Upload>,
    update: UpdateQuery<IS3Upload>,
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table).where(where).update(update);
  }

  async count(
    params: KnexFindParams<IS3Upload, TSelectS3Upload>
  ): Promise<number> {
    const { where, whereNot } = params || {};
    const db = getKnexInstance();
  
    const query = db(this.table);
  
    if (where) query.where(where);
    if (whereNot) query.whereNot(whereNot);
  
    // Always alias the count to a known key
    const result = await query.count<{ total: string }>({ total: "*" });
  
    // PostgreSQL returns string count
    const total = Number(result?.[0]?.total || 0);
  
    return total;
  }

  async findAll(
    params: KnexFindParams<IS3Upload, TSelectS3Upload>
  ): Promise<IS3Upload[]> {
    const db = getKnexInstance();
    let query = db.table(this.table);

    if (params.where) {
      query.where(params.where);
    }

    if (params.select) {
      query.select(...params.select);
    } else {
      query.select("*");
    }

    if (params.order) {
      params.order.forEach((orderItem) => {
        if (typeof orderItem === "string") {
          query.orderBy(orderItem);
        } else if (
          typeof orderItem === "object" &&
          orderItem !== null &&
          "column" in orderItem
        ) {
          query.orderBy(orderItem.column as string, orderItem.order || "asc");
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
      query.limit(params.paginate.perPage).offset(params.paginate.page)
    }

    return await query;
  }

}

export const s3UploadKnexModel = new S3UploadKnexModel();
