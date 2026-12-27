import type { HandlerEvent, HandlerResponse } from '@netlify/functions';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  name: string;
}

const SESSION_COOKIE_NAME = 'financeflowtracker_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getAllowedOrigin(event?: HandlerEvent): string {
  const configured = process.env.ALLOWED_ORIGIN;
  const reqOrigin = event?.headers.origin || event?.headers.Origin;
  if (configured && reqOrigin === configured) return configured;
  if (reqOrigin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(reqOrigin)) {
    return reqOrigin;
  }
  return configured || reqOrigin || '';
}

function buildSecurityHeaders(event?: HandlerEvent, extra?: Record<string, string>) {
  const origin = getAllowedOrigin(event);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    ...(extra || {}),
  };

  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export function jsonResponse(
  statusCode: number,
  body: unknown,
  event?: HandlerEvent,
  extraHeaders?: Record<string, string>
): HandlerResponse {
  return {
    statusCode,
    headers: buildSecurityHeaders(event, extraHeaders),
    body: JSON.stringify(body),
  };
}

export function handleCors(event: HandlerEvent): HandlerResponse | null {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: buildSecurityHeaders(event),
      body: '',
    };
  }
  return null;
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('Missing or weak JWT_SECRET environment variable (min 16 characters).');
  }
  return secret;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

function isHttpsRequest(event: HandlerEvent): boolean {
  const proto = event.headers['x-forwarded-proto'] || event.headers['X-Forwarded-Proto'];
  return proto === 'https' || process.env.CONTEXT === 'production';
}

export function buildSessionCookie(token: string, event: HandlerEvent): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttpsRequest(event)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie(event: HandlerEvent): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    'Max-Age=0',
  ];
  if (isHttpsRequest(event)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const k = pair.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getAuthFromEvent(event: HandlerEvent): AuthTokenPayload | null {
  // Prefer HttpOnly session cookie (protected from XSS)
  const cookieToken = parseCookie(event.headers.cookie || event.headers.Cookie, SESSION_COOKIE_NAME);

  // Fallback to Bearer header if explicitly passed
  const authHeader = event.headers.authorization || event.headers.Authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  const token = cookieToken || bearerToken;
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    if (!decoded?.userId) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function getClientIp(event: HandlerEvent): string {
  return (
    event.headers['x-nf-client-connection-ip'] ||
    (event.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    'unknown'
  );
}
