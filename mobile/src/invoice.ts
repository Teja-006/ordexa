
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";
import { Linking } from "react-native";

function whatsappNumber(phone: string): string {
  let number = phone.replace(/\D/g, "");

  // Indian local 10-digit number
  if (number.length === 10) {
    number = `91${number}`;
  } else if (number.length === 11 && number.startsWith("0")) {
    number = `91${number.slice(1)}`;
  }

  // Validate international number
  if (number.length < 11 || number.length > 15 || number.startsWith("0")) {
    throw new Error(
      "Customer phone number is invalid. Check the saved customer number."
    );
  }

  return number;
}

export async function sendInvoiceToCustomer(
  phone: string,
  customerName: string,
  orderNumber: string
) {
  const number = whatsappNumber(phone);

  const message =
    `Hello ${customerName},\n\n` +
    `Your invoice for order ${orderNumber} from Sri Vrindavan is ready.\n\n` +
    `Thank you for choosing Sri Vrindavan.`;

  const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

  const supported = await Linking.canOpenURL(url);

  if (!supported) {
    throw new Error("Unable to open WhatsApp. Please check your installation.");
  }

  await Linking.openURL(url);
}

export async function shareInvoice(
  orderId: string,
  orderNumber: string
) {
  const token = await SecureStore.getItemAsync("owner_token");

  if (!token) {
    throw new Error("Please log in again to share the invoice.");
  }

  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (!baseUrl) {
    throw new Error("Backend API URL is not configured.");
  }

  const file = await File.downloadFileAsync(
    `${baseUrl}/orders/${encodeURIComponent(orderId)}/invoice`,
    new File(Paths.cache, `${orderNumber}.pdf`),
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      idempotent: true,
    }
  );

  const available = await Sharing.isAvailableAsync();

  if (!available) {
    throw new Error("Sharing is not available on this device.");
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: "application/pdf",
    dialogTitle: `Share invoice ${orderNumber}`,
    UTI: "com.adobe.pdf",
  });
}
