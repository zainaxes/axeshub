import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/api/supabase";
import { mobileApi, queryClient } from "@/api/client";
import type { ContextResponse, MobileRemoteConfig } from "@/api/types";
import {
  clearStoredActiveStoreId,
  getStoredActiveStoreId,
  setStoredActiveStoreId,
} from "@/storage/secure";
import { clearStoreCache, formatCachedTime, readCache, writeCache } from "@/storage/offline-cache";
import { fetchRemoteMobileConfig, isUpdateAvailableFromConfig } from "@/config/updates";
import { unregisterPushTokenAsync } from "@/notifications/push";

interface AuthStoreContextValue {
  booting: boolean;
  session: Session | null;
  user: User | null;
  merchantData: ContextResponse | null;
  activeStoreId: string | null;
  isOffline: boolean;
  cacheLabel: string | null;
  remoteConfig: MobileRemoteConfig | null;
  isFeatureDisabled: (featureKey: string) => boolean;
  updateState: { hasNewerApk: boolean; isMandatory: boolean };
  contextError: string | null;
  refreshContext: () => Promise<void>;
  switchStore: (storeId: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshRemoteConfig: () => Promise<MobileRemoteConfig | null>;
}

const AuthStoreContext = createContext<AuthStoreContextValue | null>(null);

export function AuthStoreProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [merchantData, setMerchantData] = useState<ContextResponse | null>(null);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [cacheLabel, setCacheLabel] = useState<string | null>(null);
  const [remoteConfig, setRemoteConfig] = useState<MobileRemoteConfig | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);

  const refreshRemoteConfig = useCallback(async () => {
    const cfg = await fetchRemoteMobileConfig();
    if (cfg) setRemoteConfig(cfg);
    return cfg;
  }, []);

  const refreshContext = useCallback(async () => {
    const {
      data: { session: activeSession },
    } = await supabase.auth.getSession();

    if (!activeSession) {
      setMerchantData(null);
      setContextError(null);
      return;
    }

    const storedId = await getStoredActiveStoreId();
    if (storedId) setActiveStoreId(storedId);

    try {
      const data = await mobileApi.getContext();
      setMerchantData(data);
      setActiveStoreId(data.context.storeId);
      await setStoredActiveStoreId(data.context.storeId);
      writeCache(data.context.storeId, "context", data);
      setCacheLabel(null);
      setContextError(null);
    } catch (err: any) {
      const cached = readCache<ContextResponse>(storedId || "global", "context");
      if (cached) {
        setMerchantData(cached.data);
        setCacheLabel(`Offline cache · ${formatCachedTime(cached.cachedAt)}`);
        setContextError(null);
      } else {
        setContextError(err?.message || "Failed loading store profile.");
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const unsubNet = NetInfo.addEventListener((state) => {
      if (mounted) {
        setIsOffline(state.isConnected === false);
      }
    });

    (async () => {
      const [{ data }, storedId] = await Promise.all([
        supabase.auth.getSession(),
        getStoredActiveStoreId(),
      ]);
      if (!mounted) return;
      setSession(data.session);
      setActiveStoreId(storedId);
      refreshRemoteConfig();
      if (data.session) {
        await refreshContext();
      }
      if (mounted) setBooting(false);
    })();

    const { data: authSub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        await refreshContext();
      } else {
        setMerchantData(null);
        setActiveStoreId(null);
        setContextError(null);
        queryClient.clear();
      }
    });

    return () => {
      mounted = false;
      unsubNet();
      authSub.subscription.unsubscribe();
    };
  }, [refreshContext, refreshRemoteConfig]);

  // Realtime sync on active store orders and products
  useEffect(() => {
    const storeId = merchantData?.context.storeId;
    if (!session || !storeId) return;

    const channel = supabase
      .channel(`merchant-sync-${storeId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `store_id=eq.${storeId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["orders"] });
          queryClient.invalidateQueries({ queryKey: ["context"] });
          queryClient.invalidateQueries({ queryKey: ["analytics"] });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products", filter: `store_id=eq.${storeId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["products"] });
          queryClient.invalidateQueries({ queryKey: ["context"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, merchantData?.context.storeId]);

  const switchStore = useCallback(
    async (storeId: string) => {
      await setStoredActiveStoreId(storeId);
      setActiveStoreId(storeId);
      queryClient.clear();
      await refreshContext();
    },
    [refreshContext]
  );

  const signOut = useCallback(async () => {
    await unregisterPushTokenAsync();
    clearStoreCache();
    await clearStoredActiveStoreId();
    queryClient.clear();
    await supabase.auth.signOut();
  }, []);

  const isFeatureDisabled = useCallback(
    (featureKey: string) => {
      if (!remoteConfig?.disabledFeatures?.length) return false;
      return remoteConfig.disabledFeatures.includes(featureKey.trim().toLowerCase());
    },
    [remoteConfig]
  );

  const updateState = isUpdateAvailableFromConfig(remoteConfig);

  return (
    <AuthStoreContext.Provider
      value={{
        booting,
        session,
        user: session?.user ?? null,
        merchantData,
        activeStoreId,
        isOffline,
        cacheLabel,
        remoteConfig,
        isFeatureDisabled,
        updateState,
        contextError,
        refreshContext,
        switchStore,
        signOut,
        refreshRemoteConfig,
      }}
    >
      {children}
    </AuthStoreContext.Provider>
  );
}

export function useAuthStore(): AuthStoreContextValue {
  const ctx = useContext(AuthStoreContext);
  if (!ctx) {
    throw new Error("useAuthStore must be used inside AuthStoreProvider");
  }
  return ctx;
}
