import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Image, ScrollView, View, Pressable } from "react-native";
import { Button, HelperText, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Draft = {id:string; status?:string; product_name:string; caption:string; hashtags:string[]; image_urls:string[]; published_at?:string};

export default function StudioHistory() {
  useAppearance();
  const insets=useSafeAreaInsets();
  const request=useRequest();
  const [items,setItems]=useState<Draft[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const load=useCallback(async()=>{
    setLoading(true); setError("");
    try {
      const result=await request<{items:Draft[]}>("/studio/drafts");
      setItems(result.items.filter(x=>x.status==="PUBLISHED").sort((a,b)=>new Date(b.published_at||0).getTime()-new Date(a.published_at||0).getTime()));
    } catch(e) {setError(e instanceof Error?e.message:String(e));}
    finally {setLoading(false);}
  },[request]);
  useFocusEffect(useCallback(()=>{load();},[load]));
  return <ScrollView style={{flex:1,backgroundColor:palette.background}} contentContainerStyle={{padding:18,paddingTop:insets.top+12,paddingBottom:45,gap:14}}>
    <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
      <Pressable onPress={()=>router.back()}><MaterialCommunityIcons name="arrow-left" size={25} color={palette.text}/></Pressable>
      <View style={{flex:1}}><Text style={{fontSize:23,fontWeight:"900",color:palette.text}}>Post History</Text><Text style={{fontSize:12,color:palette.muted}}>Previously published Instagram posts</Text></View>
      <Button compact textColor={palette.brown} loading={loading} onPress={load}>Refresh</Button>
    </View>
    {error?<HelperText type="error">{error}</HelperText>:null}
    {!loading && !items.length ? <Card style={{padding:25,alignItems:"center",gap:8}}>
      <MaterialCommunityIcons name="history" size={38} color={palette.brown}/>
      <Text style={{fontWeight:"900",color:palette.text}}>No published posts yet</Text>
      <Text style={{color:palette.muted}}>Published posts will appear here.</Text>
    </Card>:null}
    {items.map(item=><Card key={item.id} style={{gap:10}}>
      <Text style={{fontSize:16,fontWeight:"900",color:palette.text}}>{item.product_name||"Instagram post"}</Text>
      {item.image_urls?.length?<ScrollView horizontal showsHorizontalScrollIndicator={false}>{item.image_urls.map((url,i)=><Image key={`${url}-${i}`} source={{uri:url}} style={{width:155,height:175,borderRadius:12,marginRight:8}}/>)}</ScrollView>:null}
      <Text style={{color:palette.text,lineHeight:20}}>{item.caption}</Text>
      <Text style={{color:palette.secondary,fontSize:12}}>{(item.hashtags||[]).map(t=>`#${t}`).join(" ")}</Text>
      <Text style={{fontSize:12,color:palette.muted}}>Published: {item.published_at?new Date(item.published_at).toLocaleString():"Date unavailable"}</Text>
    </Card>)}
  </ScrollView>;
}
