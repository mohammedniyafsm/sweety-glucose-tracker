import type {
  AssignedPatient,
  PaginationInfo,
  Reading,
  ReadingFilters,
  ReportsResponse,
  User,
  UserRole,
} from "./types";

const TOKEN_KEY = "sweety_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
  }) {
    return request<{ token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<{ user: User }>("/api/auth/me");
  },

  listReadings(page = 1, limit = 10, filters?: Partial<ReadingFilters>) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (filters?.date) params.set("date", filters.date);
    if (filters?.month) params.set("month", filters.month);
    if (filters?.range) params.set("range", filters.range);
    if (filters?.status) params.set("status", filters.status);
    return request<{ readings: Reading[]; pagination: PaginationInfo }>(
      `/api/readings?${params.toString()}`,
    );
  },

  createReading(payload: { date: string; slot: string; value: number }) {
    return request<{ reading: Reading }>("/api/readings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateReading(
    id: number,
    payload: { date: string; slot: string; value: number },
  ) {
    return request<{ reading: Reading }>(`/api/readings/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteReading(id: number) {
    return request<void>(`/api/readings/${id}`, { method: "DELETE" });
  },

  getReports(date: string) {
    return request<ReportsResponse>(
      `/api/reports?date=${encodeURIComponent(date)}`,
    );
  },

  listDoctorPatients(search = "", page = 1, limit = 25) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (search.trim()) params.set("search", search.trim());
    return request<{ patients: AssignedPatient[]; pagination: PaginationInfo }>(
      `/api/doctor/patients?${params.toString()}`,
    );
  },

  getDoctorPatientReports(patientId: number, date: string) {
    return request<{ patient: { id: number; name: string; email: string } } & ReportsResponse>(
      `/api/doctor/patients/${patientId}/reports?date=${encodeURIComponent(date)}`,
    );
  },

  getDoctorPatientReadings(
    patientId: number,
    page = 1,
    limit = 10,
    filters?: Partial<ReadingFilters>,
  ) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (filters?.date) params.set("date", filters.date);
    if (filters?.month) params.set("month", filters.month);
    if (filters?.range) params.set("range", filters.range);
    if (filters?.status) params.set("status", filters.status);
    return request<{ readings: Reading[]; pagination: PaginationInfo }>(
      `/api/doctor/patients/${patientId}/readings?${params.toString()}`,
    );
  },
};
