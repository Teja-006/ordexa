
const BASE = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

console.log("ORDEXA API BASE:", BASE);

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH";
  body?: unknown;
  token?: string;
};

function normalizePath(path: string) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;

  if (cleanPath === "/api/v1" || cleanPath.startsWith("/api/v1/")) {
    return cleanPath;
  }

  return `/api/v1${cleanPath}`;
}

export async function api<T>(
  path: string,
  { method = "GET", body, token }: Options = {}
): Promise<T> {
  if (!BASE) {
    throw new Error("EXPO_PUBLIC_API_URL is not set in mobile/.env");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  try {
    const url = `${BASE}${normalizePath(path)}`;

    console.log(`ORDEXA API: ${method} ${url}`);

    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      const detail =
        typeof data?.detail === "string"
          ? data.detail
          : `Server returned ${res.status}`;

      throw new ApiError(detail, res.status);
    }

    return (res.status === 204 ? undefined : await res.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Server is taking too long to respond. Please try again.");
    }

    throw new Error(
      "Unable to reach the server. Check your internet connection and try again."
    );
  } finally {
    clearTimeout(timer);
  }
}

export const apiGet = <T,>(path: string) => api<T>(path);
