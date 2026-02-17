import axios, { AxiosError } from 'axios';
import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb } from 'pdf-lib';
import { promisify } from 'util';
import pdf from 'html-pdf-node';
import { json2xml } from 'xml-js';
import jsPDF from 'jspdf';
import { deleteFiles } from '../aadhar/helpers/baseToJpg';
import { v4 as uuid } from 'uuid';
import { send } from 'process';
import { logger } from '../../logger';
import {
  PutObjectCommand,
  S3Client,
  PutObjectCommandInput,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Lenders } from '../leads/leads.enums';

// TypeScript types
export type EmailType = { status: string; message: string };

// AWS S3 Configuration
const S3_BUCKET_ENDPOINT = '';
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;
const s3Client = new S3Client({
  region: 'ap-south-1',
  credentials: {
    accessKeyId: process.env.S3_BUCKET_ACCESS_KEY!,
    secretAccessKey: process.env.S3_BUCKET_SECRET_KEY!,
  },
  // endpoint: S3_BUCKET_ENDPOINT,
  forcePathStyle: true,
  // bucketEndpoint: false,
});

// Promisify fs.unlink for cleaner code
const unlinkAsync = promisify(fs.unlink);

// Function to fetch and convert PDF to base64
const fetchAndConvertPdfToBase64 = async (pdfUrl: string) => {
  try {
    const response = await axios.get(pdfUrl, { responseType: 'arraybuffer' });
    const base64 = Buffer.from(response.data, 'binary').toString('base64');
    const fileName = 'SignedDocument.pdf';
    return { base64, fileName };
  } catch (error) {
    console.error('Error fetching and converting PDF:', error);
    throw new Error('Failed to fetch and convert PDF');
  }
};

