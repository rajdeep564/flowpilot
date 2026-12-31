import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { REFRESH_TOKEN_TTL_MS, RESET_TOKEN_TTL_MS } from '../config/constants.js';
import { sendEmail } from '../integrations/email.js';
import * as refreshTokenRepository from '../repositories/refreshToken.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { AppError, toAppError } from '../utils/appError.js';
import { createRandomToken, hashToken, signAccessToken } from '../utils/tokens.js';

const BCRYPT_ROUNDS = 12;
const DUPLICATE_KEY = 11000;

// Compared against when the email is unknown, so both cases take equally long
// and response time does not reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const toPublicUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role,
  plan: user.plan,
});

async function issueTokens(user, sessionId = crypto.randomUUID()) {
  const refreshToken = createRandomToken();
  await refreshTokenRepository.createRefreshToken({
    user: user._id,
    sessionId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });
  return { user: toPublicUser(user), accessToken: signAccessToken(user._id), refreshToken };
}

export async function signup({ name, email, password }) {
  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await userRepository.createUser({ name, email, passwordHash });
    return await issueTokens(user);
  } catch (error) {
    if (error.code === DUPLICATE_KEY) {
      throw new AppError(409, 'An account with this email already exists');
    }
    throw toAppError(error, 'Could not create your account');
  }
}

export async function login({ email, password }) {
  try {
    const user = await userRepository.findUserByEmailWithPassword(email);
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordMatches) throw new AppError(401, 'Wrong email or password');
    if (user.isDisabled) throw new AppError(403, 'This account has been disabled');
    return await issueTokens(user);
  } catch (error) {
    throw toAppError(error, 'Could not log you in');
  }
}

export async function refresh(refreshToken) {
  try {
    if (!refreshToken) throw new AppError(401, 'Please log in');
    const tokenHash = hashToken(refreshToken);
    const usedToken = await refreshTokenRepository.useRefreshToken(tokenHash);

    if (!usedToken) {
      // An already used token means it may be stolen, so end that whole session.
      const oldToken = await refreshTokenRepository.findRefreshToken(tokenHash);
      if (oldToken) await refreshTokenRepository.revokeSession(oldToken.sessionId);
      throw new AppError(401, 'Your session has expired. Please log in again');
    }

    const user = await userRepository.findUserById(usedToken.user);
    if (!user || user.isDisabled) throw new AppError(401, 'Please log in');
    return await issueTokens(user, usedToken.sessionId);
  } catch (error) {
    throw toAppError(error, 'Could not refresh your session');
  }
}

export async function logout(refreshToken) {
  try {
    if (!refreshToken) return;
    const token = await refreshTokenRepository.findRefreshToken(hashToken(refreshToken));
    if (token) await refreshTokenRepository.revokeSession(token.sessionId);
  } catch (error) {
    throw toAppError(error, 'Could not log you out');
  }
}

export async function requestPasswordReset(email) {
  try {
    const token = createRandomToken();
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    const user = await userRepository.saveResetToken(email, hashToken(token), expiresAt);
    // The caller gets the same reply either way, so emails cannot be guessed.
    if (!user) return;
    await sendEmail({
      to: user.email,
      subject: 'Reset your FlowPilot password',
      text: `Open this link within 30 minutes:\n${env.clientUrl}/reset-password?token=${token}`,
    });
  } catch (error) {
    throw toAppError(error, 'Could not send the reset email');
  }
}

export async function resetPassword({ token, password }) {
  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await userRepository.resetPasswordWithToken(hashToken(token), passwordHash);
    if (!user) throw new AppError(400, 'This reset link is invalid or has expired');
    await refreshTokenRepository.revokeAllUserSessions(user._id);
  } catch (error) {
    throw toAppError(error, 'Could not reset your password');
  }
}

export async function getActiveUser(userId) {
  try {
    const user = await userRepository.findUserById(userId);
    if (!user || user.isDisabled) throw new AppError(401, 'Please log in');
    return toPublicUser(user);
  } catch (error) {
    throw toAppError(error, 'Could not load your account');
  }
}
