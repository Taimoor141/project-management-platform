import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

type WebStorageArea = "local" | "session";

function getWebStorage(area: WebStorageArea) {
  if (typeof window === "undefined") return null;
  return area === "session" ? window.sessionStorage : window.localStorage;
}

export async function getAppStorageItem(key: string, webArea: WebStorageArea = "local") {
  if (Platform.OS === "web") return getWebStorage(webArea)?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function setAppStorageItem(key: string, value: string, webArea: WebStorageArea = "local") {
  if (Platform.OS === "web") {
    const storage = getWebStorage(webArea);
    if (!storage) throw new Error("Browser storage is unavailable outside the web runtime.");
    storage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteAppStorageItem(key: string, webArea: WebStorageArea = "local") {
  if (Platform.OS === "web") {
    const storage = getWebStorage(webArea);
    if (!storage) throw new Error("Browser storage is unavailable outside the web runtime.");
    storage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
