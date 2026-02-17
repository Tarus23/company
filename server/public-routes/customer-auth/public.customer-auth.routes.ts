import express, { Router } from 'express';
//import { generateOTP, otpFunction } from '../../../utils';
import { customerOtpModel } from '../customer-otp/public.customer-otp.model';
import jwt, { SignOptions } from 'jsonwebtoken';
//import { logger } from '../../../logger';
import { customerModel } from '../../customer/customer.model';
import { fetchCustomer } from '../../middleware/customer.auth.middleware';
import axios from 'axios';
import { leadsModel } from '../../leads/leads.model';
import { prisma } from '../../../prisma-client';
import { getAutoDecisionByLeadId } from '../../auto-decision/auto-decision.model';
import { addDays, differenceInCalendarDays } from 'date-fns';
import { fetchUser } from '../../middleware/auth.middleware';
import { userModel } from '../../user/user.model';
import { ipWhitelistModel } from '../../userIp/userIp.model';

type CustomerType = {
  id: string;
  name: string;
  token: string;
  clientId?: string;
  gclid?: string;
  lead_id?: string;
};

const secretKey = process.env.SECRET_KEY;

export const customerAuthRouter: Router = express.Router();


customerAuthRouter.post<
  Record<never, never>,
  { customer: CustomerType; customerExists: boolean } | { message: string },
  { phoneNo: string; otp: string; clientId: string; utmSource: string }
>('/validate', async (req, res) => {
  try {
    const {
      phoneNo,
      otp,
      clientId = process.env.CLIENT_ID as string,
      utmSource,
    } = req.body;

    const customerOtp = await customerOtpModel.getCustomerByPhone({
      phoneNo,
      clientId,
    });

    if (!customerOtp || customerOtp.otp !== parseInt(otp)) {
      return res.status(401).send({ message: 'Invalid OTP' });
    }

    const timeDifference =
      new Date().getTime() - parseInt(customerOtp.otp_timestamp || '0');
    if (timeDifference > 300000) {
      return res.status(401).send({ message: 'OTP Expired' });
    }

    await customerOtpModel.updateCustomerOtpValidated({
      phoneNo,
      clientId,
      isOtpValid: true,
    });
    const token = jwt.sign(
      { phoneNo: customerOtp.customer_mobile_no },
      secretKey as string,
      { expiresIn: process.env.JWT_EXPIRES_IN || '30d' } as SignOptions,
    );

    let customerResponse: any;
    let customerExists = false;
    const existingCustomer = await customerModel.getCustomerByPhoneNo({
      phoneNo,
      clientId,
    });

    if (existingCustomer) {
      customerExists = true;
      const customerId = existingCustomer.customer_id;
      const leads = await leadsModel.getLeadsByCustomerIdIfExist({
        customerId,
        clientId,
      });
      const latestLead = leads?.[0];
      const leadStatus = leads?.[0]?.status;

      customerResponse = {
        id: customerId,
        name: existingCustomer.name,
        token,
        clientId: existingCustomer.client_id,
        customer_id: customerId,
        lead: false,
        lead_id: '',
        steps: 8,
        status: '',
        preSanctionLetter: false,
      };

      if (latestLead && leadStatus != 'Rejected') {
        // Customer has an active lead
        const autoDecision = await getAutoDecisionByLeadId(latestLead.lead_id);
        const preSanctionFlag =
          autoDecision?.decision === 'Approve' &&
          autoDecision.cbs_risk_grade_v1 === '0';

        customerResponse = {
          ...customerResponse,
          lead: true,
          lead_id: latestLead.lead_id,
          steps: latestLead.steps,
          status: latestLead.status,
          preSanctionLetter: preSanctionFlag,
        };
      } else if (latestLead && leadStatus === 'Rejected') {
        const rejectedLead = await leadsModel.getRejectedLeadStatus({
          customerId,
          clientId,
        });
        let created_at = rejectedLead?.[0].created_at;
        let daysDifference = 0;
        if (created_at) {
          const applyDate = addDays(new Date(created_at), 30);

          const calculatedDays = differenceInCalendarDays(
            applyDate,
            new Date(),
          );

          daysDifference = Math.max(1, calculatedDays);
          if (rejectedLead?.[0]?.status === 'Rejected') {
            customerResponse = {
              ...customerResponse,
              steps: 9, // Rejected step
              status: 'Rejected',
              days: daysDifference,
            };
          }
        }
      }
    } else {
      customerExists = false;
      const newCustomerId = await customerModel.createCustomer({
        name: '',
        aadhar_no: '',
        dob: new Date(),
        email: '',
        gender: 'Male',
        employee_type: 'Self_Employee',
        marital_status: 'Unmarried',
        mobile: phoneNo,
        pancard: '',
        clientId,
      });

      await customerOtpModel.updateCustomerOtpUtm({
        phoneNo,
        clientId,
        utmSource,
      });

      customerResponse = {
        id: newCustomerId,
        name: '',
        token,
        clientId,
        customer_id: newCustomerId,
        lead: false,
        lead_id: '',
        steps: 8,
        status: '',
        preSanctionLetter: false,
      };
    }

    return res.status(200).send({
      customer: customerResponse,
      customerExists,
    });
  } catch (error) {
    console.error('Error during /validate OTP:', error);
    return res
      .status(500)
      .send({ message: 'An internal server error occurred.' });
  }
});

