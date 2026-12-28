// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { updatePreferences } from '@ihui/api-client'
import {
  writeLocaleCookie,
  readLocaleCookie,
  isSupportedLocale,
  type LocaleCode,
} from '@/lib/locale-cookie'

/** 语言码集合以 @/lib/locale-cookie 为唯一定义处(SSR 侧要用同一份) */
export type Language = LocaleCode

interface LanguageState {
  locale: Language
  /** 是否已完成初始化（避免 hydration mismatch） */
  initialized: boolean
  setLocale: (locale: Language) => void
  setInitialized: (v: boolean) => void
}

/** 语言切换 Store，持久化语言偏好（与 next-intl 配合使用） */
export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      locale: 'zh-CN',
      initialized: false,

      setLocale: (locale) => {
        set({ locale })
        // 偏好必须同时落到 cookie,否则 SSR 首帧 lang 永远是 zh-CN(见 @/lib/locale-cookie)
        writeLocaleCookie(locale)
        // 账号级语言偏好上推(2026-12-05):服务端出站文案与按用户语言渲染的通知读的是
        // user_preferences(group='preferences', key='language')(apps/api/src/services/i18n-outbound.ts)。
        // 此前后端只写 localStorage 与 cookie,服务端永远读到空 ⇒ 一律回落 zh-CN:
        // 用户把界面切成英文后,收到的邮件/系统通知仍是中文。
        // 只推不拉:语言允许「这台设备用另一种」是合理偏好,拉取会把本机选择覆盖掉;
        // 推送只为让服务端有一个确定的取值。未登录时 fetchApi 不带令牌、静默失败,不影响界面。
        if (typeof window !== 'undefined') {
          void updatePreferences({ language: locale }).catch(() => {})
        }
      },
      setInitialized: (initialized) => set({ initialized }),
    }),
    {
      name: 'ihui-language',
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
// 修法:模块加载时就地**同步**读取 localStorage/cookie 恢复 locale,抢在任何写盘之前。
if (typeof window !== 'undefined') {
  let persistedLocale: unknown = null
  try {
    const raw = window.localStorage.getItem('ihui-language')
    if (raw) persistedLocale = (JSON.parse(raw) as { state?: { locale?: unknown } }).state?.locale ?? null
  } catch {
    persistedLocale = null
  }
  if (isSupportedLocale(persistedLocale)) {
    // 同步恢复持久化偏好（随后 rehydrate 完成会以同一值写回，无差异）
    if (useLanguageStore.getState().locale !== persistedLocale) {
      useLanguageStore.setState({ locale: persistedLocale })
    }
  } else {
    // 本地无持久化偏好、但 cookie 里有语言(用户清过 localStorage / 换过 profile,
    // 而 cookie 是 SSR 唯一读得到的真值)时,以 cookie 为准。播种走原生 setState 而非 setLocale:
    // 这不是用户改主意,是一次静默纠偏,不该把 cookie 里捡回来的旧值当成新偏好推给服务端。
    const seeded = readLocaleCookie()
    if (isSupportedLocale(seeded)) {
      useLanguageStore.setState({ locale: seeded })
      writeLocaleCookie(seeded)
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
