// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 主题 token 单一入口 —— 让 mobile-rn 的取色与 web 一样跟随主题。
 *
 * 为什么不改成 useTheme() 逐组件取色:全端 86 个文件的配色写在 StyleSheet.create 里
 * (模块求值时一次性取色,共 1439 处 tokens.* 引用)。改成 hook 要把每个 style 搬进
 * makeStyles(tokens),等于重写全端样式层。这里用「模块级可变 token 单例 + 切换后重载 JS」:
 * import 方只换一行 import;主题切换在 JS 重载后全端生效;冷启动用同步文件读回上次解析
 * 结果(expo-file-system 的 File.textSync/write 是同步 API),首帧即正确色,不闪。
 *
 * 生产构建无 DevSettings 时,落盘仍生效 —— 下次冷启动自动是正确主题。
 */
import { Appearance, DevSettings } from 'react-native'
import RNRestart from 'react-native-restart'
import { File, Paths } from '@/platform/fs'
import {
  INK_MOTIF,
  SKIN_PRESETS,
  rnDarkTokens,
  rnLightTokens,
  type RnThemeTokens,
  type SkinPresetId,
} from '@ihui/design-tokens'

export type RnThemeMode = 'light' | 'dark'
/** 与 @ihui/shared/stores theme-store 的 ThemeMode 对齐(system = 跟随系统) */
export type RnThemePreference = RnThemeMode | 'system'

type TokenBag = Record<string, Record<string, string>>

/**
 * 必须**逐命名空间**拷一层:`{...rnLightTokens}` 只拷顶层,`mutableTokens.brand`
 * 与 `rnLightTokens.brand` 就是同一个对象,于是 apply('dark') 会把 PALETTES.light
 * 本身涂成深色,此后 apply('light') 变成自我赋值 —— 浅色再也回不来。
 *
 * 为什么不是"反正会重载 JS 所以无所谓":`DevSettings.reload()` 在非 __DEV__ 下是空实现
 * (react-native/Libraries/Utilities/DevSettings.js 的 stub 分支),所以 release 包里
 * 主题切换确实会在同一 JS 生命周期内跑第二次 apply()。
 */
function clonePalette(src: TokenBag): TokenBag {
  const out: TokenBag = {}
  for (const ns of Object.keys(src)) out[ns] = { ...src[ns] }
  return out
}

const mutableTokens = clonePalette(rnLightTokens as unknown as TokenBag)
const PALETTES: Record<RnThemeMode, TokenBag> = {
  light: rnLightTokens as unknown as TokenBag,
  dark: rnDarkTokens as unknown as TokenBag,
}

/** 对外暴露的 token 对象引用恒定(95 个文件 import 它),内容随主题就地覆写 */
export const tokens = mutableTokens as unknown as RnThemeTokens

/* ---------------------------------------------------------------------------
 * 整屏皮肤(RN 侧,2026-12-01 随「水墨山河」落地)
 *
 * 为什么是"覆盖层"而不是第二张 rn-tokens:
 *   rn-tokens.ts 由 scripts/sync-rn-tokens.mjs 从 tokens.css 派生(勿手改),
 *   皮肤是在基准档之上的一次**语义重映射**(primary→朱砂、background→宣纸、border→瓦边…),
 *   与 web 端 --custom-* 通道同一口径:基准表不动,皮肤只覆盖,切回基准即恢复。
 * 色板唯一真相源:packages/design-tokens/src/skins.ts(INK_SKIN / INK_MOTIF)。
 * 生效方式沿用本文件既有约定:写盘偏好 → 下次 apply 时叠加 → 切档重载 JS 后全端一致。
 * ------------------------------------------------------------------------- */
const SKIN_FILE_SCHEMA = 'v1:'

const skinFile: File | null = (() => {
  try {
    return new File(Paths.document, 'ihui-rn-skin')
  } catch {
    return null
  }
})()

function persistedSkin(): SkinPresetId | null {
  try {
    if (!skinFile?.exists) return null
    const raw = skinFile.textSync()
    if (!raw.startsWith(SKIN_FILE_SCHEMA)) return null
    return raw.slice(SKIN_FILE_SCHEMA.length) === 'ink' ? 'ink' : null
  } catch {
    return null
  }
}

