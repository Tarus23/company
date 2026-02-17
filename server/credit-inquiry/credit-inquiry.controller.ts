import { creditInquiryModel } from './credit-inquiry.model';



import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';




export async function getCreditInquirybyLeadId(req: any, res: any) {
  try {
    const clientId = req?.clientId;
    const userId = req.user.user;
    const leadId = req.params.leadId;
    const creditData: any = await creditInquiryModel.getCreditInquiriesByLeadId(
      leadId,
      clientId,
    );

    if (creditData.length == 0) {
      return sendResponse(res, 'error', 404, ErrorTypes.NotFound.message, [
        leadId,
      ]);
    }
    // let resultDb = {
    //     inquiry_id: creditData[0]?.inquiry_id || '',
    //     user_id: creditData[0]?.user_id || '',
    //     lead_id: creditData[0]?.lead_id || '',
    //     customer_id: creditData[0]?.customer_id || '',
    //     report_id: creditData[0]?.report_id || '',
    //     inquiry_unique_ref_no: creditData[0]?.inquiry_unique_ref_no || '',
    //     aadhar_number: creditData[0]?.aadhar_number || '',
    //     pan_number: creditData[0]?.pan_number || '',
    //     inquiry_date: creditData[0]?.inquiry_date || new Date(),
    //     status: creditData[0]?.status || '',
    //     credit_score: creditData[0]?.credit_score || 0,
    //     url: creditData[0]?.url || '',
    //     client_id: creditData[0]?.client_id || ''
    // }

    return sendResponse(res, 'success', 200, SuccessStatusCodes[200].meaning, [
      creditData[0]?.data || {},
    ]);
  } catch (error: any) {
    // console.log(error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred';
    // console.log(error);
    return sendResponse(
      res,
      'error',
      ErrorTypes.InternalServerError.status,
      ErrorTypes.InternalServerError.message,
      [error || 'An unexpected error occurred'],
    );
  }
}

export async function getCreditInquirybyPanNumber(req: any, res: any) {
  try {
    const clientId = req?.clientId;
    const userId = req.user.user;
    const panNumber = req.params.pan;
    const creditData =
      await creditInquiryModel.getCreditInquiriesByPanNumberOrAadharNumber({
        panNumber: panNumber,
      });
    if (creditData.length == 0) {
      return sendResponse(res, 'error', 404, ErrorTypes.NotFound.message, [
        panNumber,
      ]);
    }
    let resultDb = {
      inquiry_id: creditData[0]?.inquiry_id || '',
      user_id: creditData[0]?.user_id || '',
      lead_id: creditData[0]?.lead_id || '',
      customer_id: creditData[0]?.customer_id || '',
      report_id: creditData[0]?.report_id || '',
      inquiry_unique_ref_no: creditData[0]?.inquiry_unique_ref_no || '',
      aadhar_number: creditData[0]?.aadhar_number || '',
      pan_number: creditData[0]?.pan_number || '',
      inquiry_date: creditData[0]?.inquiry_date || new Date(),
      status: creditData[0]?.status || '',
      credit_score: creditData[0]?.credit_score || 0,
      url: creditData[0]?.url || '',
      client_id: creditData[0]?.client_id || '',
    };

    return sendResponse(res, 'success', 200, SuccessStatusCodes[200].meaning, [
      resultDb,
    ]);
  } catch (error: any) {
    // console.log(error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred';
    // console.log(errorMessage);
    return sendResponse(
      res,
      'error',
      ErrorTypes.InternalServerError.status,
      ErrorTypes.InternalServerError.message,
      [error?.mesaage || 'An unexpected error occurred'],
    );
  }
}

const CreditInquiryController = {
  getCreditInquirybyLeadId,
  getCreditInquirybyPanNumber,
};
export default CreditInquiryController;
