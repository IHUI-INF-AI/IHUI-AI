// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主题系统 — 小程序端浅色/深色/跟随系统(2026-09-03 立)
 *
 * 根治:settings 页此前仅写 storage('theme'),全仓无消费方 → 主题设置从未生效。
 *
 * 架构(与 web 端 tokens.css 亮/暗双套 token 同源):
 * - 偏好:'auto' | 'light' | 'dark',存 storage THEME_STORAGE_KEY(settings/theme.tsx 写入)
 * - 解析:auto → 系统主题(getSystemInfoSync().theme,fallback 'light')
 * - 内容区:页面根容器 <ThemeRoot> 挂 .dark 类 → app.css 的 .dark 变量块随子树生效
 * - 原生 chrome:setNavigationBarColor / setTabBarStyle / setBackgroundColor 动态切换,
 *   色值与 token 严格对齐(原生 API 不支持 CSS var,豁免于样式守门)
 *
 * 已知边界(P2 增强,不阻塞本期):
 * - 未开启 app.json "darkmode": true(需配套 theme.json,Taro 编译链路待验证),
 *   auto 模式在运行期系统切换时不实时;启动时正确解析,手动 light/dark 全程生效。
 * - wx.setNavigationBarColor 在 iOS 需用户触摸后才可调用 → 启动时尽力设置,
 *   ThemeRoot 每次 useDidShow 重放(fail 静默,幂等)。
 */

import Taro from '@tarojs/taro'
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useDidShow } from '@tarojs/taro'
import { getPreferences, updatePreferences } from '@ihui/api-client'

import { TOKEN_STORAGE_KEY } from '../constants/storage'

export type ThemePreference = 'auto' | 'light' | 'dark'
type ResolvedTheme = 'light' | 'dark'

/** 页面/窗口底色 —— 供根容器 inline 兜底(小程序分包里 `@theme` 变量可能不落在 page 上)。 */
export function themeWindowBg(resolved: ResolvedTheme): string {
  return THEME_CHROME[resolved].windowBg
}

/** settings/theme.tsx 共用同一 storage key(2026-09-03 起统一从本模块导入) */
export const THEME_STORAGE_KEY = 'theme'
/** 主题变化事件(eventCenter 广播,ThemeRoot 订阅) */
const THEME_EVENT = 'theme:changed'

const THEME_PREFERENCES: readonly ThemePreference[] = ['auto', 'light', 'dark']

/* ─── 原生 chrome 色值(与 packages/design-tokens tokens.css 严格对齐)───
 * light: background hsl(0 0% 96.1%) = #f5f5f5;primary 亮色 tabBar 同 app.config.ts 既有值
 * dark:  background ≈ #262626;card hsl(0 0% 10%) = #1a1a1a;
 *        muted-foreground hsl(0 0% 63.9%) = #a3a3a3
 */
const THEME_CHROME: Record<
  ResolvedTheme,
  {
    navBg: string
    navFront: string
    windowBg: string
    tabColor: string
    tabSelected: string
    tabBg: string
    tabBorder: 'white' | 'black'
  }
> = {
  light: {
    navBg: '#ffffff',
    navFront: '#000000',
    windowBg: '#f5f5f5',
    tabColor: '#686868',
    tabSelected: '#0a0a0a',
    tabBg: '#ffffff',
    tabBorder: 'white',
  },
  dark: {
    navBg: '#262626',
    navFront: '#ffffff',
    windowBg: '#262626',
    tabColor: '#8e8e8e',
    tabSelected: '#fafafa',
    tabBg: '#1a1a1a',
    tabBorder: 'black',
  },
}

/* ─── 偏好读写 ─── */

export function getThemePreference(): ThemePreference {
  try {
    const saved = Taro.getStorageSync(THEME_STORAGE_KEY)
    return THEME_PREFERENCES.includes(saved as ThemePreference)
      ? (saved as ThemePreference)
      : 'light'
  } catch {
    return 'light'
  }
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'auto') {
    try {
      const info = Taro.getSystemInfoSync()
      return info.theme === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  }
  return preference
}

/* ─── 原生 chrome 切换(幂等;单 API 失败不影响其余)─── */

