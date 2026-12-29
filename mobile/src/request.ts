import * as SecureStore from "expo-secure-store";
import { useCallback } from "react";
import { api, ApiError } from "./api";
import { useAuth } from "./auth";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function send<T>(path: string, method: Method = "GET", body?: unknown) {
  const token = await SecureStore.getItemAsync("owner_token");
  return api<T>(path, { method, body, token: token ?? undefined });
}

export const authGet = <T,>(path: string) => send<T>(path);

/** Signed-in requests that return to the login screen when the session has ended. */
export function useRequest() {
  const { restore } = useAuth();
  return useCallback(async <T,>(path: string, method?: Method, body?: unknown) => {
    try {
      return await send<T>(path, method, body);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) restore();
      throw e;
    }
  }, [restore]);
}