// customerAuthRouter.post<
//   Record<never, never>,
//   { customer: CustomerType; customerExists: boolean } | { message: string },
//   { phoneNo: string; otp: string; clientId: string }
// >('/validate', async (req, res) => {
//   try {
//     const {
//       phoneNo,
//       otp,
//       clientId = process.env.CLIENT_ID as string,
//     } = req.body;

//     const customerOtp = await customerOtpModel.getCustomerByPhone({
//       phoneNo,
//       clientId,
//     });
//     let preSanctionFlag = false;
//     if (customerOtp?.otp !== parseInt(otp)) {
//       return res.status(401).send({ message: 'Invalid OTP' });
//     }

//     // * checking if otp is valid or not by calculating time difference
//     const difference =
//       new Date().getTime() - parseInt(customerOtp.otp_timestamp || '');

//     if (difference > 300000) {
//       return res.status(401).send({ message: 'OTP Expired' });
//     }
//     //updating the otp is valid
//     await customerOtpModel.updateCustomerOtpValidated({
//       phoneNo,
//       clientId,
//       isOtpValid: true,
//     });
//     // * signing jwt token
//     const data = { phoneNo: customerOtp.customer_mobile_no };
//     const token = jwt.sign(
//       data,
//       secretKey as string,
//       {
//         expiresIn: process.env.JWT_EXPIRES_IN || '30d',
//       } as SignOptions,
//     );
//     let customerExists = false;
//     let customer: any = {
//       id: '',
//       name: '',
//       token: '',
//       clientId: '',
//       customer_id: '',
//       lead: false,
//       lead_id: '',
//       steps: 0,
//       status: '',
//       preSanctionLetter: false,
//     };

//     // const customerDetails = await customerModel.getCustomerWithoutClientId({
//     //   phoneNo: phoneNo.toString(),
//     // });

//     const customerDetails = await customerModel.getCustomerByPhoneNo({
//       phoneNo: phoneNo.toString(),
//       clientId,
//     });
//     console.log('customerDEtails', customerDetails);
//     if (customerDetails) {
//       let rejectedLeadStatus: any = '';
//       customerExists = true;

//       rejectedLeadStatus = await leadsModel.getRejectedLeadStatus({
//         customerId: customerDetails.customer_id,
//         clientId: clientId,
//       });
//       console.log('rejectedStatus', rejectedLeadStatus[0]?.status);
//       if (rejectedLeadStatus[0]?.status == 'Rejected') {
//         customer = {
//           id: customerDetails.customer_id,
//           name: customerDetails.name,
//           token: token,
//           clientId: customerDetails.client_id,
//           customer_id: customerDetails?.customer_id,
//           lead: false,
//           lead_id: '',
//           steps: 9,
//           status: rejectedLeadStatus[0]?.status,
//           preSanctionLetter: false,
//         };
//       }
//       res.status(200).send({
//         customer,
//         customerExists,
//       });
//     }

