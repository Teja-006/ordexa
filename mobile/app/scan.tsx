
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import {
  Button,
  Card,
  Checkbox,
  HelperText,
  SegmentedButtons,
  Text,
  TextInput,
} from "react-native-paper";
import { useRequest } from "../src/request";
import { palette } from "../src/theme";
import { useAppearance } from "../src/appearance";

type M = { label: string; value: string };

type Row = {
  qty: string;
  description: string;
  rate: string;
  amount: string;
  ms: M[];
  instructions: string;
};

type Customer = { id: string; name: string; phone: string };

type Photo = { uri: string; base64: string };

type Result = {
  extracted: {
    bill_number: string;
    date: string;
    customer_name: string;
    phone: string;
    address: string;
    items: {
      quantity: number | null;
      description: string;
      rate: number | null;
      amount: number | null;
      measurements: M[];
      instructions: string;
    }[];
    unassigned_measurements: M[];
    total: number | null;
    advance: number | null;
    payment_mode: string;
    conflicts: string[];
    uncertain_fields: string[];
  };
  matches: Customer[];
  receipt_text: string;
  sheet_text: string;
  confidence: { receipt: number | null; sheet: number | null };
};

const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const str = (v: unknown) =>
  v === null || v === undefined ? "" : String(v);

const paise = (v: string) => Math.round(Number(v || 0) * 100);

