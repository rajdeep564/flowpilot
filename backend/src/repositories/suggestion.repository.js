import { AI_LOCK_MS, AI_STATUS } from '../config/constants.js';
import { AuditRun } from '../models/auditRun.model.js';

// Works like claimNextRun: one database step, and expired locks are taken over.
export const claimNextSuggestion = (lockId, now) =>
  AuditRun.findOneAndUpdate(
    {
      $or: [
        { 'ai.status': AI_STATUS.PENDING, 'ai.nextAttemptAt': { $lte: now } },
        { 'ai.status': AI_STATUS.RUNNING, 'ai.lockedUntil': { $lte: now } },
      ],
    },
    {
      $set: {
        'ai.status': AI_STATUS.RUNNING,
        'ai.lockId': lockId,
        'ai.lockedUntil': new Date(now.getTime() + AI_LOCK_MS),
      },
      $inc: { 'ai.attempts': 1 },
    },
    { sort: { priority: -1, 'ai.nextAttemptAt': 1 }, returnDocument: 'after' },
  );

const release = (run, changes) =>
  AuditRun.updateOne(
    { _id: run._id, 'ai.status': AI_STATUS.RUNNING, 'ai.lockId': run.ai.lockId },
    { $set: changes, $unset: { 'ai.lockId': 1, 'ai.lockedUntil': 1 } },
  );

export const completeSuggestion = (run, { issuesKey, summary, suggestions }) =>
  release(run, {
    'ai.status': AI_STATUS.COMPLETED,
    'ai.issuesKey': issuesKey,
    'ai.summary': summary,
    'ai.suggestions': suggestions,
    'ai.failureReason': null,
  });

export const failSuggestion = (run, failureReason) =>
  release(run, { 'ai.status': AI_STATUS.FAILED, 'ai.failureReason': failureReason });

export const retrySuggestion = (run, failureReason, nextAttemptAt) =>
  release(run, {
    'ai.status': AI_STATUS.PENDING,
    'ai.failureReason': failureReason,
    'ai.nextAttemptAt': nextAttemptAt,
  });

export const findSameSuggestion = (website, issuesKey) =>
  AuditRun.findOne({ website, 'ai.status': AI_STATUS.COMPLETED, 'ai.issuesKey': issuesKey })
    .sort({ createdAt: -1 })
    .select('ai');
