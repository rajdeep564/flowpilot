import { env } from '../config/env.js';
import { REFRESH_TOKEN_TTL_MS } from '../config/constants.js';
import * as authService from '../services/auth.service.js';

const REFRESH_COOKIE = 'refreshToken';
const cookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'lax',
  path: '/api/auth',
};

function sendSession(res, statusCode, { user, accessToken, refreshToken }) {
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: REFRESH_TOKEN_TTL_MS });
  res.status(statusCode).json({ user, accessToken });
}

export async function signup(req, res) {
  sendSession(res, 201, await authService.signup(req.body));
}

export async function login(req, res) {
  sendSession(res, 200, await authService.login(req.body));
}

export async function refresh(req, res) {
  sendSession(res, 200, await authService.refresh(req.cookies[REFRESH_COOKIE]));
}

export async function logout(req, res) {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.status(204).end();
}

export async function forgotPassword(req, res) {
  await authService.requestPasswordReset(req.body.email);
  res.json({ message: 'If that email has an account, a reset link is on its way' });
}

export async function resetPassword(req, res) {
  await authService.resetPassword(req.body);
  res.json({ message: 'Password updated. Please log in' });
}

export function me(req, res) {
  res.json({ user: req.user });
}