const formatDisplayDate = (date: Date) => {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}-${month}-${year}`;
};

const formatApiDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export default function NewOrderScan() {
  useAppearance();
  const { customerId: selectedCustomerId, customerName: selectedCustomerName, customerPhone: selectedCustomerPhone, customerAddress: selectedCustomerAddress } = useLocalSearchParams<{
    customerId?: string; customerName?: string; customerPhone?: string; customerAddress?: string; customerMode?: string;
  }>();
  const request = useRequest();

  const [photos, setPhotos] = useState<{
    receipt: Photo[];
    sheet: Photo[];
  }>({ receipt: [], sheet: [] });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [showText, setShowText] = useState(false);

  const [name, setName] = useState(selectedCustomerName ?? "");
  const [phone, setPhone] = useState(selectedCustomerPhone ?? "");
  const [address, setAddress] = useState(selectedCustomerAddress ?? "");
  const [billNo, setBillNo] = useState("");

  const [rows, setRows] = useState<Row[]>([]);
  const [loose, setLoose] = useState<M[]>([]);

  const [advance, setAdvance] = useState("");
  const [mode, setMode] = useState("CASH");

  const [dueDate, setDueDate] = useState<Date | null>(null);

  const [customerId, setCustomerId] = useState(selectedCustomerId ?? "new");
  const [checked, setChecked] = useState(false);

  const [key] = useState(newKey);

  // Native Android calendar picker
  const openDatePicker = () => {
    DateTimePickerAndroid.open({
      value: dueDate ?? new Date(),
      mode: "date",
      display: "calendar",
      minimumDate: new Date(),
      onChange: (event, selectedDate) => {
        if (event.type === "set" && selectedDate) {
          setDueDate(selectedDate);
        }
      },
    });
  };

  const add = async (kind: "receipt" | "sheet", camera: boolean) => {
    setError("");

    if (
      camera &&
      !(await ImagePicker.requestCameraPermissionsAsync()).granted
    ) {
      return setError("Allow camera access in Android settings");
    }

    const base = { base64: true, quality: 0.6 } as const;

    const shot = camera
      ? await ImagePicker.launchCameraAsync({
          ...base,
          allowsEditing: true,
        })
      : await ImagePicker.launchImageLibraryAsync({
          ...base,
          allowsMultipleSelection: true,
          selectionLimit: 4,
        });

    if (shot.canceled) return;

    const added = shot.assets
      .filter((a) => a.base64)
      .map((a) => ({ uri: a.uri, base64: a.base64! }));

    setPhotos((p) => ({
      ...p,
      [kind]: [...p[kind], ...added].slice(0, 4),
    }));
  };

  const process = async () => {
    setBusy(true);
    setError("");

    try {
      const r = await request<Result>("/scans/process", "POST", {
        receipt_images: photos.receipt.map((p) => p.base64),
        sheet_images: photos.sheet.map((p) => p.base64),
      });

      const x = r.extracted;

      setResult(r);
      setName(selectedCustomerId ? (selectedCustomerName ?? x.customer_name) : x.customer_name);
      setPhone(selectedCustomerId ? (selectedCustomerPhone ?? x.phone) : x.phone);
      setAddress(selectedCustomerId ? (selectedCustomerAddress ?? "") : x.address);
      setBillNo(x.bill_number);

      setAdvance(str(x.advance));
      setMode(x.payment_mode === "ONLINE" ? "UPI" : "CASH");

      setCustomerId(selectedCustomerId ?? "new");
      setLoose(x.unassigned_measurements);

      setRows(
        (
          x.items.length
            ? x.items
            : [
                {
                  quantity: 1,
                  description: "",
                  rate: null,
                  amount: null,
                  measurements: [],
                  instructions: "",
                },
              ]
        ).map((i) => ({
          qty: str(i.quantity ?? 1),
          description: i.description,
          rate: str(i.rate),
          amount: str(i.amount),
          ms: i.measurements,
          instructions: i.instructions,
        }))
      );

      // Drop original images from memory after processing.
      setPhotos({ receipt: [], sheet: [] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const unsure = (path: string) =>
    !!result?.extracted.uncertain_fields.includes(path);

  const unit = (r: Row) =>
    r.rate
      ? paise(r.rate)
      : r.amount && Number(r.qty) > 0
        ? Math.round(paise(r.amount) / Number(r.qty))
        : 0;

  const computed = rows.reduce(
    (n, r) => n + unit(r) * Number(r.qty || 0),
    0
  );

  const total = result?.extracted.total;

  const setRow = (i: number, patch: Partial<Row>) =>
    setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));

  const field = (
    label: string,
    value: string,
    set: (v: string) => void,
    path = "",
    numeric = false
  ) => (
    <TextInput
      mode="outlined"
      dense
      label={label}
      value={value}
      onChangeText={set}
      keyboardType={numeric ? "decimal-pad" : "default"}
      outlineColor={unsure(path) ? "#E0A040" : undefined}
      activeOutlineColor={palette.brown}
    />
  );

  const confirm = async () => {
    setError("");

    const digits = phone.replace(/[\s\-()]/g, "");

    if (!name.trim()) {
      return setError("Enter the customer name");
    }

    if (digits && !/^\+?\d{7,15}$/.test(digits)) {
      return setError("Phone must have 7 to 15 digits");
    }

    if (!dueDate) {
      return setError("Please select a delivery date");
    }

    if (
      rows.some(
        (r) =>
          !r.description.trim() ||
          !(Number(r.qty) > 0) ||
          unit(r) <= 0
      )
    ) {
      return setError(
        "Every garment needs a description, quantity and a rate or amount"
      );
    }

    setBusy(true);

    try {
      const res = await request<{ id: string }>("/orders", "POST", {
        ...(customerId !== "new"
          ? { customer_id: customerId }
          : {
              new_customer: {
                name,
                phone: digits,
                address,
                location: "",
                notes: "",
              },
            }),

        request_id: key,
        expected_delivery_date: formatApiDate(dueDate),
        delivery_method: "PICKUP",

        notes: billNo ? `Paper bill ${billNo}` : "",
        discount_paise: 0,
        gst_percent: 0,

        items: rows.map((r) => ({
          name: r.description,
          quantity: Number(r.qty),
          rate_paise: unit(r),
          maggam: false,
          instructions: r.instructions,
          measurements: r.ms
            .filter((m) => m.label || m.value)
            .map((m) => `${m.label}: ${m.value}`)
            .join("\n"),
        })),

        advance:
          paise(advance) > 0
            ? {
                amount_paise: paise(advance),
                method: mode,
                idempotency_key: key,
              }
            : null,
      });

      router.replace({
        pathname: "/orders/[id]",
        params: { id: res.id },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const section = (title: string, kind: "receipt" | "sheet") => (
    <Card style={{ backgroundColor: palette.surface }}>
      <Card.Content style={{ gap: 8 }}>
        <Text variant="titleMedium">{title}</Text>

        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {photos[kind].map((p, i) => (
            <Image
              key={i}
              source={{ uri: p.uri }}
              style={{ width: 64, height: 64, borderRadius: 8 }}
            />
          ))}
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button
            mode="contained"
            icon="camera"
            disabled={busy || photos[kind].length >= 4}
            onPress={() => add(kind, true)}
          >
            Camera
          </Button>

          <Button
            mode="outlined"
            icon="image"
            disabled={busy || photos[kind].length >= 4}
            onPress={() => add(kind, false)}
          >
            Gallery
          </Button>

          {photos[kind].length > 0 && (
            <Button onPress={() => setPhotos({ ...photos, [kind]: [] })}>
              Clear
            </Button>
          )}
        </View>
      </Card.Content>
    </Card>
  );

  if (!result) {
    return (
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {section("1. Billing receipt", "receipt")}
        {section("2. Measurement sheet", "sheet")}

        <Text style={{ color: palette.muted }}>
          Up to 4 pages each. Flat paper and good light read best. Photos are
          not saved.
        </Text>

        {error ? <HelperText type="error">{error}</HelperText> : null}

        <Button
          mode="contained"
          loading={busy}
          disabled={
            busy || photos.receipt.length + photos.sheet.length === 0
          }
          onPress={process}
        >
          {busy ? "Reading documents…" : "Continue to AI processing"}
        </Button>

        <Button onPress={() => router.push({
          pathname: "/orders/manual",
          params: {
            ...(selectedCustomerId ? { customerId: selectedCustomerId, customerName: selectedCustomerName ?? "", customerPhone: selectedCustomerPhone ?? "" } : {}),
          },
        })}>
          Enter order manually instead
        </Button>
      </ScrollView>
    );
  }

  const x = result.extracted;
  const confidence = result.confidence ?? {};

  const low = [
    confidence.receipt,
    confidence.sheet,
  ].some((c) => typeof c === "number" && c < 0.6);

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 8 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={{ color: palette.muted }}>
        Orange fields were hard to read. Check everything against the paper.
      </Text>

      {low && (
        <HelperText type="error">
          The handwriting was hard to read. Check every field carefully.
        </HelperText>
      )}

      {x.conflicts.map((c, i) => (
        <HelperText key={i} type="error">
          {c}
        </HelperText>
      ))}

      {total != null &&
        Math.abs(computed - paise(String(total))) > 100 && (
          <HelperText type="error">
            Garments add up to ₹{computed / 100}, the bill total reads ₹
            {total}.
          </HelperText>
        )}

      <Text variant="titleMedium">Customer</Text>

      {selectedCustomerId ? (
        <Card style={{ backgroundColor: palette.surface }}>
          <Card.Content style={{ gap: 4 }}>
            <Text variant="titleMedium">{selectedCustomerName || name}</Text>
            <Text style={{ color: palette.muted }}>{selectedCustomerPhone || phone}</Text>
            <HelperText type="info">This order will be saved under the selected customer.</HelperText>
          </Card.Content>
        </Card>
      ) : (
        <>
          {field("Name", name, setName, "customer_name")}
          {field("Phone", phone, setPhone, "phone", true)}
        </>
      )}

      {!selectedCustomerId && result.matches.length > 0 ? (
        <>
          <HelperText type="info">
            This number belongs to a saved customer.
          </HelperText>

          <SegmentedButtons
            value={customerId}
            onValueChange={setCustomerId}
            buttons={[
              ...result.matches.map((c) => ({
                value: c.id,
                label: `Use ${c.name}`,
              })),
              { value: "new", label: "Create new" },
            ]}
          />
        </>
      ) : (
        !selectedCustomerId && !phone.trim() && (
          <HelperText type="info">
            No phone number was found. You can still create this customer using their name.
          </HelperText>
        )
      )}

      {!selectedCustomerId ? field("Address", address, setAddress, "address") : null}

      <Text variant="titleMedium">Bill</Text>

      {field("Bill number", billNo, setBillNo, "bill_number")}

      {rows.map((r, i) => (
        <Card key={i} style={{ backgroundColor: palette.surface }}>
          <Card.Content style={{ gap: 6 }}>
            <Text variant="titleSmall">Garment {i + 1}</Text>

            {field(
              "Particulars",
              r.description,
              (v) => setRow(i, { description: v }),
              `items.${i}.description`
            )}

            <View style={{ flexDirection: "row", gap: 6 }}>
              <View style={{ flex: 1 }}>
                {field(
                  "Qty",
                  r.qty,
                  (v) => setRow(i, { qty: v }),
                  `items.${i}.quantity`,
                  true
                )}
              </View>

              <View style={{ flex: 1 }}>
                {field(
                  "Rate",
                  r.rate,
                  (v) => setRow(i, { rate: v }),
                  `items.${i}.rate`,
                  true
                )}
              </View>

              <View style={{ flex: 1 }}>
                {field(
                  "Amount",
                  r.amount,
                  (v) => setRow(i, { amount: v }),
                  `items.${i}.amount`,
                  true
                )}
              </View>
            </View>

            <Text variant="labelLarge">Measurements</Text>

            {r.ms.map((m, j) => (
              <View key={j} style={{ flexDirection: "row", gap: 6 }}>
                <View style={{ flex: 2 }}>
                  {field(
                    "Label",
                    m.label,
                    (v) =>
                      setRow(i, {
                        ms: r.ms.map((q, n) =>
                          n === j ? { ...q, label: v } : q
                        ),
                      }),
                    `items.${i}.measurements.${j}.label`
                  )}
                </View>

                <View style={{ flex: 1 }}>
                  {field(
                    "Value",
                    m.value,
                    (v) =>
                      setRow(i, {
                        ms: r.ms.map((q, n) =>
                          n === j ? { ...q, value: v } : q
                        ),
                      }),
                    `items.${i}.measurements.${j}.value`
                  )}
                </View>

                <Button
                  compact
                  onPress={() =>
                    setRow(i, {
                      ms: r.ms.filter((_, n) => n !== j),
                    })
                  }
                >
                  ✕
                </Button>
              </View>
            ))}

            <Button
              compact
              onPress={() =>
                setRow(i, {
                  ms: [...r.ms, { label: "", value: "" }],
                })
              }
            >
              Add measurement
            </Button>

            {field(
              "Special instructions",
              r.instructions,
              (v) => setRow(i, { instructions: v })
            )}
          </Card.Content>
        </Card>
      ))}

      {loose.length > 0 && (
        <Text variant="titleSmall">
          Measurements not matched to a garment
        </Text>
      )}

      {loose.map((m, j) => (
        <View
          key={j}
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Text>
            {m.label}: {m.value} →
          </Text>

          {rows.map((_, i) => (
            <Button
              key={i}
              compact
              onPress={() => {
                setRow(i, { ms: [...rows[i].ms, m] });
                setLoose(loose.filter((_, n) => n !== j));
              }}
            >
              G{i + 1}
            </Button>
          ))}

          <Button
            compact
            onPress={() =>
              setLoose(loose.filter((_, n) => n !== j))
            }
          >
            Drop
          </Button>
        </View>
      ))}

      <Button
        onPress={() =>
          setRows([
            ...rows,
            {
              qty: "1",
              description: "",
              rate: "",
              amount: "",
              ms: [],
              instructions: "",
            },
          ])
        }
      >
        Add garment
      </Button>

      {rows.length > 1 && (
        <Button onPress={() => setRows(rows.slice(0, -1))}>
          Remove last garment
        </Button>
      )}

      <Text variant="titleMedium">Payment</Text>

      {field("Advance paid ₹", advance, setAdvance, "advance", true)}

      <SegmentedButtons
        value={mode}
        onValueChange={setMode}
        buttons={["CASH", "UPI", "BANK", "OTHER"].map((m) => ({
          value: m,
          label: m,
        }))}
      />

      {/* Delivery date calendar picker */}
      <TextInput
        mode="outlined"
        dense
        label="Delivery date"
        placeholder="Select delivery date"
        value={dueDate ? formatDisplayDate(dueDate) : ""}
        editable={false}
        showSoftInputOnFocus={false}
        onPressIn={openDatePicker}
        right={
          <TextInput.Icon
            icon="calendar"
            onPress={openDatePicker}
          />
        }
        outlineColor={palette.brown}
        activeOutlineColor={palette.brown}
      />

      <Button onPress={() => setShowText(!showText)}>
        {showText ? "Hide" : "Show"} text read from the documents
      </Button>

      {showText && (
        <Text selectable style={{ color: palette.muted }}>
          {result.receipt_text}
          {"\n\n"}
          {result.sheet_text}
        </Text>
      )}

      <Checkbox.Item
        label="I checked every field against the paper"
        status={checked ? "checked" : "unchecked"}
        onPress={() => setChecked(!checked)}
      />

      {error ? <HelperText type="error">{error}</HelperText> : null}

      <Button
        mode="contained"
        loading={busy}
        disabled={busy || !checked}
        onPress={confirm}
      >
        Confirm & Create Order
      </Button>
    </ScrollView>
  );
}
