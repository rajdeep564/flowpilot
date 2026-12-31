import * as authService from '../services/auth.service.js';
import { ROLES } from '../config/constants.js';
import { AppError } from '../utils/appError.js';
import { verifyAccessToken } from '../utils/tokens.js';

// Loads the user on every request, so a disabled account is blocked at once.
export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  let payload;
  try {
    if (scheme !== 'Bearer') throw new Error('No access token');
    payload = verifyAccessToken(token);
  } catch {
    throw new AppError(401, 'Please log in');
  }
  req.user = await authService.getActiveUser(payload.sub);
  next();
}

// Use after requireAuth.
export function requireAdmin(req, res, next) {
  if (req.user.role !== ROLES.ADMIN) throw new AppError(403, 'Only admins can do this');
  next();
}
