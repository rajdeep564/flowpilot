import { RefreshToken } from '../models/refreshToken.model.js';

export const createRefreshToken = (data) => RefreshToken.create(data);

export const findRefreshToken = (tokenHash) => RefreshToken.findOne({ tokenHash });

// Checks and revokes in one step, so two requests cannot both use one token.
export const useRefreshToken = (tokenHash) =>
  RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date() },
  );

export const revokeSession = (sessionId) =>
  RefreshToken.updateMany({ sessionId, revokedAt: null }, { revokedAt: new Date() });

export const revokeAllUserSessions = (user) =>
  RefreshToken.updateMany({ user, revokedAt: null }, { revokedAt: new Date() });
