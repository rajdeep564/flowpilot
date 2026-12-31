import { PLAN_LIMITS } from '../config/constants.js';
import { assertPublicUrl, fetchUrl, SiteError } from '../integrations/httpClient.js';
import * as auditRunRepository from '../repositories/auditRun.repository.js';
import * as websiteRepository from '../repositories/website.repository.js';
import { AppError, toAppError } from '../utils/appError.js';
import { queueManualAudit } from './audit.service.js';
import { applyPlanLimits } from './planLimit.service.js';
import { getFirstRunAt, isScheduleAllowed } from './schedule.service.js';

const DUPLICATE_KEY = 11000;
const isAtLimit = (count, plan) => count >= PLAN_LIMITS[plan].websites;
const limitReached = (plan) => {
  const { websites } = PLAN_LIMITS[plan];
  return new AppError(
    403,
    `Your plan includes ${websites} website${websites === 1 ? '' : 's'}. Upgrade to add more`,
  );
};
const alreadyAdded = () => new AppError(409, 'You have already added this website');

const toPublicWebsite = (website) => ({
  id: String(website._id),
  url: website.url,
  schedule: website.schedule,
  nextRunAt: website.nextRunAt,
  isPaused: website.isPaused,
  createdAt: website.createdAt,
});

const toPublicAi = (ai) =>
  ai && {
    status: ai.status,
    attempts: ai.attempts,
    nextAttemptAt: ai.nextAttemptAt,
    failureReason: ai.failureReason,
    summary: ai.summary,
    suggestions: ai.suggestions,
  };

const toPublicRun = (run) => ({
  id: String(run._id),
  status: run.status,
  trigger: run.trigger,
  attempts: run.attempts,
  nextAttemptAt: run.nextAttemptAt,
  createdAt: run.createdAt,
  finishedAt: run.finishedAt,
  failureReason: run.failureReason,
  score: run.report?.overallScore,
});

function parseUrl(input) {
  if (!URL.canParse(input)) throw new SiteError('Enter a valid website URL, such as example.com');
  const url = new URL(input);
  url.hash = '';
  assertPublicUrl(url);
  return url.href;
}

async function checkIsLive(url) {
  const { status } = await fetchUrl(url);
  // 401, 403 and 429 still prove that the website exists.
  if (status === 404 || status === 410 || status >= 500) {
    throw new SiteError(`The website returned an error (status ${status})`);
  }
}

// Accepts "example.com" too: tries https first, then http.
async function findLiveUrl(input) {
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(input)) {
    const url = parseUrl(input);
    await checkIsLive(url);
    return url;
  }
  const httpsUrl = parseUrl(`https://${input}`);
  try {
    await checkIsLive(httpsUrl);
    return httpsUrl;
  } catch (httpsError) {
    const httpUrl = parseUrl(`http://${input}`);
    try {
      await checkIsLive(httpUrl);
      return httpUrl;
    } catch {
      throw httpsError;
    }
  }
}

export async function addWebsite(user, input) {
  try {
    if (isAtLimit(await websiteRepository.countWebsites(user.id), user.plan)) throw limitReached(user.plan);
    const url = await findLiveUrl(input);
    if (await websiteRepository.findUserWebsiteByUrl(user.id, url)) throw alreadyAdded();
    const website = await websiteRepository.createWebsite({
      user: user.id,
      url,
      nextRunAt: getFirstRunAt('daily'),
    });
    // Counted again after saving, so two requests at once cannot pass the limit.
    if ((await websiteRepository.countWebsites(user.id)) > PLAN_LIMITS[user.plan].websites) {
      await websiteRepository.deleteWebsite(user.id, website._id);
      throw limitReached(user.plan);
    }
    await queueManualAudit(website._id, user.plan);
    return toPublicWebsite(website);
  } catch (error) {
    if (error instanceof SiteError) throw new AppError(400, error.message);
    if (error.code === DUPLICATE_KEY) throw alreadyAdded();
    throw toAppError(error, 'Could not add the website');
  }
}

