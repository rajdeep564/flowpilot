// Each category starts at 100 and loses points for every issue found.
// The overall score is the weighted average of the categories.
const CATEGORY_WEIGHTS = { technical: 25, seo: 25, speed: 20, accessibility: 15, content: 15 };

const KB = 1024;

// Checked once for the whole website. `share` is how much of the penalty applies (0 to 1).
const SITE_CHECKS = [
  { id: 'no-https', category: 'technical', severity: 'high', points: 50, title: 'The website does not use HTTPS', share: (site) => (site.isHttps ? 0 : 1) },
  { id: 'broken-links', category: 'technical', severity: 'high', points: 40, title: 'Some internal links are broken', share: (site) => (site.linksChecked ? site.brokenLinks.length / site.linksChecked : 0), pages: (site) => site.brokenLinks.map((link) => link.url) },
  { id: 'no-sitemap', category: 'technical', severity: 'medium', points: 15, title: 'No sitemap.xml was found', share: (site) => (site.hasSitemap ? 0 : 1) },
  { id: 'no-robots', category: 'technical', severity: 'low', points: 10, title: 'No robots.txt was found', share: (site) => (site.hasRobotsTxt ? 0 : 1) },
  { id: 'no-structured-data', category: 'seo', severity: 'medium', points: 15, title: 'No structured data (schema.org) was found', share: (site) => (site.pages.some((page) => page.hasStructuredData) ? 0 : 1) },
];

// Checked on every page. The penalty grows with the share of pages affected.
const PAGE_CHECKS = [
  { id: 'no-title', category: 'seo', severity: 'high', points: 35, title: 'The page title is missing', fails: (page) => !page.title },
  { id: 'title-length', category: 'seo', severity: 'low', points: 10, title: 'The page title should be 15 to 65 characters', fails: (page) => page.title && (page.title.length < 15 || page.title.length > 65) },
  { id: 'no-description', category: 'seo', severity: 'high', points: 25, title: 'The meta description is missing', fails: (page) => !page.metaDescription },
  { id: 'description-length', category: 'seo', severity: 'low', points: 10, title: 'The meta description should be 50 to 160 characters', fails: (page) => page.metaDescription && (page.metaDescription.length < 50 || page.metaDescription.length > 160) },
  { id: 'very-slow', category: 'speed', severity: 'high', points: 60, title: 'The server takes more than 2 seconds to respond', fails: (page) => page.responseTimeMs > 2000 },
  { id: 'slow', category: 'speed', severity: 'medium', points: 30, title: 'The server takes more than 0.8 seconds to respond', fails: (page) => page.responseTimeMs > 800 && page.responseTimeMs <= 2000 },
  { id: 'large-html', category: 'speed', severity: 'medium', points: 25, title: 'The HTML is larger than 500 KB', fails: (page) => page.sizeBytes > 500 * KB },
  { id: 'missing-alt', category: 'accessibility', severity: 'high', points: 40, title: 'Some images have no alt text', fails: (page) => page.imagesWithoutAlt > 0 },
  { id: 'no-viewport', category: 'accessibility', severity: 'high', points: 30, title: 'The page is not set up for mobile screens (no viewport tag)', fails: (page) => !page.hasViewport },
  { id: 'no-lang', category: 'accessibility', severity: 'medium', points: 20, title: 'The page language is not set', fails: (page) => !page.hasLang },
  { id: 'no-h1', category: 'content', severity: 'high', points: 30, title: 'The page has no H1 heading', fails: (page) => page.h1Count === 0 },
  { id: 'many-h1', category: 'content', severity: 'low', points: 10, title: 'The page has more than one H1 heading', fails: (page) => page.h1Count > 1 },
  { id: 'heading-order', category: 'content', severity: 'low', points: 10, title: 'Heading levels are skipped', fails: (page) => page.skipsHeadingLevel },
  { id: 'thin-content', category: 'content', severity: 'medium', points: 30, title: 'The page has fewer than 150 words', fails: (page) => page.wordCount < 150 },
];

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

function findIssues(site) {
  const siteIssues = SITE_CHECKS.map((check) => ({
    ...check,
    share: check.share(site),
    pages: check.pages?.(site) ?? [],
  }));
  const pageIssues = PAGE_CHECKS.map((check) => {
    const pages = site.pages.filter(check.fails).map((page) => page.url);
    return { ...check, pages, share: pages.length / site.pages.length };
  });
  return [...siteIssues, ...pageIssues]
    .filter((issue) => issue.share > 0)
    .map(({ id, category, severity, title, pages, points, share }) => ({
      id, category, severity, title, pages, pointsLost: Math.max(1, Math.round(points * share)),
    }))
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.pointsLost - a.pointsLost);
}

export function buildReport(site) {
  const issues = findIssues(site);
  const categoryScores = {};
  let weightedTotal = 0;
  for (const [category, weight] of Object.entries(CATEGORY_WEIGHTS)) {
    const pointsLost = issues
      .filter((issue) => issue.category === category)
      .reduce((total, issue) => total + issue.pointsLost, 0);
    categoryScores[category] = Math.max(0, 100 - pointsLost);
    weightedTotal += categoryScores[category] * weight;
  }
  // The weights add up to 100.
  return { ...site, overallScore: Math.round(weightedTotal / 100), categoryScores, issues };
}
