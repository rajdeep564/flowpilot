import { ADMIN_PAGE_SIZE, ROLES } from '../config/constants.js';
import * as refreshTokenRepository from '../repositories/refreshToken.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import * as websiteRepository from '../repositories/website.repository.js';
import { AppError, toAppError } from '../utils/appError.js';

export async function listUsers(page) {
  try {
    const [users, total] = await Promise.all([
      userRepository.findUsersPage(page, ADMIN_PAGE_SIZE),
      userRepository.countUsers(),
    ]);
    const counts = await websiteRepository.countWebsitesByUser(users.map(({ _id }) => _id));
    const countByUser = new Map(counts.map(({ _id, count }) => [String(_id), count]));
    return {
      users: users.map((user) => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
        isDisabled: user.isDisabled,
        websiteCount: countByUser.get(String(user._id)) ?? 0,
        createdAt: user.createdAt,
      })),
      total,
      pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    };
  } catch (error) {
    throw toAppError(error, 'Could not load the users');
  }
}

export async function setUserDisabled(userId, isDisabled) {
  try {
    const user = await userRepository.findUserById(userId);
    if (!user) throw new AppError(404, 'User not found');
    // Admins cannot lock out themselves or each other.
    if (user.role === ROLES.ADMIN) throw new AppError(403, 'Admin accounts cannot be disabled');
    await userRepository.updateUserDisabled(userId, isDisabled);
    // Without this, old sessions would work again after the account is enabled.
    if (isDisabled) await refreshTokenRepository.revokeAllUserSessions(userId);
  } catch (error) {
    throw toAppError(error, 'Could not update the user');
  }
}
