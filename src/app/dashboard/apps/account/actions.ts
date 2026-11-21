"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { AccountService, PortalSettings } from "@/lib/apps/account/service";

async function verifyInstallation(storeId?: string) {
  const { storeId: ctxStoreId, client } = await getStoreAndClient();
  const targetStoreId = storeId || ctxStoreId;
  const appService = new AppMarketService(client);
  const installed = await appService.isAppInstalled(targetStoreId, "account");
  if (!installed) {
    throw new Error("Account application is not installed on this store");
  }
  return { supabase: client, appService, storeId: targetStoreId };
}

export async function getAccountOverviewAction(storeId: string) {
  try {
    const { supabase, appService } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    const [settings, analytics, privacyRequests, portalNav] = await Promise.all([
      service.getSettings(storeId),
      service.getAccountAnalytics(storeId),
      service.getPrivacyRequests(storeId),
      service.getPortalNavigation(storeId, appService),
    ]);

    return {
      success: true,
      settings,
      analytics,
      privacyRequests,
      portalNav,
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function updatePortalSettingsAction(
  storeId: string,
  updates: Partial<PortalSettings>
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    const updated = await service.updateSettings(storeId, updates);
    return { success: true, settings: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getCustomerAddressesAction(storeId: string, customerId: string) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    const addresses = await service.getAddresses(storeId, customerId);
    return { success: true, addresses };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function saveCustomerAddressAction(
  storeId: string,
  customerId: string,
  address: any
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    const result = await service.addAddress(storeId, customerId, address);
    return { success: true, address: result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteCustomerAddressAction(
  storeId: string,
  customerId: string,
  addressId: string
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    await service.deleteAddress(storeId, customerId, addressId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function setDefaultAddressAction(
  storeId: string,
  customerId: string,
  addressId: string
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    await service.setDefaultAddress(storeId, customerId, addressId);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getCustomerOrdersAction(storeId: string, customerId: string) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    const orders = await service.getCustomerOrders(storeId, customerId);
    return { success: true, orders };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function submitPrivacyRequestAction(
  storeId: string,
  customerId: string,
  type: "data_export" | "account_deletion",
  notes?: string
) {
  try {
    const { supabase } = await verifyInstallation(storeId);
    const service = new AccountService(supabase);
    const request = await service.submitPrivacyRequest(storeId, customerId, type, notes);
    return { success: true, request };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
