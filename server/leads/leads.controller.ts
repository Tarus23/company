import { Request, Response } from 'express';
import { userModel } from '../user/user.model';
import {
  sendResponse,
  SuccessStatusCodes,
  ErrorTypes,
} from '../../helper/errorClassification';
import { bulkAssignOverdueLeadsPayload } from './leads.interface';
import { leadsService } from './leads.service';


class LeadsController {

  async bulkAssignOverdueLeads(req: any, res: any): Promise<Response> {
    try {
      const clientId = process.env.CLIENT_ID || '7de19504-f422-42dc-bd51-5ed5dfb170c1';
      const executiveId = req.body.executiveId;
      const userId = req.user.user;
      const leadIds = req.body.leadIds;
      const userDetails = await userModel.getUser({ userId, clientId });
      if (userDetails?.role !== 'Admin' && userDetails?.role !== 'Collection_Manager') {
        return sendResponse(res, 'error', ErrorTypes.BadRequest.status, 'Not Allowed', {});
      }
      if (!leadIds || !executiveId) {
        return sendResponse(res, 'error', ErrorTypes.BadRequest.status, 'leadIds and executiveId are required', {});
      }
      if (!Array.isArray(leadIds)) {
        return sendResponse(res, 'error', ErrorTypes.BadRequest.status, 'leadIds must be an array', {});
      }
      let response;
      const payload: bulkAssignOverdueLeadsPayload = { leadIds, executiveId, clientId };
      
      response = await leadsService.bulkAssignOverdueLeads(payload);

      return sendResponse(res, 'success', 200, 'Bulk assignment completed successfully', response);

    } catch (error: any) {
      console.error('bulkAssignOverdueLeads error:', error);
      return sendResponse(res, 'error', 500, 'Something went wrong!', [{ error: error.message || error }]);
    }
  }

}

export const leadsController = new LeadsController();
