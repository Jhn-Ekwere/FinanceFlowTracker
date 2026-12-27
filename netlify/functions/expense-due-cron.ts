import type { Config } from '@netlify/functions';
import { getUsersCollection } from './lib/db';
import { processDueExpensesForUser } from './lib/reminders';

// Netlify Scheduled Function: runs every day at 08:00 UTC (9:00 AM WAT)
export default async function handler() {
  try {
    const usersCol = await getUsersCollection();
    const users = await usersCol
      .find({ emailVerified: { $ne: false } })
      .project({ _id: 1, email: 1, name: 1 })
      .toArray();

    let totalEmailsSent = 0;
    let totalNotifications = 0;

    for (const u of users) {
      if (!u._id || !u.email) continue;
      try {
        const res = await processDueExpensesForUser({
          userId: u._id.toString(),
          email: u.email,
          name: u.name || 'User',
          sendEmail: true,
        });
        if (res.emailSent) totalEmailsSent += 1;
        totalNotifications += res.newNotifications;
      } catch (userErr) {
        console.error(`Cron reminder error for ${u.email}:`, userErr);
      }
    }

    console.log(
      `[expense-due-cron] Processed ${users.length} users · ${totalNotifications} new alerts · ${totalEmailsSent} emails sent.`
    );

    return new Response(
      JSON.stringify({
        ok: true,
        usersChecked: users.length,
        totalNotifications,
        totalEmailsSent,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('[expense-due-cron] Fatal error:', err);
    return new Response(JSON.stringify({ ok: false, error: 'Cron job failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export const config: Config = {
  schedule: '0 8 * * *',
};
