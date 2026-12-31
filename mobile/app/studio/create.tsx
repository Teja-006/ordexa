
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import * as SecureStore from "expo-secure-store";
import { File } from "expo-file-system";
import { Image, ScrollView, View, Pressable } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useRequest } from "../../src/request";
import { palette } from "../../src/theme";
import { Card } from "../../src/ui";
import { useAppearance } from "../../src/appearance";

type Draft = {
  id: string;
  caption: string;
  hashtags: string[];
  status: string;
  image_urls: string[];
  image_public_ids?: string[];
};

type UploadedImage = { uri: string; secure_url: string; public_id: string };
type UploadSignature = { cloud_name: string; api_key: string; timestamp: number; folder: string; signature: string };

export default function StudioCreate() {
  useAppearance();

  const { type = "post" } = useLocalSearchParams<{ type?: string }>();

  const request = useRequest();
  const insets = useSafeAreaInsets();

  const [images, setImages] = useState<string[]>([]);
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [uploadProgress, setUploadProgress] = useState("");
  const [productName, setProductName] = useState("");
  const [details, setDetails] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState(
    "#SriVrindavan #EthnicWear #WeddingWear"
  );

  const [draftId, setDraftId] = useState("");
  const [status, setStatus] = useState("NOT_SAVED");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const uploadSelectedImages = async (): Promise<UploadedImage[]> => {
    const pending = images.filter((uri) => !uploadedImages.some((item) => item.uri === uri));
    if (pending.length === 0) return uploadedImages;

    const token = await SecureStore.getItemAsync("owner_token");
    if (!token) throw new Error("Your session has expired. Please sign in again.");

    const signature = await request<UploadSignature>("/studio/upload-signature", "POST", {});
    const newlyUploaded: UploadedImage[] = [];

    for (let index = 0; index < pending.length; index += 1) {
      const uri = pending[index];
      setUploadProgress(`Uploading image ${index + 1} of ${pending.length}…`);
      const filename = uri.split("/").pop()?.split("?")[0] || `studio-${Date.now()}.jpg`;
      const extension = filename.split(".").pop()?.toLowerCase();
      const mimeType = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
      const form = new FormData();
      const imageFile = new File(uri);
      if (!imageFile.exists) {
        throw new Error("Selected image file does not exist.");
      }
      form.append("file", imageFile, filename);
      form.append("api_key", signature.api_key);
      form.append("timestamp", String(signature.timestamp));
      form.append("folder", signature.folder);
      form.append("signature", signature.signature);

      const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloud_name}/image/upload`, {
        method: "POST",
        body: form,
      });
      const result = await response.json();
      if (!response.ok || !result.secure_url || !result.public_id) {
        throw new Error(result?.error?.message || "Cloudinary could not upload an image.");
      }
      newlyUploaded.push({ uri, secure_url: result.secure_url, public_id: result.public_id });
    }

    const combined = [...uploadedImages, ...newlyUploaded];
    setUploadedImages(combined);
    setUploadProgress("");
    return combined;
  };

  const choose = async () => {
    setError("");

    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setError(
        "Allow photo library access to select garment photos."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.9,
    });

    if (!result.canceled) {
      setImages((old) =>
        [...old, ...result.assets.map((asset) => asset.uri).filter((uri) => !old.includes(uri))].slice(0, 10)
      );
    }
  };

  const title =
    type === "story"
      ? "Create Story"
      : type === "caption"
        ? "AI Caption"
        : "Create Post";

  const tags = hashtags
    .split(/[\s,]+/)
    .map((item) => item.replace(/^#/, "").trim())
    .filter(Boolean)
    .slice(0, 30);

  const remoteImages = uploadedImages
    .filter((item) => images.includes(item.uri))
    .map((item) => item.secure_url);
  const remotePublicIds = uploadedImages
    .filter((item) => images.includes(item.uri))
    .map((item) => item.public_id);

  const generate = async () => {
    setBusy(true);
    setError("");

    try {
      const uploaded = await uploadSelectedImages();
      const urls = uploaded.filter((item) => images.includes(item.uri)).map((item) => item.secure_url);
      const publicIds = uploaded.filter((item) => images.includes(item.uri)).map((item) => item.public_id);
      const draft = await request<Draft>(
        "/studio/generate",
        "POST",
        {
          product_name: productName.trim(),
          details,
          tone: "elegant",
          language: "English",
          image_urls: urls,
          image_public_ids: publicIds,
        }
      );

      setDraftId(draft.id);
      setCaption(draft.caption);
      setHashtags(
        draft.hashtags.map((tag) => `#${tag}`).join(" ")
      );
      setStatus(draft.status);
    } catch (e) {
      setUploadProgress("");
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    if (!draftId) return;

    setBusy(true);
    setError("");

    try {
      const draft = await request<Draft>(
        `/studio/drafts/${draftId}`,
        "PATCH",
        {
          caption: caption.trim(),
          hashtags: tags,
          image_urls: remoteImages,
          image_public_ids: remotePublicIds,
          post_type: images.length > 1 ? "CAROUSEL" : "IMAGE",
        }
      );

      setStatus(draft.status);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!draftId) return;

    setBusy(true);
    setError("");

    try {
      const result = await request<{ status: string }>(
        `/studio/drafts/${draftId}/publish`,
        "POST"
      );

      setStatus(result.status);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const awaitingApproval = status === "DRAFT";
  const approved = status === "APPROVED";
  const published = status === "PUBLISHED";
  const rejected = status === "REJECTED";

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: palette.background,
      }}
      contentContainerStyle={{
        padding: 18,
        paddingTop: insets.top + 12,
        paddingBottom: 40,
        gap: 15,
      }}
      keyboardShouldPersistTaps="handled"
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

        <Text
          style={{
            fontSize: 23,
            fontWeight: "900",
            color: palette.text,
          }}
        >
          {title}
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        {["Media", "Caption", "Preview"].map((label, index) => (
          <View
            key={label}
            style={{
              flex: 1,
              alignItems: "center",
              gap: 5,
            }}
          >
            <View
              style={{
                width: 29,
                height: 29,
                borderRadius: 15,
                backgroundColor:
                  index === 0 ? palette.brown : "#E5DDF0",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: index === 0 ? "#fff" : palette.brown,
                  fontWeight: "900",
                }}
              >
                {index + 1}
              </Text>
            </View>

            <Text
              style={{
                fontSize: 12,
                color: palette.muted,
              }}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      <Card style={{ gap: 12 }}>
        <Text
          style={{
            color: palette.text,
            fontSize: 16,
            fontWeight: "900",
          }}
        >
          Select garment photos
        </Text>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {images.map((uri, index) => (
            <Image
              key={`${uri}${index}`}
              source={{ uri }}
              style={{
                width: 94,
                height: 112,
                borderRadius: 13,
              }}
            />
          ))}

          <Pressable
            onPress={choose}
            style={{
              width: 94,
              height: 112,
              borderRadius: 13,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: palette.gold,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: palette.background,
            }}
          >
            <MaterialCommunityIcons
              name="plus"
              size={27}
              color={palette.brown}
            />

            <Text
              style={{
                color: palette.brown,
                fontSize: 11,
                fontWeight: "800",
              }}
            >
              Add photos
            </Text>
          </Pressable>
        </View>

        <Text style={{ color: palette.muted, fontSize: 12 }}>
          Selected photos are uploaded securely to Cloudinary when you generate the draft. Public image links are saved automatically.
        </Text>
        {uploadProgress ? <HelperText type="info">{uploadProgress}</HelperText> : null}
        {images.length > 0 ? (
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            {remoteImages.length} of {images.length} images uploaded
          </Text>
        ) : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <Text
          style={{
            color: palette.text,
            fontSize: 16,
            fontWeight: "900",
          }}
        >
          Product details
        </Text>

        <TextInput
          mode="outlined"
          label="Product / garment name"
          value={productName}
          onChangeText={setProductName}
        />

        <TextInput
          mode="outlined"
          label="Fabric, colour, occasion or other details"
          multiline
          value={details}
          onChangeText={setDetails}
        />

        <Button
          mode="contained"
          buttonColor={palette.brown}
          icon="auto-fix"
          loading={busy}
          disabled={busy || productName.trim().length < 2}
          onPress={generate}
        >
          Upload photos & generate caption
        </Button>

        <TextInput
          mode="outlined"
          label="Caption"
          multiline
          numberOfLines={5}
          value={caption}
          onChangeText={setCaption}
        />

        <TextInput
          mode="outlined"
          label="Hashtags"
          multiline
          value={hashtags}
          onChangeText={setHashtags}
        />
      </Card>

      <Card style={{ gap: 8 }}>
        <Text
          style={{
            color: palette.text,
            fontSize: 16,
            fontWeight: "900",
          }}
        >
          Instagram preview
        </Text>

        <Text
          style={{
            color: palette.muted,
            fontSize: 13,
          }}
        >
          Review your content before saving it for owner approval.
        </Text>

        {images[0] ? (
          <Image
            source={{ uri: images[0] }}
            style={{
              width: "100%",
              height: 230,
              borderRadius: 16,
            }}
            resizeMode="cover"
          />
        ) : (
          <View
            style={{
              height: 140,
              borderRadius: 16,
              backgroundColor: palette.surfaceAlt,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MaterialCommunityIcons
              name="image-outline"
              size={38}
              color={palette.gold}
            />

            <Text style={{ color: palette.muted }}>
              Your post preview appears here
            </Text>
          </View>
        )}

        <Text
          style={{
            color: palette.text,
            fontWeight: "700",
          }}
        >
          @srivrindavan.fabric
        </Text>

        <Text style={{ color: palette.text }}>
          {caption || "Your caption will appear here."}
        </Text>

        <Text style={{ color: palette.secondary }}>
          {hashtags}
        </Text>

        <Text
          style={{
            color: palette.muted,
            fontSize: 12,
          }}
        >
          Draft status: {status}
        </Text>
      </Card>

      {error ? (
        <HelperText type="error">{error}</HelperText>
      ) : null}

      {draftId ? (
        <>
          <Button
            mode="outlined"
            textColor={palette.brown}
            loading={busy}
            disabled={busy || status !== "DRAFT"}
            onPress={saveDraft}
          >
            Save changes
          </Button>

          {awaitingApproval ? (
            <Card
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <MaterialCommunityIcons
                name="clock-outline"
                size={25}
                color={palette.warning}
              />

              <View style={{ flex: 1, gap: 3 }}>
                <Text
                  style={{
                    color: palette.text,
                    fontWeight: "900",
                  }}
                >
                  Awaiting owner approval
                </Text>

                <Text
                  style={{
                    color: palette.muted,
                    fontSize: 12,
                  }}
                >
                  Your draft has been saved. The owner must review it before
                  publishing.
                </Text>
              </View>
            </Card>
          ) : null}

          {approved ? (
            <>
              <Card
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 9,
                }}
              >
                <MaterialCommunityIcons
                  name="check-circle"
                  size={24}
                  color={palette.brown}
                />

                <Text
                  style={{
                    color: palette.text,
                    fontWeight: "900",
                  }}
                >
                  Approved by owner
                </Text>
              </Card>

              <Button
                mode="contained"
                buttonColor={palette.secondary}
                loading={busy}
                disabled={busy || remoteImages.length === 0}
                onPress={publish}
              >
                Publish to Instagram
              </Button>

              {remoteImages.length === 0 ? (
                <HelperText type="info">
                  Publishing requires a public HTTPS image URL. The owner
                  must approve any new changes before publishing.
                </HelperText>
              ) : null}
            </>
          ) : null}

          {published ? (
            <Card
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 9,
              }}
            >
              <MaterialCommunityIcons
                name="check-decagram"
                size={25}
                color={palette.brown}
              />

              <Text
                style={{
                  color: palette.text,
                  fontWeight: "900",
                }}
              >
                Published successfully
              </Text>
            </Card>
          ) : null}

          {rejected ? (
            <Card
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 9,
              }}
            >
              <MaterialCommunityIcons
                name="close-circle-outline"
                size={25}
                color={palette.warning}
              />

              <Text
                style={{
                  color: palette.text,
                  fontWeight: "900",
                }}
              >
                This draft was rejected by the owner.
              </Text>
            </Card>
          ) : null}
        </>
      ) : (
        <Button
          mode="outlined"
          textColor={palette.brown}
          disabled={!caption.trim() || busy}
          onPress={() =>
            setError(
              "Generate a draft first so it can be saved and approved securely."
            )
          }
        >
          Save draft
        </Button>
      )}
    </ScrollView>
  );
}
