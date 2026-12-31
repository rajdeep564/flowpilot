import * as cheerio from 'cheerio';

const clean = (text = '') => text.replace(/\s+/g, ' ').trim();

function hasStructuredData($) {
  if ($('[itemscope][itemtype]').length) return true;
  return $('script[type="application/ld+json"]').toArray().some((script) => {
    try {
      return Boolean(JSON.parse($(script).text()));
    } catch {
      return false;
    }
  });
}

function skipsHeadingLevel($) {
  const levels = $('h1, h2, h3, h4, h5, h6').toArray().map((heading) => Number(heading.name[1]));
  return levels.some((level, index) => index > 0 && level > levels[index - 1] + 1);
}

// Links on the same site, without duplicates or files such as images and PDFs.
export function findInternalLinks(html, pageUrl) {
  const $ = cheerio.load(html);
  const { origin } = new URL(pageUrl);
  const links = new Set();
  $('a[href]').each((_, link) => {
    const href = $(link).attr('href').trim();
    if (!URL.canParse(href, pageUrl)) return;
    const url = new URL(href, pageUrl);
    url.hash = '';
    const isFile = /\.(?!html?$|php$|aspx?$)[a-z0-9]{2,5}$/i.test(url.pathname);
    if (url.origin === origin && !isFile && !url.pathname.startsWith('/cdn-cgi/')) links.add(url.href);
  });
  links.delete(new URL(pageUrl).href);
  return [...links];
}

// Turns a page's HTML into the facts used for scoring.
export function analyzePage({ url, status, responseTimeMs, sizeBytes, body }) {
  const $ = cheerio.load(body);
  const images = $('img').toArray();
  const page = {
    url,
    status,
    responseTimeMs,
    sizeBytes,
    title: clean($('head > title').first().text()),
    metaDescription: clean($('meta[name="description" i]').first().attr('content')),
    hasLang: Boolean(clean($('html').attr('lang'))),
    hasViewport: $('meta[name="viewport" i]').length > 0,
    h1Count: $('h1').length,
    skipsHeadingLevel: skipsHeadingLevel($),
    imageCount: images.length,
    // alt="" is correct for decorative images, so only a missing alt counts.
    imagesWithoutAlt: images.filter((image) => $(image).attr('alt') === undefined).length,
    hasStructuredData: hasStructuredData($),
  };
  $('script, style, noscript, template').remove();
  page.wordCount = clean($('body').text()).split(' ').filter(Boolean).length;
  return page;
}
