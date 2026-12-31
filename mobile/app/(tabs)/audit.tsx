import { tabBarScrollHandler } from "../../src/tabBarMotion";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useRef, useState } from "react";
import { View, Animated, Pressable, type ScrollViewInstance } from "react-native";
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

const PAGE_BG = "#F7F5FB";
const CARD_BG = "#FFFFFF";
const CARD_BORDER = "#E3DFE9";
const LAVENDER = "#F0EBF7";
const LAVENDER_DARK = "#E9E2F2";
const PURPLE = "#624B7D";
const GOLD = "#B69A4A";
const GREEN_BG = "#E5F1E8";
const GREEN = "#477A55";
const RED_BG = "#F8E7E2";
const RED = "#A94D3D";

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

function initials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function humanize(value: unknown) {
  if (value === undefined || value === null || value === "") return "—";
  return String(value)
    .replace(/[._]/g, " ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getStatus(log: Log) {
  const code = Number(log.details?.status_code);
  return code >= 400 ? "FAILED" : "RECORDED";
}

function getEvent(log: Log) {
  const type = String(log.event || log.entity_type || "system").toLowerCase();

  if (type.includes("order")) return "ORDER";
  if (type.includes("user")) return "USER";
  if (type.includes("account") || type.includes("profile")) return "ACCOUNT";
  if (type.includes("payment")) return "PAYMENT";
  if (type.includes("customer")) return "CUSTOMER";
  if (type.includes("studio")) return "STUDIO";
  if (type.includes("auth") || type.includes("session")) return "SECURITY";

  return humanize(type).toUpperCase();
}

function getAction(log: Log) {
  const action = log.action.toLowerCase();

  const known: Record<string, string> = {
    "stage.changed": "Stage changed",
    "order.stage_changed": "Stage changed",
    "order.created": "Order placed",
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
    return { from: humanize(from), to: humanize(to) };
  }
  return null;
}

function getCustomer(log: Log) {
  const details = log.details || {};
  return String(details.customer_name || details.customer || "—");
}

function getOrder(log: Log) {
  const details = log.details || {};
  return String(
    details.order_number ||
      details.order_id ||
      (log.entity_type === "order" ? log.entity_id : "—")
  );
}

function getChangedFields(log: Log) {
  const fields = log.details?.changed_fields;
  if (Array.isArray(fields)) return fields.map(String).join(", ");
  return "Account details";
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 3 }}>
      <Text style={{ color: "#777184", fontSize: 10, fontWeight: "700", letterSpacing: 0.6 }}>
        {label}
      </Text>
      <Text style={{ color: "#211B2B", fontSize: 14, fontWeight: "500" }}>
        {value}
      </Text>
    </View>
  );
}

