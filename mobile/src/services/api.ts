import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const API_URL = Constants.expoConfig?.extra?.apiUrl || 'http://localhost:3001';

interface ApiResponse<T> {
  data: T;
  meta?: { has_next: boolean; next_cursor?: number; count: number };
}

interface ApiError {
  error: { code: string; message: string; details?: Array<{ field: string; message: string }> };
}

async function getToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync('access_token');
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody: ApiError = await response.json().catch(() => ({
      error: { code: 'unknown', message: 'Request failed' },
    }));
    throw new Error(errorBody.error.message);
  }

  return response.json();
}

// ── Auth ─────────────────────────────────────

export const auth = {
  register: (data: { email: string; password: string; full_name: string }) =>
    request<ApiResponse<{ id: string; email: string }>>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (data: { email: string; password: string }) =>
    request<ApiResponse<{
      access_token: string;
      refresh_token: string;
      expires_at: number;
      user: { id: string; email: string };
    }>>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  refresh: (refreshToken: string) =>
    request<ApiResponse<{ access_token: string; refresh_token: string }>>('/api/v1/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),
};

// ── Profiles ────────────────────────────────

export const profiles = {
  getMe: () => request<ApiResponse<any>>('/api/v1/profiles/me'),

  create: (data: any) =>
    request<ApiResponse<any>>('/api/v1/profiles', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (data: any) =>
    request<ApiResponse<any>>('/api/v1/profiles/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
};

// ── Events ──────────────────────────────────

export const events = {
  list: (params?: { city?: string; cursor?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.city) query.set('city', params.city);
    if (params?.cursor) query.set('cursor', String(params.cursor));
    if (params?.limit) query.set('limit', String(params.limit));
    return request<ApiResponse<any[]>>(`/api/v1/events?${query}`);
  },

  getById: (id: number) => request<ApiResponse<any>>(`/api/v1/events/${id}`),
};

// ── Bookings ────────────────────────────────

export const bookings = {
  create: (data: { event_id: number; seat_count?: number; group_id?: number }) =>
    request<ApiResponse<any>>('/api/v1/bookings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMyBookings: () => request<ApiResponse<any[]>>('/api/v1/bookings/me'),

  getById: (id: number) => request<ApiResponse<any>>(`/api/v1/bookings/${id}`),

  cancel: (id: number) =>
    request<ApiResponse<any>>(`/api/v1/bookings/${id}/cancel`, { method: 'POST' }),

  createGroup: (eventId: number) =>
    request<ApiResponse<any>>('/api/v1/bookings/groups', {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId }),
    }),
};

// ── Payments ────────────────────────────────

export const payments = {
  createIntent: (bookingId: number) =>
    request<ApiResponse<{ client_secret: string; payment_intent_id: string; publishable_key: string }>>(
      '/api/v1/payments/create-intent',
      { method: 'POST', body: JSON.stringify({ booking_id: bookingId }) }
    ),

  getMyPayments: () => request<ApiResponse<any[]>>('/api/v1/payments/me'),
};
