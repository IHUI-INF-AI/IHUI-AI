// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AppState, I18nManager } from 'react-native'
import { MasterTProvider } from '@ihui/rn-app/features/master/master-i18n'
import { LOCALE_STORAGE_KEY } from '@ihui/shared/constants'
import {
  mergeMessages,
  translate,
  getValueByPath,
  createMissingKeyReporter,
} from '@ihui/i18n/loader'
import { DEFAULT_LOCALE, type Locale, type Messages } from '@ihui/i18n/types'
import { resolveLocaleTag, type LocalePreference } from '@ihui/types'
import { updatePreferences } from '@ihui/api-client'
import { createAsyncStorageTransport } from '../stores/storage-adapter'
import { tokenStore } from '../lib/token'
// shared 通用 + mobile-rn 端 override,mergeMessages 深合并修复浅 spread bug
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'
import sharedEn from '@ihui/i18n/messages/shared/en.json'
import sharedJa from '@ihui/i18n/messages/shared/ja.json'
import sharedKo from '@ihui/i18n/messages/shared/ko.json'
import sharedZhTW from '@ihui/i18n/messages/shared/zh-TW.json'
import zhCN from '@ihui/i18n/messages/mobile-rn/zh-CN.json'
import en from '@ihui/i18n/messages/mobile-rn/en.json'
import ja from '@ihui/i18n/messages/mobile-rn/ja.json'
import ko from '@ihui/i18n/messages/mobile-rn/ko.json'
import zhTW from '@ihui/i18n/messages/mobile-rn/zh-TW.json'
export type { Locale }

// 语言标签解析口径统一收敛在 @ihui/types(2026-12-30:Web/RN 共用一份,避免两套映射漂移)
export { resolveLocaleTag }

const STORAGE_KEY_LEGACY = 'ihui_locale'

// 单例 transport(零运行时开销,AsyncStorage 静态绑定)
const transport = createAsyncStorageTransport()

// ja/ko/zh-TW 保留 zhCN 兜底深合并(原浅 spread 升级为深合并,修复嵌套 namespace 翻译丢失)
const messages: Record<Locale, Messages> = {
  'zh-CN': mergeMessages(sharedZhCN as Messages, zhCN as Messages),
  en: mergeMessages(sharedEn as Messages, en as Messages),
  ja: mergeMessages(sharedJa as Messages, mergeMessages(zhCN as Messages, ja as Messages)),
  ko: mergeMessages(sharedKo as Messages, mergeMessages(zhCN as Messages, ko as Messages)),
  'zh-TW': mergeMessages(sharedZhTW as Messages, mergeMessages(zhCN as Messages, zhTW as Messages)),
}

export { messages, getValueByPath }

const reportMissingKey = createMissingKeyReporter('mobile-rn')

/**
 * 取当前生效的 App 语言(Android 13+ 单应用语言 / iOS 系统语言都会经
 * I18nManager.localeIdentifier 反映出来)。取不到时回落默认中文。
 */
export function detectDeviceLocale(): Locale {
  try {
    const constants = I18nManager.getConstants() as { localeIdentifier?: unknown } | undefined
    return resolveLocaleTag(constants?.localeIdentifier)
  } catch {
    return DEFAULT_LOCALE
  }
}

interface I18nContextValue {
  /** 当前生效语言(跟随系统时为解析后的实际语言) */
  locale: Locale
  /** 用户偏好:具体语言或 'system'(跟随系统) */
  localePreference: LocalePreference
  setLocale: (locale: LocalePreference) => Promise<void>
  t: (key: string, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

/**
 * 组件树外的 locale 切换入口(2026-09-21 立,供 AI 操控桥调用)。
 *
 * 不能只写 storage:那要等下一次挂载才读得到,当前界面纹丝不动 —— 对调用方就是"报成功但
 * 用户什么都没看见"的假成功。真生效必须走 Provider 里那个会 setState 的 setLocale,而它在
 * React 内部,所以由 Provider 挂载时注册进来、卸载时摘掉;拿不到 setter 时调用方须如实失败。
 */
let localeSetter: ((locale: Locale) => void) | null = null

export function registerLocaleSetter(setter: ((locale: Locale) => void) | null): void {
  localeSetter = setter
}

/** 返回 false = 没有挂载中的 I18nProvider(冷启竞态 / 未挂 Provider)。 */
export function requestLocaleChange(locale: Locale): boolean {
  if (!localeSetter) return false
  localeSetter(locale)
  return true
}

// 2026-11-07 DBG-34/36/37: 模块级当前语言镜像,供组件树外的格式化工具读取
// (模块级 fmtDate/formatDateTime 不能用 useI18n)。Provider 每次渲染同步,幂等;
// 未挂 Provider 时回落 DEFAULT_LOCALE,与旧行为(硬编码 zh-CN)一致。
let currentLocale: Locale = DEFAULT_LOCALE

/** 组件树外读取当前语言的唯一入口(工具函数等非 React 上下文用)。 */
export function getCurrentLocale(): Locale {
  return currentLocale
}

/**
 * 组件树外的翻译入口(2026-12-11 立,供非 React 位置的兜底文案用)。
 *
 * 典型场景:`open-external` 的全局失败兜底由端注册在 `appAlert` 旁,那里不是组件,
 * 拿不到 `useI18n()`;而文案又必须随语言变。与 Provider 里的 `t` 同口径:
 * 同一份 messages、同一条 `course.pay` 兼容别名、zh-CN 兜底。
 * 只读 `currentLocale` 的镜像(Provider 每次渲染同步),不触发重渲染 —— 提示语是
 * 一次性动作,不需要响应式。
 */
export function tGlobal(key: string, params?: Record<string, string | number>): string {
  const resolvedKey = key === 'course.pay' ? 'courseDetail.pay' : key
  return translate(messages[currentLocale], resolvedKey, {
    fallback: messages[DEFAULT_LOCALE],
    params,
    locale: currentLocale,
    readableFallback: true,
    onMissingKey: reportMissingKey,
  })
}

export function I18nProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: ReactNode
  /** 冷启动首帧语言:App 入口传入 detectDeviceLocale();不传维持旧行为(中文)。 */
  initialLocale?: Locale
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)
  const [localePreference, setLocalePreferenceState] = useState<LocalePreference>('system')