function AuditRow({
  log,
  expanded,
  onPress,
}: {
  log: Log;
  expanded: boolean;
  onPress: () => void;
}) {
  const details = log.details || {};
  const event = getEvent(log);
  const action = getAction(log);
  const status = getStatus(log);
  const stage = getStage(log);
  const actor = log.actor_username || "Unknown user";
  const failed = status === "FAILED";
  const isOrder = event === "ORDER" || log.entity_type === "order";
  const isAccount = event === "ACCOUNT" || log.action === "profile.updated";
  const isUser = event === "USER" || log.entity_type === "user";
  const isPayment = event === "PAYMENT";

  return (
    <View
      style={{
        backgroundColor: expanded ? "#FBFAFD" : CARD_BG,
        borderBottomWidth: 1,
        borderBottomColor: CARD_BORDER,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 91,
          paddingHorizontal: 15,
          paddingVertical: 13,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <View
          style={{
            width: 49,
            height: 49,
            borderRadius: 25,
            borderWidth: 2,
            borderColor: GOLD,
            backgroundColor: LAVENDER,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: PURPLE, fontSize: 15, fontWeight: "700" }}>
            {initials(actor)}
          </Text>
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: "#211B2B", fontSize: 16, fontWeight: "800" }}>
            {actor}
          </Text>
          <Text style={{ color: "#777184", fontSize: 12 }}>
            {formatIST(log.created_at)}
          </Text>
          <Text style={{ color: PURPLE, fontSize: 15, fontWeight: "500" }}>
            {action}
          </Text>
        </View>

        <MaterialCommunityIcons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={25}
          color={expanded ? PURPLE : "#777184"}
        />
      </Pressable>

      {expanded ? (
        <View style={{ paddingHorizontal: 17, paddingBottom: 15, paddingTop: 1, gap: 14 }}>
          {isOrder ? (
            <>
              <View style={{ flexDirection: "row", gap: 15 }}>
                <DetailField label="CUSTOMER" value={getCustomer(log)} />
                <DetailField label="ORDER" value={getOrder(log)} />
              </View>

              {stage ? (
                <View
                  style={{
                    backgroundColor: LAVENDER,
                    borderRadius: 16,
                    padding: 13,
                    gap: 8,
                  }}
                >
                  <Text style={{ color: "#777184", fontSize: 10, fontWeight: "700", letterSpacing: 0.6 }}>
                    STAGE CHANGE
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <View style={{ backgroundColor: GREEN_BG, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 15 }}>
                      <Text style={{ color: GREEN, fontSize: 12, fontWeight: "700" }}>
                        {stage.from}
                      </Text>
                    </View>
                    <MaterialCommunityIcons name="arrow-right" size={20} color={PURPLE} />
                    <View style={{ backgroundColor: RED_BG, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 15 }}>
                      <Text style={{ color: RED, fontSize: 12, fontWeight: "700" }}>
                        {stage.to}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}
            </>
          ) : null}

          {isAccount ? (
            <View style={{ flexDirection: "row", gap: 15 }}>
              <DetailField
                label="ACCOUNT"
                value={String(details.username || log.entity_id || actor)}
              />
              <DetailField label="UPDATED FIELDS" value={getChangedFields(log)} />
            </View>
          ) : null}

          {isUser ? (
            <View style={{ flexDirection: "row", gap: 15 }}>
              <DetailField label="USERNAME" value={String(details.username || "—")} />
              <DetailField label="ROLE" value={humanize(details.role)} />
            </View>
          ) : null}

          {isPayment ? (
            <View style={{ flexDirection: "row", gap: 15 }}>
              <DetailField label="ORDER" value={getOrder(log)} />
              <DetailField label="CUSTOMER" value={getCustomer(log)} />
            </View>
          ) : null}

          {!isOrder && !isAccount && !isUser && !isPayment ? (
            <DetailField label="REFERENCE" value={String(log.entity_id || "—")} />
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: "#777184", fontSize: 10, fontWeight: "700" }}>
                ACTOR ID ·
              </Text>
              <Text style={{ color: "#777184", fontSize: 11 }}>
                {log.actor_id || "—"}
              </Text>
            </View>
            <View
              style={{
                backgroundColor: failed ? RED_BG : GREEN_BG,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 18,
              }}
            >
              <Text style={{ color: failed ? RED : GREEN, fontSize: 11, fontWeight: "700" }}>
                {status === "FAILED" ? "Failed" : "Recorded"}
              </Text>
            </View>
          </View>
        </View>
      ) : null}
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
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
      setError(e instanceof Error ? e.message : String(e));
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
      style={{ flex: 1, backgroundColor: PAGE_BG }}
      contentContainerStyle={{
        paddingHorizontal: 15,
        paddingTop: insets.top + 17,
        paddingBottom: 36,
        gap: 16,
      }}
    >
      {/* Page heading */}
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 9 }}>
          <Text
            style={{
              color: PURPLE,
              fontSize: 30,
              fontWeight: "800",
              fontFamily: "serif",
              letterSpacing: -0.5,
            }}
          >
            Audit logs
          </Text>
          <View
            style={{
              backgroundColor: "#F5EBCB",
              borderRadius: 7,
              paddingHorizontal: 10,
              paddingVertical: 5,
            }}
          >
            <Text style={{ color: "#77612A", fontSize: 11, fontWeight: "700" }}>
              Admin control
            </Text>
          </View>
        </View>
      </View>

      {/* Activity directory / refresh */}
      <View
        style={{
          minHeight: 79,
          backgroundColor: CARD_BG,
          borderWidth: 1,
          borderColor: CARD_BORDER,
          borderRadius: 21,
          paddingHorizontal: 17,
          paddingVertical: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ color: "#211B2B", fontSize: 20, fontWeight: "800", fontFamily: "serif" }}>
            Activity directory
          </Text>
          <Text style={{ color: "#777184", fontSize: 13 }}>
            {items.length} recorded actions
          </Text>
        </View>
        <Button
          mode="outlined"
          icon="refresh"
          onPress={load}
          loading={loading}
          disabled={loading}
          textColor="#30283B"
          style={{
            borderColor: "#DCD5E6",
            borderRadius: 25,
            backgroundColor: LAVENDER,
          }}
          contentStyle={{ minHeight: 42, paddingHorizontal: 4 }}
          labelStyle={{ fontSize: 13, fontWeight: "500" }}
        >
          Refresh
        </Button>
      </View>

      {error ? (
        <View style={{ backgroundColor: CARD_BG, borderRadius: 14, padding: 12 }}>
          <HelperText type="error" visible>{error}</HelperText>
        </View>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <View
          style={{
            backgroundColor: CARD_BG,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: CARD_BORDER,
            padding: 25,
            alignItems: "center",
            gap: 7,
          }}
        >
          <MaterialCommunityIcons name="text-box-search-outline" size={30} color={PURPLE} />
          <Text style={{ color: "#211B2B", fontSize: 16, fontWeight: "800" }}>
            No audit activity yet
          </Text>
          <Text style={{ color: "#777184", textAlign: "center", fontSize: 12 }}>
            Actions performed in Ordexa will appear here.
          </Text>
        </View>
      ) : null}

      {/* Continuous activity list with expandable records */}
      {items.length > 0 ? (
        <View
          style={{
            backgroundColor: CARD_BG,
            borderWidth: 1,
            borderColor: CARD_BORDER,
            borderRadius: 21,
            overflow: "hidden",
          }}
        >
          {items.map((log) => (
            <AuditRow
              key={log.id}
              log={log}
              expanded={expandedId === log.id}
              onPress={() =>
                setExpandedId((current) => (current === log.id ? null : log.id))
              }
            />
          ))}
        </View>
      ) : null}
    </Animated.ScrollView>
  );
}
