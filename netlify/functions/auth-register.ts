import type { Handler } from '@netlify/functions';
import {
  buildSessionCookie,
  getClientIp,
  handleCors,
  hashPassword,
  jsonResponse,
  signAuthToken,
} from './lib/auth';
import { encryptJson } from './lib/crypto';
import {
  checkAndIncrementRateLimit,
  getUsersCollection,
  getWorkspacesCollection,
} from './lib/db';

const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  if ((event.body || '').length > MAX_PAYLOAD_BYTES) {
    return jsonResponse(413, { error: 'Payload too large.' }, event);
  }

  try {
    const ip = getClientIp(event);
    const rate = await checkAndIncrementRateLimit(`register:${ip}`, 10, 15);
    if (!rate.allowed) {
      return jsonResponse(
        429,
        { error: 'Too many registration attempts. Please try again in 15 minutes.' },
        event
      );
    }

    const body = JSON.parse(event.body || '{}') as {
      name?: string;
      email?: string;
      password?: string;
      initialState?: unknown;
    };

    const name = (body.name || '').trim().slice(0, 80);
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!name || name.length < 2) {
      return jsonResponse(400, { error: 'Please enter your name (at least 2 characters).' }, event);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(400, { error: 'Please enter a valid email address.' }, event);
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return jsonResponse(
        400,
        { error: 'Password must be at least 8 characters and include a letter and a number.' },
        event
      );
    }

    const users = await getUsersCollection();
    const existing = await users.findOne({ email });
    if (existing) {
      return jsonResponse(409, { error: 'An account with this email already exists.' }, event);
    }

    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    const insertRes = await users.insertOne({
      name,
      email,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    const userId = insertRes.insertedId.toString();

    if (body.initialState && typeof body.initialState === 'object') {
      const workspaces = await getWorkspacesCollection();
      await workspaces.updateOne(
        { userId },
        { $set: { userId, state: encryptJson(body.initialState), updatedAt: now } },
        { upsert: true }
      );
    }

    const user = { id: userId, name, email };
    const token = signAuthToken({ userId, email, name });

    return jsonResponse(
      201,
      {
        user,
        state: body.initialState || null,
      },
      event,
      { 'Set-Cookie': buildSessionCookie(token, event) }
    );
  } catch (err) {
    console.error('auth-register error:', err);
    return jsonResponse(500, { error: 'Registration failed. Please try again.' }, event);
  }
};
