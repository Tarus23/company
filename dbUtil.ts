// dbUtils.ts
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
// Load environment variables from .env file
dotenv.config();
// Retrieve the DATABASE_URL from environment variables
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set.');
}

const prisma = new PrismaClient();

export async function checkDatabaseConnection() {
  try {
    // Set the datasource URL for Prisma
    prisma
      .$connect()
      .then(() => {
        console.log('Database connection successful!');
        return true;
      })
      .catch((error) => {
        console.error('Database connection failed:', error.message);
        return false;
      });
  } catch (error) {
    console.error('Unexpected error:', error);
    return false;
  } finally {
    await prisma.$disconnect();
  }
}