  useEffect(() => {
    void (async () => {
      // 迁移旧下划线 key 到新连字符 key
      const legacyValue = await transport.getItem(STORAGE_KEY_LEGACY)
      if (legacyValue !== null) {
        const newValue = await transport.getItem(LOCALE_STORAGE_KEY)
        if (newValue === null) {
          await transport.setItem(LOCALE_STORAGE_KEY, legacyValue)
        }
        await transport.removeItem(STORAGE_KEY_LEGACY)
      }
      const stored = await transport.getItem(LOCALE_STORAGE_KEY)
      if (stored === 'system') {
        setLocalePreferenceState('system')
        setLocaleState(detectDeviceLocale())
      } else if (stored && stored in messages) {
        setLocalePreferenceState(stored as Locale)
        setLocaleState(stored as Locale)
      } else {
        setLocalePreferenceState('system')
      }
    })()
  }, [])

  // 「跟随系统」偏好下回到前台时重算设备语言(系统/单应用语言变化后自动生效)
  useEffect(() => {
    if (localePreference !== 'system') return
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      const next = detectDeviceLocale()
      setLocaleState((prev) => (prev === next ? prev : next))
    })
    return () => subscription.remove()
  }, [localePreference])

  const setLocale = useCallback(async (next: LocalePreference) => {
    const effective = next === 'system' ? detectDeviceLocale() : next
    await transport.setItem(LOCALE_STORAGE_KEY, next)
    setLocalePreferenceState(next)
    setLocaleState(effective)
    // 账号级语言偏好上推(2026-12-05):服务端出站文案与通知按
    // user_preferences(group='preferences', key='language') 渲染(apps/api/src/services/i18n-outbound.ts),
    // 而 RN 此前只写 AsyncStorage ⇒ 服务端永远读到空、一律回落 zh-CN:
    // 界面切成英文后收到的邮件仍是中文。只推不拉 —— 语言允许每台设备用另一种,拉取会覆盖本机选择。
    if (tokenStore.getToken()) {
      void updatePreferences({ language: effective }).catch(() => {})
    }
  }, [])

  // 组件树外的 setter 代理保持稳定(只注册一次)
  const setLocaleRef = useRef(setLocale)
  setLocaleRef.current = setLocale
  useEffect(() => {
    registerLocaleSetter((l) => {
      void setLocaleRef.current(l)
    })
    return () => registerLocaleSetter(null)
  }, [])

  // 2026-10-31 定身恢复(30565b6f8e 的 mobile-rn 侧被 9fdbc207ba 回退,同枚第五票):
  // t 包 useCallback + value 走 useMemo —— 内联字面量每次渲染都新建 ⇒ 依赖 value/t 的
  // effect 全部跟着重跑。回归锁 tests/i18n-provider-value-identity.test.tsx。
  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const resolvedKey = key === 'course.pay' ? 'courseDetail.pay' : key
      return translate(messages[locale], resolvedKey, {
        fallback: messages[DEFAULT_LOCALE],
        params,
        locale,
        readableFallback: true,
        onMissingKey: reportMissingKey,
      })
    },
    [locale],
  )

  const value = useMemo<I18nContextValue>(
    () => ({ locale, localePreference, setLocale, t }),
    [locale, localePreference, setLocale, t],
  )

  // 渲染期同步模块级镜像(幂等):locale state 变化必然触发重渲染,镜像随之刷新
  currentLocale = locale

  return (
    <MasterTProvider value={t}>
      <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
    </MasterTProvider>
  )
}

/**
 * 组件树外的静态翻译入口(与 miniapp-taro 的 t() 同形)。
 * 模块级纯函数 / web-stub / 非 React 上下文拿不到 useI18n(),但端内同样要零裸中文;
 * currentLocale 由 I18nProvider 每次渲染同步,locale 切换必然触发整树重渲染,
 * 故这些 JSX 会随所属组件重渲染而刷新,不需要额外订阅。
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const resolvedKey = key === 'course.pay' ? 'courseDetail.pay' : key
  return translate(messages[currentLocale], resolvedKey, {
    fallback: messages[DEFAULT_LOCALE],
    params,
    locale: currentLocale,
    readableFallback: true,
    onMissingKey: reportMissingKey,
  })
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}

/**
 * 可选版本:不在 Provider 子树里的组件(或单测)拿到 null 而不是抛错。
 * 启动屏既可能挂在 App 根(Provider 内),也会被单测单独渲染(Provider 外),
 * 用这个出口让两种场景共用同一份「当前语言」,不再各读一份系统语言。
 */
export function useOptionalI18n(): I18nContextValue | null {
  return useContext(I18nContext)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
