import type {
  AttendanceLogDTO,
  CreatePayoutInput,
  LogAttendanceInput,
  LoginInput,
  PayoutRecordDTO,
  RegisterInput,
  SalarySettingDTO,
  UnsettledSummaryDTO,
  UpdateSettingsInput,
  UserDTO,
} from '../../shared/schemas';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let inMemoryToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function clearInMemoryToken(): void {
  inMemoryToken = null;
}

async function apiFetch<T>(
  url: string,
  init?: RequestInit,
  options?: { skipUnauthorizedHandler?: boolean }
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !options?.skipUnauthorizedHandler) {
      inMemoryToken = null;
      unauthorizedHandler?.();
    }
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export const authApi = {
  me: () =>
    apiFetch<{ user: UserDTO; settings: SalarySettingDTO }>(
      '/api/auth/me',
      undefined,
      { skipUnauthorizedHandler: true }
    ),
  login: async (payload: LoginInput) => {
    const res = await apiFetch<{
      token?: string;
      user: UserDTO;
      settings: SalarySettingDTO;
    }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { skipUnauthorizedHandler: true }
    );
    if (res.token) inMemoryToken = res.token;
    return res;
  },
  register: async (payload: RegisterInput) => {
    const res = await apiFetch<{
      token?: string;
      user: UserDTO;
      settings: SalarySettingDTO;
    }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { skipUnauthorizedHandler: true }
    );
    if (res.token) inMemoryToken = res.token;
    return res;
  },
  logout: async () => {
    try {
      return await apiFetch<{ ok: boolean }>(
        '/api/auth/logout',
        { method: 'POST' },
        { skipUnauthorizedHandler: true }
      );
    } finally {
      inMemoryToken = null;
    }
  },
};

export const settingsApi = {
  get: () => apiFetch<{ settings: SalarySettingDTO }>('/api/settings'),
  update: (payload: UpdateSettingsInput) =>
    apiFetch<{ settings: SalarySettingDTO }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export const attendanceApi = {
  listByMonth: (month: string) =>
    apiFetch<{
      logs: AttendanceLogDTO[];
      unsettledSummary: UnsettledSummaryDTO;
      unsettledLogs: AttendanceLogDTO[];
    }>(`/api/attendance?month=${encodeURIComponent(month)}`),
  getUnsettled: () =>
    apiFetch<{ logs: AttendanceLogDTO[]; summary: UnsettledSummaryDTO }>(
      '/api/attendance/unsettled'
    ),
  logDay: (payload: LogAttendanceInput) =>
    apiFetch<{
      log: AttendanceLogDTO;
      unsettledSummary: UnsettledSummaryDTO;
    }>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteDay: (date: string) =>
    apiFetch<{
      deletedDate: string;
      unsettledSummary: UnsettledSummaryDTO;
    }>(`/api/attendance/${encodeURIComponent(date)}`, {
      method: 'DELETE',
    }),
};

export const payoutsApi = {
  list: () => apiFetch<{ payouts: PayoutRecordDTO[] }>('/api/payouts'),
  getById: (id: string) =>
    apiFetch<{ payout: PayoutRecordDTO }>(
      `/api/payouts/${encodeURIComponent(id)}`
    ),
  settle: (payload?: CreatePayoutInput) =>
    apiFetch<{
      payout: PayoutRecordDTO;
      unsettledSummary: UnsettledSummaryDTO;
    }>('/api/payouts/settle', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),
};
