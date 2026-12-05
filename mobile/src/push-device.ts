import * as SecureStore from 'expo-secure-store'

const key = 'coding-hub-learn.push-device.v1'
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

export const storedPushDevice = () => SecureStore.getItemAsync(key, options)
export const rememberPushDevice = (token: string) => SecureStore.setItemAsync(key, token, options)
export const forgetPushDevice = () => SecureStore.deleteItemAsync(key, options)
