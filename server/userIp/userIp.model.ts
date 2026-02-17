import { prisma } from '../../prisma-client';

const listActiveIPs = async ({ ip }: { ip: string }) => {
  const response = await prisma.user_ip_whitelist.findFirst({
    where: {
      ip: ip,
      status: 'ACTIVE',
    },
    orderBy: {
      created_at: 'desc',
    },
  });

  return response;
};

const deleteIP = async ({ ip }: { ip: string }) => {
  const response = await prisma.user_ip_whitelist.deleteMany({
    where: {
      ip,
    },
  });

  return response;
};

const addIP = async ({
  ip,
  status = 'INACTIVE',
}: {
  ip: string;
  status?: 'ACTIVE' | 'INACTIVE';
}) => {
  const response = await prisma.user_ip_whitelist.create({
    data: {
      ip,
      status,
    },
  });

  return response;
};
const listActiveIPsPaginated = async ({
  limit,
  offset,
}: {
  limit: number;
  offset: number;
}) => {
  const response = await prisma.user_ip_whitelist.findMany({
    where: {
      status: 'ACTIVE',
    },
    orderBy: {
      created_at: 'desc',
    },
    skip: offset,
    take: limit,
  });

  return response;
};

export const ipWhitelistModel = {
  listActiveIPs,
  deleteIP,
  addIP,
  listActiveIPsPaginated,
};
