// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { updatePreferences } from '@ihui/api-client'
import {
  DEFAULT_LOCALE,
  isLocalePreference,
  resolveLocaleFromTags,
  SYSTEM_LOCALE,
  type LocalePreference,
} from '@ihui/types'
import { writeLocaleCookie, type LocaleCode } from '@/lib/locale-cookie'

/** 语言码集合以 @/lib/locale-cookie 为唯一定义处(SSR 侧要用同一份) */
export type Language = LocaleCode
export type LanguagePreference = LocalePreference

const LANGUAGE_STORAGE_KEY = 'ihui-language'

function readBrowserLocaleTags(): readonly string[] {
  if (typeof navigator === 'undefined') return []
  const langs = (navigator as Navigator & { languages?: readonly string[] }).languages
  if (Array.isArray(langs) && langs.length > 0) return langs
  const single = navigator.language
  return single ? [single] : []
}

/** 跟随系统:浏览器/操作系统语言 → 受支持 Locale(与 SSR 共用同一份 resolveLocaleFromTags) */
export function detectSystemLocale(): Language {
  return resolveLocaleFromTags(readBrowserLocaleTags())
}

interface PersistedLanguageState {
  locale?: unknown
  preference?: unknown
  initialized?: unknown
}

function readPersistedLanguageState(): PersistedLanguageState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: PersistedLanguageState } | null
    return parsed?.state ?? null
  } catch {
    return null
  }
}

function mirrorLocaleCookie(locale: Language, preference: LanguagePreference): void {
  writeLocaleCookie(locale, preference === SYSTEM_LOCALE ? 'system' : 'user')
}

function pushLanguagePreference(locale: Language): void {
  if (typeof window === 'undefined') return
  // 账号级语言偏好上推(2026-12-05):服务端出站文案与按用户语言渲染的通知读的是
  // user_preferences(group='preferences', key='language')(apps/api/src/services/i18n-outbound.ts)。
  // 只推不拉:语言允许「这台设备用另一种」是合理偏好,拉取会把本机选择覆盖掉;
  // 推送只为让服务端有一个确定的取值。未登录时 fetchApi 不带令牌、静默失败,不影响界面。
  void updatePreferences({ language: locale }).catch(() => {})
}

interface LanguageState {
  locale: Language
  /** 用户偏好:某语言 = 显式选择(写 locale_source=user);system = 跟随系统(仅 system 缓存) */
  preference: LanguagePreference
  /** 是否已完成初始化（避免 hydration mismatch） */
  initialized: boolean
  setLocale: (locale: Language) => void
  setSystemPreference: () => void
  syncSystemLocale: () => void
  setInitialized: (v: boolean) => void
}

/** 语言切换 Store，持久化语言偏好（与 next-intl 配合使用） */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set, get) => ({
      locale: DEFAULT_LOCALE,
      preference: SYSTEM_LOCALE,
      initialized: false,

      setLocale: (locale) => {
        // 用户明确选择 → 长期固定该语言,不再被浏览器语言变化覆盖
        set({ locale, preference: locale })
        // 偏好必须同时落到 cookie,否则 SSR 首帧 lang 永远是 zh-CN(见 @/lib/locale-cookie)
        mirrorLocaleCookie(locale, locale)
        pushLanguagePreference(locale)
      },
      setSystemPreference: () => {
        const next = detectSystemLocale()
        set({ locale: next, preference: SYSTEM_LOCALE })
        mirrorLocaleCookie(next, SYSTEM_LOCALE)
        pushLanguagePreference(next)
      },
      syncSystemLocale: () => {
        if (get().preference !== SYSTEM_LOCALE) return
        const next = detectSystemLocale()
        const changed = get().locale !== next
        if (changed) set({ locale: next })
        mirrorLocaleCookie(next, SYSTEM_LOCALE)
        if (changed) pushLanguagePreference(next)
      },
      setInitialized: (initialized) => set({ initialized }),
    }),
    {
      name: LANGUAGE_STORAGE_KEY,
      storage: createJSONStorage(() =>
        typeof window !== 'undefined'
          ? window.localStorage
          : { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      ),
    },
  ),
)

// 冷启动恢复与播种（2026-12-11 修复刷新回退中文）:
// zustand persist 的 rehydrate 是异步 Promise,首帧 store 恒为默认 zh-CN;而 I18nProvider
// 挂载即 setInitialized(true) 触发 persist 写盘 —— 若 rehydrate 尚未完成,会把还没恢复的
// zh-CN 覆写回 localStorage ⇒ 用户切英文后刷新页面语言回退中文(第 37 轮实测复现:
// 同一 context 连续访问 7 页,lang 在 en/zh-CN 之间随机漂移)。
// 修法:模块加载时就地**同步**恢复偏好,抢在任何写盘之前。
//
// 2026-12-30 根治繁体残留(李总要求「彻底根治」):
// 旧版本 localStorage 只存了裸 `locale`、没有 `preference`;历史测试/共享浏览器误触留下的
// zh-TW 会被永久当成"用户真值",cookie 也只存了裸 locale 无法分辨来源。
// 现在:
// - 有 preference 的才是新版可信偏好(system 或显式语言),显式语言继续长期保留;
// - 旧版裸 locale 与无来源标记的旧 cookie 一律判为不可信遗留,不再读取,统一跟随系统语言
//   (浏览器 zh-CN → 简体中文)并回写新版结构 + 带 locale_source 的 cookie;
// - 静默迁移不上推服务端(不是用户改主意)。
if (typeof window !== 'undefined') {
  const persisted = readPersistedLanguageState()
  const persistedPreference = persisted?.preference
  let nextLocale: Language
  let nextPreference: LanguagePreference
  if (isLocalePreference(persistedPreference)) {
    nextPreference = persistedPreference
    nextLocale = persistedPreference === SYSTEM_LOCALE ? detectSystemLocale() : persistedPreference
  } else {
    nextPreference = SYSTEM_LOCALE
    nextLocale = detectSystemLocale()
  }
  useLanguageStore.setState({ locale: nextLocale, preference: nextPreference })
  mirrorLocaleCookie(nextLocale, nextPreference)
  // 同步改写持久化原值,防止随后 rehydrate 把旧 locale(zh-TW)重新灌回 store
  if (persisted) {
    try {
      const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { state?: Record<string, unknown> } | null
        if (parsed && typeof parsed === 'object') {
          parsed.state = { ...(parsed.state ?? {}), locale: nextLocale, preference: nextPreference }
          window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify(parsed))
        }
      }
    } catch {
      // 存储不可用时忽略:内存态与 cookie 已纠正,不能阻断页面启动
    }
  }
}

// 暴露给 E2E 测试用(window.__IHUI_LANGUAGE_STORE__),仅在非生产环境挂载,
// 避免生产 bundle 多余的全局属性。E2E 通过 useLanguageStore.getState().setLocale()
// 直接更新 locale,无需 reload 等待 zustand persist rehydrate。
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  ;(
    window as unknown as { __IHUI_LANGUAGE_STORE__?: typeof useLanguageStore }
  ).__IHUI_LANGUAGE_STORE__ = useLanguageStore
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
