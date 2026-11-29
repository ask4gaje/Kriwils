import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Refresh token disimpan di SecureStore (keychain/keystore) di Android dan iOS,
// karena ini satu-satunya kredensial jangka panjang yang dipegang aplikasi.
// Target rilis aplikasi ini hanya Android (lihat dokumen build), tapi
// expo-secure-store belum mengimplementasikan API ini di web sama sekali
// (melempar error, bukan sekadar kurang aman), jadi cabang web memakai
// localStorage sekadar supaya pratinjau web tidak langsung crash saat boot.
const REFRESH_TOKEN_KEY = 'kriwils_refresh_token';
const isWeb = Platform.OS === 'web';

export async function getRefreshToken(): Promise<string | null> {
  if (isWeb) return globalThis.localStorage?.getItem(REFRESH_TOKEN_KEY) ?? null;
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function setRefreshToken(token: string): Promise<void> {
  if (isWeb) {
    globalThis.localStorage?.setItem(REFRESH_TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

export async function clearRefreshToken(): Promise<void> {
  if (isWeb) {
    globalThis.localStorage?.removeItem(REFRESH_TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
