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
import { Appearance, AppState } from 'react-native'
import { useCallback, useEffect, type ReactNode } from 'react'
import { getPreferences, updatePreferences } from '@ihui/api-client'
import { createThemeStore, type ThemeMode } from '@ihui/shared/stores'
import { AppColorSchemeProvider } from '@ihui/rn-app'
import { createAsyncStorageTransport, flushPersistWrites } from '../stores/storage-adapter'
import {
  commitRnSkin,
  commitRnTheme,
  currentRnSkin,
  currentRnTheme,
  reloadForTheme,
} from '../theme/active-tokens'
import { syncNativeWindColorScheme, syncWindowColorScheme } from '../theme/color-scheme-sync'
import { tokenStore } from '../lib/token'
import { File, Paths } from '@/platform/fs'

// 全局单例 store(自动持久化到 AsyncStorage,默认 key = 'ihui-theme',与 web/miniapp-taro/extension 一致)
export const themeStore: ReturnType<typeof createThemeStore> = createThemeStore({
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

/* ─── 待上推主题 + 先落盘再重启(2026-12-13 立)─────────────────────────────
 *
 * 真机取证(Redmi 2411DRN47C / Android 16,1.32.5):从设置页切「浅色」,重启后仍是深色。
 * 两条腿都没站住,且互相坐实:
 *   1. `setTheme` 之后立即 `RNRestart.restart` —— zustand persist 的 AsyncStorage 写
 *      与 `updatePreferences` 的网络请求都在进程被杀前没完成,重启 hydrate 读回旧档;
 *   2. 云端仍停在 dark(历次推送都被重启打断),冷启动 `pullThemeFromCloud` 又把
 *      dark 拉回本端、覆盖刚写入的 light。
 * 只修其中一条都不够:写盘成功而云端是 dark ⇒ 每次冷启动被拉回;云端成功而写盘失败 ⇒
 * 首启仍是旧档。故此处把时序固定成「写盘落地 → 上推(封顶 4s)→ 再重启」,
 * 并为"上推没成功"的场景落一枚待推标记,下次冷启动先补推、且**跳过这一轮回拉**。
 */

const PUSH_FILE_SCHEMA = 'v1:'

const pushFile: File | null = (() => {
  try {
    return new File(Paths.document, 'ihui-rn-theme-push')
  } catch {
    return null
  }
})()

/** 上次没推上去的偏好(只在"用户显式选择且离线/超时"时存在) */
function pendingPushTheme(): ThemeMode | null {
  try {
    if (!pushFile?.exists) return null
    const raw = pushFile.textSync()
    if (!raw.startsWith(PUSH_FILE_SCHEMA)) return null
    const v = raw.slice(PUSH_FILE_SCHEMA.length)
    return VALID_REMOTE_THEMES.has(v) ? (v as ThemeMode) : null
  } catch {
    return null
  }
}

function writePendingPushTheme(next: ThemeMode | null): void {
  try {
    if (!pushFile) return
    if (next === null) {
      if (pushFile.exists) pushFile.delete()
      return
    }
    pushFile.write(PUSH_FILE_SCHEMA + next)
  } catch {
    // 落盘失败只影响"离线切换后下次冷启动补推",不阻塞切主题
  }
}

/**
 * 把本端主题推到云端。成功 true;未登录/失败/超时一律 false。
 *
 * 4s 封顶:用户的"点了半天没反应"比"云端晚一轮同步"更糟 —— 超时后照样重启,
 * 把未完成的意图交给待推标记在下次冷启动补上。
 */
async function pushThemeToCloud(next: ThemeMode): Promise<boolean> {
  if (!hasSession()) return false
  try {
    const res = await Promise.race([
      updatePreferences({ [THEME_PREF_KEY]: next }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ])
    return res !== null && res.success === true
  } catch {
    return false
  }
}

/**
 * 切主题的统一收口:写盘落地 → 上推云端 → (必要时)重启。
 *
 * 调用方必须先 `setTheme()` + `commitRnTheme()`/`commitRnSkin()`(它们各自同步落文件/改 token),
 * 这里只负责"异步两件(AsyncStorage 与云端)都完成后再杀进程"。
 */
async function persistThemeThenRestart(next: ThemeMode, restart: boolean): Promise<void> {
  try {
    await flushPersistWrites(2500)
  } catch {
    // flushPersistWrites 自身不 reject;这里只兜意外
  }
  const pushed = await pushThemeToCloud(next)
  writePendingPushTheme(pushed ? null : next)
  if (restart) reloadForTheme()
}

/**
 * 与云端的一次对齐(冷启动/回前台共用)。
 *
 * 返回"是否需要重启才能生效"(仅 pull 到不同档时为 true)。
 * 有未上推的本端选择时**只补推、不回拉** —— 远端此刻还是旧值,拉回来就等于把用户
 * 刚做的选择覆盖掉(这正是本轮真机"切浅色永远回深色"的闭环)。
 */
async function syncThemeWithCloud(): Promise<boolean> {
  const pending = pendingPushTheme()
  if (pending) {
    if (await pushThemeToCloud(pending)) writePendingPushTheme(null)
    return false
  }
  return pullThemeFromCloud()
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
  /**
   * 单一真相源(2026-12-13,李总「四个 tab 页在暗色下还是白卡」根因):
   * resolvedTheme 不再由 store + 系统外观**另算一遍**,直接取模块级已生效档。
   *
   * 旧实现两处各算各的:StyleSheet 取的是 active-tokens 的 applied,
   * 页面/共享屏取的是这里按 store+useColorScheme 重算的 resolvedTheme。
   * 两个来源只要有一次不同步(历史脏值、云端偏好、Appearance hook 与
   * Appearance.getColorScheme 不同步),同一屏里就会「底栏玻璃暗、页面卡片白」
   * —— 模拟器暗色实测:底栏玻璃 26~30、同屏社区页卡片 255。
   *
   * 调和二者的地方见 ThemeProvider 的挂载对齐 effect;这里只保证"画出来的等于已生效的"。
   */
  const resolvedTheme: 'light' | 'dark' = currentRnTheme()
  /**
   * 切主题必须同时落到模块级 token 单例(全端 86 个文件的 StyleSheet.create 在求值时
   * 一次性取色,只有重载 JS 才会重算),故这里在 store 写入之外 commit + reload。
   */
  const setThemeMode = useCallback(
    (next: ThemeMode): void => {
      setTheme(next)
      /**
       * 2026-12-13 时序收口:不再"写完 store 就立刻重启"。
       * 写盘与上推都完成后才杀进程,否则重启会把这次选择原路丢回旧档。
       */
      const visualChanged = commitRnTheme(next)
      void persistThemeThenRestart(next, visualChanged)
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
      /**
       * 2026-12-13 时序收口(与 setThemeMode 同一条):明暗档与皮肤各自同步落文件,
       * 但 AsyncStorage 的偏好写与云端推送是异步的 —— 等它们都完成再重启,
       * 否则真机上"切浅色 → 重启又深色"必现。
       */
      void persistThemeThenRestart(next, themeChanged || skinChanged)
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
  /**
   * 2026-12-13 同源:这里也取模块级已生效档(见 useTheme 说明)。
   * `resolved` 只用于把档位递给共享层,必须与 StyleSheet 取到的值一致。
   */
  const resolved: 'light' | 'dark' = currentRnTheme()
  /**
   * 2026-12-13 挂载对齐(一次性):store 的偏好是**用户可见的权威意图**,模块级 applied 是
   * **磁盘文件回填的历史档**,两者可能各说各话(旧实现把解析结果写进 AsyncStorage,
   * 文件里存的却是偏好;任一侧被云端或手工改过就会分家)。
   * 这里把 store 意图投影到模块级:`commitRnTheme` 返回 true(真的变了)才 reload,
   * 保证下一帧起「页面、chrome、原生窗口」三处同一个档。稳定后冷启动返回 false,不重启。
   */
  useEffect(() => {
    if (commitRnTheme(themeMode)) reloadForTheme()
    // 只在挂载时跑一次:之后的变更由 setThemeMode / Appearance 监听各自负责
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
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
     * 2026-12-13 改为等真实在途写落地(flushPersistWrites),不再用 100ms 猜。
     */
    const applyThemeAfterPersist = async (): Promise<void> => {
      await flushPersistWrites(2500)
      if (!cancelled) reloadForTheme()
    }
    /**
     * 冷启动/回前台共用入口:有"用户刚选、上次没推上去"的值时只补推不回拉,
     * 否则按云端对齐(见 syncThemeWithCloud 说明)。
     */
    const alignWithCloud = async (): Promise<void> => {
      if (await syncThemeWithCloud()) await applyThemeAfterPersist()
    }
    void alignWithCloud()
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      void alignWithCloud()
    })
    return () => {
      cancelled = true
      sub.remove()
    }
  }, [])

  /**
   * 本端用户切换 ⇒ 上推(2026-12-13 改)。
   *
   * 旧的 subscribe 腿已撤:它发出请求后**不等结果**就赶上 RNRestart,进程被杀 ⇒
   * 请求断在半路,云端永远停在旧值,冷启动再把它拉回来。现在上推并入
   * `persistThemeThenRestart`(await 有结果再重启),单一路径、单一真相源。
   */

  /**
   * 把解析结果递进共享层(2026-12-11):PageShell / PageHeader 这类共享组件此前各自
   * `useColorScheme()` 直问系统,绕过用户的主题选择 —— 用户设「亮色」而系统是暗色时,
   * 页头与页身会画成两层不同色。注在根节点,400+ 屏零改动自动取到正确档位。
   */
  return <AppColorSchemeProvider scheme={resolved}>{children}</AppColorSchemeProvider>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
