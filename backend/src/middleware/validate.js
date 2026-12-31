import { validationResult } from 'express-validator';

// Runs after the rules and replies with one message per invalid field.
export function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const fields = {};
  for (const { path, msg } of errors.array({ onlyFirstError: true })) fields[path] = msg;
  res.status(400).json({ message: 'Please check the form', fields });
}
