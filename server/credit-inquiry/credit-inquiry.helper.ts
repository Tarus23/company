import axios, { AxiosError } from 'axios';
import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb } from 'pdf-lib';
import { promisify } from 'util';
import pdf from 'html-pdf-node';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { sendCustomEmail } from '../email/send-email';
// TypeScript types
export type EmailType = {
  status: string;
  message: string;
};

// AWS S3 Configuration
const S3_BUCKET_ENDPOINT = '';
const S3_BUCKET_NAME = '';
const s3Client = new S3Client({
  region: 'BLR1',
  credentials: {
    accessKeyId: process.env.S3_BUCKET_ACCESS_KEY!,
    secretAccessKey: process.env.S3_BUCKET_SECRET_KEY!,
  },
  endpoint: S3_BUCKET_ENDPOINT,
  forcePathStyle: true,
  bucketEndpoint: false,
});

interface StateCodeMap {
  [key: string]: string;
}

const stateCodes: StateCodeMap = {
  'Andhra Pradesh': 'AP',
  'Arunachal Pradesh': 'AR',
  Assam: 'AS',
  Bihar: 'BR',
  Chhattisgarh: 'CG',
  Goa: 'GA',
  Gujarat: 'GJ',
  Haryana: 'HR',
  'Himachal Pradesh': 'HP',
  'Jammu and Kashmir': 'JK',
  Jharkhand: 'JH',
  Karnataka: 'KA',
  Kerala: 'KL',
  'Madhya Pradesh': 'MP',
  Maharashtra: 'MH',
  Manipur: 'MN',
  Meghalaya: 'ML',
  Mizoram: 'MZ',
  Nagaland: 'NL',
  Odisha: 'OR',
  Punjab: 'PB',
  Rajasthan: 'RJ',
  Sikkim: 'SK',
  'Tamil Nadu': 'TN',
  Tripura: 'TR',
  Telangana: 'TS',
  Uttarakhand: 'UK',
  'Uttar Pradesh': 'UP',
  'West Bengal': 'WB',
  'Andaman & Nicobar': 'AN',
  Chandigarh: 'CH',
  'Dadra and Nagar Haveli': 'DN',
  'Daman & Diu': 'DD',
  Delhi: 'DL',
  Lakshadweep: 'LD',
  Pondicherry: 'PY',
  'DADRA & NAGAR HAVELI AND DAMAN & DIU': 'DNHDD',
  Ladakh: 'LA',
};

/**
 * Retrieves the state code for a given state name.
 *
 * @param stateName - The name of the state.
 * @returns The state code or "State not found" if the state name is invalid.
 */
export function getStateCode(stateName: string): string {
  // Convert the input to lowercase for case-insensitive comparison
  const lowerCaseStateName = stateName.toLowerCase();
  const foundState = Object.keys(stateCodes).find(
    (key) => key.toLowerCase() === lowerCaseStateName,
  );
  return foundState ? stateCodes[foundState] : 'State not found';
}

export function generateUniqueInquiryRef() {
  // Step 1: Get current date and time
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0'); // Get day and pad with zero if needed
  const month = String(now.getMonth() + 1).padStart(2, '0'); // Get month (0-11) and pad
  const year = now.getFullYear();
  const hours = String(now.getHours()).padStart(2, '0'); // Get hours and pad
  const minutes = String(now.getMinutes()).padStart(2, '0'); // Get minutes and pad
  const seconds = String(now.getSeconds()).padStart(2, '0'); // Get seconds and pad

  // Format date/time as DDMMYYYYHHmmSS
  const formattedDate = `${day}${month}${year}${hours}${minutes}${seconds}`;

  // Step 2: Generate a 6-digit random number
  const randomNum = Math.floor(100000 + Math.random() * 900000); // Random number between 100000 and 999999

  // Step 3: Create the unique reference number
  const uniqueRef = `PT${formattedDate}${randomNum}`;

  return uniqueRef;
}

export function formatDate(inputDate: any) {
  // Create a Date object from the input string
  const date = new Date(inputDate);

  // Extract the day, month, and year
  const day = String(date.getUTCDate()).padStart(2, '0'); // Get day and pad with leading zero
  const month = String(date.getUTCMonth() + 1).padStart(2, '0'); // Get month (0-indexed) and pad
  const year = date.getUTCFullYear(); // Get full year

  // Return the formatted date
  return `${day}-${month}-${year}`;
}

