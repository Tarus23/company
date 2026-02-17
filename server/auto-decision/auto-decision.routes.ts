import express, { Router } from 'express';
import {
    getAutoDecision,
    updateAutoDecisionRecord,
    deleteAutoDecisionRecord,
} from './auto-decision.controller';
export const autoDecisionRouter: Router = express.Router();


autoDecisionRouter.get('/decision/:leadId', getAutoDecision);
autoDecisionRouter.put('/:decisionId', updateAutoDecisionRecord);
autoDecisionRouter.delete('/:decisionId', deleteAutoDecisionRecord);

export default autoDecisionRouter