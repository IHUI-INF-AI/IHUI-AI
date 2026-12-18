// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 华为 HMS Push 的平台适配层。
 *
 * 与 use-push 的边界：本文件只拿 token，不发服务端注册；FCM/Expo 仍是主链，
 * 只有华为设备且 HMS Core 可用时才切到 HMS token，避免非华为 ROM 拿不到 token
 * 就把整个推送注册判失败。
 */
import { NativeModules, Platform } from 'react-native'
import { log } from '@ihui/ui-native'

/** AGC 应用 ID，不是 secret；可用构建期 env 覆盖。 */
export const HUAWEI_PUSH_APP_ID = process.env.EXPO_PUBLIC_HUAWEI_PUSH_APP_ID || '115751745'

interface HuaweiPushNativeModule {
  getStatus(): Promise<{ available: boolean; errorCode?: number }>
  getToken(appId: string): Promise<string>
  deleteToken(appId: string): Promise<boolean>
}

function nativeModule(): HuaweiPushNativeModule | null {
  if (Platform.OS !== 'android') return null
  return (NativeModules.HuaweiPushModule as HuaweiPushNativeModule | undefined) ?? null
}

/** HMS Core 是否可用；不可用不抛错，交给调用方回落 FCM。 */
export async function getHuaweiPushStatus(): Promise<{ available: boolean; errorCode?: number }> {
  const mod = nativeModule()
  if (!mod) return { available: false }
  try {
    return await mod.getStatus()
  } catch {
    return { available: false }
  }
}

/** 取 HMS token；取不到返回 null，绝不阻断 FCM 兜底。 */
export async function getHuaweiPushToken(): Promise<string | null> {
  const mod = nativeModule()
  if (!mod) return null
  try {
    const status = await mod.getStatus()
    if (!status.available) return null
    const token = await mod.getToken(HUAWEI_PUSH_APP_ID)
    return token?.trim() ? token : null
  } catch (err) {
    log.warn('[push] 华为 HMS token 获取失败，回落 FCM', err)
    return null
  }
}

/** 注销设备时尽力删除 HMS token；失败只告警。 */
export async function deleteHuaweiPushToken(): Promise<void> {
  const mod = nativeModule()
  if (!mod) return
  try {
    await mod.deleteToken(HUAWEI_PUSH_APP_ID)
  } catch (err) {
    log.warn('[push] 删除 HMS token 失败', err)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
