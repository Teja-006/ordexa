
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, ApiError } from "./api";
import { Platform } from "react-native";
import * as Application from "expo-application";

const KEY = "owner_token";

type Status = "loading" | "signedOut" | "signedIn" | "offline";
type Role = "owner" | "family" | "staff" | "developer";

type UserResponse = {
  username: string;
  display_name: string;
  email?: string | null;
  role: Role;
  is_active: boolean;
};

type Auth = {
  status: Status;
  username: string;
  displayName: string;
  email: string;
  role: Role;
  updateProfile: (data: { display_name: string; email: string | null }) => Promise<void>;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  restore: () => Promise<void>;
};

const Context = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("staff");

  const restore = useCallback(async () => {
    setStatus("loading");

    try {
      const token = await SecureStore.getItemAsync(KEY);

      if (!token) {
        setUsername("");
        setDisplayName("");
        setEmail("");
        setRole("staff");
        setStatus("signedOut");
        return;
      }

      const me = await api<UserResponse>("/auth/me", { token });
      console.log("LOGIN USER:", me.username);
console.log("LOGIN ROLE:", me.role);
console.log("LOGIN ACTIVE:", me.is_active);
      if (!me.is_active) {
        await SecureStore.deleteItemAsync(KEY);
        setUsername("");
        setDisplayName("");
        setEmail("");
        setRole("staff");
        setStatus("signedOut");
        return;
      }

      setUsername(me.username);
      setDisplayName(me.display_name);
      setEmail(me.email || "");
      setRole(me.role);
      setStatus("signedIn");
      console.log("AUTH STATE: SIGNED IN");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await SecureStore.deleteItemAsync(KEY);
        setUsername("");
        setDisplayName("");
        setEmail("");
        setRole("staff");
        setStatus("signedOut");
      } else {
        setStatus("offline");
      }
    }
  }, []);

  useEffect(() => {
    restore();
  }, [restore]);

  const updateProfile = async (data: { display_name: string; email: string | null }) => {
    const token = await SecureStore.getItemAsync(KEY);
    if (!token) throw new Error("Please sign in again");
    const me = await api<UserResponse>("/auth/me", { method: "PATCH", body: data, token });
    setDisplayName(me.display_name);
    setEmail(me.email || "");
  };

  const signIn = async (name: string, password: string) => {
    const res = await api<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: {
        username: name,
        password,
        device_name: Platform.OS === "android" ? "Android device" : Platform.OS === "ios" ? "iPhone / iPad" : `${Platform.OS} device`,
        platform: Platform.OS,
        app_version: Application.nativeApplicationVersion ?? "",
      },
    });

    await SecureStore.setItemAsync(KEY, res.access_token);
    await restore();
  };

  const signOut = async () => {
    const token = await SecureStore.getItemAsync(KEY);

    try {
      if (token) {
        await api("/auth/logout", {
          method: "POST",
          token,
        });
      }
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) {
        throw e;
      }
    }

    await SecureStore.deleteItemAsync(KEY);

    setUsername("");
    setDisplayName("");
    setEmail("");
    setRole("staff");
    setStatus("signedOut");
  };

  return (
    <Context.Provider
      value={{
        status,
        username,
        displayName,
        email,
        role,
        updateProfile,
        signIn,
        signOut,
        restore,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useAuth() {
  const value = useContext(Context);

  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return value;
}
