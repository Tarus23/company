import express, { Router } from 'express';
import EmiController from './emi.contoller';
import { fetchCustomer } from '../middleware/customer.auth.middleware';

export const emiRouter: Router = express.Router();

emiRouter.post('/emi-payment',fetchCustomer, EmiController.emiPayment);
emiRouter.get('/get-emis/:loan_id',fetchCustomer, EmiController.getEmis);


export default emiRouter;
