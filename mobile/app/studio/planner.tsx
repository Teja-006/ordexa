import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Image, ScrollView, View, Pressable, Platform } from "react-native";
import { Button, HelperText, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../src/auth";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Draft = {
  id: string;
  product_name: string;
  caption: string;
  hashtags: string[];
  image_urls: string[];
  status: string;
  scheduled_at?: string | null;
  published_at?: string | null;
  is_mine?: boolean;
  last_publish_error?: string | null;
};

export default function StudioPlanner() {
  useAppearance();
  const insets = useSafeAreaInsets();
  const request = useRequest();
  const { role } = useAuth();
  const isOwner = role === "owner";
  const [items, setItems] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [pickerId, setPickerId] = useState("");
  const [pickerMode, setPickerMode] = useState<"date" | "time">("date");
  const [pickedDate, setPickedDate] = useState(new Date(Date.now() + 3600000));

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await request<{ items: Draft[] }>("/studio/drafts");
      setItems(result.items.filter((x) => ["APPROVED", "SCHEDULED"].includes(x.status)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [request]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const canManage = (item: Draft) => isOwner || item.is_mine === true;

  const publish = async (item: Draft) => {
    setBusy(item.id); setError(""); setInfo("");
    try {
      const result = await request<{status: string}>(`/studio/drafts/${item.id}/publish`, "POST");
      if (result.status !== "PUBLISHED") throw new Error("Instagram did not confirm publishing.");
      setInfo("Post published successfully.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(""); }
  };

  const saveSchedule = async () => {
    if (!pickerId) return;
    if (pickedDate.getTime() <= Date.now()) {
      setError("Choose a future date and time.");
      return;
    }
    setBusy(pickerId); setError(""); setInfo("");
    try {
      await request(`/studio/drafts/${pickerId}/schedule`, "POST", { scheduled_at: pickedDate.toISOString() });
      setPickerId("");
      setInfo("Post schedule saved.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(""); }
  };

  const cancel = async (item: Draft) => {
    setBusy(item.id); setError(""); setInfo("");
    try {
      await request(`/studio/drafts/${item.id}/cancel-schedule`, "POST");
      setInfo("Schedule cancelled. The post is back in Approved Posts.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(""); }
  };

  const openPicker = (item: Draft) => {
    setPickerId(item.id);
    setPickedDate(item.scheduled_at ? new Date(item.scheduled_at) : new Date(Date.now() + 3600000));
    setPickerMode("date");
  };

  const renderPost = (item: Draft, scheduled: boolean) => (
    <Card key={item.id} style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={{ color: palette.text, fontWeight: "900", fontSize: 16, flex: 1 }}>{item.product_name || "Instagram post"}</Text>
        <Text style={{ color: scheduled ? palette.secondary : palette.brown, fontSize: 11, fontWeight: "900" }}>{scheduled ? "SCHEDULED" : "APPROVED"}</Text>
      </View>
      {item.image_urls?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {item.image_urls.map((url, i) => <Image key={`${url}-${i}`} source={{uri:url}} style={{width:150,height:170,borderRadius:12,marginRight:8}} />)}
        </ScrollView>
      ) : null}
      <Text style={{ color: palette.text, lineHeight: 20 }}>{item.caption}</Text>
      <Text style={{ color: palette.secondary, fontSize: 12 }}>{(item.hashtags || []).map(t => `#${t}`).join(" ")}</Text>
      {scheduled && item.scheduled_at ? <Text style={{color:palette.brown,fontWeight:"800"}}>Scheduled: {new Date(item.scheduled_at).toLocaleString()}</Text> : null}
      {item.last_publish_error ? <HelperText type="error">{item.last_publish_error}</HelperText> : null}
      {canManage(item) ? (
        scheduled ? (
          <View style={{flexDirection:"row",gap:8}}>
            <Button mode="outlined" textColor={palette.brown} style={{flex:1}} disabled={!!busy} loading={busy===item.id} onPress={()=>openPicker(item)}>Reschedule</Button>
            <Button mode="outlined" textColor={palette.warning} style={{flex:1}} disabled={!!busy} onPress={()=>cancel(item)}>Cancel</Button>
          </View>
        ) : (
          <View style={{flexDirection:"row",gap:8}}>
            <Button mode="contained" buttonColor={palette.brown} style={{flex:1}} disabled={!!busy || !item.image_urls?.length} loading={busy===item.id} onPress={()=>publish(item)}>Publish now</Button>
            <Button mode="outlined" textColor={palette.brown} style={{flex:1}} disabled={!!busy} onPress={()=>openPicker(item)}>Schedule</Button>
          </View>
        )
      ) : <Text style={{color:palette.muted,fontSize:12}}>Only the owner or original drafter can manage this post.</Text>}
    </Card>
  );

  const approved = items.filter(x => x.status === "APPROVED");
  const scheduled = items.filter(x => x.status === "SCHEDULED");

  return (
    <ScrollView style={{flex:1,backgroundColor:palette.background}} contentContainerStyle={{padding:18,paddingTop:insets.top+12,paddingBottom:45,gap:14}}>
      <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
        <Pressable onPress={()=>router.back()}><MaterialCommunityIcons name="arrow-left" size={25} color={palette.text}/></Pressable>
        <View style={{flex:1}}>
          <Text style={{fontSize:23,fontWeight:"900",color:palette.text}}>Content Planner</Text>
          <Text style={{fontSize:12,color:palette.muted}}>Approved posts and publishing schedule</Text>
        </View>
        <Button compact textColor={palette.brown} onPress={load} loading={loading}>Refresh</Button>
      </View>
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {info ? <HelperText type="info">{info}</HelperText> : null}

      <Text style={{fontSize:17,fontWeight:"900",color:palette.text}}>Approved posts · {approved.length}</Text>
      {!loading && approved.length===0 ? <Card style={{padding:20,alignItems:"center"}}><Text style={{color:palette.muted}}>No approved posts waiting to be published.</Text></Card> : null}
      {approved.map(x=>renderPost(x,false))}

      <View style={{height:1,backgroundColor:palette.border,marginVertical:5}}/>
      <Text style={{fontSize:17,fontWeight:"900",color:palette.text}}>Scheduled posts · {scheduled.length}</Text>
      {!loading && scheduled.length===0 ? <Card style={{padding:20,alignItems:"center"}}><Text style={{color:palette.muted}}>No posts scheduled yet.</Text></Card> : null}
      {scheduled.map(x=>renderPost(x,true))}

      {!!pickerId ? <Card style={{gap:10}}>
        <Text style={{fontWeight:"900",fontSize:16,color:palette.text}}>{items.find(x=>x.id===pickerId)?.status==="SCHEDULED" ? "Change schedule" : "Schedule post"}</Text>
        <Text style={{color:palette.muted}}>Choose the date, then the time. Your device timezone will be converted to UTC automatically.</Text>
        <Button mode="outlined" textColor={palette.brown} onPress={()=>setPickerMode("date")}>Date: {pickedDate.toLocaleDateString()}</Button>
        <Button mode="outlined" textColor={palette.brown} onPress={()=>setPickerMode("time")}>Time: {pickedDate.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</Button>
        <DateTimePicker value={pickedDate} mode={pickerMode} minimumDate={new Date()} display={Platform.OS==="ios"?"spinner":"default"} onChange={(_, date)=>{ if(date) setPickedDate(date); if(Platform.OS==="android" && date && pickerMode==="date") setPickerMode("time"); }} />
        <View style={{flexDirection:"row",gap:8}}>
          <Button mode="outlined" textColor={palette.muted} style={{flex:1}} onPress={()=>setPickerId("")}>Close</Button>
          <Button mode="contained" buttonColor={palette.brown} style={{flex:1}} loading={busy===pickerId} disabled={!!busy} onPress={saveSchedule}>Save schedule</Button>
        </View>
      </Card> : null}
    </ScrollView>
  );
}
