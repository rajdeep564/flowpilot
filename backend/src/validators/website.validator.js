import { body, param } from 'express-validator';
import { SCHEDULE_INTERVAL_MS } from '../config/constants.js';

export const addWebsiteRules = [
  body('url')
    .isString().bail()
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Enter a website URL'),
];

export const websiteIdRules = [param('id').isMongoId().withMessage('Invalid website id')];

export const updateWebsiteRules = [
  ...websiteIdRules,
  body('schedule')
    .isString().bail()
    .isIn(Object.keys(SCHEDULE_INTERVAL_MS))
    .withMessage('Choose a schedule from the list'),
];

export const changeUrlRules = [...websiteIdRules, ...addWebsiteRules];
