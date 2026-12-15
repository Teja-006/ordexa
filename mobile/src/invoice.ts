import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";

export async function shareInvoice(orderId: string, orderNumber: string) {
  const token = await SecureStore.getItemAsync("owner_token");
  const file = await File.downloadFileAsync(
    `${process.env.EXPO_PUBLIC_API_URL?.trim()}/orders/${orderId}/invoice`,
    new File(Paths.cache, `${orderNumber}.pdf`),
    { headers: { Authorization: `Bearer ${token}` }, idempotent: true });
  await Sharing.shareAsync(file.uri, { mimeType: "application/pdf" });
}
