import { customerModel } from '../customer/customer.model';
import {
  ErrorTypes,
  sendResponse,
  SuccessStatusCodes,
} from '../../helper/errorClassification';
import { emiModel } from './emi.model';

class EmiController {
  async emiPayment(req: any, res: any) {
    try {
      const { emiId, amount, paidDate, transactionId, modePayment } = req.body;

      const response = await emiModel.updateEmiPaymentAndStatus({
        emiId,
        amount,
        paidDate,
        transactionId,
        modePayment,
      });

      return sendResponse(
        res,
        'success',
        200,
        SuccessStatusCodes[200].meaning,
        response,
      );
    } catch (error) {
      console.error('Error processing webhook:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Internal Server Error.',
      );
    }
  }

  async getEmis(req: any, res: any) {
    try {
      const clientId = req.clientId ? req.clientId : process.env.CLIENT_ID;
      const phoneNo = req?.phoneNo?.phoneNo;
      const { loan_id } = req.params;

      if (!loan_id) {
        console.error('Loan Id is required:');
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          'Loan Id is required.',
        );
      }

      // Fetch Customer
      let customer: any;
      try {
        customer = await customerModel.getCustomerByPhoneNo({
          clientId,
          phoneNo,
        });
        if (!customer)
          return sendResponse(
            res,
            'error',
            ErrorTypes.NotFound.status,
            'Customer not found.',
          );
      } catch (error) {
        console.error('Error fetching customer:', error);
        return sendResponse(
          res,
          'error',
          ErrorTypes.InternalServerError.status,
          'Error fetching customer.',
        );
      }
      const emis = await emiModel.getEMIsForLoanNo({
        clientId: clientId,
        loanNo: loan_id,
      });

      return sendResponse(
        res,
        'success',
        200,
        SuccessStatusCodes[200].meaning,
        emis,
      );
    } catch (error) {
      console.error('Error processing webhook:', error);
      return sendResponse(
        res,
        'error',
        ErrorTypes.InternalServerError.status,
        'Internal Server Error.',
      );
    }
  }
}

export default new EmiController();
