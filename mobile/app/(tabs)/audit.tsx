
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Button, HelperText, Text } from "react-native-paper";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";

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
    <View style={{ flex, gap: 3 }}>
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
          lineHeight: 18,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function getStatus(log: Log) {
  const code = Number(log.details?.status_code);
  return code >= 400 ? "FAILED" : "SUCCESS";
}

function getStage(log: Log) {
  const details = log.details || {};

  if (details.from !== undefined && details.to !== undefined) {
    return `${details.from} → ${details.to}`;
  }

  return null;
}

export default function AuditScreen() {
  const request = useRequest();

  const [items, setItems] = useState<Log[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadingRef = useRef(false);

  const load = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setLoading(true);

    try {
      const result = await request<{ items: Log[] }>("/admin/audit");

      setItems(result.items || []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [request]);

  // Fetch once whenever the Audit tab becomes active.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: palette.background,
      }}
      contentContainerStyle={{
        padding: 18,
        paddingBottom: 30,
        gap: 12,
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

        <Text style={{ fontSize: 14, color: palette.muted }}>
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
        <HelperText type="error">{error}</HelperText>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <Text
          style={{
            color: palette.muted,
            textAlign: "center",
            padding: 20,
          }}
        >
          No audit logs yet.
        </Text>
      ) : null}

      {items.map((log) => {
        const details = log.details || {};
        const status = getStatus(log);
        const stage = getStage(log);

        const customerName = String(
          details.customer_name || "Unknown customer"
        );

        const event = String(
          log.event || log.entity_type || "SYSTEM"
        )
          .replace(/_/g, " ")
          .toUpperCase();

        const action = log.action.replace(/[._]/g, " ");

        return (
          <View
            key={log.id}
            style={{
              backgroundColor: palette.surface,
              borderRadius: 17,
              padding: 14,
              borderWidth: 1,
              borderColor: palette.border,
              gap: 11,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "800",
                  color: palette.text,
                }}
              >
                {log.actor_username || "Unknown user"}
              </Text>

              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "800",
                  color:
                    status === "SUCCESS" ? "#278B68" : "#C44738",
                }}
              >
                {status}
              </Text>
            </View>

            <View
              style={{
                height: 1,
                backgroundColor: palette.border,
              }}
            />

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Field label="EVENT" value={event} />
              <Field label="ACTION" value={action} />
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <Field label="CUSTOMER" value={customerName} />
              <Field
                label="ORDER"
                value={String(
                  details.order_number || log.entity_id || "—"
                )}
              />
            </View>

            {stage ? (
              <Field label="STAGE CHANGE" value={stage} />
            ) : null}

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
      })}
    </ScrollView>
  );
}
