import React, { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Camera, ImagePlus, Trash2 } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  ConfirmModal,
  DividerRow,
  FilterChipBar,
  FormField,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
} from "@/design/components";

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeStoreId, isOffline } = useAuthStore();

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [description, setDescription] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [status, setStatus] = useState<"published" | "draft">("published");
  const [categoryId, setCategoryId] = useState<string>("none");
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [stockQuantity, setStockQuantity] = useState("0");

  const [banner, setBanner] = useState<{ type: "success" | "critical"; text: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const isNew = String(id) === "new";

  const query = useQuery({
    queryKey: queryKeys.product(activeStoreId, String(id)),
    queryFn: ({ signal }) => mobileApi.getProductDetail(String(id), signal),
    enabled: Boolean(id && !isNew && activeStoreId),
  });

  const catsQuery = useQuery({
    queryKey: queryKeys.categories(activeStoreId),
    queryFn: ({ signal }) => mobileApi.getCategories(signal),
    enabled: Boolean(activeStoreId),
  });

  useEffect(() => {
    const p = query.data?.product;
    if (!p) return;
    setName(p.name || "");
    setPrice(String(p.price ?? 0));
    setSalePrice(p.sale_price !== null && p.sale_price !== undefined ? String(p.sale_price) : "");
    setSku(p.sku || "");
    setBarcode(p.barcode || "");
    setDescription(p.description || "");
    setSeoTitle(p.seo_title || "");
    setSeoDescription(p.seo_description || "");
    setStatus(p.status === "draft" ? "draft" : "published");
    setCategoryId(p.category_id || "none");
    setTrackingEnabled(Boolean(p.stock_tracking_enabled));
    setStockQuantity(String(p.stock_quantity ?? 0));
  }, [query.data?.product]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.product(activeStoreId, String(id)) });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["context"] });
  };

  const patchMutation = useMutation({
    mutationFn: async (payload: Record<string, any>): Promise<any> =>
      isNew
        ? mobileApi.createProduct({
            name: payload.name,
            price: payload.price,
            salePrice: payload.sale_price ?? payload.salePrice,
            stockQuantity: Number(stockQuantity) || 0,
            stockTrackingEnabled: trackingEnabled,
            categoryId: payload.category_id ?? payload.categoryId,
            description: payload.description,
            status: payload.status,
          })
        : mobileApi.updateProduct(String(id), payload),
    onSuccess: (res: any, vars) => {
      if (isNew && res?.product?.id) {
        setBanner({ type: "success", text: "Product created." });
        invalidate();
        router.replace(`/products/${res.product.id}` as any);
        return;
      }
      if (vars.action === "adjust_stock") {
        setBanner({ type: "success", text: "Stock level updated." });
      } else if (vars.action === "upload_image") {
        setBanner({ type: "success", text: "Image uploaded." });
      } else {
        setBanner({ type: "success", text: "Product changes saved." });
      }
      invalidate();
    },
    onError: (err: Error) => setBanner({ type: "critical", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => mobileApi.deleteProduct(String(id)),
    onSuccess: () => {
      setDeleteOpen(false);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["context"] });
      router.back();
    },
    onError: (err: Error) => {
      setDeleteOpen(false);
      setBanner({ type: "critical", text: err.message });
    },
  });

  const handleUploadImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setBanner({ type: "critical", text: "Camera or gallery permission denied." });
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.78, base64: true })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.78,
          base64: true,
        });

    if (result.canceled || !result.assets[0]?.base64) return;
    const asset = result.assets[0];
    patchMutation.mutate({
      action: "upload_image",
      base64Data: asset.base64,
      mimeType: asset.mimeType || "image/jpeg",
      sortOrder: query.data?.product?.images?.length || 0,
    });
  };

  const product = query.data?.product;
  const categoryOptions = [
    { value: "none", label: "Uncategorized" },
    ...(catsQuery.data?.categories || []).map((c) => ({ value: c.id, label: c.name })),
  ];

  const handleSave = () => {
    const parsedPrice = Number(price);
    const parsedSale = salePrice.trim() ? Number(salePrice) : null;
    if (!name.trim()) {
      setBanner({ type: "critical", text: "Product title cannot be empty." });
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setBanner({ type: "critical", text: "Enter a valid non-negative price." });
      return;
    }
    if (parsedSale !== null && (parsedSale < 0 || parsedSale > parsedPrice)) {
      setBanner({ type: "critical", text: "Sale price must be between 0 and regular price." });
      return;
    }

    patchMutation.mutate({
      name: name.trim(),
      price: parsedPrice,
      salePrice: parsedSale,
      sku: sku.trim(),
      barcode: barcode.trim(),
      description,
      seoTitle,
      seoDescription,
      status,
      categoryId: categoryId === "none" ? null : categoryId,
      stockTrackingEnabled: trackingEnabled,
      stockQuantity: Math.max(0, parseInt(stockQuantity || "0", 10) || 0),
    });
  };

  return (
    <ScreenShell
      title={product ? product.name : "Edit product"}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
      footer={
        product ? (
          <ActionButton label="Save Changes" loading={patchMutation.isPending} onPress={handleSave} />
        ) : undefined
      }
    >
      {banner ? <AlertBanner tone={banner.type} title={banner.text} /> : null}

      {query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={110} />
          <SkeletonBlock height={200} />
        </View>
      ) : query.isError || !product ? (
        <AlertBanner
          tone="critical"
          title="Could not load product"
          message={(query.error as Error)?.message || "Product not found."}
        />
      ) : (
        <>
          <SectionCard title="Product media">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoRow}
            >
              {(product.images || []).map((img) =>
                img.url ? (
                  <View key={img.id} style={styles.photoWrap}>
                    <Image source={{ uri: img.url }} style={styles.photoPreview} />
                  </View>
                ) : null
              )}
            </ScrollView>
            <View style={styles.btnPair}>
              <ActionButton
                label="Take Photo"
                variant="secondary"
                compact
                loading={patchMutation.isPending}
                icon={<Camera size={14} color={colors.textPrimary} />}
                onPress={() => handleUploadImage(true)}
                style={styles.flex}
              />
              <ActionButton
                label="Add from Gallery"
                variant="secondary"
                compact
                loading={patchMutation.isPending}
                icon={<ImagePlus size={14} color={colors.textPrimary} />}
                onPress={() => handleUploadImage(false)}
                style={styles.flex}
              />
            </View>
          </SectionCard>

          <SectionCard title="Quick inventory adjustment" subtitle="Atomic stock updates">
            <View style={styles.stockRow}>
              <Text style={styles.stockCount}>Current base stock: {product.stock_quantity}</Text>
              <View style={styles.deltaGroup}>
                {[-5, -1, 1, 5].map((delta) => (
                  <ActionButton
                    key={delta}
                    label={delta > 0 ? `+${delta}` : String(delta)}
                    variant="secondary"
                    compact
                    onPress={() => patchMutation.mutate({ action: "adjust_stock", delta })}
                  />
                ))}
              </View>
            </View>

            {(product.product_variants || []).length > 0 ? (
              <View style={styles.variantList}>
                {product.product_variants!.map((v) => (
                  <DividerRow
                    key={v.id}
                    title={v.name}
                    subtitle={`Stock: ${v.stock_quantity}${v.sku ? ` · SKU ${v.sku}` : ""}`}
                    rightSlot={
                      <View style={styles.deltaGroup}>
                        <ActionButton
                          label="-1"
                          variant="secondary"
                          compact
                          onPress={() =>
                            patchMutation.mutate({ action: "adjust_stock", variantId: v.id, delta: -1 })
                          }
                        />
                        <ActionButton
                          label="+1"
                          variant="secondary"
                          compact
                          onPress={() =>
                            patchMutation.mutate({ action: "adjust_stock", variantId: v.id, delta: 1 })
                          }
                        />
                      </View>
                    }
                  />
                ))}
              </View>
            ) : null}
          </SectionCard>

          <SectionCard title="Product details">
            <FormField label="Title" value={name} onChangeText={setName} />
            <View style={styles.btnPair}>
              <View style={styles.flex}>
                <FormField
                  label="Price"
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="numeric"
                  monospace
                />
              </View>
              <View style={styles.flex}>
                <FormField
                  label="Sale Price"
                  value={salePrice}
                  onChangeText={setSalePrice}
                  keyboardType="numeric"
                  monospace
                  placeholder="Optional"
                />
              </View>
            </View>
            <FormField label="Description" value={description} onChangeText={setDescription} multiline />
          </SectionCard>

          <SectionCard title="Organization & stock settings">
            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>Visibility</Text>
              <FilterChipBar
                options={[
                  { value: "published", label: "Published" },
                  { value: "draft", label: "Draft" },
                ]}
                value={status}
                onChange={(v) => setStatus(v as "published" | "draft")}
              />
            </View>
            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>Collection</Text>
              <FilterChipBar
                options={categoryOptions}
                value={categoryId}
                onChange={setCategoryId}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Track stock quantity</Text>
              <Switch
                value={trackingEnabled}
                onValueChange={setTrackingEnabled}
                trackColor={{ false: colors.borderDefault, true: colors.actionPrimary }}
              />
            </View>
            {trackingEnabled ? (
              <FormField
                label="Set exact stock count"
                value={stockQuantity}
                onChangeText={setStockQuantity}
                keyboardType="number-pad"
                monospace
              />
            ) : null}
            <View style={styles.btnPair}>
              <View style={styles.flex}>
                <FormField label="SKU" value={sku} onChangeText={setSku} monospace />
              </View>
              <View style={styles.flex}>
                <FormField label="Barcode" value={barcode} onChangeText={setBarcode} monospace />
              </View>
            </View>
          </SectionCard>

          <SectionCard title="Search engine listing">
            <FormField label="SEO Title" value={seoTitle} onChangeText={setSeoTitle} />
            <FormField
              label="Meta Description"
              value={seoDescription}
              onChangeText={setSeoDescription}
              multiline
            />
          </SectionCard>

          <SectionCard title="Danger zone">
            <ActionButton
              label="Delete Product"
              variant="destructive"
              icon={<Trash2 size={15} color={colors.textOnPrimary} />}
              onPress={() => setDeleteOpen(true)}
            />
          </SectionCard>
        </>
      )}

      <ConfirmModal
        visible={deleteOpen}
        title="Delete product?"
        message="This permanently removes the product, variants, and stored product photos from your catalog."
        confirmLabel="Delete Product"
        destructive
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  photoRow: { gap: spacing.sm },
  photoWrap: {
    width: 88,
    height: 88,
    borderRadius: radii.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  photoPreview: { width: "100%", height: "100%" },
  btnPair: { flexDirection: "row", gap: spacing.sm },
  stockRow: { gap: spacing.sm },
  stockCount: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  deltaGroup: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  variantList: {
    marginTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubdued,
  },
  fieldLabel: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  switchLabel: { fontFamily: typography.fontSansMedium, fontSize: 14, color: colors.textPrimary },
});