const sendPaymentEmail = async ({
  paymentFor,
  recipientEmail,
  amount,
  paymentUrl = '',
  recipientName = '',
  replyTo = 'support@arthfincare.in',
}: {
  paymentLinkId: string;
  paymentFor: string;
  recipientEmail: string;
  amount: number;
  paymentUrl: string;
  recipientName?: string;
  fromEmail?: string;
  fromName?: string;
  replyTo?: string;
}) => {
  // Format amount with INR and 2 decimal places
  const formattedAmount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
  const securePaymentUrl = paymentUrl.startsWith('http')
    ? paymentUrl
    : `https://${paymentUrl}`;
  const paymentPayload = {
    owner_id: '35430130',
    token: '2wJfu3HzOxNk6ruVG3Fxi9R0',
    smtp_user_name: 'smtp21544549',
    message: {
      html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payment Request</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 0;
      padding: 0;
      background-color: #f5f5f5;
      color: #333333;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background: #ffffff;
    }
    .header {
      background-color: #1a73e8;
      color: white;
      padding: 20px;
      text-align: center;
      font-size: 18px;
      font-weight: bold;
    }
    .payment-details {
      padding: 20px;
    }
    .detail-row {
      margin-bottom: 15px;
    }
    .detail-label {
      font-size: 14px;
      color: #666666;
      margin-bottom: 5px;
    }
    .detail-value {
      font-size: 16px;
      font-weight: bold;
    }
    .amount-section {
      text-align: center;
      margin: 25px 0;
    }
    .amount-label {
      font-size: 14px;
      color: #666666;
      margin-bottom: 5px;
    }
    .amount-value {
      font-size: 24px;
      font-weight: bold;
      color: #1a73e8;
    }
    .payment-button {
      display: block;
      width: 100%;
      padding: 12px;
      background-color: #1a73e8;
      color: white;
      text-align: center;
      text-decoration: none;
      font-size: 16px;
      font-weight: bold;
      border-radius: 4px;
      margin: 20px 0;
    }
    .footer {
      padding: 20px;
      text-align: center;
      font-size: 12px;
      color: #666666;
      border-top: 1px solid #eeeeee;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      Payment requested by Arth Fincare
    </div>
    
    <div class="payment-details">
      
      <div class="detail-row">
        <div class="detail-label">PAYMENT FOR</div>
        <div class="detail-value">${paymentFor}</div>
      </div>
      
      <div class="detail-row">
        <div class="detail-label">ISSUED TO</div>
        <div class="detail-value">${recipientEmail}</div>
      </div>
      
      
      <a href="${securePaymentUrl}" class="payment-button">PROCEED TO PAY</a>
    </div>
    
    <div class="footer">
      Arth Fincare<br>
      3rd Floor Windsor Tower Sector 6 Plot bearing No F-1, Noida
    </div>
  </div>
</body>
</html>`,
      text: `Payment requested by Arth Fincare


PAYMENT FOR
${paymentFor}

ISSUED TO
${recipientEmail}


PROCEED TO PAY: ${paymentUrl}

Arth Fincare
3rd Floor Windsor Tower Sector 6 Plot bearing No F-1, Noida`,
      subject: `Payment Request for ${paymentFor} `,
      from_email: 'support@arthfincare.in',
      from_name: 'Arth Fincare',
      to: [{ email: recipientEmail, name: recipientName, type: 'to' }],
      headers: { 'Reply-To': replyTo },
      attachments: [],
      images: [],
    },
  };

  try {
    const emailUrl = 'https://api.sendclean.net/v1.0/messages/sendMail';
    const response = await axios.post<EmailType>(emailUrl, paymentPayload);
    // console.log('Email sent successfully:', response.data);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Error response:', error.response?.data);
    } else {
      console.error('Unexpected error:', error);
    }
    throw new Error('Failed to send email');
  }
};

// Function to generate current date and time string
function getCurrentDateTime(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 || 12;
  const formattedDateTime = `${year}${month}${day}${String(hour12).padStart(
    2,
    '0',
  )}${minutes}${seconds}${ampm}`;

  const length = 64;
  const characters =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';

  for (let i = 0; i < length; i++) {
    result += characters[Math.floor(Math.random() * characters.length)];
  }

  return `${formattedDateTime}${result}`;
}

// Function to download PDF and upload to S3
async function downloadUrlPdf(url: string): Promise<string | void> {
  try {
    let outputFilePath = `${'AadharXml' + getCurrentDateTime()}.xml`;
    if (!url.includes('_xml')) {
      outputFilePath = `${getCurrentDateTime()}.pdf`;
    }
    // console.log('Downloading PDF from URL:', url);

    const response = await axios.get(url, { responseType: 'stream' });
    const writer = fs.createWriteStream(outputFilePath);
    response.data.pipe(writer);

    await new Promise<void>((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });

    const s3Url = await uploadToS3(outputFilePath);
    // console.log(`File deleted successfully2: ${outputFilePath}`);

    await unlinkAsync(outputFilePath);

    return s3Url;
  } catch (error) {
    console.error(`Error downloading PDF: ${(error as Error).message}`);
    throw error; // Rethrow the error after logging
  }
}

async function downloadExcel(filePath: string): Promise<string | void> {
  try {
    // Check if the file exists at the given path
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found at ${filePath}`);
    }

    const fileName = path.basename(filePath);

    // Validate file extension to ensure it's an Excel file
    if (!fileName.endsWith('.xlsx')) {
      throw new Error('Invalid file type. Only .xlsx files are supported.');
    }

    //console.log('Preparing to upload Excel file:', fileName);

    // Upload the Excel file to S3
    const s3Url = await uploadToS3(filePath);
    //console.log(`Excel file successfully uploaded to S3: ${s3Url}`);
    return s3Url;
  } catch (error) {
    console.error(
      `Error during Excel file upload: ${(error as Error).message}`,
    );
    throw error;
  }
}

