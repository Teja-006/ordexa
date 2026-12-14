import * as SecureStore from "expo-secure-store";
import { api } from "./api";

export async function authGet<T>(path: string) {
  const token = await SecureStore.getItemAsync("owner_token");
  return api<T>(path, { token: token ?? undefined });
}
