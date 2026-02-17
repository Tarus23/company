import express, { Router } from 'express';
import { fetchUser } from '../middleware/auth.middleware';
import { remarksService } from './remarks.service';
import { userModel } from '../user/user.model';
import { roles } from '../../types/prisma-enums';

export const remarksRouter: Router = express.Router();

// Add a remark
remarksRouter.post<
  { leadId: string },
  { message: string } | { id: string },
  { remarkType: string; remarkOne: string; remarkTwo?: string }
>('/add/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const { remarkType, remarkOne, remarkTwo } = req.body;
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    // Resolve user and enforce allowed roles
    const userId = req.user.user;
    const userDetails = await userModel.getUser({ userId, clientId });
    const role = userDetails?.role as roles;
    const allowed: roles[] = ['Admin', 'Tele_Caller', 'Credit_Manager', 'Collection_Executive' , 'Loan_Officer' , 'Collection_Manager' , 'Recovery_Team' , 'PD_Team' , 'Disbursal_Officer' , 'Customer_Executive' ];
    if (!allowed.includes(role)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const created = await remarksService.addRemark({
      leadId,
      userId,
      remarkType, // From dropdown selection
      remarkOne,
      remarkTwo,
      clientId,
    });

    return res.status(200).send({ message: 'Remark added', id: created.remark_id });
  } catch (error: any) {
    return res.status(400).send({ message: error.message || 'Some error occured' });
  }
});

// Get remarks (paginated) for a lead
remarksRouter.get<
  { leadId: string },
  { items: any[]; total: number } | { message: string },
  Record<never, never>,
  { limit?: string; offset?: string }
>('/list/:leadId', fetchUser, async (req: any, res: any) => {
  try {
    const { leadId } = req.params;
    const limit = Number(req.query.limit || 10);
    const offset = Number(req.query.offset || 0);
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const data = await remarksService.getRemarks({ leadId, clientId, limit, offset });
    return res.status(200).send(data);
  } catch (error) {
    return res.status(500).send({ message: 'Some error occured' });
  }
}); 