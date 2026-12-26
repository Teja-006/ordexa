import { ScrollView, View } from "react-native";
import { RadioButton, Text } from "react-native-paper";
import { useAppearance, ThemeMode } from "../../src/appearance";
import { InfoCard, PageTitle, Section } from "../../src/profile-ui";
import { palette } from "../../src/theme";

const choices: { value: ThemeMode; title: string; subtitle: string; icon: string }[] = [
  { value: "system", title: "System Default", subtitle: "Follows your phone's light or dark setting", icon: "◐" },
  { value: "light", title: "Light", subtitle: "Always use the light theme", icon: "☀" },
  { value: "dark", title: "Dark", subtitle: "Always use the dark theme", icon: "☾" },
];

export default function AppearanceScreen() {
  const { mode, setMode } = useAppearance();
  return <ScrollView style={{ flex: 1, backgroundColor: palette.background }} contentContainerStyle={{ padding: 19, gap: 18 }}>
    <PageTitle title="Appearance" subtitle="Choose how Ordexa looks on your device." />
    <View style={{ alignItems: "center", paddingVertical: 22, gap: 8 }}>
      <Text style={{ fontSize: 68, color: palette.brown }}>☼ ☾</Text>
      <Text style={{ fontSize: 19, fontWeight: "900", color: palette.text }}>Theme</Text>
    </View>
    <Section title="Theme">
      {choices.map((choice, index) => <View key={choice.value}>
        <RadioButton.Item
          value={choice.value}
          status={mode === choice.value ? "checked" : "unchecked"}
          onPress={() => setMode(choice.value)}
          label={choice.title}
          position="leading"
          color={palette.brown}
          uncheckedColor={palette.muted}
          labelStyle={{ color: palette.text, fontWeight: "800", fontSize: 16 }}
          style={{ paddingVertical: 9, paddingHorizontal: 10 }}
        />
        <Text style={{ color: palette.muted, fontSize: 12, marginLeft: 58, marginTop: -10, marginBottom: 8 }}>{choice.subtitle}</Text>
        {index !== choices.length - 1 ? <View style={{ height: 1, backgroundColor: palette.border, marginLeft: 15 }} /> : null}
      </View>)}
    </Section>
    <InfoCard><Text style={{ color: palette.text, fontWeight: "800", marginBottom: 4 }}>About System Default</Text><Text style={{ color: palette.muted, lineHeight: 20 }}>Ordexa automatically switches between Light and Dark based on your phone's display setting when System Default is selected.</Text></InfoCard>
  </ScrollView>;
}
