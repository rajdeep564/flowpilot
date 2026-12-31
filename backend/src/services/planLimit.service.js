import { PLAN_LIMITS } from '../config/constants.js';
import * as userRepository from '../repositories/user.repository.js';
import * as websiteRepository from '../repositories/website.repository.js';
import { getFirstRunAt } from './schedule.service.js';

// After a downgrade the oldest websites stay active and the rest are paused.
// Nothing is deleted, so an upgrade brings them all back.
async function applyLimits(userId, plan) {
  const { websites, schedules } = PLAN_LIMITS[plan];
  if (websites === Infinity) {
    await websiteRepository.resumeAllWebsites(userId);
  } else {
    const active = await websiteRepository.findOldestWebsites(userId, websites);
    await websiteRepository.pauseAllExcept(userId, active.map(({ _id }) => _id));
  }
  const fastest = schedules.at(-1);
  await websiteRepository.replaceSchedules(userId, schedules, fastest, getFirstRunAt(fastest));
}

// Makes a user's websites fit their current plan. The plan is checked again at
// the end, because it can change while the websites are being updated.
export async function applyPlanLimits(userId) {
  let { plan } = await userRepository.findUserById(userId);
  for (;;) {
    await applyLimits(userId, plan);
    const user = await userRepository.findUserById(userId);
    if (user.plan === plan) return;
    plan = user.plan;
  }
}
