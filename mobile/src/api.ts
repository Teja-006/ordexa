const BASE = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Options = { method?: Method; body?: unknown; token?: string };

function normalizePath(path: string) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return cleanPath === "/api/v1" || cleanPath.startsWith("/api/v1/")
    ? cleanPath
    : `/api/v1${cleanPath}`;
}

export async function api<T>(
  path: string,
  { method = "GET", body, token }: Options = {}
): Promise<T> {
  if (!BASE) throw new Error("EXPO_PUBLIC_API_URL is not set in mobile/.env");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(`${BASE}${normalizePath(path)}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new ApiError(
        typeof data?.detail === "string" ? data.detail : `Server returned ${response.status}`,
        response.status
      );
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Server is taking too long to respond. Please try again.");
    }
    throw new Error("Unable to reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

export const apiGet = <T,>(path: string) => api<T>(path);