//     if (!customerDetails) {
//       const createCustomer: any = await customerModel.createCustomer({
//         name: '',
//         aadhar_no: '',
//         dob: new Date(),
//         email: '',
//         gender: 'Male',
//         employee_type: 'Self_Employee',
//         marital_status: 'Unmarried',
//         mobile: phoneNo,
//         pancard: '',
//         clientId,
//       });
//       customer = {
//         id: createCustomer,
//         name: createCustomer?.name || '',
//         token: token,
//         clientId: createCustomer?.client_id,
//         customer_id: createCustomer,
//         lead: false,
//         lead_id: '',
//         steps: 8,
//         status: '',
//         preSanctionLetter: false,
//       };
//     } else {
//       let customerLeadDetails: any =
//         await leadsModel.getLeadsByCustomerIdIfExist({
//           customerId: customerDetails.customer_id,
//           clientId: clientId,
//         });
//       customerExists = true;
//       let rejectedLeadStatus: any = '';
//       if (!customerLeadDetails[0]) {
//         customer = {
//           id: customerDetails.customer_id,
//           name: customerDetails.name,
//           token: token,
//           clientId: customerDetails.client_id,
//           customer_id: customerLeadDetails[0]?.customer_id,
//           lead: false,
//           lead_id: '',
//           steps: 8,
//           status: '',
//           preSanctionLetter: false,
//         };
//         console.log('data', customerDetails.customer_id, clientId);
//         rejectedLeadStatus = await leadsModel.getRejectedLeadStatus({
//           customerId: customerDetails.customer_id,
//           clientId: clientId,
//         });
//         console.log('rejectedStatus', rejectedLeadStatus[0]?.status);
//         if (rejectedLeadStatus[0]?.status == 'Rejected') {
//           customer = {
//             id: customerDetails.customer_id,
//             name: customerDetails.name,
//             token: token,
//             clientId: customerDetails.client_id,
//             customer_id: customerLeadDetails[0]?.customer_id,
//             lead: false,
//             lead_id: '',
//             steps: 9,
//             status: rejectedLeadStatus[0]?.status,
//             preSanctionLetter: false,
//           };
//         }
//       } else {
//         let autoDecisionData: any = await getAutoDecisionByLeadId(
//           customerLeadDetails[0]?.lead_id,
//         );
//         //if (autoDecisionData?.decision == 'Approve' && autoDecisionData?.score >= 6000) {
//         if (
//           autoDecisionData?.decision == 'Approve' &&
//           autoDecisionData.cbs_risk_grade_v1 == '0' &&
//           autoDecisionData?.score >= 600
//         ) {
//           preSanctionFlag = true;
//         }
//         customer = {
//           id: customerDetails.customer_id,
//           name: customerDetails.name,
//           token: token,
//           clientId: customerDetails.client_id,
//           lead: true,
//           customer_id: customerLeadDetails[0]?.customer_id,
//           lead_id: customerLeadDetails[0]?.lead_id,
//           steps: customerLeadDetails[0]?.steps,
//           status: customerLeadDetails[0]?.status,
//           preSanctionLetter: preSanctionFlag,
//         };
//       }
//     }
//     res.status(200).send({
//       customer,
//       customerExists,
//     });
//   } catch (error) {
//     console.log(error);
//     res.status(400).send({ message: 'Invalid Phone Number' });
//   }
// });

customerAuthRouter.get<
  Record<never, never>,
  { customer: CustomerType } | { message: string }
