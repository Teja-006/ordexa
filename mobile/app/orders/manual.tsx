import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Image, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { Image as ExpoImage } from "expo-image";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useRequest } from "../../src/request";
import { uploadOrderImages } from "../../src/order-media";
import { palette } from "../../src/theme";

const PURPLE = "#6036B0";
const LIGHT_PURPLE = "#EEE8FF";
const BORDER = "#DDD8EA";
const DEFAULT_MEASUREMENTS = ["Bust", "Waist", "Hip", "Shoulder", "Sleeve", "Length"];
const STAGE_COLORS = ["#EAE4FF", "#EAE4FF", "#FBE4EF", "#DDEBFF", "#FFF0DA", "#E5F2E2"];
const paise = (v: string) => Math.round(Number(v || 0) * 100);
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const dateLabel = (d: Date) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const sameDay = (a: Date | null, b: Date) => !!a && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const monthLabel = (d: Date) => d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const dateHeading = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
const atMidnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
type Garment = { name: string; quantity: string; rate: string; amount: string; measurements: Record<string,string>; instructions: string; maggam: boolean };
const newGarment = (): Garment => ({ name: "", quantity: "1", rate: "", amount: "", measurements: Object.fromEntries(DEFAULT_MEASUREMENTS.map(x => [x, ""])), instructions: "", maggam: false });

