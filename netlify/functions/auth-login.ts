import type { Handler } from '@netlify/functions';
import {
  buildSessionCookie,
  getClientIp,
  handleCors,
  jsonResponse,
  signAuthToken,
  verifyPassword,
} from './lib/auth';
import { decryptJson } from './lib/crypto';
import {
  checkAndIncrementRateLimit,
  clearRateLimit,
  getUsersCollection,
  getWorkspacesCollection,
} from './lib/db';
import { sendVerificationOtpEmail } from './lib/mailer';
import { createOtp } from './lib/otp';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  try {
    const body = JSON.parse(event.body || '{}') as {
      email?: string;
      password?: string;
    };

    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return jsonResponse(400, { error: 'Email and password are required.' }, event);
    }

    const ip = getClientIp(event);
    const rateKey = `login:${ip}:${email}`;
    const rate = await checkAndIncrementRateLimit(rateKey, 10, 15);
    if (!rate.allowed) {
      return jsonResponse(
        429,
        { error: 'Too many failed login attempts. Please wait 15 minutes and try again.' },
        event
      );
    }

    const users = await getUsersCollection();
    const userDoc = await users.findOne({ email });
    if (!userDoc || !userDoc._id) {
      return jsonResponse(401, { error: 'Invalid email or password.' }, event);
    }

    const valid = await verifyPassword(password, userDoc.passwordHash);
    if (!valid) {
      return jsonResponse(401, { error: 'Invalid email or password.' }, event);
    }

    await clearRateLimit(rateKey);

    // Require email OTP verification for newly registered unverified accounts
    if (userDoc.emailVerified === false) {
      const otp = await createOtp(email, 'verify_email');
      await sendVerificationOtpEmail(email, userDoc.name, otp);
      return jsonResponse(
        403,
        {
          requiresVerification: true,
          email: userDoc.email,
          error: 'Please verify your email address. We just sent a new 6-digit OTP to your inbox.',
        },
        event
      );
    }

    const userId = userDoc._id.toString();
    const workspaces = await getWorkspacesCollection();
    const ws = await workspaces.findOne({ userId });

    const user = { id: userId, name: userDoc.name, email: userDoc.email };
    const token = signAuthToken({ userId, email: userDoc.email, name: userDoc.name });

    return jsonResponse(
      200,
      {
        user,
        state: ws?.state ? decryptJson(ws.state) : null,
        updatedAt: ws?.updatedAt || null,
      },
      event,
      { 'Set-Cookie': buildSessionCookie(token, event) }
    );
  } catch (err) {
    console.error('auth-login error:', err);
    return jsonResponse(500, { error: 'Login failed. Please try again.' }, event);
  }
};
