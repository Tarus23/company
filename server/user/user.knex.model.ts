
import {
  InsertData,
  SelectFields,
  SortCriteria,
  UpdateQuery,
  WhereQuery,
} from "../types/model.types";
import { logger } from "../../logger";
import { getKnexInstance } from "../../knexUtils";
import { Roles, LeadStatus } from "../leads/leads.enums";



export interface IUser {
  user_id: string;
  name: string;
  email: string;
  mobile: string;
  branch: string;
  role: string;
  status: string;
  created_by: string;
  allowed_mac?: string | null;
  otp?: number | null;
  otp_timestamp?: string | null;
  created_at: Date;
  updated_at: Date;
  client_ids?: string[] | null;
}

export type TSelectUser = keyof IUser;




export default class UserKnexModel {
  private table = "users";

  async insert(data: InsertData<IUser>): Promise<string[]> {
    let db = getKnexInstance();
    return await db(this.table).insert(data);
  }

  public async findOneAndUpdate(
    where: WhereQuery<IUser>,
    update: Partial<IUser>
  ): Promise<void | null> {
    try {
      let db = getKnexInstance();
      await db(this.table)
        .where(where)
        .update({ ...update, updated_at: new Date() });
    } catch (error) {
      logger.error("Error Inside users.ts findOneAndUpdate function", error);
    }
  }

  public async findAndUpdate(
    where: WhereQuery<IUser>,
    update: UpdateQuery<IUser>
  ): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table)
      .where(where)
      .update({ ...update, updated_at: new Date() });
  }

  async findOneUser(
    where: WhereQuery<IUser>,
    select: SelectFields<TSelectUser> = ["*"],
    order?: SortCriteria<IUser>
  ) {
    const db = getKnexInstance();
    let query = db
      .table(this.table)
      .where(where)
      .select(...select);

    if (order) {
     query.orderBy(order as any);
    }

    return await query.first();
  }

  async findUsers(
    where?: WhereQuery<IUser>,
    select: SelectFields<TSelectUser> = ["*"],
    order?: SortCriteria<IUser>,
    limit?: number,
    offset?: number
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

  async count(where?: WhereQuery<IUser>, whereNot?: WhereQuery<IUser>) {
    let db = getKnexInstance();

    const count = db(this.table);

    if (where) count.where(where);
    if (whereNot) count.whereNot(whereNot);

    const data = await count.count();

    return data[0]["count(*)"] as number;
  }

  async updateById(user_id: string, update: Partial<IUser>): Promise<number> {
    let db = getKnexInstance();

    return await db(this.table)
      .where({ user_id })
      .update({ ...update, updated_at: new Date() });
  }

  async findById(user_id: string, select: SelectFields<TSelectUser> = ["*"]) {
    const db = getKnexInstance();

    return await db(this.table)
      .where({ user_id })
      .select(...select)
      .first();
  }

  async findByEmail(
    email: WhereQuery<IUser>,
    select: SelectFields<TSelectUser> = ["*"]
  ) {
    const db = getKnexInstance();

    return await db(this.table)
      .where({ email })
      .select(...select)
      .first();
  }

  async findByMobile(
    mobile: string,
    select: SelectFields<TSelectUser> = ["*"]
  ) {
    const db = getKnexInstance();

    return await db(this.table)
      .where({ mobile })
      .select(...select)
      .first();
  }

  async findByRole(
    role: string,
    select: SelectFields<TSelectUser> = ["*"],
    order?: SortCriteria<IUser>
  ) {
    const db = getKnexInstance();
    let query = db(this.table)
      .where({ role })
      .select(...select);

    if (order) {
       query.orderBy(order as any);
    }

    return await query;
  }

  async findByStatus(
    status: string,
    select: SelectFields<TSelectUser> = ["*"],
    order?: SortCriteria<IUser>
  ) {
    const db = getKnexInstance();
    let query = db(this.table)
      .where({ status })
      .select(...select);

    if (order) {
        query.orderBy(order as any);
    }

    return await query;
  }

  async findByBranch(
    branch: string,
    select: SelectFields<TSelectUser> = ["*"],
    order?: SortCriteria<IUser>
  ) {
    const db = getKnexInstance();
    let query = db(this.table)
      .where({ branch })
      .select(...select);

    if (order) {
         query.orderBy(order as any);
    }

    return await query;
  }

  async getAllUsersByRole({
    userRole,
    branch,
    clientId,
  }: {
    userRole: Roles;
    branch: string;
    clientId: string;
  }): Promise<IUser[]> {
    const db = getKnexInstance();

    return await db(this.table)
      .where({
        role: userRole,
        branch: branch,
        status: "Active",
      })
      .whereRaw("? = ANY(client_ids)", [clientId])
      .select("user_id", "role", "branch", "client_ids");
  }

  async getRoundRobinUser(
    role: string,
    branch: string,
    clientId: string
  ): Promise<string | null> {
    const users = await this.getAllUsersByRole({
      userRole: role as Roles,
      branch,
      clientId,
    });

    if (!users || users.length === 0) return null;
    if (users.length === 1) return users[0].user_id;

    const userIds = users.map((u) => u.user_id);

    let countMap: Map<string, number>;

    const db = getKnexInstance();

    if (role === "Tele_Caller") {
      const leadCounts = await db("leads")
        .select("user_id")
        .count("user_id as count")
        .whereIn("user_id", userIds)
        .where("status", LeadStatus.DOCUMENTS_RECEIVED)
        .groupBy("user_id");

      countMap = new Map<string, number>(
        leadCounts.map((c: any) => [c.user_id ?? "", parseInt(c.count)])
      );
    } else if (role === "Loan_Officer") {
      const leadCounts = await db("leads")
        .select("credit_manager_id")
        .count("credit_manager_id as count")
        .whereIn("credit_manager_id", userIds)
        .where("status", LeadStatus.DOCUMENTS_RECEIVED)
        .groupBy("credit_manager_id");

      countMap = new Map<string, number>(
        leadCounts.map((c: any) => [
          c.credit_manager_id ?? "",
          parseInt(c.count),
        ])
      );
    } else {
      const leadCounts = await db("leads")
        .select("user_id")
        .count("user_id as count")
        .whereIn("user_id", userIds)
        .where("status", LeadStatus.DOCUMENTS_RECEIVED)
        .groupBy("user_id");

      countMap = new Map<string, number>(
        leadCounts.map((c: any) => [c.user_id ?? "", parseInt(c.count)])
      );
    }

    const chosen = users.reduce((best, u) => {
      const bestCount = countMap.get(best.user_id) ?? 0;
      const currCount = countMap.get(u.user_id) ?? 0;

      if (currCount < bestCount) return u;
      if (currCount === bestCount && u.user_id < best.user_id) return u;
      return best;
    }, users[0]);

    return chosen.user_id;
  }
}

export const userKnexModel = new UserKnexModel();
