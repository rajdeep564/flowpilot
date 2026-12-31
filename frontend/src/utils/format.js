export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Without the year, for tables and stat cards.
export const formatShortDate = (value) =>
  new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const formatDay = (value) => new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });

export const formatSize = (bytes) => `${Math.round(bytes / 1024)} KB`;

export const formatUrl = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

export const isRunActive = (run) => ['queued', 'running'].includes(run?.status);

export const formatCategory = (category) =>
  category === 'seo' ? 'SEO' : category[0].toUpperCase() + category.slice(1);

// Back in the queue after a failed attempt.
export const isRunRetrying = (run) => run?.status === 'queued' && run.attempts > 0;

export const isAiRetrying = (ai) => ai?.status === 'pending' && ai.attempts > 0;

export const isAiActive = (ai) =>
  ai?.status === 'running' || (ai?.status === 'pending' && ai.attempts === 0);
