import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import { getAuthFromEvent, handleCors, jsonResponse } from './lib/auth';
import { getNotificationsCollection } from './lib/db';
import { processDueExpensesForUser } from './lib/reminders';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  const auth = getAuthFromEvent(event);
  if (!auth) {
    return jsonResponse(401, { error: 'Unauthorized. Please sign in.' }, event);
  }

  try {
    const notifCol = await getNotificationsCollection();

    if (event.httpMethod === 'GET') {
      // Ensure today's due/overdue in-app alerts exist even before the daily cron fires
      await processDueExpensesForUser({
        userId: auth.userId,
        email: auth.email,
        name: auth.name,
        sendEmail: false,
      }).catch(() => {});

      const docs = await notifCol
        .find({ userId: auth.userId })
        .sort({ createdAt: -1 })
        .limit(25)
        .toArray();

      const notifications = docs.map((d) => ({
        id: d._id?.toString() || '',
        type: d.type,
        title: d.title,
        message: d.message,
        expenseName: d.expenseName,
        amount: d.amount,
        currency: d.currency,
        dueDate: d.dueDate,
        read: d.read,
        createdAt: d.createdAt,
      }));

      const unreadCount = notifications.filter((n) => !n.read).length;

      return jsonResponse(200, { notifications, unreadCount }, event);
    }

    if (event.httpMethod === 'POST') {
      const body = JSON.parse(event.body || '{}') as {
        action?: 'mark_read' | 'mark_all_read' | 'send_due_email_now';
        id?: string;
      };

      if (body.action === 'mark_all_read') {
        await notifCol.updateMany(
          { userId: auth.userId, read: false },
          { $set: { read: true } }
        );
        return jsonResponse(200, { ok: true }, event);
      }

      if (body.action === 'mark_read' && body.id) {
        await notifCol.updateOne(
          { _id: new ObjectId(body.id), userId: auth.userId },
          { $set: { read: true } }
        );
        return jsonResponse(200, { ok: true }, event);
      }

      if (body.action === 'send_due_email_now') {
        const res = await processDueExpensesForUser({
          userId: auth.userId,
          email: auth.email,
          name: auth.name,
          sendEmail: true,
          forceEmail: true,
        });
        return jsonResponse(
          200,
          {
            ok: true,
            dueCount: res.dueCount,
            emailSent: res.emailSent,
            message:
              res.dueCount === 0
                ? 'No essential expenses are currently due or overdue within your reminder window.'
                : `Reminder email sent for ${res.dueCount} due ${res.dueCount === 1 ? 'expense' : 'expenses'}!`,
          },
          event
        );
      }

      return jsonResponse(400, { error: 'Invalid action.' }, event);
    }

    return jsonResponse(405, { error: 'Method not allowed' }, event);
  } catch (err) {
    console.error('notifications error:', err);
    const msg = err instanceof Error ? err.message : 'Notification request failed.';
    return jsonResponse(500, { error: msg }, event);
  }
};
