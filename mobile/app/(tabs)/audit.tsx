import { tabBarScrollHandler } from "../../src/tabBarMotion";

import { useCallback, useRef, useState } from "react";
import { View, Animated, type ScrollViewInstance } from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, HelperText, Text } from "react-native-paper";

import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";


type Log = {
  id: string;
  actor_id?: string;
  actor_username?: string;
  action: string;
  event?: string;
  entity_type?: string;
  entity_id?: string;
  created_at: string;
  details?: Record<string, unknown>;
};


function formatIST(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}


function humanize(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return "—";
  }

  return String(value)
    .replace(/[._]/g, " ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}


function Field({
  label,
  value,
  flex = 1,
}: {
  label: string;
  value: string;
  flex?: number;
}) {
  return (
    <View style={{ flex, gap: 4 }}>
      <Text
        style={{
          fontSize: 10,
          fontWeight: "800",
          letterSpacing: 0.8,
          color: palette.muted,
        }}
      >
        {label}
      </Text>

      <Text
        style={{
          fontSize: 13,
          fontWeight: "500",
          color: palette.text,
          lineHeight: 19,
        }}
      >
        {value}
      </Text>
    </View>
  );
}


function getStatus(log: Log) {
  const code = Number(log.details?.status_code);

  if (code >= 400) return "FAILED";

  return "RECORDED";
}


function getEvent(log: Log) {
  const type = String(
    log.event || log.entity_type || "system"
  ).toLowerCase();

  if (type.includes("order")) return "ORDER";
  if (type.includes("user")) return "USER";
  if (type.includes("account") || type.includes("profile")) {
    return "ACCOUNT";
  }
  if (type.includes("payment")) return "PAYMENT";
  if (type.includes("customer")) return "CUSTOMER";
  if (type.includes("studio")) return "STUDIO";
  if (type.includes("auth") || type.includes("session")) {
    return "SECURITY";
  }

  return humanize(type).toUpperCase();
}


function getAction(log: Log) {
  const action = log.action.toLowerCase();

  const known: Record<string, string> = {
    "stage.changed": "Stage changed",
    "order.stage_changed": "Stage changed",
    "order.created": "Order created",
    "order.cancelled": "Order cancelled",
    "order.delivered": "Order delivered",
    "payment.created": "Payment recorded",
    "profile.updated": "Profile updated",
    "user.created": "User created",
    "user.updated": "User updated",
    "user.deactivated": "User deactivated",
    "auth.login": "Signed in",
    "auth.logout": "Signed out",
  };

  return known[action] || humanize(action);
}


function getStage(log: Log) {
  const details = log.details || {};

  const from = details.from ?? details.old_status;
  const to = details.to ?? details.new_status;

  if (from !== undefined && to !== undefined) {
    return `${humanize(from)} → ${humanize(to)}`;
  }

  return null;
}


function getCustomer(log: Log) {
  const details = log.details || {};

  return String(
    details.customer_name ||
    details.customer ||
    "—"
  );
}


function getOrder(log: Log) {
  const details = log.details || {};

  return String(
    details.order_number ||
    details.order_id ||
    (
      log.entity_type === "order"
        ? log.entity_id
        : "—"
    )
  );
}


function getChangedFields(log: Log) {
  const fields = log.details?.changed_fields;

  if (Array.isArray(fields)) {
    return fields.map(String).join(", ");
  }

  return "Account details";
}


function AuditCard({ log }: { log: Log }) {
  const details = log.details || {};

  const event = getEvent(log);
  const action = getAction(log);
  const status = getStatus(log);
  const stage = getStage(log);

  const isProfileUpdate =
    log.action === "profile.updated";

  const isOrder =
    event === "ORDER" ||
    log.entity_type === "order";

  const isUser =
    event === "USER" ||
    log.entity_type === "user";

  const isAccount =
    event === "ACCOUNT" ||
    isProfileUpdate;

  const isPayment =
    event === "PAYMENT";

  const isFailed = status === "FAILED";

  return (
    <View
      style={{
        backgroundColor: palette.surface,
        borderRadius: 18,
        padding: 15,
        borderWidth: 1,
        borderColor: palette.border,
        gap: 13,
      }}
    >
      {/* Actor and result */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text
            style={{
              fontSize: 17,
              fontWeight: "800",
              color: palette.text,
            }}
          >
            {log.actor_username || "Unknown user"}
          </Text>

          <Text
            style={{
              fontSize: 11,
              color: palette.muted,
            }}
          >
            {event}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: isFailed ? "#F4E0DA" : palette.surfaceAlt,
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: 20,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              fontWeight: "800",
              color: isFailed ? "#B53D32" : palette.secondary,
            }}
          >
            {status}
          </Text>
        </View>
      </View>

      <View
        style={{
          height: 1,
          backgroundColor: palette.border,
        }}
      />

      {/* Main action */}
      <Field
        label="ACTION"
        value={action}
      />

      {/* Order information */}
      {isOrder && (
        <>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Field
              label="CUSTOMER"
              value={getCustomer(log)}
            />

            <Field
              label="ORDER"
              value={getOrder(log)}
            />
          </View>

          {stage ? (
            <View
              style={{
                backgroundColor: palette.background,
                padding: 12,
                borderRadius: 12,
                gap: 5,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "800",
                  color: palette.muted,
                  letterSpacing: 0.8,
                }}
              >
                STAGE CHANGE
              </Text>

              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "800",
                  color: palette.text,
                }}
              >
                {stage}
              </Text>
            </View>
          ) : null}
        </>
      )}

      {/* Account information */}
      {isAccount && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Field
            label="ACCOUNT"
            value={String(
              details.username ||
              log.entity_id ||
              log.actor_username ||
              "—"
            )}
          />

          <Field
            label="UPDATED FIELDS"
            value={getChangedFields(log)}
          />
        </View>
      )}

      {/* User management information */}
      {isUser && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Field
            label="USERNAME"
            value={String(details.username || "—")}
          />

          <Field
            label="ROLE"
            value={humanize(details.role)}
          />
        </View>
      )}

      {/* Payment information */}
      {isPayment && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Field
            label="ORDER"
            value={getOrder(log)}
          />

          <Field
            label="CUSTOMER"
            value={getCustomer(log)}
          />
        </View>
      )}

      {/* Other event information */}
      {!isOrder && !isAccount && !isUser && !isPayment && (
        <Field
          label="REFERENCE"
          value={String(log.entity_id || "—")}
        />
      )}

      <Field
        label="TIMESTAMP (IST)"
        value={formatIST(log.created_at)}
      />

      <View
        style={{
          height: 1,
          backgroundColor: palette.border,
        }}
      />

      <Text
        style={{
          fontSize: 10,
          color: palette.muted,
        }}
      >
        ACTOR ID · {log.actor_id || "—"}
      </Text>
    </View>
  );
}


