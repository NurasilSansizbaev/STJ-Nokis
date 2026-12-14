import type {
  AdminApplicationRecord,
  AdminKpiSummary,
  ApplicationInput,
  BootstrapPayload,
  PaymentStatus,
  PublicRoom,
  ResidentRecord,
  TrackedApplication,
} from './types.ts';
import type { RoomMutationInput } from './utils/dormLogic.ts';

const TOKEN_STORAGE_KEY = 'ttj_nokis_admin_token';
const USER_STORAGE_KEY = 'ttj_nokis_admin_user';

export function getStoredAdminToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredAdminUsername(): string | null {
  return sessionStorage.getItem(USER_STORAGE_KEY);
}

export function setStoredAdminSession(token: string, username: string): void {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(USER_STORAGE_KEY, username);
}

export function clearStoredAdminSession(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}

export class ApiError extends Error {
  status: number;
  details?: Record<string, string>;

  constructor(message: string, status: number, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers = new Headers(options.headers ?? {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getStoredAdminToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    details?: Record<string, string>;
  } & T;

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearStoredAdminSession();
    }
    throw new ApiError(
      payload.error ?? `Soraw orınlanbadı (HTTP ${response.status})`,
      response.status,
      payload.details
    );
  }

  return payload;
}

export const api = {
  getBootstrap(): Promise<BootstrapPayload> {
    return requestJson<BootstrapPayload>('/api/bootstrap');
  },

  getRooms(): Promise<{ rooms: PublicRoom[] }> {
    return requestJson<{ rooms: PublicRoom[] }>('/api/rooms');
  },

  submitApplication(input: ApplicationInput): Promise<{
    message: string;
    application_code: string;
    status: string;
    submitted_at: string;
  }> {
    return requestJson('/api/applications', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  trackApplication(code: string): Promise<{ application: TrackedApplication }> {
    return requestJson(`/api/applications/track/${encodeURIComponent(code.trim())}`);
  },

  adminLogin(username: string, password: string): Promise<{
    token: string;
    expires_at: number;
    username: string;
  }> {
    return requestJson('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  getAdminOverview(): Promise<{ kpi: AdminKpiSummary }> {
    return requestJson('/api/admin/overview', {}, true);
  },

  getAdminApplications(): Promise<{ applications: AdminApplicationRecord[] }> {
    return requestJson('/api/applications', {}, true);
  },

  approveApplication(id: number, roomId?: number): Promise<{
    message: string;
    order_code: string;
    bed_number: number;
    room_id: number;
  }> {
    return requestJson(
      `/api/applications/${id}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(roomId ? { room_id: roomId } : {}),
      },
      true
    );
  },

  rejectApplication(id: number, reason: string): Promise<{ message: string; status: string }> {
    return requestJson(
      `/api/applications/${id}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
      true
    );
  },

  getResidents(): Promise<{ residents: ResidentRecord[] }> {
    return requestJson('/api/residents', {}, true);
  },

  createResident(input: ApplicationInput): Promise<{
    message: string;
    resident_id: number;
    order_code: string;
    bed_number: number;
  }> {
    return requestJson(
      '/api/residents',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      true
    );
  },

  removeResident(id: number): Promise<{ message: string }> {
    return requestJson(`/api/residents/${id}`, { method: 'DELETE' }, true);
  },

  updatePaymentStatus(paymentId: number, status: PaymentStatus): Promise<{ message: string }> {
    return requestJson(
      `/api/payments/${paymentId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      true
    );
  },

  createRoom(input: RoomMutationInput): Promise<{ message: string; room: PublicRoom }> {
    return requestJson(
      '/api/rooms',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      true
    );
  },

  updateRoom(id: number, input: RoomMutationInput): Promise<{ message: string; room: PublicRoom }> {
    return requestJson(
      `/api/rooms/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
      true
    );
  },

  deleteRoom(id: number): Promise<{ message: string }> {
    return requestJson(`/api/rooms/${id}`, { method: 'DELETE' }, true);
  },
};
