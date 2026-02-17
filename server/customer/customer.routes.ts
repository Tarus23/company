import express, { Router } from 'express';
import { customerService } from './customer.service';
import { genders, lead_status, marital_status } from '@prisma/client';
//import { logger } from '../../logger';
import { customerModel } from './customer.model';
import { fetchUser } from '../middleware/auth.middleware';
import { auditLogModel } from '../audit-logs/audit-logs.model';
import { getNotMatchedCustomerNameMatches } from '../name-match/name.match.model';
import {
  updateCustomerNameMatchStatus,
  getCustomerNameMatchByCustomerId,
  getCustomerNameMatchByCustomerIdd,
} from '../customer-name-match/customer-name-match.model';
import { getISTDate } from '../../utils';
import { userModel } from '../user/user.model';
import { PrismaClient } from '@prisma/client';
import { getKnexInstance } from '../../knexUtils';

const prisma = new PrismaClient();
type customerDataType =
  | {
      id: string;
      customerName: string;
      customerPicture: string;
      email: string;
      phoneNo: string;
      gender: genders;
      createdAt: Date;
      pan: string;
      aadhar: string;
      city: string;
      status: lead_status;
    }
  | {
      message: string;
    };

type customerBodyType = {
  name: string;
  gender: genders;
  pancard: string;
  dob: Date;
  mobile: string;
  email: string;
  marital_status: marital_status;
  aadhar_no: string;
  employeeType: string;
  otp: string;
};

export const customerRouter: Router = express.Router();

// New search customer route
customerRouter.get('/search', fetchUser, async (req: any, res: any) => {
  const { type, query } = req.query;
  const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

  if (!type || !query) {
    return res.status(400).json({ message: 'type and query are required' });
  }

  try {
    const result = await customerService.searchCustomer({
      type: type as string,
      query: query as string,
      clientId,
    });

    if (result) {
      res.status(200).json(result);
    } else {
      res.status(404).json({ message: 'No customer found' });
    }
  } catch (error) {
    console.error('Error searching customer:', error);
    res.status(500).json({ message: 'Server error', error });
  }
});

//get customer by leadId
customerRouter.get<{ leadId: string }, customerDataType>(
  '/lead/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const { leadId } = req.params;
      const customerInfo = await customerService.getCustomerByLeadId({
        leadId,
        clientId,
      });
      res.status(200).send(customerInfo);
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

customerRouter.get(
  '/pincode/:pincode',
  async (req: any, res: any) => {
    try {

      const db = getKnexInstance()

      const pincodeDetails = await db('pincode_list').where({ pincode: req.params.pincode }).select("district" , "statename").first();
      if (!pincodeDetails) {
        return res.status(404).send({ message: 'Pincode not found' });
      }

      res.status(200).send(pincodeDetails);
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);





//update customer by leadId
customerRouter.put<{ leadId: string }, Record<never, never>, customerBodyType>(
  '/update',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      const userId = req.user.user;

      const customer = await customerModel.getCustomerByPhoneNo({
        phoneNo: req.body.mobile,
        clientId,
      });

      await customerModel.updateCustomer({
        ...req.body,
        customerId: customer?.customer_id || '',
        clientId,
      });

      const customerInfo = await customerModel.getCustomerByPhoneNo({
        phoneNo: req.body.mobile,
        clientId,
      });
      await auditLogModel.createLog({
        activity: `Updated customer info for customer ${customerInfo?.customer_id}`,
        userId,
        eventType: 'Update',
        clientId,
      });
      res.status(200).send({ message: 'Customer updated successfully!' });
    } catch (error) {
      //    logger.error(error);
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

customerRouter.put<
  Record<never, never>,
  Record<never, never>,
  { customerId: string; oldPhoneNo: string; newPhoneNo: string }
>('/update-phone', fetchUser, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const userId = req.user.user;

    const { customerId, oldPhoneNo, newPhoneNo } = req.body;

    await customerModel.updateCustomerPhoneNo({
      mobile: newPhoneNo,
      customerId,
      clientId,
    });
    await auditLogModel.createLog({
      activity: `Updated customer phone number for customer ${customerId} from ${oldPhoneNo} to ${newPhoneNo}`,
      userId,
      eventType: 'Update',
      clientId,
    });

    res.status(200).send({ message: 'Customer updated successfully!' });
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Some error occurred!' });
  }
});

customerRouter.get<{ leadId: string }, customerDataType>(
  '/getNameMismatchList',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { limit, offset } = req.query;

      const nameMismatchData = await getNotMatchedCustomerNameMatches({
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
      });
      res.status(200).send(nameMismatchData);
    } catch (error) {
      res.status(500).send({ message: 'Some error occured!' });
    }
  },
);

