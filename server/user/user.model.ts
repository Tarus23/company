import { lead_status, roles, user_status } from '@prisma/client';
import { prisma } from '../../prisma-client';
import { v4 as uuid } from 'uuid';
import { novuNotification } from '../novu/novu.model';
import { userReporteeModel } from '../user-reportee/user-reportee.model';

type updatedUserDataType = {
  user_id: string;
  name: string;
  email: string;
  mobile: string;
  branch: string;
  role: roles;
  status: user_status;
  allowed_mac: string;
};

//create user
const addUser = async ({
  name,
  email,
  mobile,
  branch,
  role,
  status,
  allowed_mac,
  created_by,
  clientId,
}: {
  name: string;
  email: string;
  mobile: string;
  branch: string;
  role: roles;
  status: user_status;
  allowed_mac: string;
  created_by: string;
  clientId: string;
}) => {
  const createdUser = await prisma.users.create({
    data: {
      user_id: uuid(),
      name,
      email,
      mobile,
      branch,
      role,
      status,
      allowed_mac,
      created_by,
      created_at: new Date(),
      updated_at: new Date(),
      client_ids: [clientId],
    },
  });
  //assign credit manager  to telecaller
  if (role === 'Tele_Caller') {
    await prisma.userassigned.create({
      data: {
        user_assigned_id: createdUser.user_id,
        role,
        task_assigned: false,
        client_id: clientId,
      },
    });
  } else if (role === 'Loan_Officer') {
    await prisma.userassigned.create({
      data: {
        user_assigned_id: createdUser.user_id,
        role,
        task_assigned: false,
        client_id: clientId,
      },
    });
  }
  return {
    response: 'user created',
    email,
    mobile,
    name,
    userId: createdUser.user_id,
  };
};

