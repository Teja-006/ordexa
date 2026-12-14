import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError } from "./api";

const KEY = "owner_token";
type Status = "loading" | "signedOut" | "signedIn" | "offline";
type Auth = {
  status: Status;
  username: string;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  restore: () => Promise<void>;
};

const Context = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [username, setUsername] = useState("");

  const restore = useCallback(async () => {
    setStatus("loading");
    try {
      const token = await SecureStore.getItemAsync(KEY);
      if (!token) return setStatus("signedOut");
      const me = await api<{ username: string }>("/auth/me", { token });
      setUsername(me.username);
      setStatus("signedIn");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await SecureStore.deleteItemAsync(KEY);
        setStatus("signedOut");
      } else {
        setStatus("offline"); // keep the session when the server is unreachable
      }
    }
  }, []);

  useEffect(() => { restore(); }, [restore]);

  const signIn = async (name: string, password: string) => {
    const res = await api<{ access_token: string }>("/auth/login", {
      method: "POST", body: { username: name, password },
    });
    await SecureStore.setItemAsync(KEY, res.access_token);
    await restore();
  };

  // Throws if the server cannot be reached, so the session is not silently left valid.
  const signOut = async () => {
    const token = await SecureStore.getItemAsync(KEY);
    try {
      if (token) await api("/auth/logout", { method: "POST", token });
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) throw e;
    }
    await SecureStore.deleteItemAsync(KEY);
    setStatus("signedOut");
  };

  return <Context.Provider value={{ status, username, signIn, signOut, restore }}>{children}</Context.Provider>;
}

export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
