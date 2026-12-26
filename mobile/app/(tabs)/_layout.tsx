
import { Tabs } from "expo-router";
import { WaveTabBar } from "../../src/WaveTabBar";
import { useAuth } from "../../src/auth";
import { useAppearance } from "../../src/appearance";

export default function TabsLayout() {
  useAppearance();
  const { role } = useAuth();

  const isOwner = role === "owner";
  const canViewAudit = isOwner || role === "developer";

  return (
    <Tabs
      tabBar={(props) => <WaveTabBar {...props} role={role} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home" }}
      />

      <Tabs.Screen
        name="orders"
        options={{ title: "Orders" }}
      />

      <Tabs.Screen
        name="users"
        options={{
          title: "Users",
          href: isOwner ? undefined : null,
        }}
      />

      <Tabs.Screen
        name="audit"
        options={{
          title: "Audit",
          href: canViewAudit ? undefined : null,
        }}
      />

      <Tabs.Screen
        name="customers"
        options={{
          title: "Customers",
          href: isOwner ? null : undefined,
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", href: null }}
      />

      {/* Hidden routes */}
      <Tabs.Screen name="more" options={{ href: null }} />
      <Tabs.Screen name="reports" options={{ href: null }} />
      <Tabs.Screen name="studio" options={{ href: null }} />
    </Tabs>
  );
}
