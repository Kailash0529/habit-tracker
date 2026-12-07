// API Client with JWT authorization handling

const RENDER_API_URL = 'https://habit-tracker-api-u2d1.onrender.com';

function resolveApiBase(): string {
  if (import.meta.env.VITE_API_URL) {
    return `${import.meta.env.VITE_API_URL}/api/v1`;
  }
  // Bypass Vercel rewrite proxy timeouts in production by calling Render directly (CORS is enabled)
  if (
    import.meta.env.PROD &&
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    return `${RENDER_API_URL}/api/v1`;
  }
  return '/api/v1';
}

const API_BASE = resolveApiBase();

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp: string;
}

export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: number;
  email: string;
  name: string;
  role?: UserRole;
  active?: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export type ActivityStatus = 'ACTIVE_TODAY' | 'RECENTLY_ACTIVE' | 'IDLE' | 'DEACTIVATED';

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  adminUsers: number;
  activeTodayUsers: number;
  totalHabits: number;
  activeHabits: number;
  totalCheckInsToday: number;
  totalCompletedCheckIns: number;
}

export interface AdminUserStatus {
  id: number;
  role: UserRole;
  active: boolean;
  activityStatus: ActivityStatus;
  createdAt: string;
  lastLoginAt?: string | null;
  lastActivityDate?: string | null;
  totalHabits: number;
  activeHabits: number;
  archivedHabits: number;
  todayScheduledCount: number;
  todayCompletedCount: number;
  todayCompletionRate: number;
  totalCompletedLogs: number;
}

export interface AdminUserAccount {
  id: number;
  role: UserRole;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: User;
}

export interface Habit {
  id: number;
  userId: number;
  name: string;
  description?: string;
  frequencyType: 'DAILY' | 'WEEKDAYS' | 'SPECIFIC_DAYS';
  daysOfWeek?: string;
  targetTime?: string;
  color: string;
  archived: boolean;
  createdAt: string;
  deletedAt?: string | null;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  habits: Array<{
    name: string;
    description?: string;
    frequencyType: 'DAILY' | 'WEEKDAYS' | 'SPECIFIC_DAYS';
    daysOfWeek?: string;
    targetTime?: string;
    color?: string;
    archived: boolean;
    createdAt?: string;
    logs?: Array<{
      logDate: string;
      completed: boolean;
      note?: string;
    }>;
  }>;
}

export interface BackupRestoreSummary {
  habitsCreated: number;
  habitsMatched: number;
  logsRestored: number;
}

export interface HabitLog {
  id: number;
  habitId: number;
  logDate: string;
  completed: boolean;
  note?: string;
}

export interface HabitStats {
  habitId: number;
  currentStreak: number;
  longestStreak: number;
  completionRate: number;
  totalCompletedDays: number;
  totalScheduledDays: number;
}

export interface HeatmapDay {
  date: string;
  completedCount: number;
  scheduledCount: number;
  level: number;
  scheduled: boolean;
}

export interface HeatmapResponse {
  startDate: string;
  endDate: string;
  totalCompleted: number;
  totalScheduled: number;
  days: HeatmapDay[];
}

export interface TodayHabit {
  habit: Habit;
  completedToday: boolean;
  noteToday?: string;
  currentStreak: number;
}

export interface DaySummary {
  date: string;
  dayOfWeek: string;
  completedCount: number;
  scheduledCount: number;
}

export interface DashboardSummary {
  todayDate: string;
  todayCompletedCount: number;
  todayScheduledCount: number;
  overallCompletionRate: number;
  todayHabits: TodayHabit[];
  weeklyOverview: DaySummary[];
}

export class ApiError extends Error {
  status?: number;
  isRetryable: boolean;

  constructor(message: string, status?: number, isRetryable = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isRetryable = isRetryable;
  }
}

export function getClientTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getToken(): string | null {
  return localStorage.getItem('token');
}

export function setToken(token: string): void {
  localStorage.setItem('token', token);
}

export function removeToken(): void {
  localStorage.removeItem('token');
}

