import crypto from 'node:crypto';
import {
  AI_STATUS,
  MAX_RUN_ATTEMPTS,
  PLAN_LIMITS,
  RETRY_DELAYS_MS,
  RUN_STATUS,
  RUN_TRIGGER,
} from '../config/constants.js';
import { SiteError } from '../integrations/httpClient.js';
import * as auditRunRepository from '../repositories/auditRun.repository.js';
import { AppError, toAppError } from '../utils/appError.js';
import { alertAuditFailed } from './alert.service.js';
import { crawlSite } from './audit/crawler.js';
import { measurePageSpeed } from './audit/pageSpeed.js';
import { buildReport } from './audit/scoring.js';

const DUPLICATE_KEY = 11000;

// Adds an audit to the queue. The background worker picks it up.
export async function queueManualAudit(websiteId, plan) {
  try {
    return await auditRunRepository.createRun({
      website: websiteId,
      trigger: RUN_TRIGGER.MANUAL,
      priority: PLAN_LIMITS[plan].jobPriority,
    });
  } catch (error) {
    if (error.code === DUPLICATE_KEY) throw new AppError(409, 'An audit is already running');
    throw toAppError(error, 'Could not start the audit');
  }
}

// Only the first failure in a row sends an alert, so a website that stays down
// does not fill the owner's inbox. For manual audits the owner sees the result.
async function failRun(run, reason) {
  const { modifiedCount } = await auditRunRepository.failRun(run, reason);
  if (!modifiedCount || run.trigger !== RUN_TRIGGER.SCHEDULE) return;
  const previous = await auditRunRepository.findPreviousResult(run);
  if (previous?.status !== RUN_STATUS.FAILED) await alertAuditFailed(run.website, reason);
}

async function handleFailure(run, error) {
  const isSiteError = error instanceof SiteError;
  if (!isSiteError) console.error('Audit failed:', error);
  const reason = isSiteError ? error.message : 'Something went wrong during the audit';
  const canRetry = (!isSiteError || error.isTemporary) && run.attempts < MAX_RUN_ATTEMPTS;
  if (!canRetry) return failRun(run, reason);

  const delay = RETRY_DELAYS_MS[run.attempts - 1];
  return auditRunRepository.retryRun(run, reason, new Date(Date.now() + delay));
}

// Runs one audit from the queue. Returns false when there is nothing to do.
// It never throws, so a bad website cannot stop the worker. Tests pass their
// own crawl and PageSpeed functions, and time.
export async function runNextAudit({ crawl = crawlSite, measureSpeed = measurePageSpeed, now = new Date() } = {}) {
  try {
    const run = await auditRunRepository.claimNextRun(crypto.randomUUID(), now);
    if (!run) return false;
    if (!run.website) {
      // The website was deleted just after this audit was queued.
      await auditRunRepository.deleteRun(run._id);
      return true;
    }
    if (run.attempts > MAX_RUN_ATTEMPTS) {
      await failRun(run, 'The audit was interrupted too many times');
      return true;
    }
    try {
      const report = buildReport(await crawl(run.website.url));
      report.pageSpeed = await measureSpeed(report.url);
      const wantsAi = PLAN_LIMITS[run.website.user.plan].aiSuggestions;
      const ai = wantsAi ? { status: AI_STATUS.PENDING, attempts: 0, nextAttemptAt: new Date() } : null;
      await auditRunRepository.completeRun(run, report, ai);
    } catch (error) {
      await handleFailure(run, error);
    }
    return true;
  } catch (error) {
    // The run stays locked, and is picked up again when the lock expires.
    console.error('Could not process the audit queue:', error);
    return false;
  }
}
