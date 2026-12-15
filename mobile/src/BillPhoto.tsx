import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image } from "react-native";
import { Button, HelperText } from "react-native-paper";
import { useRequest } from "./request";

export function BillPhoto({ orderId }: { orderId: string }) {
  const request = useRequest();
  const [image, setImage] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try { await work(); }
    catch (e) { setMessage(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  const view = () => run(async () => {
    const res = await request<{ image: string | null }>(`/orders/${orderId}/bill`);
    setImage(res.image);
    if (!res.image) setMessage("No bill photo saved yet");
  });

  const take = () => run(async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new Error("Allow camera access in Android settings");
    const shot = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.4, allowsEditing: true });
    if (shot.canceled) return;
    const base64 = shot.assets[0].base64;
    if (!base64) throw new Error("Could not read the photo");
    await request(`/orders/${orderId}/bill`, "PUT", { image: base64 });
    setImage(base64);
  });

  return (
    <>
      <Button mode="outlined" disabled={busy} onPress={take}>Photograph paper bill</Button>
      <Button disabled={busy} onPress={view}>View bill photo</Button>
      {image && <Image source={{ uri: `data:image/jpeg;base64,${image}` }} style={{ height: 420 }} resizeMode="contain" />}
      {message ? <HelperText type="info">{message}</HelperText> : null}
    </>
  );
}
