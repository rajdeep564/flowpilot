import mongoose from 'mongoose';
import { ACTIVE_RUN_STATUSES, AI_STATUS, RUN_STATUS, RUN_TRIGGER } from '../config/constants.js';

// The AI step has its own status, so an AI problem never affects a saved report.
const aiSchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(AI_STATUS), required: true },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, required: true },
    lockId: String,
    lockedUntil: Date,
    failureReason: String,
    // Identifies the exact issues found, to reuse suggestions when nothing changed.
    issuesKey: String,
    summary: String,
    suggestions: { type: [mongoose.Schema.Types.Mixed], default: undefined },
  },
  { _id: false },
);

const auditRunSchema = new mongoose.Schema(
  {
    website: { type: mongoose.Schema.Types.ObjectId, ref: 'Website', required: true },
    status: { type: String, enum: Object.values(RUN_STATUS), default: RUN_STATUS.QUEUED },
    trigger: { type: String, enum: Object.values(RUN_TRIGGER), required: true },
    // Website id + planned time. Unique, so one planned audit is never saved twice.
    scheduleKey: String,
    priority: { type: Number, default: 0 },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    // Held by the worker that is running this audit.
    lockId: String,
    lockedUntil: Date,
    startedAt: Date,
    finishedAt: Date,
    failureReason: String,
    // The full JSON report built by services/audit/scoring.js.
    report: mongoose.Schema.Types.Mixed,
    // Only set for plans that include AI suggestions.
    ai: aiSchema,
  },
  { timestamps: true },
);

auditRunSchema.index({ website: 1, createdAt: -1 });
auditRunSchema.index({ status: 1, priority: -1, nextAttemptAt: 1 });
auditRunSchema.index({ 'ai.status': 1, priority: -1, 'ai.nextAttemptAt': 1 });
auditRunSchema.index({ scheduleKey: 1 }, { unique: true, sparse: true });

// The database allows only one queued or running audit per website.
auditRunSchema.index(
  { website: 1 },
  {
    name: 'one_active_run_per_website',
    unique: true,
    partialFilterExpression: { status: { $in: ACTIVE_RUN_STATUSES } },
  },
);

export const AuditRun = mongoose.model('AuditRun', auditRunSchema);
