import { PLAN_LIMITS, RUN_TRIGGER, SCHEDULE_INTERVAL_MS } from '../config/constants.js';
import * as auditRunRepository from '../repositories/auditRun.repository.js';
import * as websiteRepository from '../repositories/website.repository.js';

const DUPLICATE_KEY = 11000;

export const isScheduleAllowed = (plan, schedule) => PLAN_LIMITS[plan].schedules.includes(schedule);

export const getFirstRunAt = (schedule, now = new Date()) =>
  new Date(now.getTime() + SCHEDULE_INTERVAL_MS[schedule]);

// Keeps the original rhythm. Times missed while the server was off are skipped,
// so there is one catch-up audit and not a long queue of them.
function getNextRunAt(website, now) {
  const { plan } = website.user;
  // A plan can change after the schedule was chosen, so it is checked again here.
  const schedule = isScheduleAllowed(plan, website.schedule)
    ? website.schedule
    : PLAN_LIMITS[plan].schedules.at(-1);
  const interval = SCHEDULE_INTERVAL_MS[schedule];
  const plannedAt = website.nextRunAt.getTime();
  const missed = Math.floor((now.getTime() - plannedAt) / interval);
  return new Date(plannedAt + (missed + 1) * interval);
}

async function queueScheduledAudit(website) {
  try {
    await auditRunRepository.createRun({
      website: website._id,
      trigger: RUN_TRIGGER.SCHEDULE,
      scheduleKey: `${website._id}:${website.nextRunAt.toISOString()}`,
      priority: PLAN_LIMITS[website.user.plan].jobPriority,
    });
  } catch (error) {
    // This audit is already saved, or another one is running. Both are fine.
    if (error.code !== DUPLICATE_KEY) throw error;
  }
}

// Queues an audit for every website whose time has come. If the server crashes
// between the two steps, the next call repeats them and scheduleKey stops a duplicate.
export async function queueDueAudits(now = new Date()) {
  try {
    for (const website of await websiteRepository.findDueWebsites(now)) {
      try {
        if (!website.user.isDisabled) await queueScheduledAudit(website);
        await websiteRepository.moveToNextRun(website._id, website.nextRunAt, getNextRunAt(website, now));
      } catch (error) {
        console.error(`Could not schedule website ${website._id}:`, error);
      }
    }
  } catch (error) {
    console.error('Could not check the schedules:', error);
  }
}
