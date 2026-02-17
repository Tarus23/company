import { prisma } from '../../prisma-client';

const getBankByIFSC = async ({ ifsc }: { ifsc: string }) => {
  const response = await prisma.banks.findFirst({
    where: {
      ifsc,
    },
    select: {
      bank: true,
      ifsc: true,
      branch: true,
      address: true,
      contact: true,
      city: true,
      district: true,
      state: true,
    },
  });

  return response;
};

const upsertBankData = async ({
  customerId,
  bank,
  ifsc,
  branch,
  contact,
  address,
}: {
  customerId: string;
  bank: string;
  ifsc: string;
  branch: string;
  contact: string;
  address: string;
}) => {
  let response = await prisma.banks.upsert({
    where: {
      bank_id: customerId,
    },
    update: {
      bank,
      ifsc,
      branch,
      address,
      contact,
      city: '',
      district: '',
      state: '',
      status: true,
    },
    create: {
      bank_id: customerId,
      bank,
      ifsc,
      branch,
      address,
      contact,
      city: '',
      district: '',
      state: '',
      status: true,
    },
  });

  return response;
};

const getBankByBankId = async ({ bank_id }: { bank_id: string }) => {
  const response = await prisma.banks.findFirst({
    where: {
      bank_id,
    },
    select: {
      bank: true,
      ifsc: true,
      branch: true,
      address: true,
      contact: true,
      city: true,
      district: true,
      state: true,
    },
  });

  return response;
};

const getBankByAccount = async ({
  bank_id,
  bank,
}: {
  bank_id: string;
  bank: string;
}) => {
  const response = await prisma.banks.findFirst({
    where: {
      bank_id,
      bank,
    },
    select: {
      bank: true,
      ifsc: true,
      branch: true,
      address: true,
      contact: true,
      city: true,
      district: true,
      state: true,
    },
  });

  return response;
};

const findAndUpdateBankData = async ({
  customerId,
  ifsc,
}: {
  customerId: string;
  ifsc: string;
}) => {
  const response = await prisma.banks.updateMany({
    where: {
      bank_id: customerId,
    },
    data: {
      ifsc: ifsc,
    },
  });

  return response;
};

export const bankModel = {
  getBankByIFSC,
  upsertBankData,
  getBankByBankId,
  getBankByAccount,
  findAndUpdateBankData,
};
