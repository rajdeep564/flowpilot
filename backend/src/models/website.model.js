import mongoose from 'mongoose';
import { SCHEDULE_INTERVAL_MS } from '../config/constants.js';

const websiteSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    url: { type: String, required: true },
    schedule: { type: String, enum: Object.keys(SCHEDULE_INTERVAL_MS), default: 'daily' },
    // Set when the owner's plan allows fewer websites than they have.
    isPaused: { type: Boolean, default: false },
    nextRunAt: { type: Date, required: true, index: true },
  },
  { timestamps: true },
);

websiteSchema.index({ user: 1, url: 1 }, { unique: true });

export const Website = mongoose.model('Website', websiteSchema);
