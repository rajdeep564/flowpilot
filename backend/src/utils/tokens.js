import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCESS_TOKEN_TTL_SECONDS } from '../config/constants.js';

export const createRandomToken = () => crypto.randomBytes(32).toString('hex');

// Refresh and reset tokens are stored only as hashes, so a leaked database
// cannot be used to log in.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const signAccessToken = (userId) =>
  jwt.sign({}, env.jwtAccessSecret, {
    subject: String(userId),
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    algorithm: 'HS256',
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
