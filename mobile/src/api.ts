const BASE = process.env.EXPO_PUBLIC_API_URL;

export async function apiGet<T>(path: string): Promise<T> {
  if (!BASE) throw new Error("EXPO_PUBLIC_API_URL is not set in mobile/.env");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BASE}${path}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Server returned ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
