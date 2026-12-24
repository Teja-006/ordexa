import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, ScrollView, View, Pressable } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";

export default function StudioCreate() {
  const { type = "post" } = useLocalSearchParams<{ type?: string }>();
  const insets = useSafeAreaInsets();
  const [images, setImages] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("#SriVrindavan #EthnicWear #WeddingWear");
  const [error, setError] = useState("");
  const choose = async () => {
    setError("");
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setError("Allow photo library access to select garment photos."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 10, quality: 0.9 });
    if (!result.canceled) setImages((old) => [...old, ...result.assets.map((a) => a.uri)].slice(0, 10));
  };
  const title = type === "story" ? "Create Story" : type === "caption" ? "AI Caption" : "Create Post";
  return (
    <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: 40, gap: 15 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Pressable onPress={() => router.back()}><MaterialCommunityIcons name="arrow-left" size={25} color={palette.text} /></Pressable>
        <Text style={{ fontSize: 23, fontWeight: "900", color: palette.text }}>{title}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {[["1", "Media"], ["2", "Caption"], ["3", "Preview"]].map(([n, label], i) => <View key={n} style={{ flex: 1, alignItems: "center", gap: 5 }}>
          <View style={{ width: 29, height: 29, borderRadius: 15, backgroundColor: i === 0 ? palette.brown : "#EBDCC8", alignItems: "center", justifyContent: "center" }}><Text style={{ color: i === 0 ? "#fff" : palette.brown, fontWeight: "900" }}>{n}</Text></View>
          <Text style={{ fontSize: 12, color: palette.muted }}>{label}</Text>
        </View>)}
      </View>
      <Card style={{ gap: 12 }}>
        <Text style={{ color: palette.text, fontSize: 16, fontWeight: "900" }}>Select garment photos</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {images.map((uri, i) => <Image key={`${uri}${i}`} source={{ uri }} style={{ width: 94, height: 112, borderRadius: 13 }} />)}
          <Pressable onPress={choose} style={{ width: 94, height: 112, borderRadius: 13, borderWidth: 1, borderStyle: "dashed", borderColor: palette.gold, alignItems: "center", justifyContent: "center", backgroundColor: palette.background }}>
            <MaterialCommunityIcons name="plus" size={27} color={palette.brown} />
            <Text style={{ color: palette.brown, fontSize: 11, fontWeight: "800" }}>Add photos</Text>
          </Pressable>
        </View>
        <Text style={{ color: palette.muted, fontSize: 12 }}>Choose up to 10 photos for a post or carousel. Story publishing will use the selected media after Meta connection is configured.</Text>
      </Card>
      <Card style={{ gap: 10 }}>
        <Text style={{ color: palette.text, fontSize: 16, fontWeight: "900" }}>Caption & hashtags</Text>
        <TextInput mode="outlined" label="Write your caption" multiline numberOfLines={5} value={caption} onChangeText={setCaption} />
        <TextInput mode="outlined" label="Hashtags" multiline value={hashtags} onChangeText={setHashtags} />
        <Button mode="outlined" icon="auto-fix" onPress={() => setError("AI caption generation will be enabled after the Studio AI service is connected.")}>Generate with AI</Button>
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={{ color: palette.text, fontSize: 16, fontWeight: "900" }}>Approval preview</Text>
        <Text style={{ color: palette.muted, fontSize: 13 }}>Review the media and caption before publishing. Publishing is not connected yet.</Text>
        {images[0] ? <Image source={{ uri: images[0] }} style={{ width: "100%", height: 230, borderRadius: 16 }} resizeMode="cover" /> : <View style={{ height: 140, borderRadius: 16, backgroundColor: palette.surfaceAlt, alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="image-outline" size={38} color={palette.gold} /><Text style={{ color: palette.muted }}>Your post preview appears here</Text></View>}
        <Text style={{ color: palette.text, fontWeight: "700" }}>@srivrindavan.fabric</Text>
        <Text style={{ color: palette.text }}>{caption || "Your caption will appear here."}</Text>
        <Text style={{ color: palette.secondary }}>{hashtags}</Text>
      </Card>
      {error ? <HelperText type="info">{error}</HelperText> : null}
      <Button mode="contained" buttonColor={palette.brown} contentStyle={{ height: 54 }} onPress={() => setError("Preview is ready. Connect Instagram publishing before approving a live post.")}>Review & approve</Button>
    </ScrollView>
  );
}
