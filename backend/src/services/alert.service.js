import { env } from '../config/env.js';
import { sendEmail } from '../integrations/email.js';

// An alert is extra. A problem with the email never stops the work around it.
async function sendAlert(email) {
  try {
    await sendEmail(email);
  } catch (error) {
    console.error('Could not send the alert email:', error);
  }
}

export const alertAuditFailed = (website, reason) =>
  sendAlert({
    to: website.user.email,
    subject: `The audit of ${new URL(website.url).hostname} failed`,
    text: `The scheduled audit of ${website.url} failed: ${reason}.\nWe will try again at the next scheduled time.\n\nSee the details: ${env.clientUrl}/websites/${website._id}`,
  });

export const alertPaymentFailed = (user) =>
  sendAlert({
    to: user.email,
    subject: 'Your FlowPilot payment failed',
    text: `We could not charge your card. Update it to keep your plan:\n${env.clientUrl}/billing`,
  });
