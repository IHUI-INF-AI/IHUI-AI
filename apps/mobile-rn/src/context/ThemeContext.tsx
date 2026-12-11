// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mobile-rn ThemeContext — 基于 @ihui/shared/stores createThemeStore 工厂
 *
 * 2026-07-27 重构:删除本地 AsyncStorage + useState 实现,改用跨端共享工厂。
 * - 持久化 key 统一为 'ihui-theme'(与 web/miniapp-taro/extension 一致,消除 'ihui_theme' 漂移)
 * - 暴露 useTheme() API 保持向后兼容(themeMode / resolvedTheme / setThemeMode)
 * - 内部 zustand store 支持 accentColor / fontSize / highContrast 等扩展(暂未暴露,后续按需启用)
 * - zustand persist 自动异步 hydrate,无需手动 useEffect 读 storage
 *
 * 调用方零修改(RootNavigator/ProfileScreen/SettingsScreen/SharedDemoScreen 共 4 处)。
 */
import { Appearance, AppState, useColorScheme } from 'react-native'
import { useCallback, useEffect, type ReactNode } from 'react'
import { getPreferences, updatePreferences } from '@ihui/api-client'
import { createThemeStore, type ThemeMode } from '@ihui/shared/stores'
import { AppColorSchemeProvider } from '@ihui/rn-app'
import { createAsyncStorageTransport } from '../stores/storage-adapter'
import { commitRnSkin, commitRnTheme, currentRnSkin, reloadForTheme } from '../theme/active-tokens'
import { syncNativeWindColorScheme, syncWindowColorScheme } from '../theme/color-scheme-sync'
import { tokenStore } from '../lib/token'

// 全局单例 store(自动持久化到 AsyncStorage,默认 key = 'ihui-theme',与 web/miniapp-taro/extension 一致)
export const themeStore = createThemeStore({
  transport: createAsyncStorageTransport(),
  initialTheme: 'system',
})

/* ─── 账号级主题云同步(2026-12-05 立)───────────────────────────────────────
 *
 * 通道:`GET/PUT /api/settings/preferences`(group='preferences', key='theme'),
 * 与 Web 端 `ThemeCloudSync`、小程序 `lib/theme.ts`、侧边栏 `navTiers` 同一张表。
 * 值域三端一致('light'/'dark'/'system'),不需要像小程序那样在出入口做 'auto' 映射。
 *
 * 为什么拉取放在 AppState 回前台时再试一次:token 是异步水合的,冷启动那一下
 * `getToken()` 往往还是 null,只在挂载时拉一次等于"登录用户永远拉不到"。
 *
 * 为什么应用远端值要重载 JS 而不是只 setState:RN 全端 86 个文件在 StyleSheet.create
 * 求值时一次性取色,模块级 token 不重算就不会变(与手动切主题同一条路径)。
 * 只重载一次:重载后 store 已从 AsyncStorage 读到远端值,再拉一次时相等即返回。
 */

const THEME_PREF_KEY = 'theme'
const VALID_REMOTE_THEMES: ReadonlySet<string> = new Set(['light', 'dark', 'system'])

function hasSession(): boolean {
  try {
    return tokenStore.getToken() !== null
  } catch {
    return false
  }
}

/**
 * 把云端主题拉到本端。返回是否发生了"需要重载才能生效"的变化。
 * 未登录 / 网络失败 / 值不认识 ⇒ 一律返回 false,不动本端。
 */
async function pullThemeFromCloud(): Promise<boolean> {
  if (!hasSession()) return false
  let remote: string | null | undefined
  try {
    const res = await getPreferences()
    if (!res.success) return false
    remote = res.data.settings[THEME_PREF_KEY]
  } catch {
    return false
  }
  if (typeof remote !== 'string' || !VALID_REMOTE_THEMES.has(remote)) return false
  const next = remote as ThemeMode
  if (themeStore.getState().theme === next) return false
  themeStore.setState({ theme: next })
  return commitRnTheme(next)
}

/**
 * 兼容旧 useTheme() API — 调用方零修改。
 * 返回 { themeMode, resolvedTheme, setThemeMode } 三字段(原 API 表面)。
 */
