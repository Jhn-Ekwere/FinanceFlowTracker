import type { Handler } from '@netlify/functions';
import { buildClearSessionCookie, handleCors, jsonResponse } from './lib/auth';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  return jsonResponse(
    200,
    { ok: true },
    event,
    { 'Set-Cookie': buildClearSessionCookie(event) }
  );
};
