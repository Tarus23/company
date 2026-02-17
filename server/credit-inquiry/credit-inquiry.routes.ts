import express, { Router } from 'express';
import CreditInquiryController from './credit-inquiry.controller'
import { fetchUser } from '../middleware/auth.middleware'
export const creditInquiryRouter: Router = express.Router();

//creditInquiryRouter.post('/fetch', fetchUser, CreditInquiryController.fetchCreditInquiry);
creditInquiryRouter.get('/:leadId', fetchUser, CreditInquiryController.getCreditInquirybyLeadId);
creditInquiryRouter.get('/pan/:pan', fetchUser, CreditInquiryController.getCreditInquirybyPanNumber);
creditInquiryRouter.delete('/credit-inquiry/:id',);

export default creditInquiryRouter;