// Function to upload file to S3
export const uploadToS3 = async (
  filePath: string,
  dir?: string,
): Promise<string> => {
  const fileName = path.basename(filePath);
  const fileContent = fs.readFileSync(filePath);
  const fileExtension = path.extname(fileName).toLowerCase();

  let key = `customer_unsigned_docs/${fileName}`;
  let ContentType = 'application/pdf';

  // Determine content type based on file extension
  const contentTypeMap: { [key: string]: string } = {
    '.pdf': 'application/pdf',
    '.xml': 'application/xml',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.xls': 'application/vnd.ms-excel',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  ContentType = contentTypeMap[fileExtension] || 'application/octet-stream';

  // If directory is provided, use it; otherwise use legacy logic
  if (dir) {
    key = `${dir}/${fileName}`;
  } else {
    // Legacy logic for backward compatibility
    if (fileName.includes('.xml')) {
      key = `customer_aadharXml_docs/${fileName}`;
    } else if (fileName.includes('_TermsAndConditions')) {
      key = `termsAndConditions/${fileName}`;
    } else if (fileName.includes('CREDIT_INQUIRY')) {
      key = `CreditInquiry/${fileName}`;
    } else if (fileName.includes('.xlsx')) {
      key = `bankstatement/${fileName}`;
    }
  }

  let command = new PutObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
    ContentType: ContentType,
    Body: fileContent,
    // ACL: 'public-read',
  });
  try {
    await s3Client.send(command);

    const getCommand = new GetObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: key,
    });

    const signedUrl = await getSignedUrl(s3Client, getCommand, {
      expiresIn: 7 * 24 * 60 * 60, // 30 days
    });
    // console.log('signedUrl =============>>>>>>>>', signedUrl);
    return signedUrl;
    // let fileUrl = `https://${S3_BUCKET_NAME}.s3.ap-south-1.amazonaws.com/customer_unsigned_docs/${fileName}`;
    // if (key.includes('customer_aadharXml_docs')) {
    //   fileUrl = `https://${S3_BUCKET_NAME}.s3.ap-south-1.amazonaws.com/customer_aadharXml_docs/${fileName}`;
    // } else if (key.includes('_TermsAndConditions')) {
    //   fileUrl = `https://${S3_BUCKET_NAME}.s3.ap-south-1.amazonaws.com/termsAndConditions/${fileName}`;
    // } else if (key.includes('CREDIT_INQUIRY')) {
    //   fileUrl = `https://${S3_BUCKET_NAME}.s3.ap-south-1.amazonaws.com/CreditInquiry/${fileName}`;
    // } else if (key.includes('.xlsx')) {
    //   fileUrl = `https://${S3_BUCKET_NAME}.s3.ap-south-1.amazonaws.com/bankstatement/${fileName}`;
    // }
    // return fileUrl;
  } catch (err) {
    console.error('Error uploading file to S3:', err);
    throw new Error('Internal Server Error');
  }
};

async function fetchPDF(url: string): Promise<Uint8Array> {
  try {
    const response = await axios.get(url, { responseType: 'arraybuffer' });
    return new Uint8Array(response.data);
  } catch (error) {
    console.error(`Failed to fetch PDF from ${url}:`, error);
    throw new Error(`Error fetching PDF from URL: ${url}`);
  }
}

