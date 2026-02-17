import {
  IRepayReminderLogs,
  TSelectRepayReminderLogs,
} from "./repay-reminder.interface";
import {
  InsertData,
  KnexFindParams,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from "../types/model.types";
import { getKnexInstance } from "../../knexUtils";

export default class RepayReminderLogsKnexModel {
  private table = "repay_reminder_logs";

  async insert(data: InsertData<IRepayReminderLogs>): Promise<string[]> {
    const db = getKnexInstance();
    return await db(this.table).insert(data).returning("id");
  }

  async findRepayReminderLogs(
    params: KnexFindParams<IRepayReminderLogs, TSelectRepayReminderLogs>
  ): Promise<IRepayReminderLogs[]> {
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

  async count(
    where?: WhereQuery<IRepayReminderLogs>,
    whereNot?: WhereQuery<IRepayReminderLogs>
  ): Promise<number> {
    const db = getKnexInstance();

    const query = db(this.table);

    if (where) query.where(where);
    if (whereNot) query.whereNot(whereNot);

    const data = await query.count<{ count: string }[]>({ count: "*" });

    const countValue = data[0]?.count;

    return Number(countValue) || 0;
  }

}

export const repayReminderKnexModel = new RepayReminderLogsKnexModel();
