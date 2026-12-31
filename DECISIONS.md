# Decisions

## Built and skipped

**Built:** signup and login with token rotation, password reset, admin panel, Stripe subscriptions in test mode, website audits, scheduled background jobs, AI suggestions, optional PageSpeed results, and a responsive dashboard.

**Skipped, and why:**

| Skipped | Why |
|---|---|
| Real email delivery | Needs a verified domain. It is mocked behind one function (see below) |
| Email verification at signup | Depends on real email |
| Running JavaScript in the crawler | Needs a headless browser, which is too heavy for a free server. Websites that build their content in the browser therefore score lower than they should |
| Deleting old reports | Not needed at this size. It becomes necessary when growing (see Scaling) |
| Frontend tests | I put the testing time into the backend, where the plan limits, payments and jobs live. The frontend is only linted and built in CI |

## Changes from the preferred stack

| Change | Why | Trade-off |
|---|---|---|
| React with Vite and React Router instead of Next.js | Almost every page is behind a login, so server rendering has no search or first-load benefit here. The API is a separate Express app anyway | No server rendering. A public marketing page would be better in Next.js |
| `node-cron` with a queue in MongoDB instead of Agenda or BullMQ | BullMQ needs Redis, which is one more service to run. Each audit run is already saved for the history, so the same document is the job | I wrote the locking and retries myself, and tested them. A queue library has more features |
| React Context instead of a state library | Only the logged-in user is shared between pages | Each page loads its own data. There is no shared cache |

## Mocked services

| Mock | How it works | How to make it real |
|---|---|---|
| Email | Prints to the server console. Used for password resets, failed scheduled audits and failed payments | Replace the body of `sendEmail` in `backend/src/integrations/email.js` |
| PageSpeed, only without an API key | Returns fixed numbers. The report labels them "Sample data", they do not change the score, and the AI never sees them | Set `PAGESPEED_API_KEY` |

Stripe and Gemini are real. Stripe runs in test mode, and the server refuses a live key.

## My three hardest trade-offs

**1. Webhooks: trust the event, or ask Stripe again?**
Reading the plan from the event is quicker. But events can arrive twice, late or out of order, and an old "updated" event could bring back a cancelled plan. So an event is only a signal that something changed, and the server then reads the current subscription from Stripe. This costs one extra request per event, and a webhook fails when Stripe's API is down. Stripe then sends it again.

**2. One server process, or a separate worker?**
The API and the background jobs run in the same process. This fits one free server and is simple to run, but heavy audits share memory with the API. All job state is in MongoDB and every job is claimed with a lock, so the jobs can move to their own server later without changing how they work.

**3. How to downgrade without losing data?**
Deleting websites above the limit is simple but cannot be undone. Letting the user choose which to keep needs an extra screen, and a rule for when they never choose. I keep the oldest websites active and pause the rest. It is predictable and reversible, but the oldest websites may not be the most important ones.

## How it works

### Audit and scoring

The crawler reads `robots.txt`, then the homepage and up to 5 internal pages, one at a time. Each request has a 10-second limit and the user agent `FlowPilotBot/1.0 (website audit)`.

Each category starts at 100 and loses points for every issue. For page checks, the points lost depend on the share of pages affected: a missing title on 1 of 5 pages costs a fifth of the full penalty. The overall score is a weighted average:

| Category | Weight | Checks |
|---|---|---|
| Technical | 25% | HTTPS, broken internal links, `sitemap.xml`, `robots.txt` |
| SEO | 25% | Title, meta description, structured data |
| Speed | 20% | Server response time, HTML size |
| Accessibility | 15% | Image alt text, page language, mobile viewport |
| Content | 15% | H1, heading order, amount of text |

The exact points are in `backend/src/services/audit/scoring.js`. The PageSpeed score is shown separately, so scores stay comparable when Google does not answer.

A website that is down, blocks the crawler or forbids it in `robots.txt` gives a failed run with the reason. The last good report stays visible.