function Section({ icon, title, right, children }: { icon: string; title: string; right?: ReactNode; children: ReactNode }) {
  return <View style={{ backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: "#EEEAF4", padding: 14, gap: 12 }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><MaterialCommunityIcons name={icon as any} size={21} color={PURPLE} /><Text style={{ color: "#171421", fontWeight: "900", fontSize: 15 }}>{title}</Text></View>{right}
    </View>{children}
  </View>;
}

type ScanPrefill = {
  bill_number?: string;
  customer_name?: string;
  phone?: string;
  address?: string;
  advance?: number | null;
  payment_mode?: string;

  items?: {
    garment_type?: string;
    quantity?: number | null;
    description?: string;
    rate?: number | null;
    amount?: number | null;
    measurements?: {
      label: string;
      value: string;
    }[];
    instructions?: string;
  }[];

  unassigned_measurements?: {
    label: string;
    value: string;
  }[];

  uncertain_fields?: string[];
  conflicts?: string[];
};

function readScanData(raw?: string | string[]): ScanPrefill | null {
  try {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return value ? (JSON.parse(value) as ScanPrefill) : null;
  } catch {
    return null;
  }
}

export default function ManualOrder() {
  const { customerId, customerName: initialCustomerName, customerPhone: initialCustomerPhone, customerAddress: initialCustomerAddress, scanData } = useLocalSearchParams<{ customerId?: string; customerName?: string; customerPhone?: string; customerAddress?: string; scanData?: string }>();
  const scanned = readScanData(scanData);
  const request = useRequest();
  const insets = useSafeAreaInsets();
  const [customerName, setCustomerName] = useState(initialCustomerName ?? scanned?.customer_name ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialCustomerPhone ?? scanned?.phone ?? "");
  const [address, setAddress] = useState(initialCustomerAddress ?? scanned?.address ?? "");
  const [billNumber, setBillNumber] = useState(scanned?.bill_number ?? "");
const [garments, setGarments] = useState<Garment[]>(
  scanned?.items?.length
    ? scanned.items.map(item => ({
        name: item.garment_type || item.description || "",
        quantity: String(item.quantity ?? 1),
        rate: item.rate == null ? "" : String(item.rate),
        amount: item.amount == null ? "" : String(item.amount),

        measurements: Object.fromEntries(
          (item.measurements ?? []).map(m => [
            m.label,
            m.value,
          ])
        ),

        instructions: item.instructions ?? "",
        maggam: false,
      }))
    : [newGarment()]
);
  const [unassignedMeasurements, setUnassignedMeasurements] = useState<
    { label: string; value: string }[]
  >(scanned?.unassigned_measurements ?? []);
  const [deliveryDate, setDeliveryDate] = useState<Date | null>(null);
  const [showDate, setShowDate] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(atMidnight(deliveryDate ?? new Date()));
  const [draftDate, setDraftDate] = useState<Date | null>(deliveryDate);
  const [method, setMethod] = useState(scanned?.payment_mode === "ONLINE" ? "UPI" : (scanned?.payment_mode ?? "CASH"));
  const [advance, setAdvance] = useState(scanned?.advance == null ? "" : String(scanned.advance));
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [fabricImages, setFabricImages] = useState<string[]>([]);
  const [stages, setStages] = useState(["Order Placed", "Cutting", "Maggam", "Stitching", "Ready for Delivery", "Delivered"]);
  const [newStage, setNewStage] = useState("");
  const [measurementsOpen, setMeasurementsOpen] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [successVisible, setSuccessVisible] = useState(false);
  const [error, setError] = useState("");
  const [key] = useState(newKey);
  useEffect(() => { request<{ stages: string[] }>("/orders/workflow-stages").then(r => { if (r.stages?.length) setStages(r.stages); }).catch(() => {}); }, [request]);

  const input = (label: string, value: string, onChangeText: (v: string) => void, numeric = false) => <TextInput mode="outlined" dense label={label} value={value} onChangeText={onChangeText} keyboardType={numeric ? "decimal-pad" : "default"} outlineColor={BORDER} activeOutlineColor={PURPLE} style={{ backgroundColor: "#FFFFFF" }} />;
  const updateGarment = (index: number, patch: Partial<Garment>) => setGarments(old => old.map((g,i) => i === index ? { ...g, ...patch } : g));
  const openCalendar = () => { const base = atMidnight(deliveryDate ?? new Date()); setDraftDate(deliveryDate); setCalendarMonth(base); setShowDate(true); };
  const changeMonth = (delta: number) => setCalendarMonth(old => new Date(old.getFullYear(), old.getMonth() + delta, 1));
  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const monthDays = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarCells = [...Array(monthStart.getDay()).fill(null), ...Array.from({length: monthDays}, (_,i)=>i+1)];
  while (calendarCells.length % 7) calendarCells.push(null);
  const today = atMidnight(new Date());
  const chooseImages = async (kind: "reference" | "fabric", source: "camera" | "gallery") => {
    const permission = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error(source === "camera" ? "Allow camera access to take order photos." : "Allow photo library access to select order images.");
    const options = { mediaTypes: ["images"] as any, quality: 0.85 };
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: kind === "fabric", selectionLimit: kind === "fabric" ? 20 : 1 });
    if (result.canceled) return;
    const uris = result.assets.map(a => a.uri);
    if (kind === "reference") setReferenceImage(uris[0] ?? null);
    else setFabricImages(old => [...old, ...uris].filter((u,i,all) => all.indexOf(u) === i).slice(0,20));
  };
  const imageActions = (kind: "reference" | "fabric") => <View style={{ flexDirection: "row", gap: 8 }}>
    <Button compact mode="outlined" icon="camera" textColor={PURPLE} onPress={() => chooseImages(kind,"camera").catch(e => setError(e.message))}>Camera</Button>
    <Button compact mode="outlined" icon="image" textColor={PURPLE} onPress={() => chooseImages(kind,"gallery").catch(e => setError(e.message))}>Gallery</Button>
  </View>;
  const moveStage = (i: number, delta: number) => setStages(old => { const t=i+delta; if(t<1 || t>=old.length-1) return old; const n=[...old]; [n[i],n[t]]=[n[t],n[i]]; return n; });
  const addStage = () => { const v=newStage.trim(); if(!v || stages.some(s=>s.toLowerCase()===v.toLowerCase())) return; setStages(old=>[...old.slice(0,-1),v,"Delivered"]); setNewStage(""); };
  const totalPaise = garments.reduce((sum,g) => sum + (paise(g.rate) ? paise(g.rate)*Math.max(1,Number(g.quantity)||1) : paise(g.amount)),0);
  const save = async () => {
    setError("");
    if (!customerId && !customerName.trim()) return setError("Enter the customer name.");
    if (!deliveryDate) return setError("Select a delivery date.");
    if (!garments.length || garments.some(g => !g.name.trim() || !(Number(g.quantity)>0) || !(paise(g.rate)>0 || paise(g.amount)>0))) return setError("Each garment needs particulars, quantity and a rate or amount.");
    setBusy(true);
    try {
      const ref = referenceImage ? await uploadOrderImages(request,[referenceImage]) : [];
      const fabrics = await uploadOrderImages(request,fabricImages);
      const res = await request<{id:string}>("/orders","POST",{
        ...(customerId ? {customer_id:customerId} : {new_customer:{name:customerName.trim(),phone:customerPhone,address,location:"",notes:""}}),
        bill_number: billNumber.trim(), expected_delivery_date: deliveryDate.toISOString().slice(0,10), delivery_method: "PICKUP",
        notes: "", discount_paise:0, gst_percent:0,
        reference_image_url:ref[0]?.secure_url??"", reference_image_public_id:ref[0]?.public_id??"",
        fabric_image_urls:fabrics.map(x=>x.secure_url), fabric_image_public_ids:fabrics.map(x=>x.public_id),
        measurements:Object.fromEntries(Object.entries(garments[0]?.measurements??{}).filter(([,v])=>v.trim())), workflow_stages:stages,
        items:garments.map(g=>({name:g.name.trim(),quantity:Number(g.quantity),rate_paise:paise(g.rate)||Math.round(paise(g.amount)/Number(g.quantity)),category:"",fabric:"",colour:"",size:"",measurements:Object.entries(g.measurements).filter(([,v])=>v.trim()).map(([k,v])=>`${k}: ${v}`).join("\n"),instructions:g.instructions,extra_paise:0,maggam:g.maggam})),
        advance:paise(advance)>0?{amount_paise:paise(advance),method,idempotency_key:key}:null,
      });
      // Show the new-order animation only after the backend confirms creation.
      setSuccessVisible(true);
      await new Promise(resolve => setTimeout(resolve, 2500));
      router.replace({pathname:"/orders/[id]",params:{id:res.id}});
    } catch(e) { setError(e instanceof Error?e.message:String(e)); setBusy(false); }
  };

  return <View style={{flex:1,backgroundColor:"#F8F7FC"}}>
    <View style={{paddingTop:insets.top + 8,paddingHorizontal:18,paddingBottom:12,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
      <Pressable onPress={()=>router.back()} hitSlop={12}><MaterialCommunityIcons name="arrow-left" size={25} color="#201B2B"/></Pressable>
      <Text style={{color:"#171421",fontSize:19,fontWeight:"900"}}>New Order</Text><View style={{width:25}}/>
    </View>
    <ScrollView contentContainerStyle={{paddingHorizontal:14,paddingBottom:34,gap:10}} keyboardShouldPersistTaps="handled">
      <Section icon="account-outline" title="Customer Details">
        {customerId ? <View style={{gap:3}}><Text style={{color:"#171421",fontWeight:"800"}}>{customerName||"Selected customer"}</Text><Text style={{color:palette.muted}}>{customerPhone}</Text></View> : <>{input("Customer Name *",customerName,setCustomerName)}{input("Phone Number",customerPhone,setCustomerPhone)}</>}
        {!customerId ? input("Address",address,setAddress) : null}
        <Pressable onPress={openCalendar} style={{borderWidth:1,borderColor:BORDER,borderRadius:9,minHeight:48,paddingHorizontal:12,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><View style={{flexDirection:"row",alignItems:"center",gap:10}}><MaterialCommunityIcons name="calendar-month-outline" size={21} color="#51486B"/><View><Text style={{color:"#777184",fontSize:10}}>Delivery Date *</Text><Text style={{color:deliveryDate?"#201B2B":"#777184",fontSize:14}}>{deliveryDate?dateLabel(deliveryDate):"Select delivery date"}</Text></View></View><MaterialCommunityIcons name="calendar" size={20} color="#51486B"/></Pressable>
        <Modal visible={showDate} transparent animationType="fade" statusBarTranslucent onRequestClose={()=>setShowDate(false)}>
          <View style={{flex:1,backgroundColor:"rgba(20,17,29,0.68)",justifyContent:"center",paddingHorizontal:20,paddingVertical:28}}>
            <View style={{backgroundColor:"#FFFFFF",borderRadius:26,padding:18,gap:15,elevation:12}}>
              <View style={{alignItems:"center",paddingTop:0}}><View style={{width:48,height:5,borderRadius:5,backgroundColor:"#C9C3D2"}}/></View>
              <Text style={{fontSize:21,fontWeight:"900",color:"#201B2B"}}>Select Date</Text>
              <View style={{backgroundColor:LIGHT_PURPLE,borderRadius:15,padding:14,flexDirection:"row",alignItems:"center",gap:12,borderWidth:1,borderColor:"#E5DDF8"}}>
                <MaterialCommunityIcons name="calendar-month" size={25} color={PURPLE}/>
                <Text style={{fontSize:19,fontWeight:"800",color:"#201B2B",flex:1}}>{draftDate ? dateHeading(draftDate) : "No date selected"}</Text>
              </View>
              <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
                <Pressable onPress={()=>changeMonth(-1)} hitSlop={10} style={{width:42,height:42,borderRadius:13,borderWidth:1,borderColor:"#E7E1EF",alignItems:"center",justifyContent:"center"}}><MaterialCommunityIcons name="chevron-left" size={25} color={PURPLE}/></Pressable>
                <Text style={{fontSize:17,fontWeight:"800",color:"#201B2B"}}>{monthLabel(calendarMonth)}</Text>
                <Pressable onPress={()=>changeMonth(1)} hitSlop={10} style={{width:42,height:42,borderRadius:13,borderWidth:1,borderColor:"#E7E1EF",alignItems:"center",justifyContent:"center"}}><MaterialCommunityIcons name="chevron-right" size={25} color={PURPLE}/></Pressable>
              </View>
              <View style={{flexDirection:"row",justifyContent:"space-around"}}>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d,i)=><Text key={d} style={{width:"13.5%",textAlign:"center",fontSize:12,fontWeight:"800",color:i===0?"#D14343":i===6?PURPLE:"#777184"}}>{d}</Text>)}</View>
              <View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"flex-start"}}>{calendarCells.map((day,index)=>{
                if(day===null) return <View key={`empty-${index}`} style={{width:"14.2857%",height:48}}/>;
                const date = new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),day);
                const disabled = date < today;
                const selected = sameDay(draftDate,date);
                return <Pressable key={day} disabled={disabled} onPress={()=>setDraftDate(date)} style={{width:"14.2857%",height:48,alignItems:"center",justifyContent:"center"}}>
                  <View style={{width:40,height:40,borderRadius:13,alignItems:"center",justifyContent:"center",backgroundColor:selected?PURPLE:"transparent",borderWidth:!selected&&sameDay(today,date)?1:0,borderColor:LIGHT_PURPLE}}>
                    <Text style={{fontSize:15,fontWeight:selected?"900":"500",color:selected?"#FFFFFF":disabled?"#C8C4CE":index%7===0?"#D14343":index%7===6?PURPLE:"#201B2B"}}>{day}</Text>
                  </View>
                </Pressable>;
              })}</View>
              <View style={{flexDirection:"row",gap:8}}>
                {[{label:"Today",date:today},{label:"Tomorrow",date:new Date(today.getFullYear(),today.getMonth(),today.getDate()+1)}].map(item=><Pressable key={item.label} onPress={()=>{setDraftDate(item.date);setCalendarMonth(atMidnight(item.date));}} style={{flex:1,borderRadius:24,borderWidth:1,borderColor:"#E7E1EF",paddingVertical:11,alignItems:"center"}}><Text style={{color:PURPLE,fontWeight:"800"}}>{item.label}</Text></Pressable>)}
                <Pressable onPress={()=>setDraftDate(null)} style={{flex:1,borderRadius:24,borderWidth:1,borderColor:"#E7E1EF",paddingVertical:11,alignItems:"center"}}><Text style={{color:PURPLE,fontWeight:"800"}}>Clear</Text></Pressable>
              </View>
              <View style={{flexDirection:"row",gap:10,marginTop:2}}>
                <Pressable onPress={()=>setShowDate(false)} style={{flex:1,borderRadius:14,backgroundColor:LIGHT_PURPLE,paddingVertical:14,alignItems:"center"}}><Text style={{color:PURPLE,fontWeight:"900",fontSize:15}}>Cancel</Text></Pressable>
                <Pressable onPress={()=>{setDeliveryDate(draftDate);setShowDate(false);}} style={{flex:1,borderRadius:14,backgroundColor:PURPLE,paddingVertical:14,alignItems:"center"}}><Text style={{color:"#FFFFFF",fontWeight:"900",fontSize:15}}>OK</Text></Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </Section>
      <Section icon="receipt-text-outline" title="Bill Details">{input("Bill number",billNumber,setBillNumber)}</Section>
      <Section icon="tshirt-crew-outline" title="Garments" right={<Text style={{color:PURPLE,fontWeight:"800"}}>{garments.length} items</Text>}>
        {garments.map((g,i)=><View key={i} style={{backgroundColor:"#FFFEFF",borderWidth:1,borderColor:"#EEEAF4",borderRadius:14,padding:11,gap:9}}>
          <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={{color:"#171421",fontWeight:"900"}}>Garment {i+1}</Text>{garments.length>1?<Pressable onPress={()=>setGarments(old=>old.filter((_,n)=>n!==i))}><MaterialCommunityIcons name="delete-outline" size={20} color="#B42318"/></Pressable>:null}</View>
          {input("Particulars *",g.name,v=>updateGarment(i,{name:v}))}
          <View style={{flexDirection:"row",gap:7}}><View style={{flex:1}}>{input("Qty",g.quantity,v=>updateGarment(i,{quantity:v}),true)}</View><View style={{flex:1}}>{input("Rate ₹",g.rate,v=>updateGarment(i,{rate:v}),true)}</View><View style={{flex:1}}>{input("Amount ₹",g.amount,v=>updateGarment(i,{amount:v}),true)}</View></View>
          <Pressable onPress={()=>setMeasurementsOpen(old=>({...old,[i]:!old[i]}))} style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingVertical:5}}><Text style={{color:"#211B2C",fontWeight:"700"}}>Measurements</Text><MaterialCommunityIcons name={measurementsOpen[i]?"chevron-up":"chevron-down"} size={22} color={PURPLE}/></Pressable>
          {measurementsOpen[i]?<View style={{flexDirection:"row",flexWrap:"wrap",gap:7}}>{Object.entries(g.measurements).map(([label,value])=><View key={label} style={{width:"31.5%"}}><TextInput mode="outlined" dense label={label} value={value} onChangeText={v=>updateGarment(i,{measurements:{...g.measurements,[label]:v}})} keyboardType="decimal-pad" outlineColor={BORDER} activeOutlineColor={PURPLE} right={<TextInput.Affix text="in"/>} style={{backgroundColor:"white"}}/></View>)}</View>:null}
          <Button compact textColor={PURPLE} onPress={()=>updateGarment(i,{measurements:{...g.measurements,[`Custom ${Object.keys(g.measurements).length-DEFAULT_MEASUREMENTS.length+1}`]:""}})}>＋ Add measurement</Button>
          <TextInput mode="outlined" dense label="Special instructions" value={g.instructions} onChangeText={v=>updateGarment(i,{instructions:v})} outlineColor={BORDER} activeOutlineColor={PURPLE} style={{backgroundColor:"white"}}/>
        </View>)}
        {unassignedMeasurements.length > 0 ? (
          <View style={{ backgroundColor: "#FFF7E8", borderRadius: 12, padding: 12, gap: 10, borderWidth: 1, borderColor: "#F1D6A5" }}>
            <Text style={{ fontWeight: "900", color: "#805515" }}>Measurements to review</Text>
            <Text style={{ color: "#805515", fontSize: 12 }}>
              These values could not be confidently matched to a garment. Assign each one below.
            </Text>
            {unassignedMeasurements.map((measurement, index) => (
              <View key={`${measurement.label}-${index}`} style={{ gap: 7 }}>
                <Text style={{ color: "#302719", fontWeight: "700" }}>
                  {measurement.label}: {measurement.value || "Unreadable"}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {garments.map((garment, garmentIndex) => (
                    <Button
                      key={garmentIndex}
                      compact
                      mode="outlined"
                      textColor={PURPLE}
                      onPress={() => {
                        updateGarment(garmentIndex, {
                          measurements: {
                            ...garment.measurements,
                            [measurement.label]: measurement.value,
                          },
                        });
                        setUnassignedMeasurements(old => old.filter((_, i) => i !== index));
                        setMeasurementsOpen(old => ({ ...old, [garmentIndex]: true }));
                      }}
                    >
                      Garment {garmentIndex + 1}
                    </Button>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {scanned?.uncertain_fields?.length ? (
          <View style={{ backgroundColor: "#FFF7E8", borderRadius: 12, padding: 12, gap: 5 }}>
            <Text style={{ color: "#805515", fontWeight: "900" }}>Please verify unclear scan fields</Text>
            {scanned.uncertain_fields.map((field, index) => (
              <Text key={`${field}-${index}`} style={{ color: "#805515", fontSize: 12 }}>{field}</Text>
            ))}
          </View>
        ) : null}
        {scanned?.conflicts?.length ? (
          <View style={{ backgroundColor: "#FFF0F0", borderRadius: 12, padding: 12, gap: 5 }}>
            <Text style={{ color: "#9B2525", fontWeight: "900" }}>Scan differences found</Text>
            {scanned.conflicts.map((conflict, index) => (
              <Text key={`${conflict}-${index}`} style={{ color: "#9B2525", fontSize: 12 }}>{conflict}</Text>
            ))}
          </View>
        ) : null}
        <Button mode="outlined" icon="plus" textColor={PURPLE} onPress={()=>{setGarments(old=>[...old,newGarment()]);setMeasurementsOpen(old=>({...old,[garments.length]:true}));}}>Add garment</Button>
      </Section>
      <Section icon="image-multiple-outline" title="Reference & Fabric Images" right={<Text style={{color:PURPLE,backgroundColor:LIGHT_PURPLE,borderRadius:12,overflow:"hidden",paddingHorizontal:9,paddingVertical:4,fontSize:11,fontWeight:"800"}}>{fabricImages.length+(referenceImage?1:0)} images</Text>}>
        <Text style={{color:"#777184",fontSize:11,fontWeight:"700"}}>Dress reference (used as order thumbnail)</Text>{imageActions("reference")}
        {referenceImage?<View style={{alignSelf:"flex-start"}}><Image source={{uri:referenceImage}} style={{width:86,height:96,borderRadius:10}}/><Pressable onPress={()=>setReferenceImage(null)} style={{position:"absolute",right:-5,top:-5,backgroundColor:"white",borderRadius:12}}><MaterialCommunityIcons name="close-circle" size={21} color="#292333"/></Pressable></View>:null}
        <Text style={{color:"#777184",fontSize:11,fontWeight:"700"}}>Fabric images</Text>{imageActions("fabric")}
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{fabricImages.map((uri,i)=><View key={`${uri}-${i}`}><Image source={{uri}} style={{width:76,height:82,borderRadius:9}}/><Pressable onPress={()=>setFabricImages(old=>old.filter((_,n)=>n!==i))} style={{position:"absolute",right:-5,top:-5,backgroundColor:"white",borderRadius:12}}><MaterialCommunityIcons name="close-circle" size={21} color="#292333"/></Pressable></View>)}</View>
      </Section>
      <Section icon="layers-outline" title="Order Stages"><Text style={{color:"#777184",fontSize:11}}>Added stages become available for future orders automatically.</Text>{stages.map((stage,i)=><View key={`${stage}-${i}`} style={{flexDirection:"row",alignItems:"center",gap:7}}><MaterialCommunityIcons name="drag-vertical" size={19} color="#57516A"/><View style={{flex:1,backgroundColor:STAGE_COLORS[i%STAGE_COLORS.length],borderRadius:9,paddingHorizontal:12,paddingVertical:10}}><Text style={{color:"#211B2C",fontWeight:"800",fontSize:12}}>{stage}</Text></View><Pressable onPress={()=>moveStage(i,-1)} disabled={i<=1}><MaterialCommunityIcons name="chevron-up" size={22} color={i<=1?"#C8C3D0":"#51486B"}/></Pressable><Pressable onPress={()=>moveStage(i,1)} disabled={i>=stages.length-2}><MaterialCommunityIcons name="chevron-down" size={22} color={i>=stages.length-2?"#C8C3D0":"#51486B"}/></Pressable><Pressable onPress={()=>setStages(old=>old.filter((_,n)=>n!==i))} disabled={i===0||i===stages.length-1}><MaterialCommunityIcons name="delete-outline" size={20} color={i===0||i===stages.length-1?"#C8C3D0":"#5E5868"}/></Pressable></View>)}<View style={{flexDirection:"row",gap:8}}><View style={{flex:1}}>{input("Add a stage",newStage,setNewStage)}</View><Button mode="outlined" textColor={PURPLE} onPress={addStage} disabled={!newStage.trim()}>Add stage</Button></View></Section>
      <Section icon="cash-multiple" title="Payment"><Text style={{color:"#171421",fontWeight:"800"}}>Garment total ₹{(totalPaise/100).toLocaleString("en-IN")}</Text>{input("Advance paid ₹",advance,setAdvance,true)}<View style={{flexDirection:"row",gap:7}}>{["CASH","UPI","BANK","OTHER"].map(m=><Pressable key={m} onPress={()=>setMethod(m)} style={{flex:1,paddingVertical:9,borderRadius:9,borderWidth:1,borderColor:method===m?PURPLE:BORDER,backgroundColor:method===m?LIGHT_PURPLE:"white",alignItems:"center"}}><Text style={{color:method===m?PURPLE:"#5E5868",fontSize:10,fontWeight:"800"}}>{m}</Text></Pressable>)}</View></Section>
      {error?<HelperText type="error">{error}</HelperText>:null}
      <Button mode="contained" onPress={save} loading={busy} disabled={busy} buttonColor={PURPLE} contentStyle={{height:52}} labelStyle={{fontSize:15,fontWeight:"900"}}>Create Order</Button>
    </ScrollView>
    
<Modal
  visible={successVisible}
  animationType="none"
  presentationStyle="fullScreen"
  statusBarTranslucent
>
  <View
    style={{
      flex: 1,
      backgroundColor: "#4B2D98",
      justifyContent: "center",
      alignItems: "center",
    }}
  >
    <ExpoImage
      source={require("../../assets/new_order_v2.gif")}
      style={{
        width: "100%",
        maxWidth: 520,
        aspectRatio: 1,
      }}
      contentFit="contain"
      autoplay
      transition={0}
    />
  </View>
</Modal>

  </View>;
}
