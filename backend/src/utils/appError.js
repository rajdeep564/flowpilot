// An error that is safe to show to the user.
export class AppError extends Error {
  constructor(statusCode, message, options) {
    super(message, options);
    this.statusCode = statusCode;
  }
}

// Used in service catch blocks: keeps errors we threw on purpose, and hides
// the details of unexpected ones behind a general message.
export function toAppError(error, message) {
  if (error instanceof AppError) return error;
  return new AppError(500, message, { cause: error });
}
