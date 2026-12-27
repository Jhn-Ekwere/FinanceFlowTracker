import type { FinanceStoreState } from '@/types/finance';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  user: AuthUser;
  state: FinanceStoreState | null;
  updatedAt?: string | null;
}

export interface WorkspaceResponse {
  state: FinanceStoreState | null;
  updatedAt: string | null;
}

const API_BASE = '/.netlify/functions';

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    if (!res.ok) {
      throw new Error(
        res.status === 404
          ? 'Cloud API not reachable locally. Run "npx netlify dev" or deploy to Netlify.'
          : `Request failed (${res.status})`
      );
    }
  }

  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`
    );
  }

  return data as T;
}

export function apiRegister(params: {
  name: string;
  email: string;
  password: string;
  initialState?: FinanceStoreState;
}): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/auth-register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function apiLogin(params: { email: string; password: string }): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/auth-login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function apiLogout(): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/auth-logout', {
    method: 'POST',
  });
}

export function apiGetMe(): Promise<{ user: AuthUser }> {
  return requestJson<{ user: AuthUser }>('/auth-me', {
    method: 'GET',
  });
}

export function apiGetWorkspace(): Promise<WorkspaceResponse> {
  return requestJson<WorkspaceResponse>('/workspace', {
    method: 'GET',
  });
}

export function apiSaveWorkspace(
  state: FinanceStoreState
): Promise<{ ok: boolean; updatedAt: string }> {
  return requestJson<{ ok: boolean; updatedAt: string }>('/workspace', {
    method: 'PUT',
    body: JSON.stringify({ state }),
  });
}
