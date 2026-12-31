import dns from 'node:dns';
import net from 'node:net';
import ipaddr from 'ipaddr.js';
import { Agent, fetch } from 'undici';
import { CRAWL_MAX_BYTES, CRAWL_TIMEOUT_MS, CRAWLER_USER_AGENT } from '../config/constants.js';

const MAX_REDIRECTS = 5;

// A website problem with a message that is safe to show to the user.
// Temporary problems, such as a timeout, are worth trying again.
export class SiteError extends Error {
  constructor(message, { isTemporary = false } = {}) {
    super(message);
    this.isTemporary = isTemporary;
  }
}

const temporaryError = (message) => new SiteError(message, { isTemporary: true });

export const isTemporaryStatus = (status) => status === 429 || status >= 500;

export const isPublicAddress = (address) => ipaddr.process(address).range() === 'unicast';

// Runs when the connection is made, so the address we check is the address we
// use. A domain cannot pass the check and then switch to a private address.
function publicLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new SiteError('This address is not a public website'));
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

const agent = new Agent({ connect: { lookup: publicLookup } });

export function assertPublicUrl(url) {
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new SiteError('Only http and https websites are supported');
  }
  if (url.username || url.password) throw new SiteError('Remove the login details from the URL');
  // The URL class drops the port when it is the normal one for the protocol.
  if (url.port) throw new SiteError('Only the standard web ports are supported');
  // IP addresses skip the DNS lookup, so they are checked here.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) ? !isPublicAddress(host) : !host.includes('.')) {
    throw new SiteError('This address is not a public website');
  }
}

function toSiteError(error) {
  for (let current = error; current; current = current.cause ?? current.errors?.[0]) {
    if (current instanceof SiteError) return current;
    if (current.name === 'TimeoutError') return temporaryError('The website took too long to respond');
    const code = current.code ?? '';
    if (code === 'ENOTFOUND') return new SiteError('This domain does not exist');
    if (code === 'EAI_AGAIN') return temporaryError('Could not look up this domain. Please try again');
    if (code.includes('CERT') || code.includes('SELF_SIGNED') || code.includes('UNABLE_TO_')) {
      return new SiteError('The website has an invalid HTTPS certificate');
    }
    if (code) return temporaryError('Could not connect to the website');
  }
  return null;
}

async function readBody(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= CRAWL_MAX_BYTES) break;
  }
  const bytes = Buffer.concat(chunks);
  const charset = response.headers.get('content-type')?.match(/charset="?([\w-]+)/i)?.[1];
  let decoder;
  try {
    decoder = new TextDecoder(charset ?? 'utf-8');
  } catch {
    decoder = new TextDecoder();
  }
  return { body: decoder.decode(bytes), sizeBytes: bytes.length };
}

// Fetches a public URL. Redirects are followed by hand so each one is checked.
export async function fetchUrl(startUrl) {
  const signal = AbortSignal.timeout(CRAWL_TIMEOUT_MS);
  try {
    let url = new URL(startUrl);
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      assertPublicUrl(url);
      const startedAt = performance.now();
      const response = await fetch(url, {
        dispatcher: agent,
        redirect: 'manual',
        signal,
        headers: { 'user-agent': CRAWLER_USER_AGENT, accept: 'text/html,*/*;q=0.8' },
      });
      const responseTimeMs = Math.round(performance.now() - startedAt);
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        url = new URL(location, url);
        continue;
      }
      return {
        url: url.href,
        status: response.status,
        contentType: response.headers.get('content-type') ?? '',
        responseTimeMs,
        ...(await readBody(response)),
      };
    }
    throw new SiteError('The website redirects too many times');
  } catch (error) {
    throw toSiteError(error) ?? error;
  }
}
