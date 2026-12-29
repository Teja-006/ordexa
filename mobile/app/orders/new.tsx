import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { Button, Searchbar, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { useAppearance } from "../../src/appearance";

type Customer = {id:string;name:string;phone:string;address?:string};
type CustomerResult = {items:Customer[]};
export default function NewOrderEntry() {
  useAppearance();
  const insets=useSafeAreaInsets(); const request=useRequest();
  const [search,setSearch]=useState(""); const [customers,setCustomers]=useState<Customer[]>([]); const [showSearch,setShowSearch]=useState(false); const [loading,setLoading]=useState(false);
  useEffect(()=>{if(!showSearch)return;let active=true;setLoading(true);request<CustomerResult>(`/customers?q=${encodeURIComponent(search)}&page=1`).then(r=>{if(active)setCustomers(r.items??[])}).catch(()=>{if(active)setCustomers([])}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[search,showSearch,request]);
  const scan=(customer?:Customer)=>router.push({pathname:"/scan",params:customer?{customerId:customer.id,customerName:customer.name,customerPhone:customer.phone??"",customerAddress:customer.address??""}:{}});
  return <View style={{flex:1,backgroundColor:palette.background,paddingTop:insets.top+8}}>
    <View style={{paddingHorizontal:20,paddingBottom:18,flexDirection:"row",alignItems:"center",gap:18}}><Pressable onPress={()=>router.back()} hitSlop={10}><MaterialCommunityIcons name="arrow-left" size={25} color={palette.text}/></Pressable></View>
    <View style={{paddingHorizontal:20,gap:8}}>
      <Text variant="headlineSmall" style={{fontWeight:"800",color:palette.text}}>New order</Text>
      <Text style={{color:palette.muted,lineHeight:21}}>Choose the customer first. You can scan the handwritten bill and measurement sheet in the next step.</Text>
      <Pressable onPress={()=>scan()} style={{marginTop:12,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderRadius:22,padding:22,gap:10}}>
        <View style={{width:54,height:54,borderRadius:16,backgroundColor:palette.surfaceAlt,alignItems:"center",justifyContent:"center"}}><MaterialCommunityIcons name="account-plus-outline" size={27} color={palette.text}/></View>
        <Text variant="titleMedium" style={{fontWeight:"800",color:palette.text}}>Add new customer</Text>
        <Text style={{color:palette.muted}}>Scan the bill. Customer details and garment information will be read from the document.</Text>
        <View style={{flexDirection:"row",alignItems:"center",gap:8,marginTop:3}}><MaterialCommunityIcons name="scan-helper" size={20} color={palette.text}/><Text style={{fontWeight:"700",color:palette.text}}>Continue to scan</Text></View>
      </Pressable>
      <Pressable onPress={()=>setShowSearch(v=>!v)} style={{marginTop:4,backgroundColor:palette.surface,borderWidth:1,borderColor:palette.border,borderRadius:22,padding:22,gap:10}}>
        <View style={{width:54,height:54,borderRadius:16,backgroundColor:palette.surfaceAlt,alignItems:"center",justifyContent:"center"}}><MaterialCommunityIcons name="account-search-outline" size={27} color={palette.text}/></View>
        <Text variant="titleMedium" style={{fontWeight:"800",color:palette.text}}>Select existing customer</Text>
        <Text style={{color:palette.muted}}>Find a saved customer by name or mobile number, then scan their new bill.</Text>
        <View style={{flexDirection:"row",alignItems:"center",gap:8,marginTop:3}}><MaterialCommunityIcons name="magnify" size={20} color={palette.text}/><Text style={{fontWeight:"700",color:palette.text}}>Search customers</Text></View>
      </Pressable>
      {showSearch?<View style={{gap:8,marginTop:8}}><Searchbar placeholder="Search name or mobile number" value={search} onChangeText={setSearch}/><FlatList data={customers} keyExtractor={c=>c.id} scrollEnabled={false} ListEmptyComponent={<Text style={{padding:12,color:palette.muted}}>{loading?"Searching…":"No customers found."}</Text>} renderItem={({item})=><Pressable onPress={()=>scan(item)} style={{padding:13,borderBottomWidth:1,borderBottomColor:palette.border,flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><View><Text style={{fontWeight:"700",color:palette.text}}>{item.name}</Text><Text style={{color:palette.muted}}>{item.phone}</Text></View><MaterialCommunityIcons name="chevron-right" size={22} color={palette.muted}/></Pressable>}/></View>:null}
      <Text style={{color:palette.muted,fontSize:12,lineHeight:18,marginTop:18,paddingHorizontal:12}}>Scanning is the default. Manual entry remains available on the scan screen if a document cannot be read.</Text>
    </View>
  </View>;
}
