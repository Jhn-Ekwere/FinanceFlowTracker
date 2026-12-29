import type {
  BudgetPlan,
  CurrencyCode,
  FinanceStoreState,
  NavSection,
  UserSettings,
} from '@/types/finance';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface BudgetMetaItem {
  id: string;
  name: string;
  monthLabel: string;
  year: number;
  month: number;
  currency: CurrencyCode;
  note: string;
  updatedAt: string;
  expensesCount: number;
  cyclesCount: number;
}

export interface WorkspaceMetaResponse {
  activeBudgetId: string;
  activeExpenseNames?: string[];
  settings: UserSettings;
  budgets: BudgetMetaItem[];
  overdueCount: number;
  updatedAt: string;
}

export interface PageDataResponse {
  section: NavSection;
  budgetId: string;
  updatedAt: string | null;
  budget?: BudgetPlan;
  budgets?: BudgetPlan[];
  settings?: UserSettings;
}

export interface AppNotification {
  id: string;
  type: 'due_soon' | 'due_today' | 'overdue';
  title: string;
  message: string;
  expenseName: string;
  amount: number;
  currency: CurrencyCode;
  dueDate: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: AppNotification[];
  unreadCount: number;
}

export interface AuthResponse {
  user: AuthUser;
  state: FinanceStoreState | null;
  updatedAt?: string | null;
}

export interface RegisterResponse {
  requiresVerification: boolean;
  email: string;
  message: string;
}

export interface WorkspaceResponse {
  state: FinanceStoreState | null;
  updatedAt: string | null;
}

export class ApiError extends Error {
  status: number;
  requiresVerification?: boolean;
  email?: string;

  constructor(
    message: string,
    status: number,
    extra?: { requiresVerification?: boolean; email?: string }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.requiresVerification = extra?.requiresVerification;
    this.email = extra?.email;
  }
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
      throw new ApiError(
        res.status === 404
          ? 'Cloud API not reachable locally. Run "npx netlify dev" or deploy to Netlify.'
          : `Request failed (${res.status})`,
        res.status
      );
    }
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status,
      {
        requiresVerification: Boolean(data.requiresVerification),
        email: typeof data.email === 'string' ? data.email : undefined,
      }
    );
  }

  return data as T;
}

export function apiRegister(params: {
  name: string;
  email: string;
  password: string;
  initialState?: FinanceStoreState;
}): Promise<RegisterResponse> {
  return requestJson<RegisterResponse>('/auth-register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function apiVerifyEmail(params: { email: string; code: string }): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/auth-verify-email', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function apiResendOtp(params: { email: string }): Promise<{ ok: boolean; message: string }> {
  return requestJson<{ ok: boolean; message: string }>('/auth-resend-otp', {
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

export function apiForgotPassword(params: {
  email: string;
}): Promise<{ ok: boolean; message: string }> {
  return requestJson<{ ok: boolean; message: string }>('/auth-forgot-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function apiResetPassword(params: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return requestJson<{ ok: boolean; message: string }>('/auth-reset-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function apiChangePassword(params: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return requestJson<{ ok: boolean; message: string }>('/auth-change-password', {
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

export function apiGetWorkspaceMeta(): Promise<WorkspaceMetaResponse> {
  return requestJson<WorkspaceMetaResponse>('/workspace-meta', {
    method: 'GET',
  });
}

export function apiGetPageData(
  section: NavSection,
  budgetId: string
): Promise<PageDataResponse> {
  const qs = new URLSearchParams({ section, budgetId }).toString();
  return requestJson<PageDataResponse>(`/page-data?${qs}`, {
    method: 'GET',
  });
}

export function apiPatchPageData(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; updatedAt: string }> {
  return requestJson<{ ok: boolean; updatedAt: string }>('/page-data', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function apiGetNotifications(): Promise<NotificationsResponse> {
  return requestJson<NotificationsResponse>('/notifications', {
    method: 'GET',
  });
}

export function apiMarkNotificationRead(id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/notifications', {
    method: 'POST',
    body: JSON.stringify({ action: 'mark_read', id }),
  });
}

export function apiMarkAllNotificationsRead(): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/notifications', {
    method: 'POST',
    body: JSON.stringify({ action: 'mark_all_read' }),
  });
}

export function apiSendDueEmailNow(): Promise<{
  ok: boolean;
  dueCount: number;
  emailSent: boolean;
  message: string;
}> {
  return requestJson('/notifications', {
    method: 'POST',
    body: JSON.stringify({ action: 'send_due_email_now' }),
  });
}
