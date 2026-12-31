import { body } from 'express-validator';

const email = body('email')
  .isString().bail()
  .trim().toLowerCase()
  .isEmail()
  .withMessage('Enter a valid email');

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected.
const newPassword = body('password')
  .isString().bail()
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  .custom((value) => Buffer.byteLength(value) <= 72).withMessage('Password is too long');

export const signupRules = [
  body('name')
    .isString().bail()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage('Enter your name (up to 80 characters)'),
  email,
  newPassword,
];

export const loginRules = [
  email,
  body('password').isString().bail().notEmpty().withMessage('Enter your password'),
];

export const forgotPasswordRules = [email];

export const resetPasswordRules = [
  body('token').isString().bail().notEmpty().withMessage('The reset link is incomplete'),
  newPassword,
];