let appliedSkin: SkinPresetId | null = persistedSkin()

/** 当前生效的整屏皮肤(null = 基准档,与 web 的「珍珠白/曜石黑」等价) */
export function currentRnSkin(): SkinPresetId | null {
  return appliedSkin
}

/**
 * 把皮肤语义色叠到基准 token 之上(改档时先 apply 基准,再叠这一层)。
 *
 * 只覆盖"面/字/边/主色/强调色"五族:状态色(成功/警告/危险)是语义,不随皮肤变,
 * 否则错误提示会从红变成墨绿,用户会读错。
 */
function applySkinOverrides(mode: RnThemeMode): void {
  if (!appliedSkin) return
  const palette = SKIN_PRESETS[appliedSkin][mode]
  const isLight = mode === 'light'
  const brand = mutableTokens.brand
  const surface = mutableTokens.surface
  const text = mutableTokens.text
  const stroke = mutableTokens.stroke
  const accent = mutableTokens.brandAccent
  if (brand) {
    brand.DEFAULT = palette.primary
    // 朱砂底上的前景是白字(亮档 primary #9E3B2E 对白字 ≥7:1;暗档 #C25A49 对白字 ≥4.6:1)
    brand.foreground = '#FFFFFF'
    // brand.cta / brand.ctaForeground 不随皮肤染:与 web(--custom-* 通道)、小程序(.skin-ink)同口径 ——
    // 皮肤只染六个语义面(primary/background/foreground/card/muted/border),CTA 保持基准档明暗反转
    // (亮:黑底白字;暗:白底黑字)。此前把 ctaForeground 强置 #FFFFFF,而 className `bg-cta` 取
    // --color-cta 仍是暗档 #ffffff ⇒「水墨山河 + 深色」下 CTA 白底白字不可读(真机实拍 09 图)。
  }
  if (surface) {
    surface.light = palette.background
    surface.card = palette.card
    surface.muted = palette.muted
    surface.inputBg = palette.muted
  }
  if (text) {
    text.primary = palette.foreground
    // 次要/三级文字按墨色降权,不用透明度(RN 的 opacity 会连带图标底一起变淡)
    text.secondary = isLight ? '#59625F' : '#B6B1A5'
    text.tertiary = isLight ? '#8A8578' : '#8F8A80'
    text.medium = isLight ? '#414A47' : '#CFCABE'
  }
  if (stroke) {
    stroke.default = palette.border
    stroke.strong = isLight ? '#A9A192' : '#4A5459'
  }
  if (accent) {
    // 强调色取山水青绿(石青),与朱砂主色形成"印章 + 山色"的中国画对位
    accent.DEFAULT = isLight ? INK_MOTIF.jade : '#5E8C79'
    accent.light = isLight ? '#E7EFE9' : '#1F2B27'
    accent.deep = isLight ? '#2F5A4A' : '#7FB09B'
  }
}

/**
 * 切换整屏皮肤(null = 回到基准档)。
 * @returns 是否真的变了(false = 调用方无需重载)
 */
export function commitRnSkin(skin: SkinPresetId | null): boolean {
  if (skin === appliedSkin) return false
  appliedSkin = skin
  // 必须先落基准档:皮肤是叠加层,直接换皮肤会把上一套皮肤的值留在没被覆盖的键上
  apply(applied)
  try {
    skinFile?.write(SKIN_FILE_SCHEMA + (skin ?? 'none'))
  } catch {
    // 落盘失败只影响下次冷启动,本次已在内存生效
  }
  return true
}

/**
 * 构造必须容错:网页预览下 expo-file-system 不支持(`Paths.document` 为 undefined),
 * `new File()` 在**模块求值期**抛 `this.validatePath is not a function`,而本文件被
 * ThemeContext 顶层 import ⇒ 整个 bundle 崩掉、浏览器只剩白屏(不是"主题降级",是全 app 打不开)。
 * 落盘本来就只影响下次冷启动的首帧配色,拿不到文件时按 system 解析即为正确降级。
 */
const modeFile: File | null = (() => {
  try {
    return new File(Paths.document, 'ihui-rn-theme-mode')
  } catch {
    return null
  }
})()

