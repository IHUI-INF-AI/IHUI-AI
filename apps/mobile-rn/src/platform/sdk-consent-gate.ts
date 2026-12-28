// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌‌‌​‌‍‍​‌​​​​​‌‍‍​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍‌‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 三方 SDK 同意后激活桥(2026-12-29 立)。
 *
 * 原生清单已摘除 Firebase / ML Kit / HMS Push / AGConnect 四个启动期自动初始化 Provider,
 * 用户点击隐私政策「同意并继续」后由 App.tsx 调本函数,经 SdkConsentGateModule 一次性显式初始化。
 * 约束:
 *   - 单次调用:重复调用复用同一个 Promise,原生侧还有 AtomicBoolean 兜底;
 *   - 失败不阻断:任何一家初始化异常只打 warn 日志,由后续业务按需自行重试/降级;
 *   - 非 Android 平台直接视为就绪。
 */
import { NativeModules, Platform } from 'react-native'
import { log } from '@ihui/ui-native'

export interface SdkConsentGateResult {
  ok: boolean
  errors: string[]
}

let pending: Promise<SdkConsentGateResult> | null = null

export function activateThirdPartySdksAfterConsent(): Promise<SdkConsentGateResult> {
  if (Platform.OS !== 'android') return Promise.resolve({ ok: true, errors: [] })
  if (pending) return pending
  const mod = NativeModules?.SdkConsentGateModule as
    | { activate?: () => Promise<{ ok?: boolean; errors?: string[] }> }
    | undefined
  if (!mod || typeof mod.activate !== 'function') {
    log.warn('[sdk-consent-gate] 原生模块 SdkConsentGateModule 不可用,跳过同意后 SDK 激活')
    pending = Promise.resolve({ ok: false, errors: ['native-module-missing'] })
    return pending
  }
  pending = Promise.resolve(mod.activate())
    .then((res) => {
      const errors = Array.isArray(res?.errors) ? res.errors : []
      if (errors.length) {
        log.warn('[sdk-consent-gate] 部分 SDK 同意后初始化失败:', errors)
      }
      return { ok: res?.ok !== false && errors.length === 0, errors }
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err)
      log.warn('[sdk-consent-gate] 同意后 SDK 激活调用失败:', message)
      return { ok: false, errors: [message] }
    })
  return pending
}

/** 供单元测试重置单次缓存;生产代码不要调用。 */
export function __resetSdkConsentGateForTest(): void {
  pending = null
}