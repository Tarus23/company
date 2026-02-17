import {
  IApproval,
  TSelectApproval,
  ApprovalStatus,
} from "./approval.interface";
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from "../types/model.types";
import { logger } from "../../logger";
import { getKnexInstance } from "../../knexUtils";

export default class ApprovalKnexModel {
  private table = "approval";

  async insert(data: InsertData<IApproval>): Promise<string[]> {
    const db = getKnexInstance();
    return await db(this.table).insert(data).returning("approval_id");
  }

  async findOneApproval(
    where: WhereQuery<IApproval>,
    trx?: any,
    select: SelectFields<TSelectApproval> = ["*"],
    order?: SortCriteria<IApproval>

  ): Promise<IApproval | null> {
    const db = trx || getKnexInstance();
    let query = db
      .table(this.table)
      .where(where)
      .select(...select);

    if (order) {
      order.forEach((orderItem) => {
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

    return await query.first();
  }

  async findApprovals(
    params: KnexFindParams<IApproval, TSelectApproval>
  ): Promise<IApproval[]> {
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
      const { page, perPage } = params.paginate;
      const offset = (page - 1) * perPage;
      query.limit(perPage).offset(offset);
    }

    return await query;
  }

  async findAndUpdate(
    where: WhereQuery<IApproval>,
    update: UpdateQuery<IApproval>
  ): Promise<number> {
    const db = getKnexInstance();

    // Add updated_at timestamp
    const updateData = {
      ...update,
      updated_at: new Date(),
    };

    return await db(this.table).where(where).update(updateData);
  }

  async findOneAndUpdate(
    where: WhereQuery<IApproval>,
    update: UpdateQuery<IApproval>
  ): Promise<IApproval | null> {
    try {
      const db = getKnexInstance();

      // Add updated_at timestamp
      const updateData = {
        ...update,
        updated_at: new Date(),
      };

      const result = await db(this.table)
        .where(where)
        .update(updateData)
        .returning("*");

      return result[0] || null;
    } catch (error) {
      logger.error("Error Inside approval.ts findOneAndUpdate function", error);
      return null;
    }
  }

  async count(
    where?: WhereQuery<IApproval>,
    whereNot?: WhereQuery<IApproval>
  ): Promise<number> {
    const db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]["count(*)"] as number;
  }

  async findApprovalsByCustomerId(
    customer_id: string,
    select: SelectFields<TSelectApproval> = ["*"],
    order?: SortCriteria<keyof IApproval> 
  ): Promise<IApproval[]> {
    return await this.findApprovals({
      where: { customer_id },
      select,
      order,
    });
  }

  async findApprovalsByLeadId(
    lead_id: string,
    select: SelectFields<TSelectApproval> = ["*"],
      order?: SortCriteria<keyof IApproval> 
  ): Promise<IApproval[]> {
    return await this.findApprovals({
      where: { lead_id },
      select,
      order,
    });
  }

}

export const approvalKnexModel = new ApprovalKnexModel();
