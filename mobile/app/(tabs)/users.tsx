import { tabBarScrollHandler } from "../../src/tabBarMotion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { View, Animated, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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

  const inputStyle = {
    backgroundColor: "#F7F1E8",
  };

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
        gap: 14,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={{ gap: 3 }}>
        <Text
          style={{
            fontSize: 27,
            fontWeight: "900",
            color: palette.text,
          }}
        >
          Users
        </Text>

        <Text style={{ color: palette.muted, fontSize: 13 }}>
          Manage accounts, roles and access permissions.
        </Text>
      </View>

      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}

      {/* Collapsible account creation */}
      <View
        style={{
          backgroundColor: palette.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 14,
          gap: 12,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{
                fontSize: 18,
                fontWeight: "800",
                color: palette.text,
              }}
            >
              User Directory
            </Text>
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {items.length} registered accounts
            </Text>
          </View>

          <Button
            mode="contained"
            compact
            buttonColor={palette.brown}
            textColor="#FFFDF8"
            onPress={() => {
              setShowCreate((value) => !value);
              setError("");
            }}
          >
            {showCreate ? "Close" : "New User"}
          </Button>
        </View>

        {showCreate && (
          <>
            <Divider />

            <Text
              style={{
                fontSize: 17,
                fontWeight: "800",
                color: palette.text,
              }}
            >
              Create New User
            </Text>

            <TextInput
              mode="outlined"
              dense
              label="Name"
              placeholder="Enter full name"
              value={name}
              onChangeText={setName}
              outlineColor={palette.border}
              activeOutlineColor={palette.brown}
              style={inputStyle}
            />

            <TextInput
              mode="outlined"
              dense
              label="Username"
              placeholder="Login username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              outlineColor={palette.border}
              activeOutlineColor={palette.brown}
              style={inputStyle}
            />

            <TextInput
              mode="outlined"
              dense
              label="Email address"
              placeholder="Registered email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              outlineColor={palette.border}
              activeOutlineColor={palette.brown}
              style={inputStyle}
            />

            <TextInput
              mode="outlined"
              dense
              label="Temporary password"
              placeholder="Minimum 6 characters"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              outlineColor={palette.border}
              activeOutlineColor={palette.brown}
              style={inputStyle}
            />

            <Text
              style={{
                fontSize: 12,
                fontWeight: "800",
                color: palette.muted,
              }}
            >
              ASSIGN ROLE
            </Text>

            <View style={{ flexDirection: "row", gap: 7 }}>
              {roles.map((item) => (
                <Button
                  key={item}
                  compact
                  mode={role === item ? "contained" : "outlined"}
                  buttonColor={palette.brown}
                  textColor={
                    role === item ? "#FFFDF8" : palette.brown
                  }
                  onPress={() => {
                    setRole(item);
                    if (item !== "family") {
                      setCreateFinancial(false);
                    }
                  }}
                  style={{ borderRadius: 10 }}
                >
                  {item === "family"
                    ? "Family"
                    : item === "staff"
                      ? "Staff"
                      : "Developer"}
                </Button>
              ))}
            </View>

            {role === "family" && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingVertical: 5,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      color: palette.text,
                      fontWeight: "700",
                    }}
                  >
                    Financial report access
                  </Text>
                  <Text
                    style={{
                      color: palette.muted,
                      fontSize: 12,
                    }}
                  >
                    Allow this Family account to view financial reports.
                  </Text>
                </View>

                <Switch
                  value={createFinancial}
                  onValueChange={setCreateFinancial}
                  color={palette.brown}
                />
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  mode="outlined"
                  textColor={palette.brown}
                  onPress={resetForm}
                  disabled={busy}
                >
                  Cancel
                </Button>
              </View>

              <View style={{ flex: 1 }}>
                <Button
                  mode="contained"
                  buttonColor={palette.brown}
                  textColor="#FFFDF8"
                  loading={busy}
                  disabled={
                    busy ||
                    !name.trim() ||
                    !username.trim() ||
                    !email.trim() ||
                    password.length < 5
                  }
                  onPress={create}
                >
                  Create User
                </Button>
              </View>
            </View>
          </>
        )}
      </View>

      {/* User directory */}
      <View style={{ gap: 10 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: "800",
                color: palette.text,
              }}
            >
              User accounts
            </Text>
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {items.length} registered accounts
            </Text>
          </View>

          <Button
            mode="outlined"
            compact
            textColor={palette.brown}
            onPress={load}
          >
            Refresh
          </Button>
        </View>

        {loading ? (
          <ListSkeleton rows={3} />
        ) : items.length === 0 ? (
          <Text style={{ color: palette.muted }}>
            No user accounts found.
          </Text>
        ) : (
          items.map((user) => (
            <View
              key={user.id}
              style={{
                backgroundColor: palette.surface,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: palette.border,
                padding: 14,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "800",
                      color: palette.text,
                    }}
                  >
                    {user.display_name}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13 }}>
                    @{user.username}
                  </Text>
                </View>

                <Chip
                  compact
                  style={{
                    backgroundColor: user.online ? "#E5F2E5" : "#EFEAE4",
                  }}
                  textStyle={{
                    color: user.online ? "palette.secondary" : palette.muted,
                    fontWeight: "800",
                    fontSize: 10,
                  }}
                >
                  {user.online ? "ONLINE" : "OFFLINE"}
                </Chip>
              </View>

              <Divider />

              <View style={{ gap: 2 }}>
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  NAME
                </Text>
                <Text style={{ color: palette.text }}>
                  {user.display_name}
                </Text>
              </View>

              <View style={{ gap: 2 }}>
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  USERNAME
                </Text>
                <Text style={{ color: palette.text }}>
                  @{user.username}
                </Text>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  EMAIL
                </Text>

                {emailEditId === user.id ? (
                  <>
                    <TextInput
                      mode="outlined"
                      dense
                      value={emailValue}
                      onChangeText={setEmailValue}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      outlineColor={palette.border}
                      activeOutlineColor={palette.brown}
                    />

                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <Button
                        compact
                        mode="contained"
                        buttonColor={palette.brown}
                        onPress={() => saveEmail(user)}
                      >
                        Save
                      </Button>
                      <Button
                        compact
                        onPress={() => setEmailEditId(null)}
                      >
                        Cancel
                      </Button>
                    </View>
                  </>
                ) : (
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: palette.text,
                        flex: 1,
                        fontSize: 13,
                      }}
                    >
                      {user.email || "Not provided"}
                    </Text>

                    {user.role !== "owner" && (
                      <Button
                        compact
                        onPress={() => {
                          setEmailValue(user.email ?? "");
                          setEmailEditId(user.id);
                        }}
                      >
                        Edit
                      </Button>
                    )}
                  </View>
                )}
              </View>

              <Divider />

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  ROLE
                </Text>

                {user.role === "owner" ? (
                  <Chip
                    compact
                    style={{ backgroundColor: "#E9D9C7" }}
                    textStyle={{
                      color: palette.brown,
                      fontWeight: "800",
                    }}
                  >
                    Owner
                  </Chip>
                ) : (
                  <Button
                    compact
                    mode="outlined"
                    textColor={palette.brown}
                    onPress={() =>
                      setRoleEditId(
                        roleEditId === user.id ? null : user.id
                      )
                    }
                  >
                    {user.role === "family"
                      ? "Family"
                      : user.role === "staff"
                        ? "Staff"
                        : "Developer"}{" "}
                    · Change
                  </Button>
                )}
              </View>

              {roleEditId === user.id && user.role !== "owner" && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {roles.map((nextRole) => (
                    <Button
                      key={nextRole}
                      compact
                      mode={user.role === nextRole ? "contained" : "outlined"}
                      buttonColor={palette.brown}
                      textColor={
                        user.role === nextRole ? "#FFFDF8" : palette.brown
                      }
                      onPress={() => updateRole(user, nextRole)}
                    >
                      {nextRole === "family"
                        ? "Family"
                        : nextRole === "staff"
                          ? "Staff"
                          : "Developer"}
                    </Button>
                  ))}
                </View>
              )}

              {/* Financial permission is visible only for Family */}
              {user.role === "family" && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={{
                        color: palette.text,
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      Financial report access
                    </Text>
                    <Text
                      style={{
                        color: palette.muted,
                        fontSize: 11,
                      }}
                    >
                      {user.permissions?.view_financial_reports
                        ? "Enabled"
                        : "Disabled"}
                    </Text>
                  </View>

                  <Switch
                    value={
                      user.permissions?.view_financial_reports ?? false
                    }
                    onValueChange={(enabled) =>
                      updateFinancial(user, enabled)
                    }
                    color={palette.brown}
                  />
                </View>
              )}

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  STATUS
                </Text>
                <Text
                  style={{
                    color: user.is_active ? palette.secondary : palette.red,
                    fontWeight: "700",
                  }}
                >
                  {user.is_active ? "Active" : "Disabled"}
                </Text>
              </View>

              <View style={{ gap: 3 }}>
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  ACCOUNT ACCESS
                </Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  {accessDescription(user)}
                </Text>
              </View>

              <View style={{ gap: 3 }}>
                <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "800" }}>
                  LAST SEEN
                </Text>
                <Text style={{ color: palette.muted, fontSize: 12 }}>
                  {formatDate(user.last_seen_at)}
                </Text>
              </View>

              {user.role === "owner" ? (
                <Text
                  style={{
                    color: palette.muted,
                    fontSize: 11,
                    fontStyle: "italic",
                  }}
                >
                  Main Owner account · Protected
                </Text>
              ) : (
                <>
                  <Divider />
                  <Button
                    compact
                    mode="outlined"
                    textColor={user.is_active ? palette.red : palette.brown}
                    onPress={() => toggleAccount(user)}
                  >
                    {user.is_active ? "Disable account" : "Enable account"}
                  </Button>
                </>
              )}
            </View>
          ))
        )}
      </View>
    </Animated.ScrollView>
  );
}