import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

process.env.MONGODB_URI = 'unused';
process.env.JWT_ACCESS_SECRET = 'unused';
delete process.env.PAGESPEED_API_KEY;
const { env } = await import('../src/config/env.js');
const { measurePageSpeed } = await import('../src/services/audit/pageSpeed.js');

const URL_TO_TEST = 'https://site.test/a?b=1';
const reply = (body, status = 200) =>
  mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  mock.restoreAll();
  env.pageSpeedApiKey = undefined;
});

test('without a key it returns marked sample data and never calls Google', async () => {
  const fetchMock = reply({});
  assert.equal((await measurePageSpeed(URL_TO_TEST)).isSample, true);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('with a key it returns the score and metrics from Google', async () => {
  env.pageSpeedApiKey = 'test-key';
  const fetchMock = reply({
    lighthouseResult: {
      categories: { performance: { score: 0.734 } },
      audits: { 'largest-contentful-paint': { displayValue: '3.1 s' }, other: { displayValue: 'x' } },
    },
  });
  assert.deepEqual(await measurePageSpeed(URL_TO_TEST), {
    isSample: false,
    score: 73,
    metrics: [{ name: 'Main content visible', value: '3.1 s' }],
  });
  const [address, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(new URL(address).searchParams.get('url'), URL_TO_TEST);
  assert.ok(!address.includes('test-key'));
  assert.equal(options.headers['x-goog-api-key'], 'test-key');
});

test('a problem at Google gives no result instead of an error', async () => {
  mock.method(console, 'error', () => {});
  env.pageSpeedApiKey = 'test-key';
  reply({ error: 'quota' }, 429);
  assert.equal(await measurePageSpeed(URL_TO_TEST), null);
  mock.method(globalThis, 'fetch', async () => { throw new Error('timeout'); });
  assert.equal(await measurePageSpeed(URL_TO_TEST), null);
  reply({ lighthouseResult: { categories: { performance: { score: null } }, audits: {} } });
  assert.equal(await measurePageSpeed(URL_TO_TEST), null);
});
