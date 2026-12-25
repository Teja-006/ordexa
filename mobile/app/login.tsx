
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import {
  Button,
  HelperText,
  Text,
  TextInput,
} from "react-native-paper";
import { useAuth } from "../src/auth";
import { palette } from "../src/theme";

export default function Login() {
  const { signIn } = useAuth();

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

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.dark }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 25,
          paddingVertical: 35,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Branding */}
        <View
          style={{
            alignItems: "center",
            marginBottom: 38,
          }}
        >
          <View
            style={{
              width: 76,
              height: 76,
              borderRadius: 24,
              backgroundColor: "#3D2419",
              borderWidth: 1,
              borderColor: "#745034",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <MaterialCommunityIcons
              name="hanger"
              size={43}
              color={palette.gold}
            />
          </View>

          <Text
            style={{
              fontSize: 43,
              fontWeight: "700",
              letterSpacing: 1,
              color: "#F7F1E8",
            }}
          >
            Ordexa
          </Text>

          <Text
            style={{
              fontSize: 17,
              color: "#D7C5B2",
              marginTop: 3,
              letterSpacing: 0.5,
            }}
          >
            Sri Vrindavan
          </Text>

          <View
            style={{
              width: 45,
              height: 3,
              backgroundColor: palette.gold,
              borderRadius: 3,
              marginTop: 17,
              marginBottom: 13,
            }}
          />

          <Text
            style={{
              fontSize: 13,
              color: "#BDAA97",
              letterSpacing: 1.2,
            }}
          >
            YOUR SHOP. YOUR WORKFLOW.
          </Text>
        </View>

        {/* Login card */}
        <View
          style={{
            backgroundColor: palette.surface,
            borderRadius: 25,
            padding: 24,
            borderWidth: 1,
            borderColor: "#E9DCCB",
          }}
        >
          <Text
            style={{
              fontSize: 27,
              fontWeight: "700",
              color: "#30251F",
            }}
          >
            Welcome back
          </Text>

          <Text
            style={{
              fontSize: 14,
              color: "#81746A",
              marginTop: 5,
              marginBottom: 25,
            }}
          >
            Sign in to continue to your workspace.
          </Text>

          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: "#554338",
              marginBottom: 7,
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
            outlineColor="#E5D8C9"
            activeOutlineColor={palette.brown}
            textColor="#30251F"
            style={{
              backgroundColor: "#F8F2E9",
              fontSize: 16,
              height: 55,
            }}
          />

          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: "#554338",
              marginTop: 19,
              marginBottom: 7,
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
            outlineColor="#E5D8C9"
            activeOutlineColor={palette.brown}
            textColor="#30251F"
            style={{
              backgroundColor: "#F8F2E9",
              fontSize: 16,
              height: 55,
            }}
            right={
              <TextInput.Icon
                icon={showPassword ? "eye-off-outline" : "eye-outline"}
                onPress={() => setShowPassword(!showPassword)}
                forceTextInputFocus={false}
              />
            }
          />

          {error ? (
            <HelperText
              type="error"
              visible
              style={{ fontSize: 13, marginTop: 5 }}
            >
              {error}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            onPress={submit}
            loading={busy}
            disabled={busy || !username.trim() || !password}
            buttonColor={palette.brown}
            textColor="#FFFDF8"
            contentStyle={{
              height: 55,
              flexDirection: "row-reverse",
            }}
            labelStyle={{
              fontSize: 16,
              fontWeight: "700",
              letterSpacing: 0.3,
            }}
            style={{
              borderRadius: 13,
              marginTop: 25,
            }}
            icon="arrow-right"
          >
            {busy ? "Signing in..." : "Sign in"}
          </Button>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              marginTop: 22,
            }}
          >
            <MaterialCommunityIcons
              name="shield-lock-outline"
              size={15}
              color="#9B8878"
            />

            <Text
              style={{
                fontSize: 12,
                color: "#9B8878",
                marginLeft: 6,
              }}
            >
              Authorized shop access only
            </Text>
          </View>
        </View>

        {/* Footer */}
        <Text
          style={{
            color: "#A99480",
            fontSize: 12,
            textAlign: "center",
            marginTop: 28,
          }}
        >
          ORDEXA · SRI VRINDAVAN
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
