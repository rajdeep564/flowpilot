import {
  RUN_HISTORY_LIMIT,
  RUN_LOCK_MS,
  RUN_STATUS,
} from '../config/constants.js';
import { AuditRun } from '../models/auditRun.model.js';

export const createRun = (data) => AuditRun.create(data);

// Takes the next waiting run, or one whose worker crashed and let its lock
// expire. This is one database step, so two workers never get the same run.
export const claimNextRun = (lockId, now) =>
  AuditRun.findOneAndUpdate(
    {
      $or: [
        { status: RUN_STATUS.QUEUED, nextAttemptAt: { $lte: now } },
        { status: RUN_STATUS.RUNNING, lockedUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        status: RUN_STATUS.RUNNING,
        lockId,
        lockedUntil: new Date(now.getTime() + RUN_LOCK_MS),
        startedAt: now,
      },
      $inc: { attempts: 1 },
    },
    { sort: { priority: -1, nextAttemptAt: 1 }, returnDocument: 'after' },
  ).populate({ path: 'website', populate: 'user' });

// Only the worker that holds the lock can save a result. A slow worker that
// lost its lock changes nothing.
const releaseRun = (run, changes) =>
  AuditRun.updateOne(
    { _id: run._id, status: RUN_STATUS.RUNNING, lockId: run.lockId },
    { $set: changes, $unset: { lockId: 1, lockedUntil: 1 } },
  );

// The report and the request for AI suggestions are saved together.
export const completeRun = (run, report, ai) =>
  releaseRun(run, {
    status: RUN_STATUS.COMPLETED,
    report,
    ...(ai && { ai }),
    failureReason: null,
    finishedAt: new Date(),
  });

export const failRun = (run, failureReason) =>
  releaseRun(run, { status: RUN_STATUS.FAILED, failureReason, finishedAt: new Date() });

export const retryRun = (run, failureReason, nextAttemptAt) =>
  releaseRun(run, { status: RUN_STATUS.QUEUED, failureReason, nextAttemptAt });

// Recent runs, newest first, with only the score from each report.
export const findRunHistory = (website) =>
  AuditRun.find({ website })
    .sort({ createdAt: -1 })
    .limit(RUN_HISTORY_LIMIT)
    .select('status trigger attempts nextAttemptAt createdAt finishedAt failureReason report.overallScore');

export const findLatestCompletedRun = (website) =>
  AuditRun.findOne({ website, status: RUN_STATUS.COMPLETED }).sort({ createdAt: -1 });

// One small summary per website, for the websites list.
export const findLatestRunSummaries = (websiteIds) =>
  AuditRun.aggregate([
    { $match: { website: { $in: websiteIds } } },
    { $sort: { website: 1, createdAt: -1 } },
    {
      $group: {
        _id: '$website',
        status: { $first: '$status' },
        attempts: { $first: '$attempts' },
        score: { $first: '$report.overallScore' },
        finishedAt: { $first: '$finishedAt' },
      },
    },
  ]);

export const findPreviousResult = (run) =>
  AuditRun.findOne({
    website: run.website._id,
    _id: { $ne: run._id },
    status: { $in: [RUN_STATUS.COMPLETED, RUN_STATUS.FAILED] },
  })
    .sort({ createdAt: -1 })
    .select('status');

export const deleteWebsiteRuns = (website) => AuditRun.deleteMany({ website });

export const deleteRun = (id) => AuditRun.deleteOne({ _id: id });
