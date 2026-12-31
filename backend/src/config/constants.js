const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const ROLES = { USER: 'user', ADMIN: 'admin' };
export const PLANS = { FREE: 'free', PRO: 'pro', BUSINESS: 'business' };

export const ADMIN_PAGE_SIZE = 20;

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 7 * DAY;
export const RESET_TOKEN_TTL_MS = 30 * MINUTE;

export const RUN_STATUS = {
  QUEUED: 'queued',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
};
export const ACTIVE_RUN_STATUSES = [RUN_STATUS.QUEUED, RUN_STATUS.RUNNING];
export const RUN_TRIGGER = { MANUAL: 'manual', SCHEDULE: 'schedule' };

// Time between audits, from the slowest to the fastest.
export const SCHEDULE_INTERVAL_MS = {
  daily: DAY,
  hourly: HOUR,
  every15min: 15 * MINUTE,
};

export const PLAN_LIMITS = {
  [PLANS.FREE]: { websites: 1, schedules: ['daily'], jobPriority: 0, aiSuggestions: false },
  [PLANS.PRO]: { websites: 10, schedules: ['daily', 'hourly'], jobPriority: 0, aiSuggestions: true },
  [PLANS.BUSINESS]: {
    websites: Infinity,
    schedules: ['daily', 'hourly', 'every15min'],
    jobPriority: 1,
    aiSuggestions: true,
  },
};

// US dollars per month. After a change, run `npm run stripe:setup` again.
export const PLAN_PRICES = { [PLANS.FREE]: 0, [PLANS.PRO]: 9, [PLANS.BUSINESS]: 29 };

// Subscription states that keep the paid plan. `past_due` is included because
// Stripe is still retrying the card. If that fails too, the plan becomes Free.
export const PAID_STATUSES = ['active', 'trialing', 'past_due'];

export const MAX_AUDITS_AT_ONCE = 3;
export const MAX_RUN_ATTEMPTS = 3;
export const RETRY_DELAYS_MS = [30 * 1000, 2 * MINUTE];
// Longer than any crawl can take, so an expired lock means the worker crashed.
export const RUN_LOCK_MS = 5 * MINUTE;
export const RUN_HISTORY_LIMIT = 20;

export const AI_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
};
// Tried in order. Each model has its own free daily limit, so the second one
// takes over when the first is used up.
export const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
export const AI_TIMEOUT_MS = 30 * 1000;
export const AI_LOCK_MS = 2 * MINUTE;
export const AI_RETRY_DELAYS_MS = [MINUTE, 5 * MINUTE, 30 * MINUTE, 2 * HOUR];
export const MAX_AI_ATTEMPTS = AI_RETRY_DELAYS_MS.length + 1;

export const CRAWLER_USER_AGENT = 'FlowPilotBot/1.0 (website audit)';
export const CRAWL_TIMEOUT_MS = 10 * 1000;
export const CRAWL_MAX_BYTES = 3 * 1024 * 1024;
export const CRAWL_MAX_INTERNAL_PAGES = 5;
export const ANALYSIS_TIMEOUT_MS = 5 * 1000;
export const ANALYSIS_MAX_MEMORY_MB = 128;
export const PAGESPEED_TIMEOUT_MS = MINUTE;
