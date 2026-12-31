import { PAGESPEED_TIMEOUT_MS } from '../config/constants.js';
import { env } from '../config/env.js';

const API_URL = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';

export const hasPageSpeedKey = () => Boolean(env.pageSpeedApiKey);

// Asks Google to load the page in a real mobile browser and measure it.
export async function runPageSpeed(pageUrl) {
  const params = new URLSearchParams({ url: pageUrl, strategy: 'mobile', category: 'performance' });
  const response = await fetch(`${API_URL}?${params}`, {
    signal: AbortSignal.timeout(PAGESPEED_TIMEOUT_MS),
    headers: { 'x-goog-api-key': env.pageSpeedApiKey },
  });
  if (!response.ok) {
    throw new Error(`PageSpeed replied ${response.status}: ${(await response.text()).slice(0, 500)}`);
  }
  return (await response.json()).lighthouseResult;
}
