import express from 'express';
import RazorpayController from './razorpay.Controller';
import { fetchCustomer } from '../middleware/customer.auth.middleware';

const router = express.Router();


// router.get(
//   '/get-payments/:leadId',
//   fetchCustomer,
//   RazorpayController.getPayments,
// );
router.post('/payment-webhook', RazorpayController.paymentWebhook);

export default router;
