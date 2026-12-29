
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";

function getApiBase(): string {
  const base = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

  if (!base) {
    throw new Error("Backend API URL is not configured.");
  }

  return base.endsWith("/api/v1") ? base : `${base}/api/v1`;
}

function whatsappNumber(phone: string): string {
  let number = phone.replace(/\D/g, "");

  if (number.length === 10) {
    number = `91${number}`;
  } else if (number.length === 11 && number.startsWith("0")) {
    number = `91${number.slice(1)}`;
  }

  if (number.length < 11 || number.length > 15 || number.startsWith("0")) {
    throw new Error("Customer phone number is invalid. Check the saved customer number.");
  }

  return number;
}

async function downloadInvoice(
  orderId: string,
  orderNumber: string
): Promise<string> {
  const token = await SecureStore.getItemAsync("owner_token");

  if (!token) {
    throw new Error("Please log in again to share the invoice.");
  }

  const safeName = orderNumber.replace(/[^a-zA-Z0-9_-]/g, "_");
  const destination = new File(Paths.cache, `${safeName}.pdf`);

  const file = await File.downloadFileAsync(
    `${getApiBase()}/orders/${encodeURIComponent(orderId)}/invoice`,
    destination,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      idempotent: true,
    }
  );

  return file.uri;
}

async function sharePdf(uri: string, orderNumber: string) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("PDF sharing is not available on this device.");
  }

  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    dialogTitle: `Share invoice ${orderNumber}`,
    UTI: "com.adobe.pdf",
  });
}

export async function shareInvoice(
  orderId: string,
  orderNumber: string
) {
  const uri = await downloadInvoice(orderId, orderNumber);
  await sharePdf(uri, orderNumber);
}




export async function sendInvoiceToCustomer(
  phone: string,
  customerName: string,
  orderNumber: string,
  orderId: string
) {
  // Download invoice PDF
  const uri = await downloadInvoice(orderId, orderNumber);

  // Load native sharing module only when invoice sharing is requested
  const { default: Share, Social } = await import("react-native-share");

  const number = whatsappNumber(phone);
  const name = customerName.trim() || "there";

  const message = [
    `Hello ${name}! 🙏`,
    "",
    "Thank you for shopping with *Sri Vrindavan*. Your invoice is attached.",
    "",
    "We look forward to seeing you again!",
    "",
    "Warm regards,",
    "*Team Sri Vrindavan*",
  ].join("\n");

  const shareOptions = {
    social: Social.Whatsapp,
    whatsAppNumber: number,
    url: uri,
    type: "application/pdf",
    message,
    title: `Invoice ${orderNumber}`,
  } as Parameters<typeof Share.shareSingle>[0] & {
    whatsAppNumber: string;
  };

  await Share.shareSingle(shareOptions);
}
