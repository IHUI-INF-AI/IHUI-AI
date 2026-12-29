// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/expo-notifications.ts —— `expo-notifications` 在小程序端的承载。
 *
 * 小程序推送走微信/支付宝订阅消息（见端内 `utils/push-init`），没有 Expo 推送 token
 * 与原生通知渠道。这里保留 RN 调用面的最小同形实现：权限查询如实返回未授权，
 * 渠道创建/事件订阅安全空转，取 token 与本地排程明确报错，让调用方走既有降级分支。
 */
export const AndroidImportance = {
  MIN: 1,
  LOW: 2,
  DEFAULT: 3,
  HIGH: 4,
  MAX: 5,
  NONE: 0,
} as const

export interface PermissionResponse {
  granted: boolean
  status: 'granted' | 'denied' | 'undetermined'
  canAskAgain: boolean
  expires: 'never'
}

const DENIED: PermissionResponse = {
  granted: false,
  status: 'denied',
  canAskAgain: false,
  expires: 'never',
}

export function setNotificationHandler(_handler: unknown): void {}

export async function getPermissionsAsync(): Promise<PermissionResponse> {
  return DENIED
}

export async function requestPermissionsAsync(): Promise<PermissionResponse> {
  return DENIED
}

export async function setNotificationChannelAsync(_channelId: string, _channel: unknown): Promise<void> {}

export async function getDevicePushTokenAsync(): Promise<{ type: string; data: string }> {
  throw new Error('小程序端没有 Expo/FCM 设备令牌，推送走平台订阅消息')
}

export async function getExpoPushTokenAsync(): Promise<{ type: string; data: string }> {
  throw new Error('小程序端没有 Expo 推送令牌，推送走平台订阅消息')
}

export function addNotificationReceivedListener(_listener: (notification: unknown) => void): {
  remove: () => void
} {
  return { remove: () => undefined }
}

export function addNotificationResponseReceivedListener(
  _listener: (response: unknown) => void,
): { remove: () => void } {
  return { remove: () => undefined }
}

export async function getLastNotificationResponseAsync(): Promise<null> {
  return null
}

export async function scheduleNotificationAsync(_request: unknown): Promise<never> {
  throw new Error('小程序端不支持本地通知排程，请使用平台订阅消息')
}

export async function cancelAllScheduledNotificationsAsync(): Promise<void> {}
export async function dismissAllNotificationsAsync(): Promise<void> {}
export async function getBadgeCountAsync(): Promise<number> {
  return 0
}
export async function setBadgeCountAsync(_count: number): Promise<boolean> {
  return false
}

export const Notifications = {
  AndroidImportance,
  setNotificationHandler,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  getDevicePushTokenAsync,
  getExpoPushTokenAsync,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
  scheduleNotificationAsync,
  cancelAllScheduledNotificationsAsync,
  dismissAllNotificationsAsync,
  getBadgeCountAsync,
  setBadgeCountAsync,
}

export default Notifications
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
