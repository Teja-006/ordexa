import Constants from "expo-constants";
import { Platform } from "react-native";

export async function getPushToken() {
  if (Constants.executionEnvironment === "storeClient") throw new Error("Push needs the installed APK, not Expo Go");
  const Notifications = await import("expo-notifications");
  Notifications.setNotificationHandler({ handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "Reminders", importance: Notifications.AndroidImportance.HIGH });
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) throw new Error("Allow notifications in Android settings");
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}
