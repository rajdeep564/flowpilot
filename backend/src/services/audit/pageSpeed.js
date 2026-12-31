import { hasPageSpeedKey, runPageSpeed } from '../../integrations/pageSpeed.js';

const METRICS = {
  'first-contentful-paint': 'First content visible',
  'largest-contentful-paint': 'Main content visible',
  'total-blocking-time': 'Blocked time',
  'cumulative-layout-shift': 'Layout shift',
};

// Used when no API key is set. The app always labels it as sample data.
const SAMPLE = {
  isSample: true,
  score: 85,
  metrics: [
    { name: 'First content visible', value: '1.4 s' },
    { name: 'Main content visible', value: '2.3 s' },
    { name: 'Blocked time', value: '120 ms' },
    { name: 'Layout shift', value: '0.02' },
  ],
};

function toPageSpeed({ audits, categories }) {
  const { score } = categories.performance;
  if (typeof score !== 'number') throw new Error('PageSpeed sent no score');
  return {
    isSample: false,
    score: Math.round(score * 100),
    metrics: Object.entries(METRICS)
      .filter(([id]) => audits[id]?.displayValue)
      .map(([id, name]) => ({ name, value: audits[id].displayValue })),
  };
}

// PageSpeed is an extra. When it fails, the audit is saved without it.
export async function measurePageSpeed(url) {
  if (!hasPageSpeedKey()) return SAMPLE;
  try {
    return toPageSpeed(await runPageSpeed(url));
  } catch (error) {
    console.error('PageSpeed failed:', error);
    return null;
  }
}
