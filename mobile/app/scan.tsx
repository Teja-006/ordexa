import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { Button, HelperText, Text } from "react-native-paper";
import { useRequest } from "../src/request";
import { palette } from "../src/theme";
import { useAppearance } from "../src/appearance";

type Photo = { uri: string; base64: string };
type Extracted = {
  bill_number: string; customer_name: string; phone: string; address: string;
  items: { quantity: number | null; description: string; rate: number | null; amount: number | null; measurements: {label:string;value:string}[]; instructions: string }[];
  unassigned_measurements: {label:string;value:string}[]; advance: number | null; payment_mode: string;
  uncertain_fields: string[]; conflicts: string[]; total: number | null;
};
type ScanResult = { extracted: Extracted; matches?: {id:string;name:string;phone:string}[]; receipt_text?:string; sheet_text?:string };

export default function NewOrderScan() {
  useAppearance();
  const params = useLocalSearchParams<{customerId?:string;customerName?:string;customerPhone?:string;customerAddress?:string}>();
  const request = useRequest();
  const [receipt,setReceipt] = useState<Photo[]>([]);
  const [sheet,setSheet] = useState<Photo[]>([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  const add = async (kind:"receipt"|"sheet", camera:boolean) => {
    setError("");
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { setError("Allow camera access in Android settings."); return; }
    if (!camera && !(await ImagePicker.requestMediaLibraryPermissionsAsync()).granted) { setError("Allow photo library access to select bill images."); return; }
    const options = { base64:true, quality:0.6, allowsEditing:true } as const;
    const picked = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync({...options,allowsMultipleSelection:true,selectionLimit:4});
    if (picked.canceled) return;
    const next = picked.assets.filter(a=>a.base64).map(a=>({uri:a.uri,base64:a.base64!}));
    if (kind === "receipt") setReceipt(old=>[...old,...next].slice(0,4)); else setSheet(old=>[...old,...next].slice(0,4));
  };

  const process = async () => {
    setBusy(true); setError("");
    try {
      const result = await request<ScanResult>("/scans/process","POST",{
        receipt_images:receipt.map(p=>p.base64), sheet_images:sheet.map(p=>p.base64),
      });
      router.replace({pathname:"/orders/manual",params:{
        ...(params.customerId?{customerId:params.customerId,customerName:params.customerName??"",customerPhone:params.customerPhone??"",customerAddress:params.customerAddress??""}:{}),
        scanData:JSON.stringify(result.extracted),
      }});
    } catch(e) { setError(e instanceof Error?e.message:String(e)); } finally { setBusy(false); }
  };

  const section = (title:string,photos:Photo[],kind:"receipt"|"sheet") => <View style={{backgroundColor:palette.surface,borderRadius:16,padding:14,gap:10,borderWidth:1,borderColor:palette.border}}>
    <Text variant="titleMedium" style={{color:palette.text,fontWeight:"700"}}>{title}</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{photos.map((p,i)=><Image key={`${p.uri}-${i}`} source={{uri:p.uri}} style={{width:72,height:82,borderRadius:9}}/> )}</View>
    <View style={{flexDirection:"row",gap:8}}>
      <Button mode="outlined" icon="camera" onPress={()=>add(kind,true)} disabled={busy||photos.length>=4}>Camera</Button>
      <Button mode="outlined" icon="image" onPress={()=>add(kind,false)} disabled={busy||photos.length>=4}>Gallery</Button>
      {photos.length>0?<Button onPress={()=>kind==="receipt"?setReceipt([]):setSheet([])}>Clear</Button>:null}
    </View>
  </View>;

  return <ScrollView style={{flex:1,backgroundColor:palette.background}} contentContainerStyle={{padding:16,gap:14}} keyboardShouldPersistTaps="handled">
    <Text variant="bodyMedium" style={{color:palette.muted}}>Add the handwritten bill and measurement sheet. After scanning, the extracted details will open in the same New Order form used for manual entry.</Text>
    {section("Billing receipt",receipt,"receipt")}
    {section("Measurement sheet",sheet,"sheet")}
    {error?<HelperText type="error">{error}</HelperText>:null}
    <Button mode="contained" icon="text-box-search-outline" loading={busy} disabled={busy||receipt.length+sheet.length===0} onPress={process}>Scan and continue</Button>
    <Button mode="outlined" icon="keyboard-outline" disabled={busy} onPress={()=>router.replace({pathname:"/orders/manual",params:{...(params.customerId?{customerId:params.customerId,customerName:params.customerName??"",customerPhone:params.customerPhone??"",customerAddress:params.customerAddress??""}:{})}})}>Enter manually instead</Button>
  </ScrollView>;
}