function applyThemeChrome(resolved: ResolvedTheme): void {
  const c = THEME_CHROME[resolved]
  try {
    void Taro.setBackgroundColor({ backgroundColor: c.windowBg }).catch(() => {})
  } catch {
    // ignore
  }
  try {
    void Taro.setNavigationBarColor({ frontColor: c.navFront, backgroundColor: c.navBg }).catch(
      () => {},
    )
  } catch {
    // iOS 未触摸时 fail,由 ThemeRoot useDidShow 重放
  }
  // H5 没有原生 tabBar:调用必失败(setTabBarStyle:fail),142 条 unhandledrejection
  // 会污染控制台并进错误上报;直接把这条腿挡在环境判断外。
  if (process.env.TARO_ENV !== 'h5') {
    try {
      void Taro.setTabBarStyle({
        color: c.tabColor,
        selectedColor: c.tabSelected,
        backgroundColor: c.tabBg,
        borderStyle: c.tabBorder,
      }).catch(() => {})
    } catch {
      // 非 tabBar 页面调用 fail,静默
    }
  }
}

/* ─── 广播 ─── */

function notifyThemeChanged(resolved: ResolvedTheme): void {
  try {
    Taro.eventCenter.trigger(THEME_EVENT, resolved)
  } catch {
    // ignore
  }
}

/* ─── 设置入口(settings 页调用;app 启动初始化复用)─── */

export function setThemePreference(preference: ThemePreference): ResolvedTheme {
  try {
    Taro.setStorageSync(THEME_STORAGE_KEY, preference)
  } catch {
    // storage 写失败仍继续应用本次会话
  }
  const resolved = resolveTheme(preference)
  applyThemeChrome(resolved)
  notifyThemeChanged(resolved)
  // 账号级云同步(2026-12-05):失败静默 —— 主题是"看起来怎样",不该因为网络
  // 不通就弹错;本地已生效,下次进设置页再改还会重试。
  void pushThemeToCloud(preference)
  return resolved
}

/* ─── 账号级云同步(2026-12-05 立)──────────────────────────────────────────
 *
 * 通道:`GET/PUT /api/settings/preferences`(group='preferences', key='theme'),
 * 与 Web 端 `ThemeCloudSync`、侧边栏 `navTiers` 同一张表同一对函数,零迁移。
 *
 * 值域映射是这一层最容易出错的地方:
 *   小程序内部用 'auto'(跟着微信的深色模式走),Web/next-themes 用 'system'。
 *   云端**统一存 system/light/dark** —— 存 'auto' 会让 Web 端读到一个它不认识的值,
 *   存 'system' 会让这一端读到不认识的值。所以只在出入口各转一次,存储与 UI 都不变。
 *
 * 冲突规则与 navTiers 一致:远端为准,本地只作首屏。小程序拿不到"用户在别的端
 * 刚刚改过"这种事件,只能在下一次启动/进设置页时对齐。
 */

const THEME_PREF_KEY = 'theme'

/** 小程序内部偏好 → 云端值。'auto' 与 'system' 是同义,只在存储格式上不同。 */
function toCloudTheme(preference: ThemePreference): 'light' | 'dark' | 'system' {
  return preference === 'auto' ? 'system' : preference
}

/** 云端值 → 小程序内部偏好。不认识的返回 null(宁可不动,也不猜)。 */
function fromCloudTheme(value: unknown): ThemePreference | null {
  if (value === 'system') return 'auto'
  if (value === 'light' || value === 'dark') return value
  return null
}

function hasSession(): boolean {
  try {
    // 只判"本地有没有票",不读 `utils/auth` 的 tokenStore(2026-12-05)。
    // 原因:`utils/auth` 在**模块初始化时**就会 `getStorageSync(TOKEN_KEY)`,
    // 任何只 mock 了部分 Taro API 的测试只要在导入图里碰到它,收集期就整片失败
    // (实测 5 个文件:`rn-compat/animated` / `rn-compat/share` / `xsui-010-easing`
    // / `scroll-edge-fades` / `b-group-slots`)。而这里要的只是"有没有登录态",
    // 用来决定要不要往云端推主题 —— 判错只会少同步一次,不会写坏数据。
    return Taro.getStorageSync(TOKEN_STORAGE_KEY) !== ''
  } catch {
    return false
  }
}

/** 上行失败静默;调用方已应用本地值,这里只补云端。 */
async function pushThemeToCloud(preference: ThemePreference): Promise<void> {
  if (!hasSession()) return
  try {
    await updatePreferences({ [THEME_PREF_KEY]: toCloudTheme(preference) })
  } catch {
    // 离线/未登录/服务端拒绝:保持本地,下次改主题再推
  }
}

