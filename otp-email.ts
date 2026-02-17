import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
//import { logger } from './logger';
import AWS from 'aws-sdk';
import {
  SendEmailRequest,
  SendEmailResponse,
  SendRawEmailResponse,
} from 'aws-sdk/clients/ses';

// Configure AWS SES
// const sesClient = new SESClient({
//   region: 'ap-south-1',
//   credentials: {
//     accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
//     secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
//   },
// });

const sesClient = new AWS.SES({
  region: 'ap-south-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

// Function to send an email
export const sendEmail = async ({ to, otp }: { to: string; otp: string }) => {
  // Define the email template content
  const subjectPart = `Your OTP for is: ${otp}`;
  const htmlPart = `
  <!doctype html>
<html lang="en-US">
  <head>
    <meta content="text/html; charset=utf-8" http-equiv="Content-Type" />
    <title>OTP</title>
    <meta name="description" content="">
    <style type="text/css">
      a:hover {
        text-decoration: underline !important;
      }
    </style>
  </head>
  <body marginheight="0" topmargin="0" marginwidth="0" style="margin: 0px; background-color: #f2f3f8;" leftmargin="0">
    <!-- 100% body table -->
    <table cellspacing="0" border="0" cellpadding="0" width="100%" bgcolor="#f2f3f8" style="@import url(https://fonts.googleapis.com/css?family=Rubik:300,400,500,700|Open+Sans:300,400,600,700); font-family: 'Open Sans', sans-serif;">
      <tr>
        <td>
          <table style="background-color: #f2f3f8; max-width:670px; margin:0 auto;" width="100%" border="0" align="center" cellpadding="0" cellspacing="0">
            <tr>
              <td style="height:80px;">&nbsp;</td>
            </tr>
            <tr>
              <td style="text-align:center;">
                <a href="" title="logo" target="_blank">
                  <img width="auto" heigth="64px" src="${process.env.ORG_LOGO}" title="logo" alt="logo">
                </a>
              </td>
            </tr>
            <tr>
              <td style="height:20px;">&nbsp;</td>
            </tr>
            <tr>
              <td>
                <table width="95%" border="0" align="center" cellpadding="0" cellspacing="0" style="max-width:670px; background:#fff; border-radius:3px; text-align:center;-webkit-box-shadow:0 6px 18px 0 rgba(0,0,0,.06);-moz-box-shadow:0 6px 18px 0 rgba(0,0,0,.06);box-shadow:0 6px 18px 0 rgba(0,0,0,.06);">
                  <tr>
                    <td style="height:40px;">&nbsp;</td>
                  </tr>
                  <tr>
                    <td style="padding:0 35px;">
                      <h1 style="color:#1e1e2d; font-weight:500; margin:0;font-size:32px;font-family:'Rubik',sans-serif;">Let's log you in!</h1>
                      <p style="font-size:15px; color:#455056; margin:8px 0 0; line-height:24px;"> Use this code to sign in for ${process.env.ORG_NAME} </p>
                      <p style="display:inline-block; font-weight:500; margin-top:24px;text-transform:uppercase; font-size:55px;">${otp}</p>
                      <p style="font-size:12px;">This code will sign you in using <span style="color: blue;"> ${to}</span></p>
                      <p style="font-size:10px; padding-top: 24px;">If you didn't request this email, you can safely ignore it.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="height:40px;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="height:20px;">&nbsp;</td>
            </tr>
            <tr>
              <td style="height:80px;">&nbsp;</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

  const mailData: IEmailSendData = {
    from: process.env.SUPPORT_MAIL || '',
    to,
    subject: subjectPart,
    body: htmlPart,
  };

  return sendEmailBySES(mailData);
};

// <tr>
//   <td style="text-align:center;">
//     <p style="font-size:14px; color:rgba(69, 80, 86, 0.7411764705882353); line-height:18px; margin:0 0 0;">Powered by &copy; <strong>CredBrick</strong>
//     </p>
//   </td>
// </tr>

export interface IEmailSendData {
  to: string;
  from: string;
  subject: string;
  body: string;
  content?: string;
  attachmentName?: string;
}
export async function sendEmailBySES(
  mailData: IEmailSendData,
): Promise<SendEmailResponse | SendRawEmailResponse> {
  if (mailData.content && mailData.attachmentName) {
    return sendRawEmail(
      mailData.to,
      mailData.from,
      mailData.subject,
      mailData.body,
      mailData.content,
      mailData.attachmentName,
    );
  } else {
    const params: SendEmailRequest = {
      Source: mailData.from,
      Destination: {
        ToAddresses: [mailData.to],
      },
      Message: {
        Subject: {
          Data: mailData.subject,
          Charset: 'UTF-8',
        },
        Body: {
          Html: {
            Data: mailData.body,
            Charset: 'UTF-8',
          },
        },
      },
    };

    return sesClient.sendEmail(params).promise();
  }
}

export async function sendRawEmail(
  to: string,
  from: string,
  subject: string,
  body: string,
  attachment: Buffer | Uint8Array | string,
  attachmentName: string,
): Promise<AWS.SES.SendRawEmailResponse> {
  const boundary = `----=_Part_${Date.now()}`;

  const rawMessage = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    `Content-Type: text/html; charset=UTF-8`,
    `Content-Transfer-Encoding: 7bit`,
    '',
    body,
    '',
    `--${boundary}`,
    `Content-Type: application/octet-stream; name="${attachmentName}"`,
    `Content-Disposition: attachment; filename="${attachmentName}"; size=${attachment.length};`,
    `Content-Transfer-Encoding: base64`,
    '',
    Buffer.isBuffer(attachment) ? attachment.toString('base64') : Buffer.from(attachment).toString('base64'),
    '',
    `--${boundary}--`,
  ].join('\n');

  const params: AWS.SES.SendRawEmailRequest = {
    RawMessage: {
      Data: rawMessage,
    },
  };

  return sesClient.sendRawEmail(params).promise();
}

export const sendDisbursalEmailToCustomerSES = async ({
  email,
  name,
  loanAccountNo,
  loanAmount,
  tenure,
  repaymentDate,
  repaymentAmount,
}: {
  email: string;
  name: string;
  loanAccountNo: string;
  loanAmount: number;
  tenure: number;
  repaymentDate: Date;
  repaymentAmount: number;
}) => {
  const formattedLoanAmount = Number(loanAmount).toLocaleString('en-IN');
  const formattedRepaymentAmount = Number(repaymentAmount).toLocaleString('en-IN');
  const formattedRepaymentDate = new Date(repaymentDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const disbursalDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const subject = `Loan Disbursement Confirmation - Account No. ${loanAccountNo} | Julania Finance`;
  const body = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">

    <!-- Header -->
    <div style="background: linear-gradient(135deg, #1a237e 0%, #3949ab 100%); padding: 30px; text-align: center;">
      <h1 style="color: #ffffff; margin: 0; font-size: 24px;">JULANIA FINANCE PVT LTD</h1>
      <p style="color: #c5cae9; margin: 5px 0 0 0; font-size: 12px;">Your Trusted Financial Partner</p>
    </div>

    <!-- Success Banner -->
    <div style="background-color: #e8f5e9; padding: 20px; text-align: center; border-bottom: 3px solid #4caf50;">
      <div style="font-size: 50px; margin-bottom: 10px;">&#10003;</div>
      <h2 style="color: #2e7d32; margin: 0; font-size: 22px;">Congratulations, ${name}!</h2>
      <p style="color: #388e3c; margin: 10px 0 0 0; font-size: 16px;">Your loan has been successfully disbursed</p>
    </div>

    <!-- Main Content -->
    <div style="padding: 30px;">
      <p style="font-size: 15px; color: #333; line-height: 1.6; margin-bottom: 20px;">
        Dear <strong>${name}</strong>,
      </p>

      <p style="font-size: 15px; color: #333; line-height: 1.6; margin-bottom: 25px;">
        We are delighted to inform you that your loan application has been approved and the amount has been
        successfully credited to your registered bank account. Thank you for choosing Julania Finance Pvt Ltd
        for your financial needs.
      </p>

      <!-- Loan Details Card -->
      <div style="background-color: #f8f9fa; border-radius: 8px; padding: 25px; margin-bottom: 25px; border: 1px solid #e0e0e0;">
        <h3 style="color: #1a237e; margin: 0 0 20px 0; font-size: 18px; border-bottom: 2px solid #1a237e; padding-bottom: 10px;">
          Loan Details
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #666; font-size: 14px;">Loan Account Number</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #333; font-size: 14px; font-weight: bold; text-align: right;">${loanAccountNo}</td>
          </tr>
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #666; font-size: 14px;">Disbursed Amount</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #2e7d32; font-size: 16px; font-weight: bold; text-align: right;">&#8377; ${formattedLoanAmount}/-</td>
          </tr>
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #666; font-size: 14px;">Loan Tenure</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #333; font-size: 14px; font-weight: bold; text-align: right;">${tenure} Days</td>
          </tr>
          <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #666; font-size: 14px;">Disbursal Date</td>
            <td style="padding: 12px 0; border-bottom: 1px solid #eee; color: #333; font-size: 14px; font-weight: bold; text-align: right;">${disbursalDate}</td>
          </tr>
        </table>
      </div>

      <!-- Repayment Details Card -->
      <div style="background-color: #fff3e0; border-radius: 8px; padding: 25px; margin-bottom: 25px; border-left: 4px solid #ff9800;">
        <h3 style="color: #e65100; margin: 0 0 15px 0; font-size: 18px;">
          Repayment Details
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 10px 0; color: #666; font-size: 14px;">Total Repayment Amount</td>
            <td style="padding: 10px 0; color: #e65100; font-size: 20px; font-weight: bold; text-align: right;">&#8377; ${formattedRepaymentAmount}/-</td>
          </tr>
          <tr>
            <td style="padding: 10px 0; color: #666; font-size: 14px;">Due Date</td>
            <td style="padding: 10px 0; color: #c62828; font-size: 16px; font-weight: bold; text-align: right;">${formattedRepaymentDate}</td>
          </tr>
        </table>
      </div>

      <!-- Important Notice -->
      <div style="background-color: #ffebee; border-radius: 8px; padding: 20px; margin-bottom: 25px; border-left: 4px solid #f44336;">
        <h4 style="color: #c62828; margin: 0 0 10px 0; font-size: 14px;">&#9888; Important Notice</h4>
        <ul style="margin: 0; padding-left: 20px; color: #333; font-size: 13px; line-height: 1.8;">
          <li>Please ensure timely repayment on or before the due date to avoid penal charges.</li>
          <li>Late payment may negatively impact your credit score with CIBIL and other credit bureaus.</li>
          <li>Timely repayment will enhance your creditworthiness and eligibility for future loans.</li>
        </ul>
      </div>

      <!-- Benefits Section -->
      <div style="background-color: #e3f2fd; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
        <h4 style="color: #1565c0; margin: 0 0 10px 0; font-size: 14px;">&#127775; Benefits of Timely Repayment</h4>
        <ul style="margin: 0; padding-left: 20px; color: #333; font-size: 13px; line-height: 1.8;">
          <li>Instant eligibility for higher loan amounts</li>
          <li>Faster loan approval for future applications</li>
          <li>Improved credit score and financial reputation</li>
          <li>Access to exclusive offers and lower interest rates</li>
        </ul>
      </div>

      <p style="font-size: 15px; color: #333; line-height: 1.6; margin-bottom: 20px;">
        We appreciate your trust in Julania Finance Pvt Ltd. Should you have any questions or require
        assistance, please do not hesitate to reach out to our customer support team.
      </p>

      <p style="font-size: 15px; color: #333; line-height: 1.6;">
        Warm regards,<br>
        <strong>Team Julania Finance Pvt Ltd</strong>
      </p>
    </div>

    <!-- Contact Footer -->
    <div style="background-color: #f5f5f5; padding: 25px; border-top: 1px solid #e0e0e0;">
      <h4 style="color: #333; margin: 0 0 15px 0; font-size: 14px; text-align: center;">Need Help? Contact Us</h4>
      <table style="width: 100%; text-align: center;">
        <tr>
          <td style="padding: 10px;">
            <div style="font-size: 12px; color: #666;">Phone</div>
            <div style="font-size: 14px; color: #1a237e; font-weight: bold;">+91-9908112572</div>
          </td>
          <td style="padding: 10px;">
            <div style="font-size: 12px; color: #666;">Email</div>
            <div style="font-size: 14px; color: #1a237e; font-weight: bold;">contact@julania.in</div>
          </td>
        </tr>
      </table>
    </div>

    <!-- Footer -->
    <div style="background-color: #1a237e; padding: 20px; text-align: center;">
      <p style="color: #c5cae9; margin: 0; font-size: 11px;">
        Julania Finance Pvt Ltd<br>
        AG-52, Ground Floor, Shalimar Bagh, North West Delhi, Delhi – 110088<br>
        CIN: U74899DL1994PTC062733
      </p>
      <p style="color: #9fa8da; margin: 15px 0 0 0; font-size: 10px;">
        This is an auto-generated email. Please do not reply directly to this email.
      </p>
    </div>

  </div>
</body>
</html>
  `;

  const mailData: IEmailSendData = {
    from: process.env.SUPPORT_MAIL || '',
    to: email,
    subject,
    body,
  };

  try {
    await sendEmailBySES(mailData);
    // console.log(`Disbursal email sent to ${email}`);
  } catch (error) {
    console.error(
      'Error sending disbursal email via SES:',
      (error as Error).message,
    );
  }
};
