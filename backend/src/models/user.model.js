import mongoose from 'mongoose';
import { PLANS, ROLES } from '../config/constants.js';

// A copy of the subscription in Stripe. Only billing.service.js changes it.
const subscriptionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    itemId: { type: String, required: true },
    status: { type: String, required: true },
    renewsAt: Date,
    endsAt: Date,
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.USER },
    plan: { type: String, enum: Object.values(PLANS), default: PLANS.FREE },
    stripeCustomerId: { type: String, unique: true, sparse: true },
    subscription: { type: subscriptionSchema, default: null },
    // Goes up with every sync, so an older sync cannot overwrite a newer one.
    billingVersion: { type: Number, default: 0 },
    isDisabled: { type: Boolean, default: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
