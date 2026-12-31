import cron from 'node-cron';
import { MAX_AUDITS_AT_ONCE } from '../config/constants.js';
import { runNextAudit } from '../services/audit.service.js';
import { queueDueAudits } from '../services/schedule.service.js';
import { runNextSuggestion } from '../services/suggestion.service.js';

// Returns a function that starts one more worker, up to the limit. Each worker
// runs jobs one after another until its queue is empty.
function createWorker(runNextJob, maxWorkers) {
  let activeWorkers = 0;
  return async () => {
    if (activeWorkers >= maxWorkers) return;
    activeWorkers += 1;
    try {
      while (await runNextJob());
    } finally {
      activeWorkers -= 1;
    }
  };
}

export function startJobs() {
  cron.schedule('* * * * *', () => queueDueAudits());
  cron.schedule('*/2 * * * * *', createWorker(runNextAudit, MAX_AUDITS_AT_ONCE));
  // One at a time, because the free AI plan allows few requests per minute.
  cron.schedule('*/2 * * * * *', createWorker(runNextSuggestion, 1));
  // Catches up at once on audits that were due while the server was off.
  queueDueAudits();
  console.log('Background jobs started');
}
