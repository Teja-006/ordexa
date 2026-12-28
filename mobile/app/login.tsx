
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Link } from "expo-router";
import { api } from "../src/api";
import {
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Button,
  HelperText,
  Text,
  TextInput,
} from "react-native-paper";
import { useAuth } from "../src/auth";
import { useAppearance } from "../src/appearance";
import { palette } from "../src/theme";

export default function Login() {
  useAppearance();

  const { signIn } = useAuth();
  const { height } = useWindowDimensions();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async () => {
    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }

    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
      setBusy(false);
    }
  };

  const dark = palette.background === "#090814";

  return (
    <ImageBackground
  source={require("../assets/krishna-background.png")}
  resizeMode="cover"
  style={{
    flex: 1,
    backgroundColor: palette.background,
  }}
>
      {/* Soft white image filter */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: dark
  ? "rgba(9,8,20,0.55)"
  : "rgba(255,252,249,0.84)",
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "flex-end",
            paddingHorizontal: 22,
            paddingTop: Math.max(24, height * 0.36),
            paddingBottom: 30,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View
            style={{
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontSize: 35,
                fontWeight: "900",
                letterSpacing: -1.1,
                color: palette.text,
                textAlign: "center",
              }}
            >
              Sri Vrindavan
            </Text>

            <View
              style={{
                height: 4,
                width: 42,
                borderRadius: 4,
                backgroundColor: palette.gold,
                marginTop: 9,
              }}
            />
          </View>

          {/* Login card */}
          <View
            style={{
              backgroundColor: palette.surface,
              borderRadius: 28,
              paddingHorizontal: 22,
              paddingVertical: 20,
              borderWidth: 1,
              borderColor: palette.border,
              gap: 10,
              shadowColor: "#090814",
              shadowOpacity: dark ? 0.2 : 0.12,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 5,
            }}
          >
            <View style={{ gap: 4, marginBottom: 2 }}>
              <Text
                style={{
                  fontSize: 27,
                  fontWeight: "900",
                  letterSpacing: -0.7,
                  color: palette.text,
                }}
              >
                Welcome back
              </Text>

              <Text
                style={{
                  fontSize: 14,
                  color: palette.muted,
                }}
              >
                Sign in to continue to your workspace.
              </Text>
            </View>

            {/* Username */}
            <Text
              style={{
                fontSize: 11,
                fontWeight: "900",
                letterSpacing: 1,
                color: palette.muted,
                marginTop: 4,
              }}
            >
              USERNAME
            </Text>

            <TextInput
              mode="outlined"
              placeholder="Enter your username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              returnKeyType="next"
              outlineColor={palette.border}
              activeOutlineColor={palette.gold}
              textColor={palette.text}
              placeholderTextColor={palette.muted}
              style={{
                backgroundColor: palette.background,
                fontSize: 15,
                height: 54,
              }}
              left={
                <TextInput.Icon
                  icon="account-outline"
                  color={palette.muted}
                />
              }
            />

            {/* Password */}
            <Text
              style={{
                fontSize: 11,
                fontWeight: "900",
                letterSpacing: 1,
                color: palette.muted,
                marginTop: 4,
              }}
            >
              PASSWORD
            </Text>

            <TextInput
              mode="outlined"
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              editable={!busy}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={submit}
              outlineColor={palette.border}
              activeOutlineColor={palette.gold}
              textColor={palette.text}
              placeholderTextColor={palette.muted}
              style={{
                backgroundColor: palette.background,
                fontSize: 15,
                height: 54,
              }}
              left={
                <TextInput.Icon
                  icon="lock-outline"
                  color={palette.muted}
                />
              }
              right={
                <TextInput.Icon
                  icon={
                    showPassword
                      ? "eye-off-outline"
                      : "eye-outline"
                  }
                  color={palette.muted}
                  onPress={() =>
                    setShowPassword(!showPassword)
                  }
                  forceTextInputFocus={false}
                />
              }
            />

            <View style={{ alignItems: "flex-end", marginTop: -2 }}>
              <Link href="/forgot-password" style={{ color: palette.brown, fontWeight: "800", fontSize: 13 }}>
                Forgot password?
              </Link>
            </View>

            {error ? (
              <HelperText
                type="error"
                visible
                style={{ paddingHorizontal: 0 }}
              >
                {error}
              </HelperText>
            ) : null}

            {/* Sign in */}
            <Button
              mode="contained"
              onPress={submit}
              loading={busy}
              disabled={busy || !username.trim() || !password}
              buttonColor={palette.gold}
              textColor="#17152B"
              contentStyle={{
                height: 54,
                flexDirection: "row-reverse",
              }}
              labelStyle={{
                fontSize: 15,
                fontWeight: "900",
                letterSpacing: 0.2,
              }}
              style={{
                borderRadius: 15,
                marginTop: 6,
              }}
              icon="arrow-right"
            >
              {busy ? "Signing in..." : "Sign in"}
            </Button>

            {/* Access notice */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "center",
                alignItems: "center",
                marginTop: 5,
                gap: 7,
              }}
            >
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={15}
                color={palette.muted}
              />

              <Text
                style={{
                  fontSize: 12,
                  color: palette.muted,
                }}
              >
                Authorized shop access only
              </Text>
            </View>
          </View>

          {/* Footer */}
          <Text
            style={{
              color: palette.muted,
              fontSize: 10,
              textAlign: "center",
              marginTop: 14,
              letterSpacing: 1,
            }}
          >
            ORDEXA  ·  SRI VRINDAVAN
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}