customerRouter.put(
  '/updateNameMatchStatus',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { customer_id, isApproved, remarks } = req.body;
      const userId = req.user.user;
      const clientId =
        process.env.CLIENT_ID || '7de19504-f422-42dc-bd51-5ed5dfb170c1';

      const userDetails = await userModel.getUser({ userId, clientId });
      if (
        userDetails?.role !== 'Credit_Manager' &&
        userDetails?.role !== 'Admin' &&
        userDetails?.role !== 'Disbursal_Officer'
      ) {
        return res.status(403).send({
          message: 'Access denied',
        });
      }

      if (!customer_id || typeof isApproved !== 'boolean' || !remarks) {
        return res.status(400).send({
          message: 'customer_id, remarks and isApproved (boolean) are required',
        });
      }

      const nameMatchRecords =
        await getCustomerNameMatchByCustomerIdd(customer_id);

      if (!nameMatchRecords || nameMatchRecords.length === 0) {
        return res.status(404).send({
          message: 'No name match records found for this customer',
        });
      }

      const latestRecord = nameMatchRecords[0];

      const status = isApproved ? 'MATCHED' : 'NOT_MATCHED_REJECTED';
      const updateData = {
        id: latestRecord.id,
        status,
        approved_by: userId,
        approved_at: getISTDate(),
        remarks,
      };
      const updatedRecord = await updateCustomerNameMatchStatus(updateData);
      await auditLogModel.createLog({
        activity: `Update Name Match with  ${status} `,
        userId,
        eventType: 'Update',
        clientId,
      });

      res.status(200).send({
        message: 'Name match status updated successfully',
        data: updatedRecord,
      });
    } catch (error) {
      console.error('Error updating name match status:', error);
      res.status(500).send({ message: 'Some error occurred!' });
    }
  },
);

customerRouter.put<{ leadId: string }, customerDataType>(
  '/assignCollectionExecutives',
  fetchUser,
  async (req: any, res: any) => {
    const clientId =
      process.env.CLIENT_ID || '7de19504-f422-42dc-bd51-5ed5dfb170c1';

    try {
      const pendingLoans = await prisma.loan.findMany({
        where: {
          client_id: clientId,
          status: 'Disbursed',
          leads: {
            status: {
              in: ['Disbursed', 'Part_Payment'],
            },
          },
        },
        include: {
          leads: true,
        },
      });

      if (pendingLoans.length === 0) {
        res.status(500).send({ message: 'Some error occurred!' });
      }

      const collectionExecutives = await prisma.users.findMany({
        where: {
          role: 'Collection_Executive',
          status: 'Active',
          client_ids: {
            has: clientId,
          },
        },
      });

      if (collectionExecutives.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No Collection Executives found for this client',
        });
      }

      const leadsToUpdate = pendingLoans
        .filter((loan) => loan.leads)
        .map((loan) => ({
          lead_id: loan.leads.lead_id,
          client_id: clientId,
        }));

      let assignmentCount = 0;
      let executiveIndex = 0;

      for (const lead of leadsToUpdate) {
        const currentExecutive = collectionExecutives[executiveIndex];

        await prisma.leads.update({
          where: {
            lead_id: lead.lead_id,
            client_id: lead.client_id,
          },
          data: {
            collection_user_id: currentExecutive.user_id,
            updated_at: new Date(),
          },
        });

        assignmentCount++;
        executiveIndex = (executiveIndex + 1) % collectionExecutives.length;
      }

      return res.status(200).json({
        success: true,
        message: 'Leads assigned successfully',
        totalLeads: leadsToUpdate.length,
        totalExecutives: collectionExecutives.length,
        assignedCount: assignmentCount,
      });
    } catch (error) {
      console.error('Error assigning collection executives:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to assign collection executives',
      });
    }
  },
);

// Auto withdrawal by lead_id
customerRouter.put(
  '/auto-withdrawal/:leadId',
  fetchUser,
  async (req: any, res: any) => {
    try {
      const { leadId } = req.params;
      const userId = req.user.user;
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

      if (!leadId) {
        return res.status(400).json({
          success: false,
          message: 'lead_id is required',
        });
      }

      const result = await customerService.processAutoWithdrawalByLeadId(leadId);

      if (!result.success) {
        return res.status(400).json(result);
      }

      // Create audit log
      await auditLogModel.createLog({
        activity: `Auto withdrawal processed for lead ${leadId}`,
        userId,
        eventType: 'Update',
        clientId,
      });

      return res.status(200).json(result);
    } catch (error) {
      console.error('Error processing auto withdrawal:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to process auto withdrawal',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  },
);
