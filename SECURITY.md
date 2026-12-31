# Security

## Measures

### Accounts
- Passwords are hashed with bcrypt (cost 12) and must have at least 8 characters.
- Access tokens last 15 minutes. Refresh tokens work once, are stored only as hashes, and are in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production). Reusing an old one ends the session.
- Reset links work once, expire after 30 minutes, and are stored only as hashes. A reset logs out every device.
- Login takes about as long for an unknown email as for a wrong password. The reset form gives the same reply for both.
- Login, signup and reset are limited to 30 attempts per 15 minutes per IP address.

### Access
- The user is loaded on every request, so disabling an account works at once.
- Websites and reports are always looked up together with their owner. Another user's id gives a 404.
- Plan limits are enforced on the server and checked again when jobs run.
- Admin routes check the role on the server. Nobody can become an admin through the API.

### Auditing websites from strangers
Users choose which addresses our server visits, so this is the riskiest part.
- Only `http` and `https` on the standard ports. Private, local and reserved addresses are blocked.
- The address is checked when the connection is made, and again for every redirect. A domain cannot pass the check and then switch to an internal address.
- Requests stop after 10 seconds, 3 MB or 5 redirects.
- HTML is read in a separate process that is stopped after 5 seconds or 128 MB. A page built to overload the parser cannot freeze the API. That process gets none of the app's keys.
- Starting audits and changing addresses is limited to 30 per 15 minutes per user.
- The AI prompt says to treat text from websites as data. The AI cannot take any actions, its answer is checked, and React shows it as plain text.

### Payments
- Card details go only to Stripe's own pages.
- Webhooks need a valid Stripe signature, and the plan is always read from Stripe.
- The server refuses live Stripe keys.

### General
- All input is validated. Unexpected errors are logged on the server and shown to users only as a general message.
- Helmet sets the API's security headers, and CORS allows only the frontend's address.
- Secrets are only in environment variables. `.env` is not in Git.

## Known gaps

- **Reset links appear in the server log,** because email is mocked. Anyone who can read the log could use one. Real email must replace the mock before real users sign up.
- **Email addresses are not verified,** and signup shows whether an email already has an account.
- **An access token works for up to 15 minutes after logout.** Only the refresh token is revoked.
- **Rate limits are kept in memory and count per IP address.** They reset when the server restarts, and there is no lock on a single account that is attacked from many addresses. On the live site, visitors come through Vercel. Someone who calls the Render address directly can fake their IP address and avoid these limits.
- **There is no two-factor login,** and admin actions are not logged.
- **Disabling a user does not cancel their subscription.** It must be cancelled in Stripe.
- **If every retry of a webhook fails,** the plan stays outdated until the user changes or manages their plan. A daily check against Stripe would fix this.
- **Two checkouts started at exactly the same moment** could both be paid. Older checkout pages are closed when a new one opens, which leaves only a very small window.
- **`npm audit` reports 6 problems in the backend,** in two libraries used by Cheerio (`domutils` and `css-what`). No compatible fix is available yet. They are about pages or selectors that overload the parser. Users cannot send selectors, and the separate process above limits the damage from pages.
- **Websites can tell that an audit came from this server.** Its IP address is visible to every site it visits.
