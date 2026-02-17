import { PrismaClient } from '@prisma/client';
import { getISTDate } from '../../utils';

const prisma = new PrismaClient();

export interface CustomerNameMatchData {
  customer_id: string;
  lead_id: string;
  type: string;
  first_name: string;
  second_name: string;
  percentage: number;
  status: string;
  approved_by?: string;
  approved_at?: Date;
  remarks?: string;
}

/**
 * Create a new customer name match record
 */
export async function createCustomerNameMatch(data: CustomerNameMatchData) {
  try {
    const nameMatchRecord = await prisma.customerNameMatch.create({
      data: {
        customer_id: data.customer_id,
        lead_id: data.lead_id,
        type: data.type,
        first_name: data.first_name,
        second_name: data.second_name,
        percentage: data.percentage,
        status: data.status,
        approved_by: data.approved_by,
        approved_at: data.approved_at,
        remarks: data.remarks,
      },
    });

    // console.log('Customer name match record created:', nameMatchRecord.id);
    return nameMatchRecord;
  } catch (error) {
    console.error('Error creating customer name match record:', error);
    throw new Error('Failed to create customer name match record');
  }
}

/**
 * Get customer name match records by customer ID
 */
export async function getCustomerNameMatchByCustomerId(customer_id: string) {
  try {
    const records = await prisma.customerNameMatch.findMany({
      where: {
        customer_id: customer_id,
        // status: 'NOT_MATCHED',
        type: {
          in: ['digitap-pan', 'digitap-pan-account'],
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return records;
  } catch (error) {
    console.error('Error fetching customer name match records:', error);
    throw new Error('Failed to fetch customer name match records');
  }
}

export async function getCustomerNameMatchByCustomerIdd(customer_id: string) {
  try {
    const records = await prisma.customerNameMatch.findMany({
      where: {
        customer_id: customer_id,
        status: 'NOT_MATCHED',
        type: {
          in: ['digitap-pan', 'digitap-pan-account'],
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return records;
  } catch (error) {
    console.error('Error fetching customer name match records:', error);
    throw new Error('Failed to fetch customer name match records');
  }
}

/**
 * Get customer name match records by lead ID
 */
export async function getCustomerNameMatchByLeadId(lead_id: string) {
  try {
    const records = await prisma.customerNameMatch.findMany({
      where: {
        lead_id: lead_id,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return records;
  } catch (error) {
    console.error(
      'Error fetching customer name match records by lead ID:',
      error,
    );
    throw new Error('Failed to fetch customer name match records');
  }
}

/**
 * Update customer name match record status
 */
export async function updateCustomerNameMatchStatus({
  id,
  status,
  approved_by,
  approved_at,
  remarks,
}: {
  id: string;
  status: string;
  approved_by?: string;
  approved_at?: Date;
  remarks?: string;
}) {
  try {
    const updatedRecord = await prisma.customerNameMatch.update({
      where: { id: id },
      data: {
        status,
        approved_by,
        approved_at,
        remarks,
        updated_at: getISTDate(),
      },
    });

    //console.log('Customer name match record updated:', updatedRecord.id);
    return updatedRecord;
  } catch (error) {
    console.error('Error updating customer name match record:', error);
    throw new Error('Failed to update customer name match record');
  }
}
