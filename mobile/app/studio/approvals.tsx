
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Image, ScrollView, View, Pressable } from "react-native";
import { Button, HelperText, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../../src/auth";
import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Draft = {
  id: string;
  product_name: string;
  details?: string;
  caption: string;
  hashtags: string[];
  image_urls: string[];
  status: string;
  post_type?: string;
  created_at?: string;
};

export default function StudioApprovals() {
  useAppearance();

  const { role } = useAuth();
  const request = useRequest();
  const insets = useSafeAreaInsets();

  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (role !== "owner") return;

    setLoading(true);
    setError("");

    try {
      const result = await request<{ items: Draft[] }>("/studio/drafts");

      setDrafts(
        result.items.filter((item) => item.status === "DRAFT")
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [request, role]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const act = async (
    id: string,
    action: "approve" | "reject"
  ) => {
    setBusyId(id);
    setError("");

    try {
      await request(
        `/studio/drafts/${id}/${action}`,
        "POST"
      );

      setDrafts((old) =>
        old.filter((item) => item.id !== id)
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId("");
    }
  };

  if (role !== "owner") {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: palette.background,
          justifyContent: "center",
          alignItems: "center",
          padding: 25,
        }}
      >
        <MaterialCommunityIcons
          name="lock-outline"
          size={42}
          color={palette.brown}
        />

        <Text
          style={{
            color: palette.text,
            fontWeight: "800",
            marginTop: 12,
          }}
        >
          Owner access required
        </Text>

        <Button
          textColor={palette.brown}
          onPress={() => router.back()}
        >
          Go back
        </Button>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        padding: 18,
        paddingTop: insets.top + 12,
        paddingBottom: 45,
        gap: 15,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <Pressable onPress={() => router.back()}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={25}
            color={palette.text}
          />
        </Pressable>

        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 23,
              fontWeight: "900",
              color: palette.text,
            }}
          >
            Pending Approvals
          </Text>

          <Text style={{ color: palette.muted, fontSize: 12 }}>
            Review content before it goes live.
          </Text>
        </View>

        <MaterialCommunityIcons
          name="clipboard-check-outline"
          size={25}
          color={palette.brown}
        />
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: palette.text, fontWeight: "800" }}>
          {drafts.length} pending {drafts.length === 1 ? "draft" : "drafts"}
        </Text>

        <Button
          compact
          textColor={palette.brown}
          loading={loading}
          disabled={loading || !!busyId}
          onPress={load}
          icon="refresh"
        >
          Refresh
        </Button>
      </View>

      {error ? (
        <HelperText type="error">{error}</HelperText>
      ) : null}

      {!loading && drafts.length === 0 && !error ? (
        <Card
          style={{
            alignItems: "center",
            padding: 25,
            gap: 9,
          }}
        >
          <MaterialCommunityIcons
            name="check-circle-outline"
            size={42}
            color={palette.brown}
          />

          <Text
            style={{
              color: palette.text,
              fontWeight: "900",
              fontSize: 16,
            }}
          >
            No pending approvals
          </Text>

          <Text
            style={{
              color: palette.muted,
              textAlign: "center",
            }}
          >
            New drafts awaiting your review will appear here.
          </Text>
        </Card>
      ) : null}

      {drafts.map((draft) => (
        <Card
          key={draft.id}
          style={{ gap: 11 }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Text
              style={{
                flex: 1,
                color: palette.text,
                fontWeight: "900",
                fontSize: 16,
              }}
            >
              {draft.product_name || "Instagram draft"}
            </Text>

            <Text
              style={{
                color: palette.warning,
                fontSize: 11,
                fontWeight: "800",
              }}
            >
              PENDING
            </Text>
          </View>

          {draft.details ? (
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {draft.details}
            </Text>
          ) : null}

          {draft.image_urls?.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {draft.image_urls.map((url, index) => (
                <Image
                  key={`${url}-${index}`}
                  source={{ uri: url }}
                  style={{
                    width: 190,
                    height: 210,
                    borderRadius: 14,
                    marginRight: 8,
                  }}
                  resizeMode="cover"
                />
              ))}
            </ScrollView>
          ) : (
            <View
              style={{
                height: 110,
                borderRadius: 14,
                backgroundColor: palette.surfaceAlt,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MaterialCommunityIcons
                name="image-off-outline"
                size={30}
                color={palette.muted}
              />

              <Text style={{ color: palette.muted, fontSize: 12 }}>
                No public image attached
              </Text>
            </View>
          )}

          <Text
            style={{
              color: palette.text,
              lineHeight: 21,
            }}
          >
            {draft.caption}
          </Text>

          <Text
            style={{
              color: palette.secondary,
              fontSize: 12,
            }}
          >
            {draft.hashtags.map((tag) => `#${tag}`).join(" ")}
          </Text>

          <View
            style={{
              flexDirection: "row",
              gap: 9,
            }}
          >
            <Button
              mode="outlined"
              textColor={palette.brown}
              style={{ flex: 1 }}
              loading={busyId === draft.id}
              disabled={!!busyId || loading}
              onPress={() => act(draft.id, "reject")}
            >
              Reject
            </Button>

            <Button
              mode="contained"
              buttonColor={palette.brown}
              style={{ flex: 1 }}
              loading={busyId === draft.id}
              disabled={!!busyId || loading}
              onPress={() => act(draft.id, "approve")}
            >
              Approve
            </Button>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}
