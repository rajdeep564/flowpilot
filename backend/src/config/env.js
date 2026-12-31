const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Add it to backend/.env (see .env.example).`);
  return value;
};

export const env = {
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  // How many proxies stand in front of the API. Needed to see each visitor's own
  // IP address, which the rate limits use. Locally there are none.
  trustedProxies: Number(process.env.TRUSTED_PROXIES) || 0,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: required('MONGODB_URI'),
  // Optional: without it, audits still work and only the AI step fails.
  geminiApiKey: process.env.GEMINI_API_KEY,
  // Optional: without it, the report shows PageSpeed results marked as sample data.
  pageSpeedApiKey: process.env.PAGESPEED_API_KEY,
  // Optional: without them, everything except billing works.
  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  jwtAccessSecret: required('JWT_ACCESS_SECRET'),
};
