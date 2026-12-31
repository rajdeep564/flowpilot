// Mock email provider: prints to the console. To send real email, replace the
// body of sendEmail. Nothing else in the app needs to change.
export async function sendEmail({ to, subject, text }) {
  console.log(`\n--- Email (mock) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n--------------------\n`);
}
