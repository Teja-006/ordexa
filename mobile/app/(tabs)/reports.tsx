import { tabBarScrollHandler } from "../../src/tabBarMotion";

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";
import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { View, Pressable, Animated, type ScrollViewInstance } from "react-native";
import {
  Button,
  HelperText,
  SegmentedButtons,
  Text,
  TextInput,
} from "react-native-paper";
import { Page } from "../../src/ui";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";

type ReportRow = (string | number)[];
type Section = {
  title: string;
  rows: ReportRow[];
};

const moneyValue = (value: unknown): number => {
  if (typeof value === "number") return value;
  const parsed = Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

const money = (value: number) =>
  `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const todayString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function findSection(sections: Section[], title: string) {
  return sections.find(
    (section) => section.title.toLowerCase() === title.toLowerCase(),
  );
}

function totalFromSection(section?: Section) {
  const totalRow = section?.rows.find(
    (row) => String(row[0]).toLowerCase() === "total",
  );
  return moneyValue(totalRow?.[1] ?? 0);
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  tone,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  tone: "gold" | "violet" | "rose";
}) {
  const tones = {
    gold: { bg: "#FFF0D9", color: "#B97712" },
    violet: { bg: "#F0EAF8", color: "#76609C" },
    rose: { bg: "#FCEBE8", color: "#A64D3D" },
  };

  const selected = tones[tone];

  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: palette.surface,
        borderColor: palette.border,
        borderWidth: 1,
        borderRadius: 17,
        padding: 13,
        gap: 7,
      }}
    >
      <View
        style={{
          width: 35,
          height: 35,
          borderRadius: 11,
          backgroundColor: selected.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MaterialCommunityIcons
          name={icon}
          size={19}
          color={selected.color}
        />
      </View>
      <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "700" }}>
        {title}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ color: palette.text, fontSize: 17, fontWeight: "900" }}
      >
        {value}
      </Text>
      <Text style={{ color: palette.muted, fontSize: 10 }}>{subtitle}</Text>
    </View>
  );
}

function SectionHeading({ title, icon }: { title: string; icon: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <View
        style={{
          width: 4,
          height: 21,
          borderRadius: 4,
          backgroundColor: palette.gold,
        }}
      />
      <MaterialCommunityIcons
        name={icon as keyof typeof MaterialCommunityIcons.glyphMap}
        size={19}
        color={palette.gold}
      />
      <Text
        style={{
          color: palette.text,
          fontSize: 17,
          fontWeight: "900",
          flex: 1,
        }}
      >
        {title}
      </Text>
    </View>
  );
}

function SalesChart({
  sales,
  payments,
}: {
  sales: ReportRow[];
  payments: ReportRow[];
}) {
  const chartData = useMemo(() => {
    const paymentMap = new Map(
      payments
        .filter((row) => String(row[0]).toLowerCase() !== "total")
        .map((row) => [String(row[0]), moneyValue(row[1])]),
    );

    return sales
      .filter((row) => String(row[0]).toLowerCase() !== "total")
      .map((row) => ({
        label: String(row[0]),
        sales: moneyValue(row[1]),
        payments: paymentMap.get(String(row[0])) ?? 0,
      }));
  }, [sales, payments]);

  const max = Math.max(
    1,
    ...chartData.flatMap((item) => [item.sales, item.payments]),
  );

  const visible = chartData.length > 14
    ? chartData.filter((_, index) => index % Math.ceil(chartData.length / 14) === 0)
    : chartData;

  if (!chartData.length) {
    return (
      <Text style={{ color: palette.muted, paddingVertical: 18 }}>
        No chart data available for this period.
      </Text>
    );
  }

  return (
    <View
      style={{
        backgroundColor: palette.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: palette.border,
        padding: 14,
        gap: 13,
      }}
    >
      <View style={{ flexDirection: "row", gap: 18, justifyContent: "flex-end" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: palette.gold }} />
          <Text style={{ color: palette.muted, fontSize: 11 }}>Sales</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: "#806AA7" }} />
          <Text style={{ color: palette.muted, fontSize: 11 }}>Payments received</Text>
        </View>
      </View>

      <View
        style={{
          height: 150,
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-around",
          borderBottomWidth: 1,
          borderBottomColor: palette.border,
          paddingTop: 8,
        }}
      >
        {visible.map((item, index) => (
          <View
            key={`${item.label}-${index}`}
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "flex-end",
              height: "100%",
              gap: 4,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: "88%" }}>
              <View
                style={{
                  width: 7,
                  height: Math.max(3, (item.sales / max) * 112),
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: palette.gold,
                }}
              />
              <View
                style={{
                  width: 7,
                  height: Math.max(3, (item.payments / max) * 112),
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  backgroundColor: "#806AA7",
                }}
              />
            </View>
            <Text
              numberOfLines={1}
              style={{ color: palette.muted, fontSize: 8, maxWidth: 35 }}
            >
              {item.label.length > 7 ? item.label.slice(5) : item.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DataSection({
  section,
}: {
  section: Section;
}) {
  return (
    <View
      style={{
        backgroundColor: palette.surface,
        borderWidth: 1,
        borderColor: palette.border,
        borderRadius: 16,
        overflow: "hidden",
      }}
    >
      {section.rows.map((row, index) => {
        const isTotal = String(row[0]).toLowerCase() === "total";
        return (
          <View
            key={`${section.title}-${index}`}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              paddingHorizontal: 14,
              paddingVertical: 11,
              backgroundColor: isTotal ? "#FFF0D9" : index % 2 ? palette.background : palette.surface,
              borderBottomWidth: index === section.rows.length - 1 ? 0 : 1,
              borderBottomColor: palette.border,
            }}
          >
            <Text
              style={{
                flex: 1,
                color: palette.text,
                fontSize: 12,
                fontWeight: isTotal ? "900" : "500",
              }}
            >
              {String(row[0])}
            </Text>
            <Text
              style={{
                color: palette.text,
                fontSize: 12,
                fontWeight: isTotal ? "900" : "700",
                textAlign: "right",
              }}
            >
              {String(row[1] ?? "")}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export default function Reports() {
  const request = useRequest();
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useFocusEffect(
    useCallback(() => {
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }, [])
  );
  const today = todayString();

  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [group, setGroup] = useState("day");
  const [sections, setSections] = useState<Section[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [hasRun, setHasRun] = useState(false);

  const validDates =
    /^\d{4}-\d{2}-\d{2}$/.test(from) &&
    /^\d{4}-\d{2}-\d{2}$/.test(to) &&
    from <= to;

  const path = `/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&group=${group}`;

  const salesSection = findSection(sections, "Sales");
  const paymentsSection = findSection(sections, "Collections");
  const outstandingSection = findSection(sections, "Outstanding now");

  const salesTotal = totalFromSection(salesSection);
  const paymentsTotal = totalFromSection(paymentsSection);
  const outstanding = moneyValue(outstandingSection?.rows?.[0]?.[1] ?? 0);

  const show = async () => {
    if (!validDates) {
      setError("Enter valid dates. The start date must not be after the end date.");
      return;
    }

    setLoading(true);
    setError("");
    setHasRun(false);

    try {
      const result = await request<Section[]>(path);
      setSections(result);
      setHasRun(true);
    } catch (e) {
      setSections([]);
      setError(e instanceof Error ? e.message : "Unable to load report.");
    } finally {
      setLoading(false);
    }
  };

  const exportPdf = async () => {
    if (!validDates) {
      setError("Enter a valid report date range first.");
      return;
    }

    setExporting(true);
    setError("");

    try {
      const token = await SecureStore.getItemAsync("owner_token");
      if (!token) throw new Error("Your session has expired. Please sign in again.");

      const baseUrl = process.env.EXPO_PUBLIC_API_URL
  ?.trim()
  .replace(/\/+$/, "");

if (!baseUrl) {
  throw new Error("API URL is not configured.");
}

const apiBase = baseUrl.endsWith("/api/v1")
  ? baseUrl
  : `${baseUrl}/api/v1`;

const file = await File.downloadFileAsync(
  `${apiBase}${path}&format=pdf`,
  new File(Paths.cache, `sri-vrindavan-report-${from}-${to}.pdf`),
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    idempotent: true,
  }
);

      if (!(await Sharing.isAvailableAsync())) {
        throw new Error("Sharing is not available on this device.");
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share Sri Vrindavan report",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to export PDF.");
    } finally {
      setExporting(false);
    }
  };

  const detailSections = sections.filter(
    (section) =>
      !["Sales", "Collections", "Outstanding now"].includes(section.title),
  );

  return (
    <Page title="">
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={tabBarScrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 20, paddingBottom: 28 }}
      >
        <View style={{ gap: 4 }}>
          <Text style={{ color: palette.muted, fontSize: 11, letterSpacing: 2, fontWeight: "800" }}>
            ORDEXA
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontSize: 29, fontWeight: "900", letterSpacing: -0.8 }}>
                Reports
              </Text>
              <Text style={{ color: palette.muted, fontSize: 13 }}>
                Business performance & order summary
              </Text>
            </View>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 17,
                backgroundColor: "#FFF0D9",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialCommunityIcons name="chart-box-outline" size={29} color="#B97712" />
            </View>
          </View>
        </View>

        <View
          style={{
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 20,
            padding: 15,
            gap: 13,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <MaterialCommunityIcons name="calendar-range" size={21} color={palette.gold} />
            <Text style={{ color: palette.text, fontSize: 16, fontWeight: "900" }}>
              Report period
            </Text>
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TextInput
              mode="outlined"
              label="From"
              value={from}
              onChangeText={setFrom}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              dense
              style={{ flex: 1, backgroundColor: palette.background }}
              outlineColor={palette.border}
              activeOutlineColor={palette.gold}
              textColor={palette.text}
            />
            <TextInput
              mode="outlined"
              label="To"
              value={to}
              onChangeText={setTo}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              dense
              style={{ flex: 1, backgroundColor: palette.background }}
              outlineColor={palette.border}
              activeOutlineColor={palette.gold}
              textColor={palette.text}
            />
          </View>

          <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "700" }}>
            REPORT GROUPING
          </Text>
          <SegmentedButtons
            value={group}
            onValueChange={setGroup}
            buttons={[
              { value: "day", label: "Daily" },
              { value: "week", label: "Weekly" },
              { value: "month", label: "Monthly" },
            ]}
            style={{ backgroundColor: palette.background }}
          />

          <Button
            mode="contained"
            onPress={show}
            loading={loading}
            disabled={loading || exporting || !validDates}
            buttonColor="#211936"
            textColor="#FFFFFF"
            icon="chart-bar"
            contentStyle={{ height: 48 }}
            style={{ borderRadius: 14 }}
            labelStyle={{ fontWeight: "800" }}
          >
            {loading ? "Generating report..." : "Generate report"}
          </Button>

          <Button
            mode="outlined"
            onPress={exportPdf}
            loading={exporting}
            disabled={loading || exporting || !validDates}
            textColor={palette.text}
            icon="file-pdf-box"
            contentStyle={{ height: 46 }}
            style={{ borderRadius: 14, borderColor: palette.border }}
            labelStyle={{ fontWeight: "800" }}
          >
            Export PDF
          </Button>
        </View>

        {error ? (
          <HelperText type="error" visible style={{ paddingHorizontal: 2 }}>
            {error}
          </HelperText>
        ) : null}

        {!hasRun && !loading ? (
          <View
            style={{
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: 17,
              padding: 18,
              alignItems: "center",
              gap: 8,
            }}
          >
            <MaterialCommunityIcons name="file-chart-outline" size={34} color={palette.gold} />
            <Text style={{ color: palette.text, fontWeight: "800" }}>
              Your business report
            </Text>
            <Text style={{ color: palette.muted, fontSize: 12, textAlign: "center" }}>
              Select a date range and generate a report to view sales, payments and shop activity.
            </Text>
          </View>
        ) : null}

        {loading ? (
          <View style={{ padding: 22, alignItems: "center", gap: 10 }}>
            <MaterialCommunityIcons name="chart-timeline-variant" size={30} color={palette.gold} />
            <Text style={{ color: palette.muted }}>Preparing your report...</Text>
          </View>
        ) : null}

        {hasRun ? (
          <>
            <View style={{ gap: 12 }}>
              <SectionHeading title="Overview" icon="view-dashboard-outline" />
              <View style={{ flexDirection: "row", gap: 9 }}>
                <MetricCard
                  title="Total sales"
                  value={money(salesTotal)}
                  subtitle="Order value in period"
                  icon="shopping-outline"
                  tone="gold"
                />
                <MetricCard
                  title="Payments received"
                  value={money(paymentsTotal)}
                  subtitle="Money collected"
                  icon="cash-multiple"
                  tone="violet"
                />
              </View>
              <MetricCard
                title="Outstanding balance"
                value={money(outstanding)}
                subtitle="Remaining amount to be collected"
                icon="wallet-outline"
                tone="rose"
              />
            </View>

            <View style={{ gap: 12 }}>
              <SectionHeading title="Sales vs payments received" icon="chart-bar" />
              <SalesChart
                sales={salesSection?.rows ?? []}
                payments={paymentsSection?.rows ?? []}
              />
            </View>

            {salesSection ? (
              <View style={{ gap: 11 }}>
                <SectionHeading title="Sales breakdown" icon="trending-up" />
                <DataSection section={salesSection} />
              </View>
            ) : null}

            {paymentsSection ? (
              <View style={{ gap: 11 }}>
                <SectionHeading title="Payments received" icon="cash-check" />
                <DataSection section={paymentsSection} />
              </View>
            ) : null}

            {detailSections.map((section) => {
              const icon =
                section.title === "Collections by method" ? "credit-card-outline" :
                section.title === "Garments by stage now" ? "tshirt-crew-outline" :
                section.title === "Production" ? "cog-outline" :
                section.title === "Delivery" ? "truck-delivery-outline" :
                "file-document-outline";

              const title =
                section.title === "Collections by method"
                  ? "Payments by method"
                  : section.title;

              return (
                <View key={section.title} style={{ gap: 11 }}>
                  <SectionHeading title={title} icon={icon} />
                  <DataSection section={section} />
                </View>
              );
            })}

            <Text style={{ color: palette.muted, fontSize: 10, textAlign: "center" }}>
              ORDEXA · SRI VRINDAVAN · {from} to {to}
            </Text>
          </>
        ) : null}
      </Animated.ScrollView>
    </Page>
  );
}
