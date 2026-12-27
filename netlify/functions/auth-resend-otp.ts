import type { Handler } from '@netlify/functions';
import { getClientIp, handleCors, jsonResponse } from './lib/auth';
import { checkAndIncrementRateLimit, getUsersCollection } from './lib/db';
import { sendVerificationOtpEmail } from './lib/mailer';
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

    if (!email) {
      return jsonResponse(400, { error: 'Email is required.' }, event);
    }

    const ip = getClientIp(event);
    const rate = await checkAndIncrementRateLimit(`resend:${ip}:${email}`, 5, 15);
    if (!rate.allowed) {
      return jsonResponse(
        429,
        { error: 'Too many code requests. Please wait a few minutes before retrying.' },
        event
      );
    }

    const users = await getUsersCollection();
    const userDoc = await users.findOne({ email });

    if (userDoc && userDoc.emailVerified === false) {
      const otp = await createOtp(email, 'verify_email');
      await sendVerificationOtpEmail(email, userDoc.name, otp);
    }

    return jsonResponse(
      200,
      { ok: true, message: 'A fresh 6-digit verification code has been sent to your email.' },
      event
    );
  } catch (err) {
    console.error('auth-resend-otp error:', err);
    const msg = err instanceof Error ? err.message : 'Could not send code.';
    return jsonResponse(500, { error: msg }, event);
  }
};
