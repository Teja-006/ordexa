import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette } from "./theme";
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;
type TabRoute = { key: string; name: string };
type Props = { state: { index: number; routes: TabRoute[] }; emitter: { emit: (o: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented?: boolean } }; navigateToTab: (key: string) => void };
const ITEMS: Record<string, [Icon,string]> = { index:["home-variant-outline","Home"], orders:["clipboard-text-outline","Orders"], customers:["account-group-outline","Customers"], more:["dots-grid","More"] };
export function WaveTabBar({state,emitter,navigateToTab}:Props) {
 const {width}=useWindowDimensions(); const {bottom}=useSafeAreaInsets(); const height=76+bottom; const cx=width/2;
 // One continuous, shallow wave with a central raised cradle for the floating action.
 const path=`M0 24 C${width*.16} 24 ${width*.25} 24 ${cx-82} 24 C${cx-52} 24 ${cx-48} 2 ${cx} 2 C${cx+48} 2 ${cx+52} 24 ${cx+82} 24 C${width*.75} 24 ${width*.84} 24 ${width} 24 V${height} H0 Z`;
 const routes=state.routes.filter(r=>ITEMS[r.name]);
 const render=(r:TabRoute)=>{const [icon,label]=ITEMS[r.name];const active=state.routes[state.index]?.key===r.key;return <Pressable key={r.key} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={()=>{const e=emitter.emit({type:"tabPress",target:r.key,canPreventDefault:true});if(!active&&!e.defaultPrevented)navigateToTab(r.key);}} style={{flex:1,alignItems:"center",justifyContent:"center",gap:3,paddingTop:10}}><MaterialCommunityIcons name={icon} size={25} color={active?palette.brown:palette.muted}/><Text style={{fontSize:12,fontWeight:active?"800":"600",color:active?palette.brown:palette.muted}}>{label}</Text>{active&&<View style={{width:20,height:3,borderRadius:2,backgroundColor:palette.gold,marginTop:1}}/>}</Pressable>};
 return <View style={{height}}><Svg width={width} height={height} style={{position:"absolute",top:0}}><Path d={path} fill={palette.surface} stroke={palette.border} strokeWidth={1}/></Svg><View style={{position:"absolute",left:0,right:0,top:14,height:62,flexDirection:"row"}}>{routes.slice(0,2).map(render)}<View style={{flex:1}}/>{routes.slice(2).map(render)}</View><Pressable accessibilityRole="button" accessibilityLabel="Create new order" onPress={()=>router.push("/orders/new")} style={{position:"absolute",top:-21,left:cx-31,width:62,height:62,borderRadius:31,backgroundColor:palette.brown,alignItems:"center",justifyContent:"center",elevation:8,shadowColor:"#3B2117",shadowOpacity:.2,shadowRadius:9,shadowOffset:{width:0,height:4}}}><MaterialCommunityIcons name="plus" size={32} color="#FFFDF8"/></Pressable></View>;
}