const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_TIMEOUT_MS = 30000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface RequestConfig {
  maxRetries?: number;
  timeoutMs?: number;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  config: RequestConfig = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const effectiveRetries =
    config.maxRetries !== undefined ? config.maxRetries : method === 'GET' ? 4 : 0;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt <= effectiveRetries; attempt++) {
    const token = getToken();
    const headers = new Headers(options.headers || {});
    headers.set('Content-Type', 'application/json');
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    headers.set('Pragma', 'no-cache');
    headers.set('X-Timezone', getClientTimeZone());

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        cache: 'no-store',
        signal: controller.signal,
        headers,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        if (response.status === 401) {
          removeToken();
          window.dispatchEvent(new Event('auth:unauthorized'));
        }
        const isRetryable = RETRYABLE_STATUS_CODES.has(response.status);
        const errorMessage =
          data?.message || data?.error || `HTTP ${response.status}: Request failed`;
        const apiError = new ApiError(errorMessage, response.status, isRetryable);

        if (isRetryable && attempt < effectiveRetries) {
          lastError = apiError;
          await sleep(Math.min(2000 * (attempt + 1), 8000));
          continue;
        }
        throw apiError;
      }

      return (data as ApiResponse<T>).data;
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        throw err;
      }
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const message = isTimeout
        ? 'Request timed out while waiting for server'
        : err instanceof Error
        ? err.message
        : 'Network request failed — server may be waking up';
      const networkError = new ApiError(message, isTimeout ? 408 : undefined, true);
      if (attempt < effectiveRetries) {
        lastError = networkError;
        await sleep(Math.min(2000 * (attempt + 1), 8000));
        continue;
      }
      throw networkError;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  throw lastError || new ApiError('Request failed', undefined, true);
}

export const api = {
  health: () => request<{ status: string }>('/health', {}, { maxRetries: 0, timeoutMs: 65000 }),
  auth: {
    register: (body: { name: string; email: string; password: string }) =>
      request<AuthResponse>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(body) },
        { maxRetries: 0, timeoutMs: 45000 }
      ),
    login: (body: { email: string; password: string }) =>
      request<AuthResponse>(
        '/auth/login',
        { method: 'POST', body: JSON.stringify(body) },
        { maxRetries: 2, timeoutMs: 35000 }
      ),
  },
  habits: {
    list: (archived?: boolean) => {
      const query = archived !== undefined ? `?archived=${archived}` : '';
      return request<Habit[]>(`/habits${query}`);
    },
    get: (id: number) => request<Habit>(`/habits/${id}`),
    create: (body: {
      name: string;
      description?: string;
      frequencyType: 'DAILY' | 'WEEKDAYS' | 'SPECIFIC_DAYS';
      daysOfWeek?: string;
      targetTime?: string;
      color?: string;
    }) => request<Habit>('/habits', { method: 'POST', body: JSON.stringify(body) }),
    update: (
      id: number,
      body: {
        name: string;
        description?: string;
        frequencyType: 'DAILY' | 'WEEKDAYS' | 'SPECIFIC_DAYS';
        daysOfWeek?: string;
        targetTime?: string;
        color?: string;
        archived?: boolean;
      }
    ) => request<Habit>(`/habits/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    delete: (id: number) => request<void>(`/habits/${id}`, { method: 'DELETE' }),
    deleted: () => request<Habit[]>('/habits/deleted'),
    restore: (id: number) => request<Habit>(`/habits/${id}/restore`, { method: 'POST' }),
    archive: (id: number, archive: boolean) =>
      request<Habit>(`/habits/${id}/archive?archive=${archive}`, { method: 'PATCH' }),
    checkIn: (id: number, date: string, completed: boolean, note?: string) =>
      request<HabitLog>(`/habits/${id}/logs/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ completed, note }),
      }),
    stats: (id: number) => request<HabitStats>(`/habits/${id}/stats`),
    getHeatmap: (id: number, from?: string, to?: string) => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const query = params.toString() ? `?${params.toString()}` : '';
      return request<HeatmapResponse>(`/habits/${id}/heatmap${query}`);
    },
  },
  dashboard: {
    summary: () => request<DashboardSummary>('/dashboard/summary'),
    getHeatmap: (from?: string, to?: string) => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const query = params.toString() ? `?${params.toString()}` : '';
      return request<HeatmapResponse>(`/dashboard/heatmap${query}`);
    },
  },
  backup: {
    export: () => request<BackupPayload>('/backup/export'),
    import: (payload: BackupPayload) =>
      request<BackupRestoreSummary>('/backup/import', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
  admin: {
    overview: () => request<AdminOverview>('/admin/overview'),
    users: (search?: string, status?: string) => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (status && status !== 'ALL') params.set('status', status);
      const query = params.toString() ? `?${params.toString()}` : '';
      return request<AdminUserStatus[]>(`/admin/users${query}`);
    },
    updateStatus: (userId: number, active: boolean) =>
      request<AdminUserAccount>(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      }),
    updateRole: (userId: number, role: UserRole) =>
      request<AdminUserAccount>(`/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
  },
};
