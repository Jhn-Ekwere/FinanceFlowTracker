import type { Handler } from '@netlify/functions';
import { getClientIp, handleCors, jsonResponse } from './lib/auth';
import { checkAndIncrementRateLimit, getUsersCollection } from './lib/db';
import { sendPasswordResetOtpEmail } from './lib/mailer';
import { createOtp } from './lib/otp';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  try {
    const body = JSON.parse(event.body || '{}') as { email?: string };
    const email = (body.email || '').trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(400, { error: 'Please enter a valid email address.' }, event);
    }

    const ip = getClientIp(event);
    const rate = await checkAndIncrementRateLimit(`forgot:${ip}:${email}`, 5, 15);
    if (!rate.allowed) {
      return jsonResponse(
        429,
        { error: 'Too many recovery requests. Please wait 15 minutes and try again.' },
        event
      );
    }

    const users = await getUsersCollection();
    const userDoc = await users.findOne({ email });

    // Only send if user exists, but always return the same generic response to prevent email enumeration
    if (userDoc) {
      const otp = await createOtp(email, 'reset_password');
      await sendPasswordResetOtpEmail(email, userDoc.name, otp);
    }

    return jsonResponse(
      200,
      {
        ok: true,
        message: 'If an account exists for this email, a 6-digit recovery code has been sent.',
      },
      event
    );
  } catch (err) {
    console.error('auth-forgot-password error:', err);
    const msg = err instanceof Error ? err.message : 'Could not process recovery request.';
    return jsonResponse(500, { error: msg }, event);
  }
};
