import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

export async function createMandate({ mandateData }: any) {
  const mandate = await prisma.mandate.create({
    data: mandateData,
  });
  return mandate;
}

export async function getMandateByCustomerId({ customer_id }: any) {
  if (!customer_id) {
    console.warn('getMandateByCustomerId called with an empty customer_id.');
    return null; // Return null or handle it based on your use case
  }
  const latestMandate = await prisma.mandate.findMany({
    where: {
      customer_id: customer_id,
    },
  });
  return latestMandate;
}

export async function getActiveMandateByCustomerId({ customer_id }: any) {
  const existingMandate = await prisma.mandate.findFirst({
    where: {
      customer_id: customer_id,
    },
  });
  return existingMandate;
}

export async function updateMandateStatus({
  customer_id,
  status,
  token_id,
  invoice_number,
}: any) {
  if (!customer_id || !status) {
    console.error('Invalid input: customer_id and status are required');
    return;
  }

  try {
    // Update the mandate model in the database
    const result = await prisma.mandate.updateMany({
      where: { mandate_customer_id: customer_id },
      data: {
        status: status,
        updated_at: new Date(),
        token_id,
        invoice_number,
      },
    });

    if (result.count === 0) {
      console.warn('No matching mandate record found to update');
    } else {
      // console.log('Mandate status updated successfully');
    }
  } catch (error) {
    console.error('Error updating mandate status:', error);
    throw new Error('Failed to update mandate status');
  }
}

export async function getBankByCustomerId({ customer_id }: any) {
  const response = await prisma.banks.findFirst({
    where: {
      bank_id: customer_id,
    },
  });
  return response;
}

export const getCustomerBankDataByCustomerId = async ({
  customerId,
}: {
  customerId: any;
}) => {
  const response = await prisma.banks.findFirst({
    where: {
      bank_id: customerId,
    },
    orderBy: {
      created_at: 'desc',
    },
  });
  return response;
};

export const updateCustomerBankDataByCustomerId = async ({
  customerId,
  accountNumber,
  ifscCode,
}: {
  customerId: string;
  accountNumber: string;
  ifscCode: string;
}) => {
  const response = await prisma.banks.update({
    where: {
      bank_id: customerId,
    },
    data: {
      bank: accountNumber,
      ifsc: ifscCode,
    },
  });
  return response;
};

export const captureMandateByCustomerId = async ({
  mandateCustomerId,
}: {
  mandateCustomerId: string;
}) => {
  const response = await prisma.mandate.updateMany({
    where: {
      mandate_customer_id: mandateCustomerId,
    },
    data: {
      status: 'captured',
      remarks: 'captured by admin',
      updated_at: new Date(),
    },
  });
  return response;
};