>('/revalidate', fetchCustomer, async (req, res) => {
  try {
    //@ts-ignore
    const phoneNo = req.phoneNo.phoneNo;
    //@ts-ignore
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
    const data = { phoneNo };
    // * signing jwt token
    const token = jwt.sign(
      data,
      secretKey as string,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '30d',
      } as SignOptions,
    );

    const customerDetails = await customerModel.getCustomerWithoutClientId({
      phoneNo,
    });

    if (!customerDetails) {
      return res.status(404).send({ message: 'Customer not found' });
    }

    // Fetch lead details
    const lead = await prisma.leads.findMany({
      where: {
        customer_id: customerDetails.customer_id,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    let customer = {
      id: customerDetails.customer_id,
      name: customerDetails.name || '',
      token,
      clientId: customerDetails.client_id,
      lead: !!lead.length,
      lead_id: lead[0]?.lead_id || '',
      steps: lead[0]?.steps,
      status: lead[0]?.status || '',
    };

    // Handle rejected lead status
    if (!lead.length) {
      const rejectedLeadStatus = await leadsModel.getRejectedLeadStatus({
        customerId: customerDetails.customer_id,
        clientId: clientId || '',
      });

      if (rejectedLeadStatus[0]?.status === 'Rejected') {
        customer = {
          ...customer,
          steps: 9,
          status: 'Rejected',
        };
      }
    }

    res.status(200).send({
      customer,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: 'Token expired!' });
  }
});

customerAuthRouter.post<{}, any>(
  '/add',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { ip, status } = req.body;
      const userId = req.user.user;
      const clientId =
        (process.env.CLIENT_ID as string) ||
        '7de19504-f422-42dc-bd51-5ed5dfb170c1';

      const userDetails = await userModel.getUser({ userId, clientId });
      if (userDetails?.role != 'Admin') {
        return res.status(400).send({ message: 'Not Allowed ' });
      }

      if (!ip) {
        return res.status(400).send({ message: 'IP is required' });
      }
      const existingIp = await ipWhitelistModel.listActiveIPs({ ip });
      if (existingIp) {
        return res.status(400).send({ message: 'Ip already present' });
      }

      const addedIP = await ipWhitelistModel.addIP({ ip, status });

      return res.status(201).send(addedIP);
    } catch (error) {
      console.error(error);
      return res.status(500).send({ message: 'Failed to add IP' });
    }
  },
);

function dateAndTime() {
  const options: any = {
    timeZone: 'Asia/Kolkata', // Delhi timezone
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true, // Use 12-hour format
  };

  const formatter: any = new Intl.DateTimeFormat('en-In', options);
  const completeDate: any = formatter.format(new Date());
  return completeDate;
}

function validateIndianPhoneNumber(phoneNumber: string): boolean {
  // Remove all non-digit characters
  let cleaned = phoneNumber.replace(/\D/g, '');

  // Check if the cleaned number has 10 or 12 digits (for +91 format)
  if (cleaned.length !== 10 && cleaned.length !== 12) {
    return false;
  }

  // If the number is 12 digits, check for the country code
  if (cleaned.length === 12) {
    if (!cleaned.startsWith('91')) {
      return false;
    }
    // Remove the country code for further checks
    cleaned = cleaned.substring(2);
  }

  // Check if the first digit is between 7 and 9 and total length is 10 digits
  return /^[789]\d{9}$/.test(cleaned);
}

customerAuthRouter.post<{}, any>(
  '/add',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { ip, status } = req.body;
      const userId = req.user.user;
      const clientId =
        (process.env.CLIENT_ID as string) ||
        '7de19504-f422-42dc-bd51-5ed5dfb170c1';

      const userDetails = await userModel.getUser({ userId, clientId });
      if (userDetails?.role != 'Admin') {
        return res.status(400).send({ message: 'Not Allowed ' });
      }

      if (!ip) {
        return res.status(400).send({ message: 'IP is required' });
      }
      const existingIp = await ipWhitelistModel.listActiveIPs({ ip });
      if (existingIp) {
        return res.status(400).send({ message: 'Ip already present' });
      }

      const addedIP = await ipWhitelistModel.addIP({ ip, status });

      return res.status(201).send(addedIP);
    } catch (error) {
      console.error(error);
      return res.status(500).send({ message: 'Failed to add IP' });
    }
  },
);
