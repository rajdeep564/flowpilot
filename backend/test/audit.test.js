import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertPublicUrl, isPublicAddress, SiteError } from '../src/integrations/httpClient.js';
import { analyzeSafely } from '../src/services/audit/analyzeSafely.js';
import { crawlSite } from '../src/services/audit/crawler.js';
import { buildReport } from '../src/services/audit/scoring.js';

const HOME = 'https://site.test/';
const words = 'word '.repeat(200);
const goodPage = `<html lang="en"><head><title>A good title for this page</title>
  <meta name="description" content="${'A useful description of this page. '.repeat(3)}">
  <meta name="viewport" content="width=device-width">
  <script type="application/ld+json">{"@type":"Organization"}</script></head>
  <body><h1>Title</h1><h2>Part</h2><img src="a.png" alt=""><p>${words}</p>LINKS</body></html>`;

// A pretend website: a map of URL to response. Anything else is a 404.
function fakeSite(responses) {
  const visited = [];
  const fetchPage = async (url) => {
    visited.push(url);
    const response = responses[url] ?? { status: 404 };
    if (response instanceof Error) throw response;
    const body = response.body ?? '';
    return { url, status: 200, contentType: 'text/html', responseTimeMs: 100, sizeBytes: body.length, body, ...response };
  };
  return { fetchPage, visited };
}
const text = (body) => ({ body, contentType: 'text/plain' });
const withLinks = (...paths) => goodPage.replace('LINKS', paths.map((path) => `<a href="${path}">x</a>`).join(''));

test('private and internal addresses are blocked', () => {
  for (const ip of ['127.0.0.1', '10.0.0.1', '192.168.1.1', '169.254.169.254', '0.0.0.0', '::1', '::ffff:127.0.0.1', 'fd00::1']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  assert.equal(isPublicAddress('8.8.8.8'), true);
  for (const url of ['http://127.0.0.1/', 'http://2130706433/', 'http://[::1]/', 'http://localhost/', 'ftp://a.com/', 'https://a.com:8080/', 'https://u:p@a.com/']) {
    assert.throws(() => assertPublicUrl(new URL(url)), SiteError, url);
  }
});

test('a healthy website scores 100', async () => {
  const { fetchPage } = fakeSite({
    [HOME]: { body: withLinks('/about') },
    [`${HOME}about`]: { body: goodPage },
    [`${HOME}robots.txt`]: text('User-agent: *\nAllow: /'),
    [`${HOME}sitemap.xml`]: text('<urlset></urlset>'),
  });
  const report = buildReport(await crawlSite(HOME, fetchPage));
  assert.deepEqual(report.issues, []);
  assert.equal(report.overallScore, 100);
  assert.equal(report.pages.length, 2);
});

test('a poor website loses points for each problem', async () => {
  const { fetchPage } = fakeSite({
    [HOME]: { body: '<body><img src="a.png"><a href="/gone">x</a></body>', responseTimeMs: 3000 },
  });
  const report = buildReport(await crawlSite(HOME, fetchPage));
  const ids = report.issues.map((issue) => issue.id);
  for (const id of ['no-title', 'no-description', 'missing-alt', 'no-h1', 'very-slow', 'broken-links', 'no-sitemap', 'no-robots']) {
    assert.ok(ids.includes(id), id);
  }
  assert.equal(report.categoryScores.speed, 40);
  assert.ok(report.overallScore < 60);
});

test('crawls at most 5 internal pages and skips other sites, files and blocked paths', async () => {
  const { fetchPage, visited } = fakeSite({
    [HOME]: { body: withLinks('/private/x', 'https://other.test/', '/file.pdf', '/#top', '/1', '/1#a', '/2', '/3', '/4', '/5', '/6') },
    [`${HOME}robots.txt`]: text('User-agent: *\nDisallow: /private'),
  });
  const site = await crawlSite(HOME, fetchPage);
  assert.equal(site.linksChecked, 5);
  assert.deepEqual(
    visited.filter((url) => !/robots|sitemap/.test(url)),
    ['', '1', '2', '3', '4', '5'].map((path) => HOME + path),
  );
});

test('robots.txt can stop the crawl before any page is visited', async () => {
  const { fetchPage, visited } = fakeSite({ [`${HOME}robots.txt`]: text('User-agent: *\nDisallow: /') });
  await assert.rejects(crawlSite(HOME, fetchPage), /does not allow crawling/);
  assert.deepEqual(visited, [`${HOME}robots.txt`]);
});

test('down and blocking websites fail with a reason', async () => {
  const crawl = (home) => crawlSite(HOME, fakeSite({ [HOME]: home }).fetchPage);
  await assert.rejects(crawl({ status: 403 }), /blocked our crawler/);
  await assert.rejects(crawl({ status: 503 }), /returned an error/);
  await assert.rejects(crawl(new SiteError('The website took too long to respond')), /too long/);
});

test('one unreachable internal page does not fail the audit', async () => {
  const { fetchPage } = fakeSite({
    [HOME]: { body: withLinks('/slow') },
    [`${HOME}slow`]: new SiteError('The website took too long to respond'),
  });
  const site = await crawlSite(HOME, fetchPage);
  assert.equal(site.brokenLinks.length, 1);
});

test('a page built to freeze the parser is stopped, and the server keeps answering', async () => {
  const body = `<html><body>${'<div>'.repeat(200_000)}`;
  let ticks = 0;
  const timer = setInterval(() => { ticks += 1; }, 50);
  const startedAt = Date.now();
  await assert.rejects(
    analyzeSafely({ url: 'https://site.test/', status: 200, responseTimeMs: 1, sizeBytes: 1, body }),
    /too complex/,
  );
  clearInterval(timer);
  const elapsed = Date.now() - startedAt;
  assert.ok(elapsed < 8000, `stopped after ${elapsed} ms`);
  assert.ok(ticks > elapsed / 50 / 2, 'the main thread was blocked');
});