export default function AuditScreen() {
  useAppearance();
  const insets = useSafeAreaInsets();

  const request = useRequest();

  const [items, setItems] = useState<Log[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadingRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const load = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setLoading(true);

    try {
      const result = await request<{ items: Log[] }>(
        "/admin/audit?page=1&page_size=100"
      );

      setItems(result.items || []);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : String(e)
      );
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [request]);

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      });
      load();
      return () => cancelAnimationFrame(frame);
    }, [load])
  );

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={tabBarScrollHandler}
      scrollEventThrottle={16}
      style={{
        flex: 1,
        backgroundColor: palette.background,
      }}
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: insets.top + 18,
        paddingBottom: 30,
        gap: 13,
      }}
    >
      <View style={{ gap: 5 }}>
        <Text
          style={{
            fontSize: 29,
            fontWeight: "900",
            color: palette.text,
          }}
        >
          Audit Logs
        </Text>

        <Text
          style={{
            fontSize: 14,
            color: palette.muted,
          }}
        >
          A record of actions performed in Ordexa.
        </Text>
      </View>

      <Button
        mode="outlined"
        onPress={load}
        loading={loading}
        disabled={loading}
        textColor={palette.text}
        style={{
          borderColor: palette.border,
          borderRadius: 13,
        }}
        contentStyle={{ height: 43 }}
      >
        Refresh logs
      </Button>

      {error ? (
        <HelperText type="error">
          {error}
        </HelperText>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <View
          style={{
            padding: 25,
            alignItems: "center",
            gap: 6,
          }}
        >
          <Text
            style={{
              fontSize: 16,
              fontWeight: "700",
              color: palette.text,
            }}
          >
            No audit activity yet
          </Text>

          <Text
            style={{
              color: palette.muted,
              textAlign: "center",
            }}
          >
            Actions performed in Ordexa will appear here.
          </Text>
        </View>
      ) : null}

      {items.map((log) => (
        <AuditCard
          key={log.id}
          log={log}
        />
      ))}
    </Animated.ScrollView>
  );
}
