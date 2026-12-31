import { AppError } from '../utils/appError.js';

export function notFound(req, res) {
  res.status(404).json({ message: 'Not found' });
}

// Every error ends up here, so all error replies have the same shape.
// Express recognises error handlers by their four arguments.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON' });
  }
  const statusCode = error.statusCode ?? 500;
  if (statusCode >= 500) console.error(error);
  const message = error instanceof AppError ? error.message : 'Something went wrong';
  res.status(statusCode).json({ message });
}
