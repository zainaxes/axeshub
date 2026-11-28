import * as SecureStore from "expo-secure-store";

const CHUNK_SIZE = 1800;
const ACTIVE_STORE_KEY = "axeshub_active_store_id";

function sanitizeKey(key: string): string {
  // SecureStore keys only allow alphanumeric, '.', '-', and '_'
  return key.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export const chunkedSecureStorage = {
  async getItem(rawKey: string): Promise<string | null> {
    const key = sanitizeKey(rawKey);
    try {
      const countRaw = await SecureStore.getItemAsync(`${key}.chunks`);
      if (countRaw) {
        const count = Number(countRaw);
        if (Number.isInteger(count) && count > 0) {
          const parts: string[] = [];
          for (let i = 0; i < count; i += 1) {
            const chunk = await SecureStore.getItemAsync(`${key}.c${i}`);
            if (chunk === null) return null;
            parts.push(chunk);
          }
          return parts.join("");
        }
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async setItem(rawKey: string, value: string): Promise<void> {
    const key = sanitizeKey(rawKey);
    await this.removeItem(rawKey);
    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }
    for (let i = 0; i < chunks.length; i += 1) {
      await SecureStore.setItemAsync(`${key}.c${i}`, chunks[i]);
    }
    await SecureStore.setItemAsync(`${key}.chunks`, String(chunks.length));
  },

  async removeItem(rawKey: string): Promise<void> {
    const key = sanitizeKey(rawKey);
    try {
      const countRaw = await SecureStore.getItemAsync(`${key}.chunks`);
      if (countRaw) {
        const count = Number(countRaw);
        if (Number.isInteger(count) && count > 0) {
          for (let i = 0; i < count; i += 1) {
            await SecureStore.deleteItemAsync(`${key}.c${i}`);
          }
        }
        await SecureStore.deleteItemAsync(`${key}.chunks`);
      }
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore cleanup failures
    }
  },
};

export async function getStoredActiveStoreId(): Promise<string | null> {
  return chunkedSecureStorage.getItem(ACTIVE_STORE_KEY);
}

export async function setStoredActiveStoreId(storeId: string): Promise<void> {
  await chunkedSecureStorage.setItem(ACTIVE_STORE_KEY, storeId);
}

export async function clearStoredActiveStoreId(): Promise<void> {
  await chunkedSecureStorage.removeItem(ACTIVE_STORE_KEY);
}