### Background jobs and idempotency

Every minute, a job finds the websites that are due and saves one queued run for each. Workers check the queue every 2 seconds and run up to 3 audits at once.

- **No duplicate scheduled runs.** Each has a unique `scheduleKey` (website and planned time). If the server crashes after queueing but before saving the next time, the same key is tried again and the database refuses it.
- **One active run per website.** This is a unique index in the database, so two clicks or two servers cannot get around it.
- **One worker per run.** A worker claims a run in one atomic update and gets a 5-minute lock. If it crashes, the lock expires and another worker continues. A slow worker that lost its lock cannot save its result.
- **Retries.** Temporary problems such as timeouts are retried after 30 seconds and 2 minutes. Permanent ones, such as a domain that does not exist, fail at once. The AI step has its own status and waits 1 minute, 5 minutes, 30 minutes and 2 hours, so an AI limit never affects a finished report.
- **Missed times.** After downtime, each website gets one catch-up audit, not one for every missed time.

The Business plan has priority in both the audit queue and the AI queue.

### AI suggestions

Gemini receives the finished report as JSON, never the HTML. It must answer in a fixed format, and the answer is checked before it is saved. If the issues are the same as in an earlier audit, the earlier suggestions are used again, to save the free limit. As a result, a change in only the PageSpeed numbers does not lead to new suggestions.

### Token rotation

- The access token lasts 15 minutes and is kept only in the browser's memory.
- The refresh token is random, lasts 7 days, and is in an `httpOnly` cookie. The database stores only its hash.
- Each refresh token works once. Using it revokes it and creates a new one, in one atomic step.
- All tokens from one login share a session id. If a used token appears again, it may be stolen, so the whole session ends.
- Logout revokes the session. A password reset revokes every session of that user.
- The frontend allows one refresh at a time, also across browser tabs, so normal use does not look like theft.

### Webhook sync

1. Stripe's signature is checked against the raw request body.
2. For payment and subscription events, the server reads the customer's subscriptions from Stripe.
3. The plan is saved only if no other sync has saved since the user was loaded (`billingVersion`). Otherwise it starts again with fresh data.
4. The plan limits are applied to the user's websites.
5. An error returns a 500, so Stripe sends the event again.

The billing page also syncs when the user comes back from Stripe, so a late webhook does not leave them waiting.

After a failed payment the plan stays active while Stripe retries the card, and the user sees a warning and gets an email. If the retries fail too, the plan becomes Free.

### Downgrades

- The oldest websites stay active, up to the new limit. The others are paused: no audits, but their reports can still be read.
- Schedules that the new plan does not allow change to the fastest one it does allow.
- Nothing is deleted. After an upgrade, all paused websites that fit the plan start again. Schedules stay as they are until the user changes them.
- Deleting an active website makes room for the next paused one.

## Scaling to 10,000 users

An estimate, with assumed usage: 9,000 Free users with one website, 900 Pro users with 3 websites checked hourly, and 100 Business users with 5 websites checked every 15 minutes. That is about **122,000 audits a day**.

What would break, in order:

1. **The free AI limit, first.** The free Gemini plan allows about 500 requests a day per model, and the app uses two models. Reusing suggestions helps, but new users alone could use this up. *Fix: a paid AI plan.*
2. **The audit workers.** Three at a time and about 10 seconds each gives roughly 26,000 audits a day, about a fifth of what is needed. Audits mostly wait for other websites, so the answer is more of them at once. *Fix: move the jobs to their own servers and add more. The locks already allow several.*
3. **Storage.** A report is about 3 KB, so this is around 400 MB a day, and the free Atlas cluster holds 512 MB. *Fix: keep full reports for a limited time and only the scores after that.*
4. **The queue itself.** Checking MongoDB every 2 seconds from many workers becomes wasteful. *Fix: move to BullMQ with Redis.*

Rate limits are counted in the memory of each server. With more than one API server they need a shared store, such as Redis.