function apply(mode: RnThemeMode): void {
  const source = PALETTES[mode]
  for (const ns of Object.keys(source)) {
    const target = mutableTokens[ns]
    const values = source[ns]
    if (!target || !values) continue
    Object.assign(target, values)
  }
  // 皮肤是基准档之上的叠加层:每次换档都必须重铺一次(否则切明暗会丢掉皮肤语义色)
  applySkinOverrides(mode)
}

function systemMode(): RnThemeMode {
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'
}

/**
 * 落盘的是**偏好**(light/dark/system),不是解析结果。
 *
 * 旧实现落的是解析结果,而冷启动 `applied = persistedMode() ?? systemMode()` **无条件优先读文件** ——
 * 偏好为 system 时文件只是"上一次系统档位"的缓存,系统翻档后它就过期了:下次冷启动仍按旧档取色,
 * 而 `useColorScheme()` 给的是新档 ⇒ 同屏分裂**在重启之后依然成立**,且没有 change 事件再去纠正它。
 * 真机实测正是这条路径(系统夜间档冷启动后变化 → 广场正文浅色、chrome 深色)。
 */
const PREF_FILE_SCHEMA = 'v2:'

function persistedPreference(): RnThemePreference | null {
  try {
    if (!modeFile?.exists) return null
    const raw = modeFile.textSync()
    // 旧格式(裸 'light'/'dark',存的是解析结果)一律不认:把它当偏好会把"跟随系统"
    // 悄悄变成"显式深色",且再也回不来。不认 → 按 system 解析,与 initialTheme 一致。
    if (!raw.startsWith(PREF_FILE_SCHEMA)) return null
    const v = raw.slice(PREF_FILE_SCHEMA.length)
    return v === 'light' || v === 'dark' || v === 'system' ? v : null
  } catch {
    return null
  }
}

/** 显式偏好优先,system 时取系统配色 —— 与 web 端 next-themes(defaultTheme="system") 同语义 */
export function resolveRnTheme(preference: RnThemePreference): RnThemeMode {
  return preference === 'light' || preference === 'dark' ? preference : systemMode()
}

/**
 * 当前落盘的**偏好**(而非解析结果)。与 `applied` 分开记,是为了让"偏好变了但解析结果
 * 没变"这一档也能落盘 —— 见 commitRnTheme 的偏好落盘修正。
 */
let appliedPreference: RnThemePreference = persistedPreference() ?? 'system'
let applied: RnThemeMode = resolveRnTheme(appliedPreference)
apply(applied)

/** 相对亮度（sRGB 近似），用于判断一个底色是浅面还是深面。 */
function lightLuma(hex: string | undefined): number | null {
  if (!hex) return null
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex.trim())
  if (!m) return null
  const digits = m[1] ?? ''
  const n = parseInt(digits, 16)
  const r = (n >> 16) & 0xff
  const g = (n >> 8) & 0xff
  const b = n & 0xff
  return 0.299 * r + 0.587 * g + 0.114 * b
}

/**
 * 当前**实际生效**的档位。
 *
 * 以 `mutableTokens.surface.bg` / `surface.card` 的**实际亮度**反推，不比对固定色值：
 * `apply()` 改的是 mutableTokens，86 个文件的 StyleSheet 求值读的也是它；而 `applied`
 * 变量在几条路径上会与之漂移（store hydrate 前的挂载对齐、云端回填、皮肤叠加后的重铺）。
 * 一旦漂移，消费方就分裂成两类：读 tokens 的按暗档取色（白字），读本函数的按亮档取介质
 * —— 真机实测顶栏 #C4C4C4 底配 #FAFAFA 字（对比度 1.9:1），底栏却是暗档 #6A6A6A。
 *
 * 不用「等于 rnDarkTokens.surface.bg」的比较：皮肤(水墨)与后续新增的暗色皮肤都会改
 * 这一族的值，任何一次改色都会让等值比较失效且毫无提示；亮度判据对任意主题表都成立。
 */
