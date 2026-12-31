import { body } from 'express-validator';
import { PLANS } from '../config/constants.js';

export const changePlanRules = [
  body('plan').isString().bail().isIn(Object.values(PLANS)).withMessage('Choose a plan from the list'),
];
