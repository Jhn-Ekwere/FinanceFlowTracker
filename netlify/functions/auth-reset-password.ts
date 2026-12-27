import type { Handler } from '@netlify/functions';
import { getClientIp, handleCors, hashPassword, jsonResponse } from './lib/auth';
import { checkAndIncrementRateLimit, getUsersCollection } from './lib/db';
import { sendPasswordChangedNoticeEmail } from './lib/mailer';
import { verifyAndConsumeOtp } from './lib/otp';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  try {
    const body = JSON.parse(event.body || '{}') as {
      email?: string;
      code?: string;
      newPassword?: string;
    };

    const email = (body.email || '').trim().toLowerCase();
    const code = (body.code || '').trim();
    const newPassword = body.newPassword || '';

    if (!email || !code) {
      return jsonResponse(400, { error: 'Email and 6-digit recovery code are required.' }, event);
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return jsonResponse(
        400,
        { error: 'New password must be at least 8 characters and include a letter and a number.' },
        event
      );
    }

    const ip = getClientIp(event);
    const rate = await checkAndIncrementRateLimit(`reset:${ip}:${email}`, 10, 15);
    if (!rate.allowed) {
      return jsonResponse(
        429,
        { error: 'Too many reset attempts. Please wait 15 minutes.' },
        event
      );
    }

    const check = await verifyAndConsumeOtp(email, 'reset_password', code);
    if (!check.valid) {
      return jsonResponse(400, { error: check.reason || 'Invalid recovery code.' }, event);
    }

    const users = await getUsersCollection();
    const userDoc = await users.findOne({ email });
    if (!userDoc || !userDoc._id) {
      return jsonResponse(404, { error: 'Account not found.' }, event);
    }

    const passwordHash = await hashPassword(newPassword);
    await users.updateOne(
      { _id: userDoc._id },
      {
        $set: {
          passwordHash,
          emailVerified: true,
          updatedAt: new Date().toISOString(),
        },
      }
    );

    await sendPasswordChangedNoticeEmail(userDoc.email, userDoc.name).catch(() => {});

    return jsonResponse(
      200,
      { ok: true, message: 'Password reset successful. You can now sign in with your new password.' },
      event
    );
  } catch (err) {
    console.error('auth-reset-password error:', err);
    return jsonResponse(500, { error: 'Password reset failed. Please try again.' }, event);
  }
};
