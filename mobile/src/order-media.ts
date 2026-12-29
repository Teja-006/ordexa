import * as SecureStore from "expo-secure-store";
import { File } from "expo-file-system";
import type { useRequest } from "./request";

type RequestFn = ReturnType<typeof useRequest>;
type Signature = { cloud_name: string; api_key: string; timestamp: number; folder: string; signature: string };

export async function uploadOrderImages(request: RequestFn, uris: string[]) {
  if (!uris.length) return [] as { secure_url: string; public_id: string }[];
  const token = await SecureStore.getItemAsync("owner_token");
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  const signature = await request<Signature>("/orders/upload-signature", "POST", {});
  const uploaded: { secure_url: string; public_id: string }[] = [];
  for (const uri of uris) {
    const filename = uri.split("/").pop()?.split("?")[0] || `order-${Date.now()}.jpg`;
    const file = new File(uri);
    if (!file.exists) throw new Error("A selected image could not be found on this device.");
    const form = new FormData();
    form.append("file", file, filename);
    form.append("api_key", signature.api_key);
    form.append("timestamp", String(signature.timestamp));
    form.append("folder", signature.folder);
    form.append("signature", signature.signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloud_name}/image/upload`, { method: "POST", body: form });
    const result = await response.json();
    if (!response.ok || !result.secure_url || !result.public_id) throw new Error(result?.error?.message || "Image upload failed.");
    uploaded.push({ secure_url: result.secure_url, public_id: result.public_id });
  }
  return uploaded;
}
