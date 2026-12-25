const BASE = process.env.EXPO_PUBLIC_API_URL?.trim();

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH"; body?: unknown; token?: string };

export async function api<T>(path: string, { method = "GET", body, token }: Options = {}): Promise<T> {
  if (!BASE) throw new Error("EXPO_PUBLIC_API_URL is not set in mobile/.env");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      const detail = typeof data?.detail === "string" ? data.detail : `Server returned ${res.status}`;
      throw new ApiError(detail, res.status);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export const apiGet = <T,>(path: string) => api<T>(path);
