
const BASE = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Options = { method?: Method; body?: unknown; token?: string };

function normalizePath(path: string) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return cleanPath === "/api/v1" || cleanPath.startsWith("/api/v1/")
    ? cleanPath
    : `/api/v1${cleanPath}`;
}

function friendlyValidationMessage(error: any): string {
  const location = Array.isArray(error?.loc)
    ? error.loc.map(String).join(".").toLowerCase()
    : "";

  const message = String(error?.msg ?? "").toLowerCase();
  const type = String(error?.type ?? "").toLowerCase();
  const field = location.split(".").pop() ?? "";

  if (location.includes("customer_id") || location.includes("new_customer")) {
    return "Please select a customer or enter new customer details.";
  }

  if (field === "expected_delivery_date") {
    return "Please select a valid delivery date.";
  }

  if (field === "items" && (type.includes("too_short") || message.includes("at least"))) {
    return "Please add at least one garment.";
  }

  if (field === "name" && location.includes("items")) {
    return "Please enter valid garment particulars.";
  }

  if (field === "quantity") {
    return "Please enter a quantity between 1 and 500.";
  }

  if (field === "rate_paise") {
    return "Please enter a valid garment rate.";
  }

  if (field === "amount_paise") {
    return "Please enter a valid advance amount.";
  }

  if (field === "method") {
    return "Please select a valid payment mode.";
  }

  if (field === "idempotency_key") {
    return "Unable to process the advance payment. Please try again.";
  }

  if (field === "discount_paise") {
    return "Please enter a valid discount amount.";
  }

  if (field === "gst_percent") {
    return "Please enter a valid GST percentage (0–28%).";
  }

  if (field === "bill_number") {
    return "Please check the bill number.";
  }

  if (field === "maggam") {
    return "Please check the garment Maggam selection.";
  }

  if (type.includes("missing") || message.includes("field required")) {
    return "Please fill in all required order details.";
  }

  if (
    type.includes("date") ||
    message.includes("valid date") ||
    message.includes("date format")
  ) {
    return "Please select a valid delivery date.";
  }

  if (type.includes("literal_error") || type.includes("enum")) {
    return "One of the selected options is invalid. Please check your entries.";
  }

  if (type.includes("greater_than") || type.includes("less_than")) {
    return "Please check the entered amount and quantity.";
  }

  if (type.includes("string_too_long") || type.includes("too_long")) {
    return "One of the entered details is too long. Please shorten it.";
  }

    if (field === "username") {
    return "Username must be 3–50 characters and contain only letters, numbers, dots, hyphens or underscores.";
  }

  if (field === "display_name") {
    return "Please enter a name between 1 and 80 characters.";
  }

  if (field === "email") {
    return "Please enter a valid email address.";
  }

  if (field === "password") {
    return "Password must be between 6 and 128 characters.";
  }

  if (field === "role") {
    return "Please select a valid user role.";
  }

  if (field === "view_financial_reports") {
    return "Financial report access can only be enabled for Family accounts.";
  }
  
  return "Please check your order details and try again.";
}

function friendlyError(detail: unknown): string {
  if (typeof detail === "string") {
    const message = detail.trim();
    const lower = message.toLowerCase();

    if (lower.includes("advance is more than the total")) {
      return "Advance cannot be greater than the order total.";
    }

    if (lower.includes("discount is more than the order value")) {
      return "Discount cannot be greater than the order value.";
    }

    if (lower.includes("give either customer_id or new_customer")) {
      return "Please select a customer or enter new customer details.";
    }

    if (lower.includes("at most 20 stages")) {
      return "An order can have at most 20 workflow stages.";
    }

    if (message) return message;
  }

  if (Array.isArray(detail)) {
    const messages = detail.map(friendlyValidationMessage);
    return [...new Set(messages)].join("\n");
  }

  return "Something went wrong while saving your order. Please try again.";
}

export async function api<T>(
  path: string,
  { method = "GET", body, token }: Options = {}
): Promise<T> {
  if (!BASE) throw new Error("EXPO_PUBLIC_API_URL is not set in mobile/.env");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  try {
    const response = await fetch(`${BASE}${normalizePath(path)}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const responseText = await response.text();

      let data: any = null;
      try {
        data = responseText ? JSON.parse(responseText) : null;
      } catch {
        // Response was not JSON.
      }

      throw new ApiError(
        friendlyError(data?.detail),
        response.status
      );
    }

    return (response.status === 204 ? undefined : await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Server is taking too long to respond. Please try again.");
    }

    throw new Error("Unable to reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

export const apiGet = <T,>(path: string) => api<T>(path);
