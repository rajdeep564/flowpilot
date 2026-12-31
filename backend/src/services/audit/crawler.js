import robotsParser from 'robots-parser';
import { CRAWL_MAX_INTERNAL_PAGES, CRAWLER_USER_AGENT } from '../../config/constants.js';
import { fetchUrl, isTemporaryStatus, SiteError } from '../../integrations/httpClient.js';
import { analyzeSafely } from './analyzeSafely.js';

const isHtml = ({ contentType }) => /html/i.test(contentType);
const originOf = (url) => new URL(url).origin;
const BLOCKED_STATUSES = [401, 403, 429];

async function loadRobots(origin, fetchPage) {
  const url = `${origin}/robots.txt`;
  const response = await fetchPage(url);
  if (response.status >= 500) {
    throw new SiteError(
      `robots.txt returned an error (${response.status}), so we did not crawl the website`,
      { isTemporary: true },
    );
  }
  // Some sites answer every address with an HTML page. That is not a robots.txt.
  const exists = response.status === 200 && !isHtml(response);
  const rules = robotsParser(url, exists ? response.body : '');
  return {
    exists,
    sitemapUrl: rules.getSitemaps()[0] ?? `${origin}/sitemap.xml`,
    isAllowed: (pageUrl) => rules.isAllowed(pageUrl, CRAWLER_USER_AGENT) !== false,
  };
}

async function hasSitemap(url, fetchPage) {
  try {
    const { status, body } = await fetchPage(url);
    return status === 200 && (/<(urlset|sitemapindex)[\s>]/i.test(body) || url.endsWith('.gz'));
  } catch (error) {
    if (error instanceof SiteError) return false;
    throw error;
  }
}

async function crawlInternalPages(links, homeOrigin, robots, fetchPage) {
  const pages = [];
  const brokenLinks = [];
  // One at a time, to stay light on the website being audited.
  for (const link of links) {
    try {
      const response = await fetchPage(link);
      if (response.status === 404 || response.status === 410 || response.status >= 500) {
        brokenLinks.push({ url: link, reason: `Status ${response.status}` });
      } else if (
        response.status < 300 &&
        isHtml(response) &&
        originOf(response.url) === homeOrigin &&
        robots.isAllowed(response.url) &&
        !pages.some((page) => page.url === response.url)
      ) {
        // A page that cannot be analyzed is left out. Its link still works.
        const analysis = await analyzeSafely(response).catch(() => null);
        if (analysis) pages.push(analysis.page);
      }
    } catch (error) {
      if (!(error instanceof SiteError)) throw error;
      brokenLinks.push({ url: link, reason: error.message });
    }
  }
  return { pages, brokenLinks };
}

// Visits the homepage and up to 5 internal pages. Throws a SiteError when the
// website is down or does not allow crawling. Tests pass their own fetchPage.
export async function crawlSite(startUrl, fetchPage = fetchUrl) {
  const notAllowed = new SiteError('The robots.txt of this website does not allow crawling');

  let robots = await loadRobots(originOf(startUrl), fetchPage);
  if (!robots.isAllowed(startUrl)) throw notAllowed;

  const home = await fetchPage(startUrl);
  const isTemporary = isTemporaryStatus(home.status);
  if (BLOCKED_STATUSES.includes(home.status)) {
    throw new SiteError(`The website blocked our crawler (status ${home.status})`, { isTemporary });
  }
  if (home.status >= 300) {
    throw new SiteError(`The website returned an error (status ${home.status})`, { isTemporary });
  }
  if (!isHtml(home)) throw new SiteError('This URL is not a web page');

  const homeOrigin = originOf(home.url);
  if (homeOrigin !== originOf(startUrl)) {
    robots = await loadRobots(homeOrigin, fetchPage);
    if (!robots.isAllowed(home.url)) throw notAllowed;
  }

  const homeAnalysis = await analyzeSafely(home);
  const links = homeAnalysis.links
    .filter(robots.isAllowed)
    .slice(0, CRAWL_MAX_INTERNAL_PAGES);
  const internal = await crawlInternalPages(links, homeOrigin, robots, fetchPage);

  return {
    url: home.url,
    isHttps: home.url.startsWith('https:'),
    hasRobotsTxt: robots.exists,
    hasSitemap: await hasSitemap(robots.sitemapUrl, fetchPage),
    linksChecked: links.length,
    brokenLinks: internal.brokenLinks,
    pages: [homeAnalysis.page, ...internal.pages.filter((page) => page.url !== home.url)],
  };
}
