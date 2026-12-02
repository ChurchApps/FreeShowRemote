import * as SecureStore from 'expo-secure-store'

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
      // ignored
    }
  },
  async clear(host: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(keyFor(host))
    } catch {
      // ignored
    }
  },
}
