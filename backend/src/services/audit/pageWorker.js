// Runs in its own process, started by analyzeSafely.js.
import { analyzePage, findInternalLinks } from './analyzePage.js';

process.once('message', (response) => {
  const result = {
    page: analyzePage(response),
    links: findInternalLinks(response.body, response.url),
  };
  process.send(result, () => process.disconnect());
});
