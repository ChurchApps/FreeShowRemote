import * as SecureStore from 'expo-secure-store'

/** Keeps each computer's FreeShow API password in the device's secure storage, never in plain settings. */
const keyFor = (host: string) => `freeshow_api_password_${host.replace(/[^A-Za-z0-9._-]/g, '_')}`

export const apiPasswordStore = {
  async get(host: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(keyFor(host))
    } catch {
      return null
    }
  },
  async set(host: string, password: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(keyFor(host), password)
    } catch {
      // Remembering is a convenience; the session still works without it.
    }
  },
  async clear(host: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(keyFor(host))
    } catch {
      // Nothing to forget.
    }
  },
}
