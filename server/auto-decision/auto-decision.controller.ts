import { Request, Response } from 'express';
import {
  getAutoDecisionByLeadId,
  createAutoDecision,
  updateAutoDecision,
  deleteAutoDecision,
} from './auto-decision.model';
import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';

// Get auto decision by decision_id
export const getAutoDecision = async (req: Request, res: Response) => {
  try {
    // console.log('getAutoDecision called with leadId:', req.params.leadId);
    const leadId = req.params.leadId;
    const decision: any = await getAutoDecisionByLeadId(leadId);

    if (!decision) {
      return sendResponse(res, 'error', 404, 'Auto decision not found', []);
    }

    let data = {
      cibilScore: decision?.score ?? 0,
      decision: decision?.decision,
      LoanAmount: decision?.loan_amount ?? 0,
      riskScore: decision?.cbs_risk_grade_v1 ?? 'N/A',
      breAppoveBank: decision?.bre_mask_approve_bank ?? 0,
      breAmtToGive: decision?.bre_amt_to_give ?? 0,
      customerType: decision?.data?.rows?.[0]?.segment ?? 'N/A',
    };

    return sendResponse(res, 'success', 200, 'Auto decision found', [data]);
  } catch (error: any) {
    console.error(error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred';
    return sendResponse(res, 'error', 500, 'Internal server error', [
      errorMessage,
    ]);
  }
};

// Update an existing auto decision by decision_id
export const updateAutoDecisionRecord = async (req: Request, res: Response) => {
  try {
    const { decisionId } = req.params; // Extract decision_id from URL
    const updateData = req.body;

    const updatedDecision = await updateAutoDecision(decisionId, updateData);

    return sendResponse(
      res,
      'success',
      200,
      'Auto decision updated successfully',
      [updatedDecision],
    );
  } catch (error: any) {
    console.error(error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred';
    return sendResponse(res, 'error', 500, 'Failed to update auto decision', [
      errorMessage,
    ]);
  }
};

// Delete an auto decision by decision_id
export const deleteAutoDecisionRecord = async (req: Request, res: Response) => {
  try {
    const { decisionId } = req.params; // Extract decision_id from URL

    await deleteAutoDecision(decisionId);

    return sendResponse(
      res,
      'success',
      200,
      'Auto decision deleted successfully',
      [],
    );
  } catch (error: any) {
    console.error(error);
    const errorMessage =
      error instanceof Error ? error.message : 'An unexpected error occurred';
    return sendResponse(res, 'error', 500, 'Failed to delete auto decision', [
      errorMessage,
    ]);
  }
};
