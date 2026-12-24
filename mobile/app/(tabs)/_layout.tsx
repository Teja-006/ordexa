import { Tabs } from "expo-router";
import { WaveTabBar } from "../../src/WaveTabBar";
export default function TabsLayout() {
 return <Tabs tabBar={(props)=><WaveTabBar {...props}/>} screenOptions={{headerShown:false, tabBarHideOnKeyboard:true}}>
  <Tabs.Screen name="index" options={{title:"Home"}}/>
  <Tabs.Screen name="orders" options={{title:"Orders"}}/>
  <Tabs.Screen name="customers" options={{title:"Customers"}}/>
  <Tabs.Screen name="more" options={{title:"More"}}/>
  <Tabs.Screen name="reports" options={{href:null}}/>
 </Tabs>;
}
