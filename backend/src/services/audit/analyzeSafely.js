import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ANALYSIS_MAX_MEMORY_MB, ANALYSIS_TIMEOUT_MS } from '../../config/constants.js';
import { SiteError } from '../../integrations/httpClient.js';

const WORKER_FILE = fileURLToPath(new URL('./pageWorker.js', import.meta.url));

// A page can be built to keep an HTML parser busy for minutes or to use up the
// memory. In its own process it cannot slow down or crash the API. The process
// is stopped at the limits below, and gets none of our keys.
export function analyzeSafely(response) {
  return new Promise((resolve, reject) => {
    const worker = fork(WORKER_FILE, {
      env: {},
      execArgv: [`--max-old-space-size=${ANALYSIS_MAX_MEMORY_MB}`],
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      timeout: ANALYSIS_TIMEOUT_MS,
      killSignal: 'SIGKILL',
    });
    const fail = () => reject(new SiteError('The page is too complex to check'));
    worker.once('message', resolve);
    worker.once('error', fail);
    // After a result this does nothing, because the promise is already settled.
    worker.once('disconnect', fail);
    worker.send(response, (error) => error && fail());
  });
}
