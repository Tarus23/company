import express, { Router } from 'express';
import { fetchCustomer } from '../../middleware/customer.auth.middleware';
import { customerModel } from '../../customer/customer.model';
import { ticketModel } from '../../tickets/ticket.model';
//import { logger } from '../../../logger';
import { ticketService } from '../../tickets/ticket.service';
import { ticket_type } from '@prisma/client';
import { novuNotification } from '../../novu/novu.model';

type CustomerTicketType = {
  id: string;
  ticketNumber: string;
  query: string;
  category: ticket_type;
  createdAt: Date;
  updatedAt: Date;
};

export const customerSupportRouter: Router = express.Router();


customerSupportRouter.get<
  Record<never, never>,
  CustomerTicketType[] | { message: string }
>('/get-my-tickets', fetchCustomer, async (req: any, res: any) => {
  try {
    const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;

    const phoneNo = req.phoneNo.phoneNo;

    const customerDetails = await customerModel.getCustomerByPhoneNo({
      phoneNo,
      clientId,
    });

    const tickets = await ticketService.getTicketForCustomer({
      customerId: customerDetails?.customer_id || '',
      clientId,
    });

    res.status(200).send(tickets);
  } catch (error) {
    //    logger.error(error);
    res.status(500).send({ message: 'Something went wrong!' });
  }
});
