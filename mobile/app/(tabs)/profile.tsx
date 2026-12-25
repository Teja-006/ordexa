import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { useAuth } from "../../src/auth";
import { palette } from "../../src/theme";
export default function Profile(){
 const {displayName,username,role,signOut}=useAuth();
 return <ScrollView style={{flex:1,backgroundColor:palette.background}} contentContainerStyle={{padding:20,gap:14}}>
  <Text style={{fontSize:27,fontWeight:"900",color:palette.text}}>Profile</Text>
  <View style={{backgroundColor:palette.surface,borderRadius:18,padding:18,gap:5}}>
   <Text style={{fontSize:20,fontWeight:"800",color:palette.text}}>{displayName}</Text><Text style={{color:palette.muted}}>@{username}</Text><Text style={{color:palette.brown,fontWeight:"700"}}>{role.toUpperCase()}</Text>
  </View>
  <Button mode="outlined" onPress={()=>router.push("/settings")}>Settings</Button>
  <Button mode="outlined" textColor={palette.red} onPress={()=>signOut()}>Sign out</Button>
 </ScrollView>;
}
