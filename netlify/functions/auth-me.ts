import type { Handler } from '@netlify/functions';
import { getAuthFromEvent, handleCors, jsonResponse } from './lib/auth';

export const handler: Handler = async (event) => {
  const cors = handleCors(event);
  if (cors) return cors;

  if (event.httpMethod !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed' }, event);
  }

  const auth = getAuthFromEvent(event);
  if (!auth) {
    return jsonResponse(401, { error: 'Unauthorized' }, event);
  }

  return jsonResponse(
    200,
    {
      user: {
        id: auth.userId,
        name: auth.name,
        email: auth.email,
      },
    },
    event
  );
};