export function getCurrentFormattedDate() {
  const now = new Date(); // Get the current date and time

  // Extract day, month, year, hours, and minutes
  const day = String(now.getUTCDate()).padStart(2, '0');
  const month = String(now.getUTCMonth() + 1).padStart(2, '0'); // Months are zero-indexed
  const year = now.getUTCFullYear();
  const hours = String(now.getUTCHours()).padStart(2, '0');
  const minutes = String(now.getUTCMinutes()).padStart(2, '0');

  // Format the date as dd-mm-yyyy hh:mm
  const formattedDate = `${day}-${month}-${year} ${hours}:${minutes}`;

  return formattedDate;
}

type AnyObject = { [key: string]: any };

export function convertToSnakeCase(obj: AnyObject): AnyObject {
  // If the input is not an object or is null, return the value as is
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }

  // If the input is an array, recursively convert each item in the array
  if (Array.isArray(obj)) {
    return obj.map(convertToSnakeCase);
  }

  // For an object, convert each key to snake_case and apply recursion for nested values
  return Object.keys(obj).reduce((acc: AnyObject, key: string) => {
    // Convert the key to snake_case
    const snakeKey = key
      .replace(/([A-Z])/g, '$1') // Convert camelCase/PascalCase to snake_case
      .replace(/-/g, '_') // Replace hyphens with underscores
      .toLowerCase(); // Convert to lowercase
    acc[snakeKey] = convertToSnakeCase(obj[key]);
    return acc;
  }, {});
}

export function seprateTheDataJsonAndHTML(data: any) {
  const jsonStartIndex = data.indexOf('{');
  const htmlStartIndex = data.indexOf('<!DOCTYPE');
  // Extract the JSON part
  const jsonPart = data.substring(jsonStartIndex, htmlStartIndex).trim();
  // Extract the HTML part
  const htmlPart = data.substring(htmlStartIndex).trim();
  // console.log(jsonPart)
  let final = { json_data: JSON.parse(jsonPart), html_data: htmlPart };

  return final;
}

export async function generatePdfFromHtml(htmlContent: any, customerId: any) {
  try {
    // Define output file path
    const outputFilePath = path.join(process.cwd(), `${customerId}.pdf`);

    // console.log('outputFilePath before calling s3', outputFilePath);
    // console.log('Generating PDF from HTML content using html-pdf-node');

    // Ensure the HTML content has full HTML structure
    const completeHtmlContent = htmlContent;

    // Create options for pdf generation with Puppeteer args for production compatibility
    const options = {
      format: 'A4',
      timeout: 5 * 60000,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
      ],
    };

    // Set Puppeteer executable path if system Chromium is available
    if (process.env.ENVIRONMENT === 'production') {
      try {
        // Check if system chromium exists
        await fs.promises.access('/usr/bin/chromium-browser');
        process.env.PUPPETEER_EXECUTABLE_PATH = '/usr/bin/chromium-browser';
      } catch {
        // Fallback to default if system chromium not found
        // console.log('System chromium not found, using bundled version');
      }
    }

    // Generate PDF buffer from HTML content
    const file = { content: completeHtmlContent };
    const pdfBuffer: any = await pdf.generatePdf(file, options);

    // Write the PDF buffer to a file
    await fs.promises.writeFile(outputFilePath, pdfBuffer);
    // console.log(`PDF generated successfully: ${outputFilePath}`);
    const creditReportUrl = await sendCustomEmail.uploadToS3(outputFilePath);

    //  console.log('outputFilePath', outputFilePath);
    await fs.promises.unlink(outputFilePath);
    return creditReportUrl;
  } catch (error) {
    // console.log('error', error);
    //console.error(`Error generating PDF: ${(error as Error).message}`);
    throw new Error('Failed to generate PDF');
  }
}

export function maskAadharNumber(numberStr: string) {
  // Check if the string has at least 4 characters
  if (numberStr.length >= 4) {
    const lastFourDigits = numberStr.slice(-4); // Get the last 4 digits
    const maskedPart = 'X'.repeat(numberStr.length - 4); // Mask the rest with X's
    return maskedPart + lastFourDigits; // Combine the masked part and the last 4 digits
  }
  return numberStr;
}

export async function getCity(pincode: string) {
  try {
    let response: any = await axios.get(
      `https://api.postalpincode.in/pincode/${pincode}`,
    );
    if (response.status == '200' && response.data[0].PostOffice.length > 0) {
      return response.data[0].PostOffice[0].District;
    }
  } catch (error) {
    //console.log(error);
    console.error(
      `Error in fetching city from pincode ${(error as Error).message}`,
    );
  }
}
