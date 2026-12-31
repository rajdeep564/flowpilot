import { body, param, query } from 'express-validator';

export const listUsersRules = [
  query('page').optional().isInt({ min: 1, max: 100000 }).withMessage('Invalid page'),
];

export const updateUserRules = [
  param('id').isMongoId().withMessage('Invalid user id'),
  body('isDisabled').isBoolean({ strict: true }).withMessage('Must be true or false'),
];
