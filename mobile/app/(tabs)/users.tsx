import { tabBarScrollHandler } from "../../src/tabBarMotion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { View, Animated, Pressable, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  Button,
  Chip,
  Divider,
  HelperText,
  Switch,
  Text,
  TextInput,
} from "react-native-paper";

import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";
import { ListSkeleton } from "../../src/ui";

type Role = "owner" | "family" | "staff" | "developer";
type EditableRole = Exclude<Role, "owner">;

type User = {
  id: string;
  username: string;
  display_name: string;
  email?: string;
  role: Role;
  is_active: boolean;
  online: boolean;
  last_seen_at?: string;
  permissions?: {
    view_financial_reports?: boolean;
  };
};

const roles: EditableRole[] = ["family", "staff", "developer"];

export default function UsersScreen() {
  useAppearance();
  const insets = useSafeAreaInsets();
  const request = useRequest();

  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<EditableRole>("staff");
  const [createFinancial, setCreateFinancial] = useState(false);

  const [emailEditId, setEmailEditId] = useState<string | null>(null);
  const [emailValue, setEmailValue] = useState("");

  const [roleEditId, setRoleEditId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }, [])
  );

  const load = useCallback(async () => {
    try {
      const result = await request<{ items: User[] }>("/admin/users");
      setItems(result.items);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setName("");
    setUsername("");
    setEmail("");
    setPassword("");
    setRole("staff");
    setCreateFinancial(false);
    setShowCreate(false);
  };

  const create = async () => {
    setBusy(true);
    setError("");

    try {
      await request("/admin/users", "POST", {
        display_name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
        role,
        view_financial_reports:
          role === "family" ? createFinancial : false,
      });

      resetForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const updateRole = async (user: User, nextRole: EditableRole) => {
    if (user.role === nextRole) {
      setRoleEditId(null);
      return;
    }

    setError("");

    try {
      await request(`/admin/users/${user.id}`, "PATCH", {
        role: nextRole,
      });

      setRoleEditId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const updateFinancial = async (user: User, enabled: boolean) => {
    if (user.role !== "family") return;

    setError("");

    try {
      await request(`/admin/users/${user.id}`, "PATCH", {
        view_financial_reports: enabled,
      });

      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const toggleAccount = async (user: User) => {
    setError("");

    try {
      await request(`/admin/users/${user.id}`, "PATCH", {
        is_active: !user.is_active,
      });

      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const saveEmail = async (user: User) => {
    const value = emailValue.trim().toLowerCase();

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      setError("Enter a valid email address.");
      return;
    }

    try {
      await request(`/admin/users/${user.id}`, "PATCH", {
        email: value,
      });

      setEmailEditId(null);
      setEmailValue("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const formatDate = (date?: string) => {
    if (!date) return "No recorded activity";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const accessDescription = (user: User) => {
    if (user.role === "owner") {
      return "All business, financial, user and audit controls";
    }

    if (user.role === "developer") {
      return "Technical access and read-only audit controls";
    }

    if (user.role === "family") {
      return user.permissions?.view_financial_reports
        ? "Staff access with financial report access"
        : "Staff access; financial reports restricted";
    }

    return "Orders, customers, Studio and permitted payment actions";
  };

  const inputStyle = { backgroundColor: "#F1EBF8" };

  const groups: { key: "family" | "staff" | "developer"; title: string; icon: string; users: User[] }[] = [
    { key: "family", title: "Family", icon: "account-group-outline", users: items.filter((u) => u.role === "owner" || u.role === "family") },
    { key: "staff", title: "Staff", icon: "account-multiple-outline", users: items.filter((u) => u.role === "staff") },
    { key: "developer", title: "Dev", icon: "code-tags", users: items.filter((u) => u.role === "developer") },
  ];

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    family: true,
    staff: true,
    developer: true,
  });
  const [expandedUsers, setExpandedUsers] = useState<Record<string, boolean>>({});

  const roleLabel = (value: Role) =>
    value === "owner" ? "Owner" : value === "family" ? "Family" : value === "staff" ? "Staff" : "Developer";

  const renderUserDetails = (user: User) => (
    <View
      style={{
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 14,
        gap: 11,
        borderTopWidth: 1,
        borderTopColor: palette.border,
        backgroundColor: "#F8F4FA",
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: palette.muted, fontSize: 11 }}>
          Email: <Text style={{ color: palette.text }}>{user.email || "Not provided"}</Text>
        </Text>
        {emailEditId === user.id ? (
          <View style={{ gap: 6 }}>
            <TextInput
              mode="outlined"
              dense
              value={emailValue}
              onChangeText={setEmailValue}
              keyboardType="email-address"
              autoCapitalize="none"
              outlineColor={palette.border}
              activeOutlineColor={palette.brown}
              style={inputStyle}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button compact mode="contained" buttonColor={palette.brown} onPress={() => saveEmail(user)}>Save</Button>
              <Button compact onPress={() => setEmailEditId(null)}>Cancel</Button>
            </View>
          </View>
        ) : user.role !== "owner" ? (
          <Button
            compact
            onPress={() => {
              setEmailValue(user.email ?? "");
              setEmailEditId(user.id);
            }}
          >
            Edit email
          </Button>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 }}>
        <Text style={{ color: palette.muted, fontSize: 12 }}>Role:</Text>
        <Chip compact style={{ backgroundColor: "#F1E9D8" }} textStyle={{ color: palette.brown, fontWeight: "700" }}>
          {roleLabel(user.role)}
        </Chip>
        <Text style={{ color: palette.muted, fontSize: 12 }}>·</Text>
        <Text style={{ color: palette.muted, fontSize: 12 }}>Status:</Text>
        <Text style={{ color: user.is_active ? palette.secondary : palette.red, fontWeight: "700", fontSize: 12 }}>
          {user.is_active ? "Active" : "Disabled"}
        </Text>
      </View>

      {user.role === "owner" ? (
        <Text style={{ color: palette.muted, fontSize: 12 }}>Main Owner account · Protected</Text>
      ) : (
        <View style={{ gap: 11 }}>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            Account access: {accessDescription(user)}
          </Text>

          {user.role === "family" && (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>Financial report access</Text>
                <Text style={{ color: palette.muted, fontSize: 11 }}>
                  {user.permissions?.view_financial_reports ? "Enabled" : "Disabled"}
                </Text>
              </View>
              <Switch
                value={user.permissions?.view_financial_reports ?? false}
                onValueChange={(enabled) => updateFinancial(user, enabled)}
                color={palette.brown}
              />
            </View>
          )}

          <View style={{ gap: 7 }}>
            <Button
              compact
              mode="outlined"
              textColor={palette.brown}
              onPress={() => setRoleEditId(roleEditId === user.id ? null : user.id)}
            >
              Change role
            </Button>
            {roleEditId === user.id && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {roles.map((nextRole) => (
                  <Button
                    key={nextRole}
                    compact
                    mode={user.role === nextRole ? "contained" : "outlined"}
                    buttonColor={palette.brown}
                    textColor={user.role === nextRole ? "#FFFDF8" : palette.brown}
                    onPress={() => updateRole(user, nextRole)}
                  >
                    {roleLabel(nextRole)}
                  </Button>
                ))}
              </View>
            )}
          </View>

          <Button
            compact
            mode="outlined"
            textColor={user.is_active ? palette.red : palette.brown}
            onPress={() => toggleAccount(user)}
          >
            {user.is_active ? "Disable account" : "Enable account"}
          </Button>
        </View>
      )}

      <Text style={{ color: palette.muted, fontSize: 11 }}>
        Last seen: {formatDate(user.last_seen_at)}
      </Text>
    </View>
  );

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: insets.top + 16,
        paddingBottom: 28,
        gap: 18,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 27, fontWeight: "900", color: palette.text }}>Users</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              minHeight: 46,
              paddingHorizontal: 11,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#D9CBEA",
              backgroundColor: "#F0EAF7",
            }}
          >
            <MaterialCommunityIcons name="shield-account-outline" size={20} color={palette.brown} />
            <Text style={{ color: palette.brown, fontSize: 11, fontWeight: "800" }}>ADMIN CONTROL</Text>
          </View>
          <Button
            mode="contained"
            icon={showCreate ? "close" : "plus"}
            buttonColor="#5E4380"
            textColor="#FFFFFF"
            contentStyle={{ minHeight: 46, paddingHorizontal: 10 }}
            labelStyle={{ fontSize: 14, fontWeight: "700" }}
            style={{ borderRadius: 13 }}
            onPress={() => {
              setShowCreate((value) => !value);
              setError("");
            }}
          >
            {showCreate ? "Close" : "New User"}
          </Button>
        </View>
      </View>

      {error ? <HelperText type="error" visible>{error}</HelperText> : null}

      {/* New user form */}
      {showCreate && (
        <View
          style={{
            backgroundColor: "#F3EEF9",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#DCCFEA",
            padding: 14,
            gap: 10,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "800", color: palette.text }}>Create New User</Text>
          <TextInput mode="outlined" dense label="Name" placeholder="Enter full name" value={name} onChangeText={setName} outlineColor="#D8CBE8" activeOutlineColor="#765795" style={inputStyle} />
          <TextInput mode="outlined" dense label="Username" placeholder="Login username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} outlineColor="#D8CBE8" activeOutlineColor="#765795" style={inputStyle} />
          <TextInput mode="outlined" dense label="Email address" placeholder="Registered email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} outlineColor="#D8CBE8" activeOutlineColor="#765795" style={inputStyle} />
          <TextInput mode="outlined" dense label="Temporary password" placeholder="Minimum 5 characters" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" outlineColor="#D8CBE8" activeOutlineColor="#765795" style={inputStyle} />
          <Text style={{ fontSize: 12, fontWeight: "800", color: palette.muted }}>ASSIGN ROLE</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {roles.map((item) => {
              const selected = role === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => {
                    setRole(item);
                    if (item !== "family") setCreateFinancial(false);
                  }}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: 44,
                    paddingHorizontal: 5,
                    borderRadius: 11,
                    borderWidth: 1,
                    borderColor: selected ? "#8C70AD" : "#D8CBE8",
                    backgroundColor: selected ? "#765795" : "#EDE5F5",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: pressed ? 0.82 : 1,
                  })}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      color: selected ? "#FFFFFF" : "#59456F",
                      fontSize: 13,
                      fontWeight: "700",
                    }}
                  >
                    {roleLabel(item)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {role === "family" && (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 5 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: palette.text, fontWeight: "700" }}>Financial report access</Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>Allow this Family account to view financial reports.</Text>
              </View>
              <Switch value={createFinancial} onValueChange={setCreateFinancial} color={palette.brown} />
            </View>
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button mode="outlined" textColor={palette.brown} onPress={resetForm} disabled={busy}>Cancel</Button>
            </View>
            <View style={{ flex: 1 }}>
              <Button
                mode="contained"
                buttonColor={palette.brown}
                textColor="#FFFDF8"
                loading={busy}
                disabled={busy || !name.trim() || !username.trim() || !email.trim() || password.length < 5}
                onPress={create}
              >
                Create User
              </Button>
            </View>
          </View>
        </View>
      )}

      {/* Grouped user accounts */}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 7 }}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: palette.text }}>User accounts</Text>
          </View>
          <Button mode="outlined" compact icon="refresh" textColor={palette.brown} onPress={load}>
            Refresh
          </Button>
        </View>

        {loading ? (
          <ListSkeleton rows={3} />
        ) : items.length === 0 ? (
          <Text style={{ color: palette.muted }}>No user accounts found.</Text>
        ) : (
          groups.map((group) => (
            <View
              key={group.key}
              style={{
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 15,
                overflow: "hidden",
                backgroundColor: palette.surface,
                marginBottom: 2,
              }}
            >
              <Pressable
                onPress={() => setExpandedGroups((current) => ({ ...current, [group.key]: !current[group.key] }))}
                style={({ pressed }) => ({
                  minHeight: 52,
                  paddingHorizontal: 13,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 9,
                  backgroundColor: pressed ? "#F1EAF6" : "#F0EBF5",
                })}
              >
                <Text style={{ flex: 1, color: palette.text, fontSize: 15, fontWeight: "800" }}>
                  {group.title}
                </Text>
                <MaterialCommunityIcons
                  name={expandedGroups[group.key] ? "chevron-up" : "chevron-down"}
                  size={21}
                  color={palette.muted}
                />
              </Pressable>

              {expandedGroups[group.key] && (
                <View style={{ borderTopWidth: 1, borderTopColor: palette.border }}>
                  {group.users.length === 0 ? (
                    <Text style={{ color: palette.muted, padding: 14, fontSize: 13 }}>No accounts in this group.</Text>
                  ) : (
                    group.users.map((user) => (
                      <View key={user.id} style={{ borderBottomWidth: 1, borderBottomColor: palette.border }}>
                        <Pressable
                          onPress={() => setExpandedUsers((current) => ({ ...current, [user.id]: !current[user.id] }))}
                          style={({ pressed }) => ({
                            flexDirection: "row",
                            alignItems: "center",
                            paddingHorizontal: 13,
                            paddingVertical: 11,
                            gap: 10,
                            backgroundColor: pressed ? "#FAF7FB" : palette.surface,
                          })}
                        >
                          <View
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 22,
                              borderWidth: 1.5,
                              borderColor: "#D8C58D",
                              backgroundColor: "#F1EAF6",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ color: palette.brown, fontSize: 16, fontWeight: "800" }}>
                              {(user.display_name || user.username).trim().charAt(0).toUpperCase()}
                            </Text>
                          </View>

                          <View style={{ flex: 1, gap: 2 }}>
                            <Text numberOfLines={1} style={{ color: palette.text, fontWeight: "800", fontSize: 14 }}>
                              {user.display_name}
                            </Text>
                            <Text style={{ color: palette.muted, fontSize: 12 }}>@{user.username}</Text>
                            <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                              Last seen: {formatDate(user.last_seen_at)}
                            </Text>
                          </View>

                          <View style={{ alignItems: "flex-end", gap: 5 }}>
                            <Chip
                              compact
                              style={{ backgroundColor: user.online ? "#E5F2E5" : "#EFEAE4" }}
                              textStyle={{
                                color: user.online ? "#39734C" : palette.muted,
                                fontWeight: "800",
                                fontSize: 10,
                              }}
                            >
                              {user.online ? "ONLINE" : "OFFLINE"}
                            </Chip>
                            <MaterialCommunityIcons
                              name={expandedUsers[user.id] ? "chevron-up" : "chevron-down"}
                              size={21}
                              color={palette.muted}
                            />
                          </View>
                        </Pressable>
                        {expandedUsers[user.id] && renderUserDetails(user)}
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          ))
        )}
      </View>
    </Animated.ScrollView>
  );
}