export function currentRnTheme(): RnThemeMode {
  const bgLuma = lightLuma(mutableTokens.surface?.bg)
  if (bgLuma !== null) return bgLuma >= 140 ? 'light' : 'dark'
  const cardLuma = lightLuma(mutableTokens.surface?.card)
  return cardLuma !== null && cardLuma >= 140 ? 'light' : 'dark'
}

/** 当前偏好(light/dark/system);与 currentRnTheme 的解析结果区分 */
export function currentRnThemePreference(): RnThemePreference {
  return appliedPreference
}

/**
 * 应用并落盘目标主题。
 * @returns 视觉档是否真的变了(false = 调用方无需重载)
 */
export function commitRnTheme(preference: RnThemePreference): boolean {
  const next = resolveRnTheme(preference)
  // 变更判定读**实际生效档**而不是 applied 变量：两者漂移时用 applied 会误判
  // "已经是在这个档了"而直接 return false，把错档永久留在画面上。
  const appliedNow = currentRnTheme()
  if (next === appliedNow && preference === appliedPreference) return false
  /**
   * 偏好变了就落盘,**即使解析结果没变**(2026-12-13 修):
   * 旧写法只在解析结果变化时写文件 —— 系统本身就是深色时,用户把「深色」改选成
   * 「跟随系统」,解析结果仍是 dark ⇒ 文件停在 v2:dark,下次冷启动被读成"显式深色",
   * 「跟随系统」这个意图永久丢失(用户看到的仍是深色,以为选择没生效)。
   */
  appliedPreference = preference
  try {
    modeFile?.write(PREF_FILE_SCHEMA + preference)
  } catch {
    // 落盘失败只影响下次冷启动的首帧配色,不影响本次生效
  }
  if (next === appliedNow) return false
  applied = next
  apply(next)
  return true
}

/**
 * 「切主题重启」标记(2026-12-13 立)。
 *
 * 切主题重启的唯一目的是让 86 个文件的模块级 StyleSheet 重新取色,不是冷启动 ——
 * 不该让用户再看一次 2.2s 的品牌开屏地板(App.tsx 的 MIN_LAUNCH_HOLD_MS)。
 * 重启前写一枚标记,App 挂载时读即消费(只生效一次,冷启动仍走完整品牌开屏)。
 */
const RELAUNCH_FILE_SCHEMA = 'v1:'

const relaunchFile: File | null = (() => {
  try {
    return new File(Paths.document, 'ihui-rn-theme-relaunch')
  } catch {
    return null
  }
})()

/** 本进程是否由「切主题重启」而来;读即消费 */
export function consumeThemeRelaunchMark(): boolean {
  try {
    if (!relaunchFile?.exists) return false
    const raw = relaunchFile.textSync()
    if (!raw.startsWith(RELAUNCH_FILE_SCHEMA)) return false
    relaunchFile.delete()
    return raw.slice(RELAUNCH_FILE_SCHEMA.length) === '1'
  } catch {
    return false
  }
}

/**
 * 让模块级 StyleSheet 重新求值。
 *
 * `DevSettings.reload` 在 `__DEV__` 之外是空实现(react-native 的 stub 分支),所以 release 包里
 * 只调它 = 什么都没发生:共享层已按新档翻色,而 86 个文件的模块级取色停在旧档 ⇒ 同屏分裂
 * 会一直持续到用户自己杀掉 App。故 release 走真重启(重启进程 = JS 全量重求值,与冷启动同语义)。
 *
 * 只在**真实换档事件**里被调用(ThemeContext 的 Appearance 监听 / 设置页显式选择),
 * 不在挂载路径上,所以不会自触发循环;`commitRnTheme` 返回 false(解析结果未变)时也不会被调到。
 */
export function reloadForTheme(): void {
  // 先落"这不是冷启动"标记:下面这行之后的进程重启可能不等任何 await 就发生
  try {
    relaunchFile?.write(RELAUNCH_FILE_SCHEMA + '1')
  } catch {
    // 标记写不进去只是多重播一次开屏,不影响主题生效
  }
  if (__DEV__) {
    try {
      DevSettings?.reload?.('theme')
      return
    } catch {
      // 落到下面的进程重启
    }
  }
  try {
    RNRestart.restart('theme')
  } catch {
    // 重启失败退回下次冷启动生效(偏好已落盘,不会丢)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
