import express, { Router } from 'express';
import MandateController from './mandate.controller';
import { fetchCustomer } from '../middleware/customer.auth.middleware';
import { fetchUser } from '../middleware/auth.middleware';
import mandateController from './mandate.controller';

export const mandateRouter: Router = express.Router();


mandateRouter.post(
  '/getMandateToken',
  fetchUser,
  MandateController.getMandateTokens,
);
mandateRouter.get(
  '/getMandateStatus',
  fetchCustomer,
  MandateController.getMandateStatus,
);
mandateRouter.get(
  '/getMandateDetail/:leadId',
  fetchUser,
  MandateController.getMandateDetail,
);
mandateRouter.get('/getBankData', fetchCustomer, MandateController.getBankData);
mandateRouter.get(
  '/getBankDetails/:leadId',
  fetchUser,
  mandateController.getBankDetailsData,
);
mandateRouter.post(
  '/getCustomerBank',
  fetchUser,
  MandateController.getCustomerBank,
);
mandateRouter.post(
  '/updateBankData',
  fetchCustomer,
  MandateController.updateBankData,
);
mandateRouter.put(
  '/capture/:mandate_customer_id',
  fetchUser,
  MandateController.captureMandate,
);

export default mandateRouter;
