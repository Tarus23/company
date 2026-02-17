import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
export async function getNotMatchedCustomerNameMatches({
  limit,
  offset,
}: {
  limit?: number;
  offset?: number;
}) {
  try {
    const results = await prisma.customerNameMatch.findMany({
      where: {
        status: 'NOT_MATCHED',
        type: {
          in: ['digitap-pan', 'digitap-pan-account'],
        },
      },
      skip: offset,
      take: limit,
      orderBy: {
        created_at: 'desc',
      },
    });
    const total = await prisma.customerNameMatch.count({
      where: {
        status: 'NOT_MATCHED',
        type: {
          in: ['digitap-pan', 'digitap-pan-account'],
        },
      },
    });
    const data = {
      results,
      total,
    };
    return data;
  } catch (error) {
    console.error('Error fetching NOT_MATCHED customer name matches:', error);
    throw new Error('Failed to fetch data');
  }
}
