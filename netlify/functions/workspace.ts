import type { Handler } from '@netlify/functions';
import { getAuthFromEvent, handleCors, jsonResponse } from './lib/auth';
import { decryptJson, encryptJson } from './lib/crypto';
import { getWorkspacesCollection } from './lib/db';

const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  const auth = getAuthFromEvent(event);
  if (!auth) {
    return jsonResponse(401, { error: 'Unauthorized. Please sign in.' }, event);
  }

  try {
    const workspaces = await getWorkspacesCollection();

    if (event.httpMethod === 'GET') {
      const doc = await workspaces.findOne({ userId: auth.userId });
      return jsonResponse(
        200,
        {
          state: doc?.state ? decryptJson(doc.state) : null,
          updatedAt: doc?.updatedAt || null,
        },
        event
      );
    }

    if (event.httpMethod === 'PUT') {
      if ((event.body || '').length > MAX_PAYLOAD_BYTES) {
        return jsonResponse(413, { error: 'Workspace payload exceeds 2 MB limit.' }, event);
      }

      const body = JSON.parse(event.body || '{}') as { state?: Record<string, unknown> };
      if (!body.state || typeof body.state !== 'object' || !Array.isArray(body.state.budgets)) {
        return jsonResponse(400, { error: 'Invalid workspace state payload.' }, event);
      }

      const now = new Date().toISOString();
      const encrypted = encryptJson(body.state);

      await workspaces.updateOne(
        { userId: auth.userId },
        {
          $set: {
            userId: auth.userId,
            state: encrypted,
            updatedAt: now,
          },
        },
        { upsert: true }
      );

      return jsonResponse(200, { ok: true, updatedAt: now }, event);
    }

    return jsonResponse(405, { error: 'Method not allowed' }, event);
  } catch (err) {
    console.error('workspace error:', err);
    return jsonResponse(500, { error: 'Workspace sync failed. Please try again.' }, event);
  }
};
