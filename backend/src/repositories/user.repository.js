import { User } from '../models/user.model.js';

export const createUser = (data) => User.create(data);

export const findUserById = (id) => User.findById(id);

export const findUserByEmailWithPassword = (email) =>
  User.findOne({ email }).select('+passwordHash');

export const saveResetToken = (email, resetTokenHash, resetTokenExpiresAt) =>
  User.findOneAndUpdate(
    { email, isDisabled: false },
    { resetTokenHash, resetTokenExpiresAt },
    { returnDocument: 'after' },
  );

// Finds and clears the token in one step, so it can only be used once.
export const resetPasswordWithToken = (resetTokenHash, passwordHash) =>
  User.findOneAndUpdate(
    { resetTokenHash, resetTokenExpiresAt: { $gt: new Date() } },
    { $set: { passwordHash }, $unset: { resetTokenHash: 1, resetTokenExpiresAt: 1 } },
    { returnDocument: 'after' },
  );

export const findUserByStripeCustomer = (stripeCustomerId) => User.findOne({ stripeCustomerId });

export const saveStripeCustomer = (id, stripeCustomerId) =>
  User.updateOne({ _id: id }, { stripeCustomerId });

// Saves only if no other sync has saved since `user` was loaded.
export const saveBilling = (user, { plan, subscription }) =>
  User.findOneAndUpdate(
    // Accounts created before billing existed have no version yet.
    { _id: user._id, billingVersion: user.billingVersion || { $in: [0, null] } },
    { $set: { plan, subscription }, $inc: { billingVersion: 1 } },
    { returnDocument: 'after' },
  );

export const countUsers = () => User.countDocuments();

export const findUsersPage = (page, pageSize) =>
  User.find()
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize);

export const updateUserDisabled = (id, isDisabled) =>
  User.findByIdAndUpdate(id, { isDisabled }, { returnDocument: 'after' });
