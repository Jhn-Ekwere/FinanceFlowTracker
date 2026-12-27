import type { Handler } from '@netlify/functions';
import {
  buildSessionCookie,
  getClientIp,
  handleCors,
  jsonResponse,
  signAuthToken,
} from './lib/auth';
import { decryptJson } from './lib/crypto';
import {
  checkAndIncrementRateLimit,
  getUsersCollection,
  getWorkspacesCollection,
} from './lib/db';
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
    };

    const email = (body.email || '').trim().toLowerCase();
    const code = (body.code || '').trim();

    if (!email || !code) {
      return jsonResponse(400, { error: 'Email and 6-digit code are required.' }, event);
    }

    const ip = getClientIp(event);
    const rate = await checkAndIncrementRateLimit(`verify:${ip}:${email}`, 12, 15);
    if (!rate.allowed) {
      return jsonResponse(
        429,
        { error: 'Too many verification attempts. Please wait 15 minutes.' },
        event
      );
    }

    const check = await verifyAndConsumeOtp(email, 'verify_email', code);
    if (!check.valid) {
      return jsonResponse(400, { error: check.reason || 'Invalid verification code.' }, event);
    }

    const users = await getUsersCollection();
    const userDoc = await users.findOne({ email });
    if (!userDoc || !userDoc._id) {
      return jsonResponse(404, { error: 'Account not found.' }, event);
    }

    await users.updateOne(
      { _id: userDoc._id },
      { $set: { emailVerified: true, updatedAt: new Date().toISOString() } }
    );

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
    console.error('auth-verify-email error:', err);
    return jsonResponse(500, { error: 'Email verification failed. Please try again.' }, event);
  }
};
