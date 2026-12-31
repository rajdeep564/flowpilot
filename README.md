# FlowPilot

Website audits on a schedule, with AI suggestions on what to fix.

**Live demo:** https://flowpilot-seven-henna.vercel.app

The backend runs on a free server that sleeps when nobody uses it. The first visit can take up to a minute.

To try a paid plan, use Stripe's test card `4242 4242 4242 4242` with any future date and any CVC. Payments are in test mode, so no money is charged.

## Run locally

Needs Node.js 22.9 or newer.

```bash
cd backend
npm install
cp .env.example .env    # then fill in the values
npm run dev
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

No database yet? Use `npm run dev:memory` instead of `npm run dev` in `backend`.
It uses a temporary database (downloaded on first run) and loses all data when it stops.

## Keys in `backend/.env`

| Name | Needed for | Where to get it |
|---|---|---|
| `MONGODB_URI` | Everything (not needed for `dev:memory`) | Free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) |
| `JWT_ACCESS_SECRET` | Everything | Any long random string |
| `GEMINI_API_KEY` | AI suggestions | Free from [Google AI Studio](https://aistudio.google.com/) |
| `PAGESPEED_API_KEY` | Real PageSpeed results. Without it they are sample data, and marked as such | Free from [Google](https://developers.google.com/speed/docs/insights/v5/get-started) |
| `STRIPE_...` | Payments | See below |

## Payments (Stripe test mode)

1. Put a Stripe **test** secret key (`sk_test_...`) in `backend/.env` as `STRIPE_SECRET_KEY`.
2. Create the plans and the customer portal. It is safe to run this more than once:

   ```bash
   npm run stripe:setup
   ```

3. To receive webhooks locally, install the [Stripe CLI](https://docs.stripe.com/stripe-cli),
   run `stripe login` with the same Stripe account, and keep this running:

   ```bash
   npm run stripe:listen
   ```

   Put the `whsec_...` value it prints in `backend/.env` as `STRIPE_WEBHOOK_SECRET`.

Pay with card `4242 4242 4242 4242`, any future date and any three-digit code.

## Admin

Sign up in the app first, then run this in `backend` and reload the page:

```bash
npm run make:admin -- name@example.com
```

## Emails

Emails are mocked: they are printed in the backend terminal. The app sends three:

- a password reset link
- an alert when a scheduled audit fails (once, until the website works again)
- an alert when a payment fails

## Hosting

- **Backend on Render:** New > Blueprint > this repo. The settings are in `render.yaml`, and Render asks for the keys.
- **Frontend on Vercel:** import this repo with `frontend` as the root directory. `frontend/vercel.json` sends `/api` to the backend, so change the address there for your own copy.
- **Database:** allow `0.0.0.0/0` in Atlas under Network Access, because Render's free servers have no fixed address.
- **Stripe:** add a webhook to `https://<backend>/api/billing/webhook` with the events listed in `billing.service.js`, and use its secret as `STRIPE_WEBHOOK_SECRET`.

## More

- [DECISIONS.md](DECISIONS.md): what was built, why, and how it works
- [SECURITY.md](SECURITY.md): protections and known gaps

## Checks

- Backend: `npm run lint` and `npm test`
- Frontend: `npm run lint` and `npm run build`