/**
 * 启动时把云端主题拉到本端(2026-12-05 立)。
 *
 * 只在**已登录**时拉:未登录拉到的是上一次别人的或空,不如不拉。
 * 拉不到/值不认识 ⇒ 什么都不做,继续用本地偏好,绝不写一个默认值覆盖用户选择。
 */
async function pullThemeFromCloud(): Promise<void> {
  if (!hasSession()) return
  let remote: string | null | undefined
  try {
    const res = await getPreferences()
    if (!res.success) return
    remote = res.data.settings[THEME_PREF_KEY]
  } catch {
    return
  }
  const preference = fromCloudTheme(remote)
  if (!preference) return
  if (preference === getThemePreference()) return
  // 应用远端值但不回推:本次变化来自云端,推回去只会把另一台设备再改一遍
  try {
    Taro.setStorageSync(THEME_STORAGE_KEY, preference)
  } catch {
    // storage 不可用:仍然把这一屏的 chrome 对齐,至少用户看得见变化
  }
  const resolved = resolveTheme(preference)
  applyThemeChrome(resolved)
  notifyThemeChanged(resolved)
}

/* ─── App 启动初始化(App.tsx 的 ThemeInitHandler 调用)─── */

let themeListenerRegistered = false

export function initTheme(): void {
  const preference = getThemePreference()
  applyThemeChrome(resolveTheme(preference))

  // 已登录时把云端主题拉下来对齐(2026-12-05):失败/未登录/无云端值都静默,
  // 这一屏仍按本地偏好渲染,不会因为网络慢就白屏或闪一下默认色。
  void pullThemeFromCloud()

  if (themeListenerRegistered) return
  themeListenerRegistered = true
  // 系统主题切换:手动偏好下重放 chrome 防原生重置;auto 下随系统
  try {
    Taro.onThemeChange(() => {
      const resolved = resolveTheme(getThemePreference())
      applyThemeChrome(resolved)
      notifyThemeChanged(resolved)
    })
  } catch {
    // H5 / 低版本基础库无此 API,静默
  }
}

/* ─── 非 chrome 组件消费主题 hook(叶子组件用,无副作用)─── */

/** 订阅主题事件并返回当前解析后的主题 + 状态设置器（根容器需要设置器同步本地偏好切换）。 */
function useResolvedThemeState(): [ResolvedTheme, Dispatch<SetStateAction<ResolvedTheme>>] {
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(getThemePreference()))

  useEffect(() => {
    const handler = (next: unknown) => {
      if (next === 'dark' || next === 'light') setResolved(next)
    }
    Taro.eventCenter.on(THEME_EVENT, handler)
    return () => {
      try {
        Taro.eventCenter.off(THEME_EVENT, handler)
      } catch {
        // ignore
      }
    }
  }, [])

  return [resolved, setResolved]
}

/** 订阅主题事件并返回当前解析后的主题，供所有叶子组件与根容器共用一份订阅逻辑。 */
export function useResolvedTheme(): ResolvedTheme {
  return useResolvedThemeState()[0]
}

/** 订阅主题事件并返回当前偏好档（系统主题切换/云端回写后同样触发重渲染）。 */
export function useThemePreference(): ThemePreference {
  const [preference, setPreference] = useState<ThemePreference>(() => getThemePreference())

  useEffect(() => {
    const sync = () => setPreference(getThemePreference())
    Taro.eventCenter.on(THEME_EVENT, sync)
    return () => {
      try {
        Taro.eventCenter.off(THEME_EVENT, sync)
      } catch {
        // ignore
      }
    }
  }, [])

  return preference
}

export function useAppTheme(): { resolved: ResolvedTheme } {
  return { resolved: useResolvedTheme() }
}

/* ─── 页面根容器 hook(ThemeRoot 使用)─── */

export function useThemeRoot(): {
  resolved: ResolvedTheme
  themeClass: string
  applyPreference: (preference: ThemePreference) => void
} {
  const [resolved, setResolved] = useResolvedThemeState()

  // 页面每次显示时重放 chrome(iOS setNavigationBarColor 需触摸后;幂等)
  useDidShow(() => {
    applyThemeChrome(resolved)
  })

  // resolved 变化时同步 chrome
  useEffect(() => {
    applyThemeChrome(resolved)
  }, [resolved])

  const applyPreference = useCallback((preference: ThemePreference) => {
    const next = setThemePreference(preference)
    setResolved(next)
  }, [])

  return { resolved, themeClass: resolved === 'dark' ? 'dark' : '', applyPreference }
}