export function useTheme() {
  const themeMode = themeStore.useThemeStore((s) => s.theme)
  const setTheme = themeStore.useThemeStore((s) => s.setTheme)
  const systemScheme = useColorScheme()
  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode
  /**
   * 切主题必须同时落到模块级 token 单例(全端 86 个文件的 StyleSheet.create 在求值时
   * 一次性取色,只有重载 JS 才会重算),故这里在 store 写入之外 commit + reload。
   */
  const setThemeMode = useCallback(
    (next: ThemeMode): void => {
      setTheme(next)
      if (commitRnTheme(next)) reloadForTheme()
    },
    [setTheme],
  )
  /**
   * 整屏皮肤(2026-12-01):'ink' = 水墨山河, null = 基准档。
   * 与明暗档同理,皮肤是模块级 token 叠加层,必须重载 JS 才能让 86 个 StyleSheet 重新取色。
   */
  const setSkin = useCallback((next: 'ink' | null): void => {
    if (commitRnSkin(next)) reloadForTheme()
  }, [])
  /**
   * 明暗档 + 皮肤一次提交(设置页主题行用):两次 commit 合并成**一次**重载,
   * 避免"先撤皮肤重载一次、再换档重载一次"的二次重启。
   */
  const setThemeWithSkin = useCallback(
    (next: ThemeMode, nextSkin: 'ink' | null): void => {
      setTheme(next)
      const themeChanged = commitRnTheme(next)
      const skinChanged = commitRnSkin(nextSkin)
      if (themeChanged || skinChanged) reloadForTheme()
    },
    [setTheme],
  )
  return {
    themeMode,
    resolvedTheme,
    setThemeMode,
    skin: currentRnSkin(),
    setSkin,
    setThemeWithSkin,
  }
}

/**
 * ThemeProvider — zustand 全局 store 本身不需要 Provider,这里只承担一件事:
 * 偏好为 system 时订阅系统配色变化,把新配色落到模块级 token 入口并重载 JS。
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const themeMode = themeStore.useThemeStore((s) => s.theme)
  const systemScheme = useColorScheme()
  const resolved: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode
  /**
   * 把 App 解析出的主题落到 NativeWind 的 store —— 不同步的话全端 `dark:*` 类只跟系统外观走,
   * 用户在设置里手动选深色时它们一条都不生效(而守门 83 的 R2 正是把"同行有 dark: 变体"记为已配对)。
   */
  useEffect(() => {
    syncNativeWindColorScheme(resolved)
  }, [resolved])
  /**
   * 原生窗口按**偏好**落档(不是解析结果):偏好为 system 时交还系统,
   * 否则键盘 / Alert 对话框 / 状态栏这些原生表面会跟系统走,和 App 内容反色。
   */
  useEffect(() => {
    syncWindowColorScheme(themeMode)
  }, [themeMode])
  useEffect(() => {
    if (themeMode !== 'system') return
    const sub = Appearance.addChangeListener(() => {
      if (commitRnTheme('system')) reloadForTheme()
    })
    return () => sub.remove()
  }, [themeMode])

  /**
   * 账号级主题云同步(2026-12-05):挂载拉一次,之后每次回到前台再拉一次。
   * 重载后 store 已等于远端值,再拉时 `pullThemeFromCloud` 判等返回 false,不会循环重启。
   */
  useEffect(() => {
    let cancelled = false
    /**
     * 2026-12-10 真机定案:持久化写盘是异步的(AsyncStorage),`setState` 后**立即**
     * reloadForTheme 会打断这次写盘 —— 重启后 hydrate 读回旧值,再拉云端又判 changed,
     * 于是变成"每次冷启动/回前台都闪一次 splash + 导航状态回退"的循环
     * (真机 14:41 / 14:50 / 14:54 三连 reload 实证)。
     * 等一拍让 setItem 落地再重启 JS;100ms 是单键写入的实测上界。
     */
    const applyThemeAfterPersist = async (): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, 100))
      if (!cancelled) reloadForTheme()
    }
    void (async () => {
      if (await pullThemeFromCloud()) await applyThemeAfterPersist()
    })()
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      void (async () => {
        if (await pullThemeFromCloud()) await applyThemeAfterPersist()
      })()
    })
    return () => {
      cancelled = true
      sub.remove()
    }
  }, [])

  /**
   * 本端用户切换 ⇒ 上推。订阅只在真变化时触发,首帧不会把默认值顶掉云端值。
   * 失败静默:主题已经在本端生效,推不上去只影响别的端这次看不看得到。
   */
  useEffect(() => {
    return themeStore.useThemeStore.subscribe((state, previous) => {
      if (state.theme === previous.theme) return
      if (!hasSession()) return
      void updatePreferences({ [THEME_PREF_KEY]: state.theme })
    })
  }, [])

  /**
   * 把解析结果递进共享层(2026-12-11):GlassPage / GlassHeader 这类共享组件此前各自
   * `useColorScheme()` 直问系统,绕过用户的主题选择 —— 用户设「亮色」而系统是暗色时,
   * 页头与页身会画成两层不同色。注在根节点,400+ 屏零改动自动取到正确档位。
   */
  return <AppColorSchemeProvider scheme={resolved}>{children}</AppColorSchemeProvider>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