export async function listWebsites(user) {
  try {
    const websites = await websiteRepository.findWebsitesByUser(user.id);
    const runs = await auditRunRepository.findLatestRunSummaries(websites.map(({ _id }) => _id));
    const runByWebsite = new Map(runs.map(({ _id, ...run }) => [String(_id), run]));
    return websites.map((website) => ({
      ...toPublicWebsite(website),
      latestRun: runByWebsite.get(String(website._id)) ?? null,
    }));
  } catch (error) {
    throw toAppError(error, 'Could not load your websites');
  }
}

async function findOwnWebsite(user, websiteId) {
  const website = await websiteRepository.findUserWebsite(user.id, websiteId);
  if (!website) throw new AppError(404, 'Website not found');
  return website;
}

async function findActiveWebsite(user, websiteId) {
  const website = await findOwnWebsite(user, websiteId);
  if (website.isPaused) throw new AppError(403, 'This website is paused. Upgrade your plan to use it');
  return website;
}

export async function getWebsite(user, websiteId) {
  try {
    const website = await findOwnWebsite(user, websiteId);
    const [runs, completedRun] = await Promise.all([
      auditRunRepository.findRunHistory(websiteId),
      auditRunRepository.findLatestCompletedRun(websiteId),
    ]);
    return {
      ...toPublicWebsite(website),
      allowedSchedules: PLAN_LIMITS[user.plan].schedules,
      hasAiSuggestions: PLAN_LIMITS[user.plan].aiSuggestions,
      runs: runs.map(toPublicRun),
      // The last good report stays visible when a newer audit fails.
      latestReport: completedRun && {
        finishedAt: completedRun.finishedAt,
        ai: toPublicAi(completedRun.ai),
        ...completedRun.report,
      },
    };
  } catch (error) {
    throw toAppError(error, 'Could not load the website');
  }
}

export async function updateSchedule(user, websiteId, schedule) {
  try {
    await findActiveWebsite(user, websiteId);
    if (!isScheduleAllowed(user.plan, schedule)) {
      throw new AppError(403, 'Your plan does not include this schedule. Upgrade to use it');
    }
    await websiteRepository.updateWebsiteSchedule(user.id, websiteId, schedule, getFirstRunAt(schedule));
  } catch (error) {
    throw toAppError(error, 'Could not change the schedule');
  }
}

// Reports belong to one address, so a new address starts with an empty history.
export async function changeUrl(user, websiteId, input) {
  try {
    const website = await findActiveWebsite(user, websiteId);
    const url = await findLiveUrl(input);
    if (url === website.url) return toPublicWebsite(website);
    const updated = await websiteRepository.updateWebsiteUrl(user.id, websiteId, url);
    if (!updated) throw new AppError(404, 'Website not found');
    await auditRunRepository.deleteWebsiteRuns(websiteId);
    await queueManualAudit(websiteId, user.plan);
    return toPublicWebsite(updated);
  } catch (error) {
    if (error instanceof SiteError) throw new AppError(400, error.message);
    if (error.code === DUPLICATE_KEY) throw alreadyAdded();
    throw toAppError(error, 'Could not change the website');
  }
}

export async function deleteWebsite(user, websiteId) {
  try {
    await findOwnWebsite(user, websiteId);
    await websiteRepository.deleteWebsite(user.id, websiteId);
    await auditRunRepository.deleteWebsiteRuns(websiteId);
    // The free place goes to the next paused website, if there is one.
    await applyPlanLimits(user.id);
  } catch (error) {
    throw toAppError(error, 'Could not delete the website');
  }
}

export async function auditWebsite(user, websiteId) {
  try {
    await findActiveWebsite(user, websiteId);
    return toPublicRun(await queueManualAudit(websiteId, user.plan));
  } catch (error) {
    throw toAppError(error, 'Could not start the audit');
  }
}