async function generatePdfFromHtml(htmlContent: string): Promise<string> {
  try {
    logger.info('Starting PDF generation from HTML content', {
      htmlContentLength: htmlContent.length,
      environment: process.env.ENVIRONMENT,
    });

    const fileName = `${uuid()}.pdf`;
    const outputFilePath = path.join(process.cwd(), fileName);
    logger.info('Generated output file path', { outputFilePath });

    // Ensure the HTML content has full HTML structure
    const completeHtmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body>
          ${htmlContent}
      </body>
      </html>
    `;

    // Ubuntu AWS production-optimized options
    const options: any = {
      format: 'A4',
      timeout: 10 * 60000,
      args: [
        '--no-sandbox', // CRITICAL for AWS/Ubuntu production
        '--disable-setuid-sandbox', // Required for non-root execution
        '--disable-dev-shm-usage', // CRITICAL for AWS instances
        '--disable-gpu', // No GPU on most AWS instances
        '--single-process', // Prevents process spawning issues
        '--no-zygote', // Disable process forking
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-extensions',
        '--disable-plugins',
        '--disable-default-apps',
        '--disable-sync',
        '--memory-pressure-off',
        '--max_old_space_size=4096',
        '--disable-software-rasterizer',
        '--disable-background-networking',
        '--disable-gpu-memory-buffer-compositor-resources',
        '--disable-gpu-memory-buffer-video-frames',
        '--disable-ipc-flooding-protection',
      ],
    };

    // Ubuntu AWS production browser setup with proper executable path
    if (process.env.ENVIRONMENT === 'production') {
      // Force system Chrome path for AWS EC2 Ubuntu
      const systemPaths = [
        '/usr/bin/google-chrome-stable',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium-browser',
        '/usr/bin/chromium',
      ];

      let found = false;
      for (const browserPath of systemPaths) {
        try {
          fs.accessSync(browserPath, fs.constants.F_OK | fs.constants.X_OK);
          options.executablePath = browserPath;
          logger.info('Using system browser for production', { browserPath });
          found = true;
          break;
        } catch (error) {
          logger.debug('Browser path not accessible', {
            browserPath,
            error: error instanceof Error ? error.message : 'Unknown',
          });
        }
      }

      if (!found) {
        logger.error('No executable browser found in system paths', {
          systemPaths,
        });
        throw new Error(
          'Chrome/Chromium not found. Install with: sudo apt update && sudo apt install -y google-chrome-stable',
        );
      }
    }

    logger.info('Starting PDF generation with html-pdf-node', {
      browserPath: options.executablePath || 'bundled',
      optionsCount: Object.keys(options).length,
      environment: process.env.ENVIRONMENT,
      argsCount: options.args?.length || 0,
    });

    // Generate PDF buffer from HTML content with fallback
    const file = { content: completeHtmlContent };
    let pdfBuffer: any;

    try {
      pdfBuffer = await pdf.generatePdf(file, options);
      logger.info('PDF generation successful with primary method');
    } catch (primaryError) {
      logger.warn(
        'Primary PDF generation failed, trying fallback with minimal options',
        {
          error:
            primaryError instanceof Error
              ? primaryError.message
              : 'Unknown error',
        },
      );

      // Fallback with minimal Chrome options for problematic Ubuntu server environments
      const fallbackOptions: any = {
        format: 'A4',
        timeout: 5 * 60000, // Reduced timeout
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--single-process',
          '--no-zygote',
          '--disable-extensions',
          '--disable-default-apps',
          '--disable-translate',
          '--disable-sync',
          '--disable-background-networking',
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
          '--disable-backgrounding-occluded-windows',
          '--disable-client-side-phishing-detection',
          '--disable-component-update',
          '--disable-default-apps',
          '--disable-hang-monitor',
          '--disable-ipc-flooding-protection',
          '--disable-popup-blocking',
          '--disable-prompt-on-repost',
          '--disable-sync',
          '--disable-web-resources',
          '--disable-features=TranslateUI',
          '--disable-features=VizDisplayCompositor',
          '--run-all-compositor-stages-before-draw',
          '--disable-threaded-animation',
          '--disable-threaded-scrolling',
        ],
      };

      if (options.executablePath) {
        fallbackOptions.executablePath = options.executablePath;
      }

      try {
        pdfBuffer = await pdf.generatePdf(file, fallbackOptions);
        logger.info('PDF generation successful with fallback method');
      } catch (fallbackError) {
        logger.error('Both primary and fallback PDF generation failed', {
          primaryError:
            primaryError instanceof Error ? primaryError.message : 'Unknown',
          fallbackError:
            fallbackError instanceof Error ? fallbackError.message : 'Unknown',
          browserPath: options.executablePath || 'bundled',
        });
        throw new Error(
          `PDF generation failed: ${fallbackError instanceof Error ? fallbackError.message : 'Unknown error'}`,
        );
      }
    }

    logger.info('PDF buffer generated successfully', {
      bufferSize: pdfBuffer?.length || 0,
      outputFilePath,
    });

    // Write the PDF buffer to a file
    await fs.promises.writeFile(outputFilePath, pdfBuffer);
    logger.info('PDF file written successfully', { outputFilePath });
    // Upload the generated PDF to S3
    logger.info('Uploading PDF to S3', { outputFilePath });
    const s3Url = await uploadToS3(outputFilePath);
    logger.info('PDF uploaded to S3 successfully', { s3Url });

    const pdfsToMerge = [s3Url, ''];

    // Clean up temporary PDF file
    await fs.promises.unlink(outputFilePath);
    logger.info('Temporary PDF file cleaned up', { outputFilePath });

    // Merge PDFs
    const outputPdf = `${getCurrentDateTime()}.pdf`;
    logger.info('Starting PDF merge process', { pdfsToMerge, outputPdf });
    const localPath = await mergePDFs(pdfsToMerge, outputPdf);
    logger.info('PDFs merged successfully', { localPath });

    // Upload merged PDF
    const jointSanctionLetter = await uploadToS3(localPath);
    logger.info('Merged PDF uploaded to S3', { jointSanctionLetter });

    // Clean up merged PDF
    await fs.promises.unlink(localPath);
    logger.info('Merged PDF file cleaned up', { localPath });

    return jointSanctionLetter;

    // const outputPdf = (await getCurrentDateTime()) + '.pdf';
    // const filePath: any = path.join(__dirname, '../../', outputFilePath);
    // console.log('filePath and outputFilePath', filePath, outputFilePath);
    //await unlinkAsync(filePath);
    // await unlinkAsync(outputFilePath);

    // Merge the PDFs
    // const localPath: any = await mergePDFs(pdfsToMerge, outputPdf).catch(
    //   (error) => console.error('Error merging PDFs:', error),
    // );

    //const jointSanctionLetter = await uploadToS3(localPath);

    // Remove the local file after uploading
    //console.log(`File deleted successfully1: ${localPath}`);
    // await deleteFiles([localPath]);
    //console.log('joinSanctionLetter', jointSanctionLetter);
    //return jointSanctionLetter;
  } catch (error) {
    logger.error('Fatal error in PDF generation', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      environment: process.env.ENVIRONMENT,
      browserPath: process.env.PUPPETEER_EXECUTABLE_PATH || 'not set',
    });

    // Provide more specific error information
    if (error instanceof Error) {
      if (error.message.includes('Failed to launch')) {
        throw new Error(
          'Browser launch failed - Chrome/Chromium not available or misconfigured',
        );
      } else if (error.message.includes('timeout')) {
        throw new Error('PDF generation timeout - process took too long');
      } else if (error.message.includes('ENOENT')) {
        throw new Error(
          'File system error - check file permissions and disk space',
        );
      }
    }

    throw new Error(
      `PDF generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
}

async function fetchLogoAsBase64(logoUrl: string): Promise<string | null> {
  try {
    const response = await axios.get(logoUrl, { responseType: 'arraybuffer' });
    const base64 = Buffer.from(response.data, 'binary').toString('base64');
    return base64;
  } catch (error) {
    logger.warn('Failed to fetch logo', {
      logoUrl,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

async function mergePDFs(pdfPaths: string[], outputPath: string) {
  try {
    logger.info('Starting PDF merge process', {
      pdfPaths,
      outputPath,
      pathCount: pdfPaths.length,
    });

    const uploadsDir = path.join(__dirname, '../Auploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
      logger.info('Created uploads directory', { uploadsDir });
    }

    const filePath: any = path.join(__dirname, '../Auploads', outputPath);
    const mergedPdf = await PDFDocument.create();

    for (let i = 0; i < pdfPaths.length; i++) {
      const pdfPath = pdfPaths[i];
      logger.info('Processing PDF for merge', { pdfPath, index: i });

      let pdfBytes: Uint8Array;

      try {
        if (pdfPath.startsWith('http')) {
          // Fetch PDF from URL
          pdfBytes = await fetchPDF(pdfPath);
          logger.info('Successfully fetched PDF from URL', {
            pdfPath,
            size: pdfBytes.length,
          });
        } else {
          // Read PDF from local path
          pdfBytes = fs.readFileSync(pdfPath);
          logger.info('Successfully read PDF from local path', {
            pdfPath,
            size: pdfBytes.length,
          });
        }

        // Load the PDF document
        const pdfDoc = await PDFDocument.load(pdfBytes);
        logger.info('Successfully loaded PDF document', {
          pdfPath,
          pageCount: pdfDoc.getPageCount(),
        });

        // Copy pages from the current PDF into the merged PDF
        const pages = await mergedPdf.copyPages(
          pdfDoc,
          pdfDoc.getPageIndices(),
        );
        pages.forEach((page) => mergedPdf.addPage(page));
        logger.info('Successfully merged PDF pages', {
          pdfPath,
          pagesAdded: pages.length,
        });
      } catch (pdfError) {
        logger.error('Error processing individual PDF during merge', {
          pdfPath,
          index: i,
          error: pdfError instanceof Error ? pdfError.message : 'Unknown error',
          stack: pdfError instanceof Error ? pdfError.stack : undefined,
        });
        throw new Error(
          `Failed to process PDF ${pdfPath}: ${pdfError instanceof Error ? pdfError.message : 'Unknown error'}`,
        );
      }
    }

    // Serialize the merged PDF to bytes
    logger.info('Serializing merged PDF', {
      totalPages: mergedPdf.getPageCount(),
    });
    const mergedPdfBytes = await mergedPdf.save();

    // Write the merged PDF to a file
    fs.writeFileSync(filePath, mergedPdfBytes);
    logger.info('Successfully wrote merged PDF to file', {
      filePath,
      fileSize: mergedPdfBytes.length,
      totalPages: mergedPdf.getPageCount(),
    });

    return filePath;
  } catch (error) {
    logger.error('Fatal error during PDF merging', {
      pdfPaths,
      outputPath,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw new Error(
      `PDF merge failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
}

function jsonToXml(data: any) {
  const xml = json2xml(data, { compact: true, ignoreComment: true, spaces: 4 });

  // Define the path and filename for the XML file
  const filePath = path.join(__dirname, `panData_${getCurrentDateTime()}.xml`);

  // Save XML to a file
  fs.writeFile(filePath, xml, (err) => {
    if (err) {
      console.error('Error writing file:', err);
    }
    // Return the file path in the response
  });
  return filePath;
}

// Define the terms and conditions
const terms1 = `
`;

async function jsonToPdf(ip: string, timestamp: string, customer_id: string) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([600, 800]);

  // Set the font size and color
  const fontSize = 12;
  page.drawText(terms1, {
    x: 50,
    y: 750,
    size: fontSize,
    color: rgb(0, 0, 0),
    lineHeight: 14,
  });

  // Add IP and Timestamp at the end
  page.drawText(`Customer IP Address: ${ip}`, {
    x: 50,
    y: 50,
    size: fontSize,
    color: rgb(0, 0, 0),
  });
  page.drawText(`Timestamp: ${timestamp}`, {
    x: 50,
    y: 30,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  // Save the PDF to a local file
  const pdfBytes = await pdfDoc.save();
  const filePath = path.join(
    __dirname,
    `terms/C_${customer_id}_TermsAndConditions.pdf`,
  );
  if (!fs.existsSync(path.dirname(filePath))) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true }); // Create directories if they don't exist
  }
  fs.writeFileSync(filePath, pdfBytes);
  // console.log(`PDF saved to ${filePath}`);

  return filePath;
}

// async function getFreshSignedUrl(dbUrl: string) {
//   const url = new URL(dbUrl);

//   const bucket = url.pathname.split('/')[1];
//   const key = url.pathname.split('/').slice(2).join('/'); // bankstatement/xxx.xlsx

//   const command = new GetObjectCommand({
//     Bucket: bucket,
//     Key: key,
//   });

//   return getSignedUrl(s3Client, command, { expiresIn: 60 * 30 }); // 30 min valid
// }


async function getFreshSignedUrl(dbUrl: string) {
  const url = new URL(dbUrl);

  let bucket: string;
  let key: string;

  if (url.hostname.includes('.s3.')) {
    bucket = url.hostname.split('.s3.')[0];
    key = decodeURIComponent(url.pathname.substring(1)); // Decode URL-encoded path
  } else {
    bucket = url.pathname.split('/')[1];
    key = decodeURIComponent(url.pathname.split('/').slice(2).join('/')); // Decode URL-encoded path
  }

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 60 * 60 }); // 30 min valid
}

async function getSignedUrlForKey(key: string) {
  const BUCKET_NAME = process.env.S3_BUCKET_NAME!;
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  // Signed URL valid for 30 minutes (1800 seconds)
  return getSignedUrl(s3Client, command, { expiresIn: 60 * 30 });
}

// Export the functions
export const sendCustomEmail = {
  unlinkAsync,
  jsonToXml,
  //sendEmail,
  jsonToPdf,
  downloadUrlPdf,
  uploadToS3,
  generatePdfFromHtml,
  //sendSanctionLetterEmail,
  downloadExcel,
  sendPaymentEmail,
  getFreshSignedUrl,
  getSignedUrlForKey,
};
