import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Retrieve the DATABASE_URL from environment variables
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set.');
}

// Initialize Prisma Client
export const prisma = new PrismaClient({
  // Disabled logging to prevent memory issues in production
  //log: process.env.ENVIRONMENT === 'development' ? ['error'] : [],
  // log: ['query','info', 'warn', 'error'],
  log: ['info', 'warn', 'error'],
});

// Set the database connection time zone to Indian Standard Time (IST)
async function setTimezone() {
  try {
    // Check if the Prisma Client is connected, then set the timezone to IST
    await prisma.$queryRaw`SET TIME ZONE 'Asia/Kolkata';`; // Set timezone to IST (Indian Standard Time)
  } catch (e) {
    console.error('Error setting time zone:', e);
  }
}

// Retrieve the maximum number of connections allowed (optional step)
async function maximumConnections() {
  try {
    const result = await prisma.$queryRaw`SHOW max_connections;`;
    console.log('Max Connections:', result);
  } catch (e) {
    console.error('Error fetching max_connections:', e);
  }
}

// Call the functions to set timezone and show max connections
async function run() {
  await setTimezone(); // Set IST as the time zone
  await maximumConnections(); // Optional: Fetch and show max connections
}

run();

