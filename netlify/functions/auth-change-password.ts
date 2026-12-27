import type { Handler } from '@netlify/functions';
import { ObjectId } from 'mongodb';
import {
  getAuthFromEvent,
  handleCors,
  hashPassword,
  jsonResponse,
  verifyPassword,
} from './lib/auth';
import { getUsersCollection } from './lib/db';
import { sendPasswordChangedNoticeEmail } from './lib/mailer';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  const auth = getAuthFromEvent(event);
  if (!auth) {
    return jsonResponse(401, { error: 'Unauthorized. Please sign in.' }, event);
  }

  try {
    const body = JSON.parse(event.body || '{}') as {
      currentPassword?: string;
      newPassword?: string;
    };

    const currentPassword = body.currentPassword || '';
    const newPassword = body.newPassword || '';

    if (!currentPassword || !newPassword) {
      return jsonResponse(400, { error: 'Current and new passwords are required.' }, event);
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return jsonResponse(
        400,
        { error: 'New password must be at least 8 characters and include a letter and a number.' },
        event
      );
    }
    if (currentPassword === newPassword) {
      return jsonResponse(
        400,
        { error: 'New password must be different from your current password.' },
        event
      );
    }

    const users = await getUsersCollection();
    const userDoc = await users.findOne({ _id: new ObjectId(auth.userId) });
    if (!userDoc) {
      return jsonResponse(404, { error: 'Account not found.' }, event);
    }

    const valid = await verifyPassword(currentPassword, userDoc.passwordHash);
    if (!valid) {
      return jsonResponse(401, { error: 'Current password is incorrect.' }, event);
    }

    const passwordHash = await hashPassword(newPassword);
    await users.updateOne(
      { _id: userDoc._id },
      { $set: { passwordHash, updatedAt: new Date().toISOString() } }
    );

    await sendPasswordChangedNoticeEmail(userDoc.email, userDoc.name).catch(() => {});

    return jsonResponse(
      200,
      { ok: true, message: 'Password updated successfully.' },
      event
    );
  } catch (err) {
    console.error('auth-change-password error:', err);
    return jsonResponse(500, { error: 'Failed to update password. Please try again.' }, event);
  }
};