//get all users
const getAllUsers = async ({
  limit,
  offset,
  searchparam,
  clientId,
}: {
  limit: number;
  offset: number;
  searchparam?: string;
  clientId: string;
}) => {
  const users = await prisma.users.findMany({
    take: limit,
    skip: offset,
    where: {
      OR: [
        {
          name: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          email: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          mobile: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          branch: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
      ],
      client_ids: {
        has: clientId,
      },
    },
    orderBy: {
      updated_at: 'desc',
    },
  });
  return users;
};

const getAllUsersCount = async ({
  searchparam,
  clientId,
}: {
  searchparam?: string;
  clientId: string;
}) => {
  const usersCount = await prisma.users.count({
    where: {
      OR: [
        {
          name: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          email: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          mobile: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
        {
          branch: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
      ],
      client_ids: {
        has: clientId,
      },
    },
  });
  return usersCount;
};

//get user by userId
const getUser = async ({
  userId,
  clientId,
}: {
  userId: string;
  clientId: string;
}) => {
  const user = await prisma.users.findFirst({
    where: {
      user_id: userId,
      client_ids: {
        has: clientId,
      },
    },
  });
  return user;
};

const getUserWithoutClientId = async ({ userId }: { userId: string }) => {
  const user = await prisma.users.findFirst({
    where: {
      user_id: userId,
    },
  });
  return user;
};

//update user
const updateUser = async ({
  updatedUserData,
  clientId,
}: {
  updatedUserData: updatedUserDataType;
  clientId: string;
}) => {
  await prisma.users.update({
    where: {
      user_id: updatedUserData.user_id,
    },
    data: {
      ...updatedUserData,
      updated_at: new Date(),
    },
  });
  // await novuNotification.updateSubscriber({
  //   email: updatedUserData.email,
  //   phone: updatedUserData.mobile,
  //   subscriberId: updatedUserData.user_id,
  //   clientId,
  // });
  return { message: 'user updated' };
};

//get user by user role
const getUsersByRole = async ({
  userRole,
  branch,
  userId,
  clientId,
}: {
  userRole: roles;
  branch?: string;
  userId: string;
  clientId: string;
}) => {
  const userReportees = await userReporteeModel.getUserReportees({
    userId,
    clientId,
  });
  const usersByRole = await prisma.users.findMany({
    where: {
      role: userRole,
      branch,
      status: 'Active',
      user_id: {
        in: userReportees.map((reportee: any) => reportee.user_reportee_id),
      },
      client_ids: {
        has: clientId,
      },
    },
    orderBy: {
      updated_at: 'desc',
    },
  });
  return usersByRole;
};

const getAllUsersByRole = async ({
  userRole,
  branch,
  clientId,
}: {
  userRole: roles;
  branch?: string;
  clientId: string;
}) => {
  const usersByRole = await prisma.users.findMany({
    where: {
      role: userRole,
      branch,
      status: 'Active',
      client_ids: {
        has: clientId,
      },
    },
    orderBy: {
      updated_at: 'desc',
    },
  });
  return usersByRole;
};

const getAllUsersByRoleWithLimit = async ({
  limit,
  offset,
  searchparam,
  userRole,
  branch,
  clientId,
  select,
}: {
  limit: number;
  offset: number;
  searchparam?: string;
  userRole: roles;
  branch?: string;
  clientId: string;
  select?: Record<string, boolean>;
}) => {
  const usersByRole = await prisma.users.findMany({
    take: limit,
    skip: offset,
    where: {
      role: userRole,
      branch,
      status: 'Active',
      client_ids: {
        has: clientId,
      },
      OR: [
        {
          name: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
      ],
    },
    ...(select ? { select } : {}),
    orderBy: {
      updated_at: 'desc',
    },
  });
  return usersByRole;
};

const getAllUsersCountByRole = async ({
  searchparam,
  userRole,
  branch,
  clientId,
}: {
  searchparam?: string;
  userRole: roles;
  branch?: string;
  clientId: string;
}) => {
  const count = await prisma.users.count({
    where: {
      OR: [
        {
          name: {
            contains: searchparam,
            mode: 'insensitive',
          },
        },
      ],
      role: userRole,
      branch,
      status: 'Active',
      client_ids: {
        has: clientId,
      },
    },
  });

  return count;
};

const getUsersByIds = async ({
  userIds,
  clientId,
}: {
  userIds: string[];
  clientId: string;
}) => {
  const users = await prisma.users.findMany({
    where: {
      user_id: { in: userIds },
      client_ids: {
        has: clientId,
      },
    },
  });
  return users;
};

// Round-robin user picker (fair, no DB state, no memory state)
async function getRoundRobinUser(
  role: string,
  branch: string,
  clientId: string,
) {
  const users = await getAllUsersByRole({
    userRole: role as roles,
    branch,
    clientId,
  });

  if (!users || users.length === 0) return null;
  if (users.length === 1) return users[0].user_id;

  const userIds = users.map((u) => u.user_id);

  let countMap: Map<string, number>;

  if (role === 'Tele_Caller') {
    const leadCounts = await prisma.leads.groupBy({
      by: ['user_id'],
      _count: { user_id: true },
      where: {
        user_id: { in: userIds },
        status: lead_status.Documents_Received,
      },
    });

    countMap = new Map<string, number>(
      leadCounts.map((c) => [c.user_id ?? '', c._count.user_id]),
    );
  } else if (role === 'Loan_Officer') {
    const leadCounts = await prisma.leads.groupBy({
      by: ['credit_manager_id'],
      _count: { credit_manager_id: true },
      where: {
        credit_manager_id: { in: userIds },
        status: lead_status.Documents_Received,
      },
    });

    countMap = new Map<string, number>(
      leadCounts.map((c) => [
        c.credit_manager_id ?? '',
        c._count.credit_manager_id,
      ]),
    );
  } else {
    const leadCounts = await prisma.leads.groupBy({
      by: ['user_id'],
      _count: { user_id: true },
      where: {
        user_id: { in: userIds },
        status: lead_status.Documents_Received,
      },
    });

    countMap = new Map<string, number>(
      leadCounts.map((c) => [c.user_id ?? '', c._count.user_id]),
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

export const userModel = {
  addUser,
  getAllUsers,
  getAllUsersCount,
  getUser,
  getUserWithoutClientId,
  updateUser,
  getUsersByRole,
  getAllUsersByRole,
  getAllUsersByRoleWithLimit,
  getAllUsersCountByRole,
  getUsersByIds,
  getRoundRobinUser,
};
