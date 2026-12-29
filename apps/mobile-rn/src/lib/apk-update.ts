// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * APK 整包更新(2026-11-04 立,机主原话:「程序内推更新按钮 下载更新自动拉起安装」)。
 *
 * 为什么要有这一层(与 lib/ota-update.ts 的分工,别混):
 *   - OTA(expo-updates)换的是 **JS bundle**,只能改界面与逻辑,改不了原生面(权限/清单/原生模块);
 *   - APK 换的是**整个安装包**,能带新的原生能力,但代价是 ~90MB 下载 + 系统安装器。
 *   所以两条通道**并列共存、互不替代**:有 JS 热更先吃热更(秒级、免安装),升原生面才走 APK。
 *
 * 机主 2026-11-04 第二条硬约束是「不允许再出现编译这么久了」⇒ 本模块的存在前提是
 * **平时永远用不到它**:日常改样式/改逻辑走 Metro 热更 + OTA,只有发新版原生包时才让用户
 * 在应用内点一下完成升级,不必再插数据线重编。
 *
 * 三条设计红线(都是为了不把"升级"做成"打不开"):
 *   1. **绝不自动下载**:OTA 的 bundle 几 MB 可以静默拉,APK 是 ~90MB,静默下载 = 偷跑用户流量。
 *      本模块只自动**检查**,下载必须由用户点按触发。
 *   2. **能力缺失要降级,不能报错**:应用内直装依赖原生意图(见 lookupIntentLauncher),
 *      原生模块不在(还没重编包的旧版本)时自动退到"浏览器下载安装",而不是给用户一个
 *      按了没反应的按钮。
 *   3. **判据不认服务端单方面结论**:/api/app-version/check-update 的 hasUpdate 是拿
 *      `latest.buildNumber > 当前版本记录.buildNumber` 算的,而"当前版本"是按 version 字符串
 *      回查版本表 —— 本地构建/未登记的版本号查不到 ⇒ currentBuild 记 0 ⇒ 任何 latest 行都会
 *      被判成"有更新"。所以客户端必须自己再比一次版本号(compareVersions),两边都成立才算更新。
 *
 * 状态口径与 ota-update 对齐(idle/checking/up-to-date/available/downloading/installing/error/
 * unsupported),差别只在于"就绪"叫 available —— APK 没有静默预下载,"就绪"本身没有内容。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { createListenerSet } from './listener-set'
import { Platform } from 'react-native'
import { useSyncExternalStore } from 'react'
import { File, FileMode, LegacyFs as FileSystem } from '@/platform/fs'
import { checkAppVersion } from '@ihui/api-client'
import { downloadRanged, DownloadCancellation, DownloadCancelledError } from './ranged-download'
import { APP_BUILD_NUMBER, APP_USER_AGENT, APP_VERSION } from './config'
import {
  APK_CN_LEG_URL,
  APK_MIN_BYTES,
  APK_PARTS_MANIFEST_URL,
  buildSelfHostedApkUrl,
  isSelfHostedApkDownloadUrl,
  resolveApkDownloadUrl,
  type ApkLegId,
} from './apk-download-legs'
import { downloadApkParts } from './multipart-download'
import { downloadApkFromNpmMirror, fetchNpmLatestApkVersion, versionCodeFromVersion, NPM_MIRROR_CONCURRENCY } from './npm-mirror-download'

import { log as uiLog } from '@ihui/ui-native'
import { openExternal } from '@ihui/ui-native/open-external'
export type ApkUpdateState =
  | 'idle'
  /** 正在问服务端 latest 版本 */
  | 'checking'
  /** 服务端说没有比当前更新的包 */
  | 'up-to-date'
  /** 有更新,等用户点"下载并安装"(绝不自动下) */
  | 'available'
  | 'downloading'
  /** 已把安装交给系统(应用内直装)或浏览器(降级) */
  | 'installing'
  | 'error'
  /** 非 Android(web/iOS 装不了 APK) */
  | 'unsupported'

/** 安装入口:应用内直装 / 浏览器降级。文案与排查都靠它区分,不靠猜。 */
export type ApkInstallMode = 'in-app' | 'browser' | null

export interface ApkStore {
  state: ApkUpdateState
  /** 当前进程的显示版本(src/lib/config.ts 的 APP_VERSION,与原生 versionName 同源) */
  currentVersion: string
  latestVersion: string | null
  downloadUrl: string | null
  releaseNotes: string | null
  /** 服务端标记的强制更新(仅作 UI 提示;是否阻断由客户端策略决定,本模块不擅自锁死应用) */
  forceUpdate: boolean
  /** 0-100,仅 downloading 时采样 */
  progress: number
  downloadedBytes: number
  totalBytes: number
  /**
   * 实测速率(字节/秒)。2026-12-23 起报「本次下载墙钟均速」:几秒下完 70MB 时
   * 4 秒滚动窗口前半程天然是斜坡,会短暂显示几 MB/s,既误导用户也掩盖真实带宽。
   */
  bytesPerSecond: number
  /** 当前并发连接数(分片下载的真实读数;单流降级时为 1) */
  connections: number
  /**
   * 本次下载的**真实均速**(字节/秒 = 落盘字节 ÷ 墙钟时间)。
   * 2026-12-18 立:滚动窗口的瞬时速率在"三秒下完 70MB"这种场景里天然是斜坡,
   * 拿它判断链路能力会得出「超不过 10MB/s」的错误结论;均速才是可复核的那个数。
   */
  finalBytesPerSecond: number
  /** 本次下载的真实耗时(毫秒),与 finalBytesPerSecond 同源 */
  finalElapsedMs: number
  /** 本次真正提供字节的主机(自建直出 / gitee)。排查「快慢」先看这一格。 */
  sourceHost: string | null
  /** 本次实际走的下载腿:site=服务端主腿 / cn=Gitee 国内腿。排查「几十 B/s」时看这一格。 */
  downloadLeg: ApkLegId | null
  /** 下载完成的本地文件(安装失败后重试时复用,不必再下 90MB) */
  fileUri: string | null
  installMode: ApkInstallMode
  lastError: string | null
  lastCheckedAt: number | null
  /** 提示卡是否被用户关掉;新一轮"查到更新"时自动复位 */
  dismissed: boolean
}

let store: ApkStore = {
  state: 'idle',
  currentVersion: APP_VERSION,
  latestVersion: null,
  downloadUrl: null,
  releaseNotes: null,
  forceUpdate: false,
  progress: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  bytesPerSecond: 0,
  connections: 1,
  finalBytesPerSecond: 0,
  finalElapsedMs: 0,
  sourceHost: null,
  downloadLeg: null,
  fileUri: null,
  installMode: null,
  lastError: null,
  lastCheckedAt: null,
  dismissed: false,
}

const { subscribe, emit } = createListenerSet()
/** 正在飞的那一趟检查(并发去重:挂载后自动检查与设置页手动检查会撞车) */
let inFlightCheck: Promise<ApkUpdateState> | null = null
/** 正在飞的下载任务(取消时按类型分派:分片腿靠令牌,单流腿靠 pauseAsync) */
// ActiveDownload 类型定义见下方下载区(统一带 legacy.cancelled 标记)

let activeDownload: ActiveDownload | null = null

function patch(next: Partial<ApkStore>): void {
  store = { ...store, ...next }
  emit()
}

// =============================================================================
// 安装器看门狗(2026-11-11 真机事故立,机主:「打开安装程序就不动了 卡住了?」)
// =============================================================================
/**
 * 事故现场:launchInstaller 成功后本模块直接 `return 'installing'`,既没有安装结果回调,
 * 也没有超时/回前台复位;UI 在 installing 下把关闭、取消、重试全藏了,
 * shouldAutoRecheckApk 又见 installing 就永久跳过 ⇒ 四面封死,首页卡片一直转圈。
 * 系统安装器报 (33) packageinfo is null 时用户按返回键回到 APP,旧进程还活着,
 * 于是那张「正在打开安装程序…」永远不消失。
 *
 * 三条出口共用同一个复位函数,不各写一份 patch(§0.6):① 90 秒看门狗;
 * ② 用户点取消/关闭;③ App 回前台且已逗留过 settle 窗口。
 * 安装真正成功时系统会杀掉进程重建,不会走回调,所以复位不会误伤成功路径。
 */
export const APK_INSTALL_WATCHDOG_MS = 90_000
/** 回前台判定「安装无结果」的最短逗留:躲开刚拉起安装器那一瞬的权限弹窗。 */
export const APK_FOREGROUND_SETTLE_MS = 5_000

let installWatchdog: ReturnType<typeof setTimeout> | null = null
let installingSince: number | null = null

function clearInstallWatchdog(): void {
  if (installWatchdog !== null) {
    clearTimeout(installWatchdog)
    installWatchdog = null
  }
  installingSince = null
}

/** 把「安装器已交出去但没有结果」复位成可重试的 available;返回是否真的动过。 */
export function settleApkInstall(): boolean {
  if (store.state !== 'installing') return false
  clearInstallWatchdog()
  patch({
    state: 'available',
    installMode: null,
    lastError: '安装程序未返回结果,可重试或关闭提示',
    progress: 0,
    dismissed: false,
  })
  return true
}

/** 统一进入 installing:浏览器降级与应用内直装两条腿都不会漏挂看门狗。 */
function enterInstalling(next: Partial<ApkStore>): void {
  clearInstallWatchdog()
  const since = Date.now()
  installingSince = since
  patch({ ...next, state: 'installing', dismissed: false })
  const timer = setTimeout(() => {
    // 只认自己那一轮:期间已被取消/关闭的话 installingSince 已清空,不得越权改状态
    if (installingSince !== since) return
    settleApkInstall()
  }, APK_INSTALL_WATCHDOG_MS)
  // Node/vitest 里别让 90 秒兜底把进程吊住;RN 没有 unref,属可选能力
  ;(timer as unknown as { unref?: () => void }).unref?.()
  installWatchdog = timer
}

/** 用户点「取消」立刻退出安装等待,不必等看门狗。 */
export function cancelApkInstall(): void {
  settleApkInstall()
}

/** 从系统安装器返回时调用;未过 settle 窗口(权限弹窗那几秒)保持原状。 */
export function onApkAppForeground(): void {
  if (installingSince === null) return
  if (Date.now() - installingSince < APK_FOREGROUND_SETTLE_MS) return
  settleApkInstall()
}

/** 只有 Android 能装 APK;web 与 iOS 上没有这条通道。 */
export function isApkUpdateSupported(): boolean {
  return Platform.OS === 'android'
}

// =============================================================================
// 版本比较(纯函数,可被单测钉住)
// =============================================================================

/**
 * 解析 `X.Y[.Z[.W]]`,只接受纯数字段 —— 与 app.config.js 派生的
 * `<base>.<UTC YYYYMMDD>` 形态(如 `0.0.5.20261104`)同形。
 * 非该形态一律返回 null(交给调用方决定"信服务端"还是"当没更新")。
 */
function parseVersion(value: string): number[] | null {
  const trimmed = value.trim()
  if (!/^\d+(?:\.\d+){0,3}$/.test(trimmed)) return null
  const parts = trimmed.split('.').map((n) => Number(n))
  while (parts.length < 4) parts.push(0)
  return parts
}

/**
 * 比较两个版本号:a>b 返回 1,a<b 返回 -1,相等 0,**任一方不可解析返回 null**。
 *
 * 返回 null 而不是 0 是关键:把"读不懂"伪装成"一样新"正是本仓反复吃亏的那类错误
 * (见 MEMORY「门恒绿两大成因」①实现取错层级 ②夹具与实现同错)。调用方必须显式处理 null。
 */
export function compareVersions(a: string, b: string): number | null {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) return null
  for (let i = 0; i < 4; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

/**
 * 服务端结论 + 客户端复核的合并判据。
 *
 * 服务端 hasUpdate 有假阳性(见文件头红线 3),客户端 compareVersions 有"读不懂"。
 * 两者**同时**成立才算真有更新:读不懂时退化成"信服务端",但绝不因为读不懂就报"有更新"。
 */
export function decideHasUpdate(input: {
  serverHasUpdate: boolean
  latestVersion: string | null | undefined
  currentVersion: string
  /** 服务端 latest 行的 versionCode(2026-12-09 新增);缺省 = 无法比较,维持旧口径 */
  latestBuildNumber?: number | null
  /** 本机装机 versionCode;缺省 = 取不到原生真值(旧包/模块缺失) */
  currentBuildNumber?: number | null
}): boolean {
  const latest = input.latestVersion?.trim()
  if (!latest) return false
  // 防降级硬闸(2026-12-09):版本号字符串可能因构建漂移而说谎,但 versionCode 单调递增。
  // 服务端 latest 的 build ≤ 本机 build ⇒ 无论版本字符串怎么比,一律不提示、不下载。
  const { latestBuildNumber, currentBuildNumber } = input
  if (
    typeof latestBuildNumber === 'number' &&
    typeof currentBuildNumber === 'number' &&
    latestBuildNumber <= currentBuildNumber
  ) {
    return false
  }
  const cmp = compareVersions(latest, input.currentVersion)
  if (cmp === null) return input.serverHasUpdate
  return cmp > 0 && input.serverHasUpdate !== false
}

// =============================================================================
// 安装能力探测
// =============================================================================

interface IntentActivityOptions {
  data?: string
  type?: string
  flags?: number
  category?: string
}

interface IntentLauncherModule {
  startActivityAsync?: (action: string, params?: IntentActivityOptions) => Promise<unknown>
  startActivity?: (action: string, params?: IntentActivityOptions) => Promise<unknown>
}

/**
 * 探测应用内直装所需的**原生意图模块**是否在当前进程里。
 *
 * 为什么不去 `require('expo-intent-launcher')`:
 *   该包的 JS 入口在**模块初始化期**就调 `requireNativeModule('ExpoIntentLauncher')`,
 *   原生模块不在(还没重编包的旧 APK)时会当场抛错 —— 一个顶层的静态 import 就能让整个
 *   bundle 起不来。而 expo-modules-core 的原生模块注册表本身就挂在全局
 *   (`globalThis.expo.modules`,见 expo-modules-core/src/requireNativeModule.ts),
 *   直接读它是**纯取值、不会抛**,拿不到就是 null,天然满足红线 2。
 *
 * 命名的两种写法(startActivityAsync / startActivity)都探:前者是 JS 包装层的名字,
 * 后者是原生 ModuleDefinition 里的函数名。探测两手比猜一个更稳,且失败只是降级到浏览器。
 */
function lookupIntentLauncher(): IntentLauncherModule | null {
  try {
    const registry = (globalThis as unknown as { expo?: { modules?: Record<string, unknown> } })
      .expo?.modules
    const mod = registry?.ExpoIntentLauncher as IntentLauncherModule | undefined
    if (!mod) return null
    if (typeof mod.startActivityAsync === 'function') return mod
    if (typeof mod.startActivity === 'function') return mod
    return null
  } catch {
    return null
  }
}

/** 当前设备能否"下载完直接拉起系统安装器"(false ⇒ 只能走浏览器降级)。 */
export function canInstallInApp(): boolean {
  return Platform.OS === 'android' && lookupIntentLauncher() !== null
}

// =============================================================================
// 检查
// =============================================================================

/**
 * 检查是否有更新的 APK。并发去重(同 ota-update 的 inFlight 口径)。
 * @returns 结束时的状态,不抛异常。
 */
/** 进入 available 的公共收口:服务端链路与 npm 镜像发现链路共用,避免两份字段漂移。 */
function patchAvailableUpdate(input: {
  latestVersion: string
  downloadUrl: string | null
  releaseNotes: string | null
  forceUpdate: boolean
}): ApkUpdateState {
  patch({
    state: 'available',
    latestVersion: input.latestVersion,
    downloadUrl: input.downloadUrl,
    releaseNotes: input.releaseNotes,
    forceUpdate: input.forceUpdate,
    progress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    bytesPerSecond: 0,
    connections: 1,
    fileUri: null,
    installMode: null,
    // 新一轮更新复位一次性关闭,与 ota-update 的 ready 分支同语义
    dismissed: false,
  })
  return 'available'
}

/**
 * npm 镜像发现更新时的可用地址(2026-12-23 立):版本号按 app-version-code 同式换算 versionCode,
 * 拼成自建快源版本化直链;下载时 npm 镜像腿只把这条 URL 当「前几片对冲源」,
 * 文件未部署/版本不符会 404 后立刻改走 npmmirror,不会混入别的版本字节。
 */
function npmMirrorAvailableState(npmVersion: string): ApkUpdateState | null {
  const buildNumber = versionCodeFromVersion(npmVersion)
  const fastUrl = buildSelfHostedApkUrl(npmVersion, buildNumber)
  const hasUpdate = decideHasUpdate({
    serverHasUpdate: true,
    latestVersion: npmVersion,
    currentVersion: store.currentVersion,
    latestBuildNumber: buildNumber,
    currentBuildNumber: APP_BUILD_NUMBER,
  })
  if (!hasUpdate || !fastUrl) return null
  return patchAvailableUpdate({
    latestVersion: npmVersion,
    downloadUrl: fastUrl,
    releaseNotes: null,
    forceUpdate: false,
  })
}

export function checkApkUpdate(): Promise<ApkUpdateState> {
  if (inFlightCheck) return inFlightCheck
  inFlightCheck = runCheck().finally(() => {
    inFlightCheck = null
  })
  return inFlightCheck
}

async function runCheck(): Promise<ApkUpdateState> {
  // 2026-12-06:验收期禁用 APK 更新检查 —— 模拟器装的是本地 debug 包(版本号低于线上),
  // 不设防会被线上新版自动下载顶掉。EXPO_PUBLIC_DISABLE_APK_UPDATE=1 时直接当"已最新"。
  if (process.env.EXPO_PUBLIC_DISABLE_APK_UPDATE === '1') {
    patch({ state: 'up-to-date', lastError: null })
    return 'up-to-date'
  }
  if (!isApkUpdateSupported()) {
    patch({ state: 'unsupported', lastError: null })
    return 'unsupported'
  }
  patch({ state: 'checking', lastError: null, lastCheckedAt: Date.now() })

  let apiData: {
    latestVersion?: string | null
    latestBuildNumber?: number | null
    hasUpdate?: boolean
    downloadUrl?: string | null
    releaseNotes?: string | null
    forceUpdate?: boolean
  } | null = null
  let apiError: string | null = null
  try {
    const res = await checkAppVersion({
      version: store.currentVersion,
      platform: 'android',
      // 2026-12-09:把原生 versionCode 一并上报,服务端按 build 比较(不再单靠版本字符串)
      ...(APP_BUILD_NUMBER === null ? {} : { buildNumber: APP_BUILD_NUMBER }),
    })
    if (res.success) apiData = res.data
    else apiError = res.error ?? '版本检查失败'
  } catch (e) {
    apiError = toUserFriendlyMessage(e)
  }

  if (apiData) {
    const latestVersion = typeof apiData.latestVersion === 'string' ? apiData.latestVersion : null
    const latestBuildNumber =
      typeof apiData.latestBuildNumber === 'number' ? apiData.latestBuildNumber : null
    const hasUpdate = decideHasUpdate({
      serverHasUpdate: apiData.hasUpdate !== false,
      latestVersion,
      currentVersion: store.currentVersion,
      latestBuildNumber,
      currentBuildNumber: APP_BUILD_NUMBER,
    })
    if (hasUpdate) {
      const serverDownloadUrl =
        typeof apiData.downloadUrl === 'string' ? apiData.downloadUrl : null
      // 2026-12-18:版本号 + 构建号齐全时,优先改写成生产服务器自建直出的版本化 APK。
      // 2026-12-23 根治:不再要求服务端一定下发 downloadUrl —— 构建号是服务端必返字段,
      // 只要版本号 + 构建号齐全就直连 fast;服务端地址只是拼不出来时的退路。
      const fastDownloadUrl = buildSelfHostedApkUrl(latestVersion, latestBuildNumber)
      return patchAvailableUpdate({
        latestVersion: latestVersion ?? store.currentVersion,
        downloadUrl: fastDownloadUrl ?? serverDownloadUrl,
        releaseNotes: typeof apiData.releaseNotes === 'string' ? apiData.releaseNotes : null,
        forceUpdate: apiData.forceUpdate === true,
      })
    }
    // 服务端说已最新时再问一次 npm 镜像 latest:生产 app-version 元数据有缓存或尚未登记,
    // 而安装包已经发上 npmmirror CDN 时,仍能发现更新(纯客户端读取,不依赖管理后台)。
    const npmLatest = await fetchNpmLatestApkVersion()
    if (npmLatest) {
      const npmState = npmMirrorAvailableState(npmLatest)
      if (npmState) return npmState
    }
    patch({
      state: 'up-to-date',
      latestVersion: latestVersion ?? store.currentVersion,
      downloadUrl: null,
      releaseNotes: null,
      forceUpdate: false,
    })
    return 'up-to-date'
  }

  // 服务端接口不可用时,npm 镜像若已有更新版本仍可完成更新检查与下载(镜像元数据是公开只读)。
  const npmLatest = await fetchNpmLatestApkVersion()
  if (npmLatest) {
    const npmState = npmMirrorAvailableState(npmLatest)
    if (npmState) return npmState
  }
  patch({ state: 'error', lastError: apiError ?? '版本检查失败' })
  return 'error'
}

// =============================================================================
// 下载 + 安装
// =============================================================================

/**
 * 多分片腿并发路数。2026-12-18 本机实测(Gitee 1.34.2 分片):
 *   - 8 路 7.72 MB/s、16 路 16.09 MB/s(48/48 片零错误);
 *   - 32 路在并发冲刺时触发 Gitee 反爬挑战(返回 HTML 挑战页),分片对账失败后整条腿被放弃,
 *     回退单文件直链只剩 ~2 MB/s —— 这就是用户看到的「最快 3MB/s」。
 * 16 路既跑满当前免费源的安全吞吐上限,又留出反爬安全余量;分片份数由发布侧决定(当前 48)。
 */
export const APK_PARTS_CONCURRENCY = 16

/**
 * 自建边缘直出源超时(2026-12-18 真机复测后改回原生单流直写盘)。
 *
 * 为什么推翻 16 路 / 8 路 JS Range:
 *   - fast.aizhs.top:8443 内存直出,手机 curl 单连接实测 26–34MB/s;
 *   - JS Range 走 XHR arraybuffer → JS 堆 → File.writeBytes,真机上长期只有 ~10MB/s 且周期性
 *     掉到 1MB/s(GC/桥接抖动);多开连接也拉不上去;
 *   - 原生 DownloadResumable 由 OkHttp 直接写盘、每 100ms 回一次进度,不经过 JS 字节链路,
 *     实测能稳定吃满单连接带宽。
 * 也不再按 1.5s/3.5s 累计平均速率自动让路 Gitee:Gitee 16 路本身只有 ~10MB/s 且波动更大,
 * 首片慢热就切过去等于把用户踢进慢腿。只有真正失败或超过 FAST_LEG_STALL_TIMEOUT_MS 仍无数据
 * 才回退 Gitee 分片。
 */
export const FAST_LEG_STALL_TIMEOUT_MS = 8000

/**
 * 2026-12-23 根治:自建边缘瞬时中断(部署重启/边缘看门狗/网络抖动)时先重试快腿。
 * 以前失败一次就直接掉进 Gitee 16 路分片(实测仅 ~2-10MB/s 且可能被反爬挡回 HTML),
 * 用户看到的就是「明明有快源却慢得像断网」。同一条 URL 最多连试 3 次,结果里没有慢字节。
 */
export const FAST_LEG_MAX_ATTEMPTS = 3
export const FAST_LEG_RETRY_BASE_DELAY_MS = 500

/**
 * 2026-12-29 根治「更新弹窗弹了但一直 0% 不下载」:
 * npm 国内镜像包缺失/同步慢时,原生探测会在 3 条镜像地址上串行等连接/读取超时(6–20 秒),
 * 用户盯着 0% 只会以为更新坏了直接卸载。任何下载腿 3 秒内连一个字节都没吐出来,
 * 就取消它立刻切快源单流;真在下载(已有字节落盘)则不受影响。
 */
export const NPM_MIRROR_FIRST_PROGRESS_TIMEOUT_MS = 3000

/** HTTP 4xx(除 408/429 这类临时限流)是永久错误,重试同一地址只会白等。 */
function isPermanentFastLegFailure(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e)
  const m = /\bHTTP\s+(\d{3})\b/.exec(msg)
  if (!m) return false
  const code = Number(m[1])
  return code >= 400 && code < 500 && code !== 408 && code !== 429
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 进度回写节流:原生 100ms 一次,渲染层 200ms 一次足够,顺序错开只为省 JS 线程。 */
const PROGRESS_PATCH_INTERVAL_MS = 200

/** 取 URL 的主机名,给「这次从哪条线下来的」留证据;解析不出来就原样返回。 */
function hostOfUrl(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

/** 当前活跃下载;legacy 也带 cancelled 标记,取消后不再误落到兜底腿。 */
type ActiveDownload =
  | { kind: 'parts'; cancellation: DownloadCancellation }
  | { kind: 'ranged'; cancellation: DownloadCancellation }
  | { kind: 'legacy'; task: FileSystem.DownloadResumable; cancelled: boolean }

/** 缓存目录常量在 web 上为 null;拿不到目录就等于没有"应用内下载"这条腿。 */
function apkFileUri(version: string): string | null {
  const dir = FileSystem.cacheDirectory
  if (!dir) return null
  // 文件名带版本号:重试同版本可复用,升级到新版本自动换文件,不会拿旧包去装新版本
  return `${dir}ihui-ai-${version}.apk`
}

/**
 * 原生单流下载(OkHttp 直写盘,每 100ms 回报进度)。
 * 用于自建内存直出快速腿(以及分片都不可用时的最终兜底)。
 * 先删旧文件:避免上次残包被 expo 断点续传逻辑拼成坏包,也不把旧字节算进速度。
 * 超过 stallTimeoutMs 没有任何新字节(例如 IPv4-only 设备打不到 IPv6 边缘)就暂停并抛错,
 * 让上层立刻换 Gitee 分片,不把用户按在 60 秒读超时上。
 */
async function downloadApkLegacy(
  url: string,
  target: string,
  opts: { stallTimeoutMs?: number } = {},
): Promise<string> {
  try {
    const fs = FileSystem as unknown as {
      deleteAsync?: (uri: string, options?: { idempotent?: boolean }) => Promise<void>
    }
    await fs.deleteAsync?.(target, { idempotent: true })
  } catch {
    // 删旧失败不阻断:downloadAsync 失败会由上层报错/回退
  }
  const startedAt = Date.now()
  let previous = 0
  let lastProgressAt = startedAt
  let lastPatchAt = 0
  let stalled = false
  const active: Extract<ActiveDownload, { kind: 'legacy' }> = {
    kind: 'legacy',
    cancelled: false,
    task: null as unknown as FileSystem.DownloadResumable,
  }
  const resumable = FileSystem.createDownloadResumable(
    url,
    target,
    // 与服务端其它请求同源的首方 UA:缺省 UA 会被 okhttp 默认串顶替,
    // 而后端 bot-detection 把 okhttp 列进爬虫关键字(src/lib/config.ts 的 APP_USER_AGENT 头注)。
    { headers: { 'User-Agent': APP_USER_AGENT } },
    (p) => {
      const total = p.totalBytesExpectedToWrite
      const written = Math.max(0, p.totalBytesWritten)
      const now = Date.now()
      if (written > previous) {
        previous = written
        lastProgressAt = now
      }
      // 原生侧已是 100ms 一次回调;渲染再按 200ms 节流,顺序错开只会白烧 JS 线程。
      // 收尾那一次必须落(patch 到 100%),否则卡片会停在 97%。
      if (now - lastPatchAt < PROGRESS_PATCH_INTERVAL_MS && written < total) return
      lastPatchAt = now
      const elapsedMs = Math.max(1, now - startedAt)
      patch({
        progress: total > 0 ? Math.min(100, Math.round((written / total) * 100)) : 0,
        downloadedBytes: written,
        totalBytes: total > 0 ? total : 0,
        // 报本题均速:几秒下完 70MB 时窗口瞬时值前半程必然虚低。
        bytesPerSecond: written > 0 ? Math.round((written / elapsedMs) * 1000) : 0,
        connections: 1,
      })
    },
  )
  active.task = resumable
  activeDownload = active
  const stallMs = Math.max(1000, opts.stallTimeoutMs ?? FAST_LEG_STALL_TIMEOUT_MS)
  const watchdog = setInterval(() => {
    if (stalled) return
    if (Date.now() - lastProgressAt < stallMs) return
    stalled = true
    try {
      void resumable.pauseAsync?.().catch?.(() => {})
    } catch {
      // pause 失败时下面 downloadAsync 仍会被上层超时/错误收口
    }
  }, 500)
  try {
    const result = await resumable.downloadAsync()
    if (active.cancelled) throw new DownloadCancelledError()
    if (stalled) throw new Error(`下载超过 ${Math.round(stallMs / 1000)} 秒没有新数据`)
    if (!result?.uri) throw new Error('下载完成但没有拿到文件路径')
    // 均速用"真实落盘字节 ÷ 墙钟时间":这是用户唯一可以拿去复核的数,
    // 不受 GC/回调节流/窗口长度影响,也不会像瞬时速率那样在收尾处衰减到个位数。
    const elapsedMs = Math.max(1, Date.now() - startedAt)
    patch({
      finalBytesPerSecond: previous > 0 ? Math.round((previous / elapsedMs) * 1000) : 0,
      finalElapsedMs: elapsedMs,
      sourceHost: hostOfUrl(url),
    })
    return result.uri
  } catch (e) {
    if (active.cancelled) throw new DownloadCancelledError()
    if (stalled) throw new Error(`下载超过 ${Math.round(stallMs / 1000)} 秒没有新数据`)
    throw e
  } finally {
    clearInterval(watchdog)
    if (activeDownload === active) activeDownload = null
  }
}

/** 单文件腿:Range 分片 → 原生单流。任何非取消失败都落到"至少能下完"的那条。 */
async function downloadApkSingle(
  url: string,
  version: string,
  opts: { allowLegacyFallback?: boolean } = {},
): Promise<string> {
  const target = apkFileUri(version)
  if (!target) throw new Error('设备没有可写的缓存目录')

  // 2026-12-23 根治:自建边缘(版本化直链或服务端跳板)不允许再走 JS Range 慢路径;
  // 之前分片失败后 resolveApkDownloadUrl 选中 fast 也会先走 downloadRanged(XHR→JS堆→写盘),
  // 真机只有 ~10MB/s 且 GC 抖动掉到 1MB/s —— 快源必须始终由 OkHttp 原生单流直写盘。
  if (isSelfHostedApkDownloadUrl(url)) {
    patch({ downloadLeg: 'site', connections: 1 })
    return downloadApkLegacy(url, target, {
      stallTimeoutMs: FAST_LEG_STALL_TIMEOUT_MS,
    })
  }

  const cancellation = new DownloadCancellation()
  activeDownload = { kind: 'ranged', cancellation }
  try {
    const result = await downloadRanged({
      url,
      uri: target,
      headers: { 'User-Agent': APP_USER_AGENT },
      cancellation,
      onProgress: (p) => {
        patch({
          progress:
            p.totalBytes > 0
              ? Math.min(100, Math.round((p.downloadedBytes / p.totalBytes) * 100))
              : 0,
          downloadedBytes: p.downloadedBytes,
          totalBytes: p.totalBytes,
          bytesPerSecond: p.bytesPerSecond,
          connections: p.connections,
        })
      },
    })
    return result.uri
  } catch (e) {
    if (e instanceof DownloadCancelledError) throw e
    // 自建直出源明确支持 Range:失败(404/网络不通/分片长度不符)直接抛给上层换 Gitee 分片,
    // 不在这里落到会把 404 HTML 当 APK 保存的原生单流。
    if (opts.allowLegacyFallback === false) throw e
    // 分片腿的任何失败(不认 Range / 首片停滞 / 重试耗尽 / 长度不符 / 写盘失败)都退回单流:
    // 它是加速尝试,不该拥有"让用户没得下"的权力。
    // activeDownload 会在下面的 finally 按身份清理,不能无条件置空
    // (否则取消会打在已经换掉的腿上)。
    return downloadApkLegacy(url, target)
  } finally {
    if (activeDownload?.kind === 'ranged' && activeDownload.cancellation === cancellation) {
      activeDownload = null
    }
  }
}

/**
 * 国内分片腿:读 Gitee 固定 tag 下的清单,按偏移拼回整包。
 * 清单自带版本 + 总字节 + 每份字节三重对账;分片是普通 GET,不受单附件 100MB 与 Range 限制。
 */
async function downloadApkPartsLeg(version: string): Promise<string> {
  const target = apkFileUri(version)
  if (!target) throw new Error('设备没有可写的缓存目录')
  const cancellation = new DownloadCancellation()
  activeDownload = { kind: 'parts', cancellation }
  try {
    const result = await downloadApkParts({
      manifestUrl: `${APK_PARTS_MANIFEST_URL}?v=${encodeURIComponent(version)}`,
      expectedVersion: version,
      uri: target,
      minTotalBytes: APK_MIN_BYTES,
      concurrency: APK_PARTS_CONCURRENCY,
      cancellation,
      onProgress: (p) =>
        patch({
          progress:
            p.totalBytes > 0
              ? Math.min(100, Math.round((p.downloadedBytes / p.totalBytes) * 100))
              : 0,
          downloadedBytes: p.downloadedBytes,
          totalBytes: p.totalBytes,
          bytesPerSecond: p.bytesPerSecond,
          connections: p.connections,
        }),
    })
    return result.uri
  } finally {
    if (activeDownload?.kind === 'parts' && activeDownload.cancellation === cancellation) {
      activeDownload = null
    }
  }
}

/** 混合加速:留给 Gitee 的分片份数。72MB 包 48 份 ⇒ 分给 Gitee 末尾 20 份(~30MB),快腿原生下前 28 份(~42MB)。 */
export const APK_HYBRID_GITEE_PARTS = 20

/**
 * 快腿原生 Range 分段下载:从 Range 起下 bytes 字节到 target(覆盖写),onProgress 报已下字节。
 * 前缀与剩余补拉共用同一套停滞看门狗/取消语义,避免第二套实现。
 */
async function downloadFastRangeSegment(
  url: string,
  target: string,
  start: number,
  bytes: number,
  onProgress: (writtenBytes: number) => void,
  cancellation: DownloadCancellation,
  allowFullResponse: boolean,
): Promise<void> {
  if (bytes <= 0) return
  try {
    const fs = FileSystem as unknown as {
      deleteAsync?: (uri: string, options?: { idempotent?: boolean }) => Promise<void>
    }
    await fs.deleteAsync?.(target, { idempotent: true })
  } catch {
    // 删旧失败不阻断:下载器会以覆盖写重新落盘
  }
  const startedAt = Date.now()
  let lastProgressAt = startedAt
  let stalled = false
  const resumable = FileSystem.createDownloadResumable(
    url,
    target,
    {
      headers: {
        'User-Agent': APP_USER_AGENT,
        Range: `bytes=${start}-${start + bytes - 1}`,
      },
    },
    (p) => {
      const written = Math.max(0, Math.min(bytes, p.totalBytesWritten))
      if (written > 0) {
        lastProgressAt = Date.now()
        onProgress(written)
      }
    },
  )
  const offCancel = cancellation.onCancel(() => {
    try {
      void resumable.pauseAsync?.().catch?.(() => {})
    } catch {
      // pause 失败不阻断取消;downloadAsync 很快会收口
    }
  })
  const watchdog = setInterval(() => {
    if (stalled) return
    if (Date.now() - lastProgressAt < FAST_LEG_STALL_TIMEOUT_MS) return
    stalled = true
    try {
      void resumable.pauseAsync?.().catch?.(() => {})
    } catch {
      // 同上
    }
  }, 250)
  try {
    const result = await resumable.downloadAsync()
    if (cancellation.isCancelled) throw new DownloadCancelledError()
    if (stalled) {
      throw new Error(`快腿分段超过 ${Math.round(FAST_LEG_STALL_TIMEOUT_MS / 1000)} 秒没有新数据`)
    }
    const status = (result as { status?: number } | null | undefined)?.status
    if (typeof status === 'number' && status !== 200 && status !== 206) {
      throw new Error(`HTTP ${status}`)
    }
    if (start > 0 && !allowFullResponse && status === 200) {
      throw new Error('快腿不支持 Range(返回整包)')
    }
    if (!result?.uri) throw new Error('快腿分段下载完成但没有拿到文件路径')
  } finally {
    clearInterval(watchdog)
    offCancel()
  }
}

/** 混合加速的快腿前缀:只下前 bytes 字节,与 Gitee 分片同时跑。 */
async function downloadFastRangePrefix(
  url: string,
  target: string,
  bytes: number,
  onProgress: (writtenBytes: number) => void,
  cancellation: DownloadCancellation,
): Promise<void> {
  await downloadFastRangeSegment(url, target, 0, bytes, onProgress, cancellation, true)
}

/**
 * 自适应兜底:分片腿宽限期未收齐时,快腿用 Range 把后缀一次性下到临时文件,
 * 再按 start 偏移写回目标 APK(分块读/写,避免把 30MB 后缀整体塞进 JS 内存)。
 */
async function downloadFastRangeRemainder(
  url: string,
  target: string,
  start: number,
  bytes: number,
  onProgress: (writtenBytes: number) => void,
  cancellation: DownloadCancellation,
): Promise<void> {
  if (bytes <= 0) return
  const temp = `${target}.rest.part`
  try {
    await downloadFastRangeSegment(url, temp, start, bytes, onProgress, cancellation, false)
    const downloaded = new File(temp).size
    if (downloaded === null || downloaded !== bytes) {
      throw new Error(`快腿补拉长度不符:期望 ${bytes},实际 ${downloaded ?? 0}`)
    }
    const src = new File(temp).open(FileMode.ReadOnly)
    const dst = new File(target).open(FileMode.ReadWrite)
    try {
      dst.offset = start
      let copied = 0
      while (copied < bytes) {
        if (cancellation.isCancelled) throw new DownloadCancelledError()
        src.offset = copied
        const chunk = src.readBytes(Math.min(1024 * 1024, bytes - copied))
        if (!chunk || chunk.byteLength === 0) throw new Error('快腿补拉临时文件提前结束')
        dst.writeBytes(chunk)
        copied += chunk.byteLength
      }
    } finally {
      try {
        src.close()
      } catch {
        // 收尾忽略
      }
      try {
        dst.close()
      } catch {
        // 收尾忽略
      }
    }
  } finally {
    try {
      const fs = FileSystem as unknown as {
        deleteAsync?: (uri: string, options?: { idempotent?: boolean }) => Promise<void>
      }
      await fs.deleteAsync?.(temp, { idempotent: true })
    } catch {
      // 临时文件清理失败不覆盖真实下载结论
    }
  }
}

/** 混合加速腿:快腿原生前缀 + Gitee 16 路分片并发补齐同一份 APK(实测两条腿各受独立上限,可叠加)。 */
async function downloadApkHybridLeg(primaryUrl: string, version: string): Promise<string> {
  const target = apkFileUri(version)
  if (!target) throw new Error('设备没有可写的缓存目录')
  const cancellation = new DownloadCancellation()
  activeDownload = { kind: 'parts', cancellation }
  const startedAt = Date.now()
  try {
    const result = await downloadApkParts({
      manifestUrl: `${APK_PARTS_MANIFEST_URL}?v=${encodeURIComponent(version)}`,
      expectedVersion: version,
      uri: target,
      minTotalBytes: APK_MIN_BYTES,
      concurrency: APK_PARTS_CONCURRENCY,
      cancellation,
      hybrid: {
        giteeParts: APK_HYBRID_GITEE_PARTS,
        downloadFastPrefix: (uri, bytes, onProgress, cancel) =>
          downloadFastRangePrefix(primaryUrl, uri, bytes, onProgress, cancel),
        // 分片腿慢/挂起时最多只等 350ms 宽限,随后快腿 Range 补拉剩余后缀,绝不被慢腿反拖
        fastRemainderGraceMs: 350,
        downloadFastRemainder: (start, bytes, onProgress, cancel) =>
          downloadFastRangeRemainder(primaryUrl, target, start, bytes, onProgress, cancel),
      },
      onProgress: (p) => {
        const elapsedMs = Math.max(1, Date.now() - startedAt)
        patch({
          progress:
            p.totalBytes > 0
              ? Math.min(100, Math.round((p.downloadedBytes / p.totalBytes) * 100))
              : 0,
          downloadedBytes: p.downloadedBytes,
          totalBytes: p.totalBytes,
          // 墙钟均速:几秒下完 70MB 时滚动窗口前半程天然是斜坡,会误导用户
          bytesPerSecond:
            p.downloadedBytes > 0 ? Math.round((p.downloadedBytes / elapsedMs) * 1000) : 0,
          connections: p.connections,
        })
      },
    })
    const elapsedMs = Math.max(1, Date.now() - startedAt)
    patch({
      finalBytesPerSecond: Math.round((result.bytes / elapsedMs) * 1000),
      finalElapsedMs: elapsedMs,
      sourceHost: 'fast.aizhs.top + gitee.com',
    })
    return result.uri
  } finally {
    if (activeDownload?.kind === 'parts' && activeDownload.cancellation === cancellation) {
      activeDownload = null
    }
  }
}

/**
 * npm 镜像 CDN 加速腿(2026-12-23 立):原生按 8 路并发 × 3 条带(约 3MB/片)动态抢任务拉回 APK,
 * 真机 A/B:4 路×4 宽条带会被 CDN 偶发慢连接拖到 22.8MB/s;8 路×24 条带快连接收完立刻接下一片,
 * 可吃满 433Mbps Wi-Fi 5 链路约 33MB/s;自建快源只在镜像失败/低速时作为二级回退,
 * 失败再由 downloadApk 无缝回退旧混合腿。
 */
async function downloadApkNpmMirrorLeg(primaryUrl: string, version: string): Promise<string> {
  const target = apkFileUri(version)
  if (!target) throw new Error('设备没有可写的缓存目录')
  const cancellation = new DownloadCancellation()
  activeDownload = { kind: 'parts', cancellation }
  const startedAt = Date.now()
  let sawFirstByte = false
  let firstProgressTimedOut = false
  let watchdog: ReturnType<typeof setTimeout> | undefined
  const firstByteDeadline = new Promise<never>((_, reject) => {
    watchdog = setTimeout(() => {
      if (sawFirstByte) return
      firstProgressTimedOut = true
      // 先取消在飞的原生/JS 探测,再让外层立刻回退快源,绝不让用户盯着 0% 空等。
      cancellation.cancel()
      reject(new Error('npm 镜像首字节超时,切换快源'))
    }, NPM_MIRROR_FIRST_PROGRESS_TIMEOUT_MS)
  })
  try {
    const result = await Promise.race([
      downloadApkFromNpmMirror({
        version,
        uri: target,
        fastUrl: isSelfHostedApkDownloadUrl(primaryUrl) ? primaryUrl : null,
        concurrency: NPM_MIRROR_CONCURRENCY,
        cancellation,
        onProgress: (p) => {
          if (p.downloadedBytes > 0) sawFirstByte = true
          const elapsedMs = Math.max(1, Date.now() - startedAt)
          patch({
            progress:
              p.totalBytes > 0 ? Math.min(100, Math.round((p.downloadedBytes / p.totalBytes) * 100)) : 0,
            downloadedBytes: p.downloadedBytes,
            totalBytes: p.totalBytes,
            bytesPerSecond:
              p.downloadedBytes > 0 ? Math.round((p.downloadedBytes / elapsedMs) * 1000) : 0,
            connections: p.connections,
          })
        },
      }),
      firstByteDeadline,
    ])
    const elapsedMs = Math.max(1, Date.now() - startedAt)
    const host = result.sources.join(' + ') || 'cdn.npmmirror.com'
    const speed = Math.round((result.bytes / elapsedMs) * 1000)
    uiLog.info(
      `[apk-update] npm-mirror ok bytes=${result.bytes} elapsedMs=${elapsedMs} bytesPerSec=${speed} sources=${host}`,
    )
    patch({
      finalBytesPerSecond: speed,
      finalElapsedMs: elapsedMs,
      sourceHost: host,
    })
    return result.uri
  } catch (e) {
    // 看门狗主动取消会被底层包装成 DownloadCancelledError;它代表"这条腿太慢,该换腿",
    // 不是用户按了取消,必须转成普通错误交给 downloadApk 继续回退。
    if (firstProgressTimedOut) throw new Error('npm 镜像首字节超时,切换快源')
    throw e
  } finally {
    if (watchdog) clearTimeout(watchdog)
    if (activeDownload?.kind === 'parts' && activeDownload.cancellation === cancellation) {
      activeDownload = null
    }
  }
}

/**
 * 下载 APK:自建国内直出源(原生单流直写盘) → Gitee 多分片(16 路) → 服务端主腿 → Gitee 单文件。
 *
 * 2026-12-18 零成本方案:生产服务器自带 cdn-server 直接托管版本化 APK,边缘内存直出
 * (fast.aizhs.top:8443,支持 Range + 内存缓存)。真机 curl 单连接 26–34MB/s;原生
 * DownloadResumable 让 OkHttp 直接写盘,避免 JS XHR/ArrayBuffer 链路把速度压在 10MB/s 且抖动。
 * Gitee 16 路作为自建源不可达(如设备无 IPv6)/文件缺失时的兜底。
 * 任何一条腿失败都不堵死更新:退回下一条,最后的兜底是 Gitee 单文件直链。
 * 返回 `url` 是本次可用的单文件直链,给"下载成功但安装失败"那条浏览器降级用。
 */
async function downloadApk(
  primaryUrl: string,
  version: string,
): Promise<{ uri: string; url: string }> {
  const target = apkFileUri(version)
  if (!target) throw new Error('设备没有可写的缓存目录')
  // 第一优先:npm 国内镜像 CDN 8 路并发×24 宽条带动态抢任务(吃满 Wi-Fi 5 空口),自建快源作回退。
  // 镜像包未同步/不可达时立刻回退下面已真机验过的「快源 + Gitee」混合腿,不阻塞更新。
  patch({
    downloadLeg: 'site',
    connections: NPM_MIRROR_CONCURRENCY,
    sourceHost: isSelfHostedApkDownloadUrl(primaryUrl)
      ? 'cdn.npmmirror.com + fast.aizhs.top'
      : 'cdn.npmmirror.com',
  })
  try {
    const uri = await downloadApkNpmMirrorLeg(primaryUrl, version)
    return { uri, url: primaryUrl }
  } catch (e) {
    // 只有用户真的按了取消(状态已复位成 available)才终止整条更新;
    // 镜像腿内部取消/看门狗超时仍停在 downloading,必须继续回退快腿而不是把状态晾在 0%。
    if (e instanceof DownloadCancelledError && store.state !== 'downloading') throw e
    patch({
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      bytesPerSecond: 0,
      connections: 0,
      sourceHost: '',
    })
  }

  if (isSelfHostedApkDownloadUrl(primaryUrl)) {
    // 第一步:快腿原生 Range 前缀 + Gitee 分片并发(两条独立链路上限叠加,目标吃满家庭宽带)
    patch({
      downloadLeg: 'site',
      connections: APK_PARTS_CONCURRENCY + 1,
      sourceHost: 'fast.aizhs.top + gitee.com',
    })
    try {
      const uri = await downloadApkHybridLeg(primaryUrl, version)
      return { uri, url: primaryUrl }
    } catch (e) {
      if (e instanceof DownloadCancelledError && store.state !== 'downloading') throw e
      // 任一腿不可用(Gitee 反爬 405/断网/快腿前缀失败)⇒ 立刻回退快腿原生单流整包,
      // 单源实测仍有 16–18MB/s,绝不让用户停在失败态或掉进慢腿。
      patch({
        progress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        bytesPerSecond: 0,
        connections: 1,
        sourceHost: 'fast.aizhs.top',
      })
    }
    for (let attempt = 1; attempt <= FAST_LEG_MAX_ATTEMPTS; attempt += 1) {
      try {
        const uri = await downloadApkLegacy(primaryUrl, target, {
          stallTimeoutMs: FAST_LEG_STALL_TIMEOUT_MS,
        })
        return { uri, url: primaryUrl }
      } catch (e) {
        if (e instanceof DownloadCancelledError) throw e
        if (isPermanentFastLegFailure(e) || attempt >= FAST_LEG_MAX_ATTEMPTS) break
        // 边缘重启/网络抖动是瞬时故障:等一拍,同一条 fast 直链重试,绝不带用户去 Gitee 慢腿。
        if (store.state !== 'downloading') throw new DownloadCancelledError()
        await waitMs(FAST_LEG_RETRY_BASE_DELAY_MS * attempt)
        if (store.state !== 'downloading') throw new DownloadCancelledError()
        patch({
          progress: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          bytesPerSecond: 0,
          connections: 1,
        })
      }
    }
    // 快腿连续重试仍失败(例如设备网络与 fast 域名完全不通)才退回 Gitee 分片兜底。
  }

  patch({
    downloadLeg: 'cn',
    connections: APK_PARTS_CONCURRENCY,
    sourceHost: 'gitee.com',
  })
  try {
    const uri = await downloadApkPartsLeg(version)
    return { uri, url: primaryUrl }
  } catch (e) {
    if (e instanceof DownloadCancelledError && store.state !== 'downloading') throw e
    // 分片腿不可用/内部取消 ⇒ 回退单文件腿(失败原因不吞掉重试入口,由单文件腿兜底)
  }

  const leg = await resolveApkDownloadUrl(primaryUrl)
  patch({ downloadLeg: leg.leg })
  try {
    return { uri: await downloadApkSingle(leg.url, version), url: leg.url }
  } catch (e) {
    if (e instanceof DownloadCancelledError) throw e
    if (leg.url === APK_CN_LEG_URL) throw e
    // 服务端主腿也下不动(Cloudflare 抖动/超时)⇒ 最后一层 Gitee 单文件(APK≤100MB 时随分片同发)
    patch({ downloadLeg: 'cn' })
    return {
      uri: await downloadApkSingle(APK_CN_LEG_URL, version),
      url: APK_CN_LEG_URL,
    }
  }
}

/**
 * 把本地 APK 交给系统安装器(应用内直装)。
 * 抛错表示这条腿不可用 —— 由调用方降级,不在这里吞掉原因。
 */
async function launchInstaller(fileUri: string): Promise<void> {
  const launcher = lookupIntentLauncher()
  if (!launcher) throw new Error('当前安装包不含原生意图模块')
  const start = launcher.startActivityAsync ?? launcher.startActivity
  if (!start) throw new Error('原生意图模块缺少 startActivity')
  // content:// 由 expo-file-system 自带的 FileSystemFileProvider 提供(其 android manifest 已声明),
  // 不需要我们再补 FileProvider;FLAG_GRANT_READ_URI_PERMISSION(1)让安装器能读到这个文件。
  const contentUri = await FileSystem.getContentUriAsync(fileUri)
  await start('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1,
    type: 'application/vnd.android.package-archive',
  })
}

/** 浏览器降级:把直链交给系统浏览器,由它下载并弹安装。 */
async function openInBrowser(url: string): Promise<void> {
  // 打不开时抛出(交给上层的 try/catch 报"下载失败"),不能静默当成功。
  const ok = await openExternal(url)
  if (!ok) throw new Error('open-external: browser unreachable')
}

/**
 * 下载并安装(用户点按触发,唯一入口)。
 *
 * 三条路径,按能力自动选:
 *   A. 有原生意图模块 → 应用内下载(带读条)→ 当场拉起系统安装器;
 *   B. 没有 → 直接开浏览器下载并安装(不在应用内白下 90MB 再装不上);
 *   C. 下载成功但安装失败 → 复用已下载文件重试一次,仍失败则退 B。
 *
 * @returns 结束时的状态,不抛异常。
 */
export async function applyApkUpdate(): Promise<ApkUpdateState> {
  const { downloadUrl, latestVersion, state } = store
  if (state === 'downloading') return 'downloading'
  if (!downloadUrl) {
    patch({ state: 'error', lastError: '服务端没有下发安装包地址' })
    return 'error'
  }
  if (!latestVersion) {
    patch({ state: 'error', lastError: '服务端没有下发目标版本号' })
    return 'error'
  }

  // B:能力缺失直接交给浏览器 —— 这里**不下载**,避免"下完装不上"的双重浪费。
  // 选腿(2026-11-04)只服务这条路径:服务端主腿现网落在 Cloudflare 洛杉矶,256KB 探针 30s
  // 都可能 0 字节;Gitee 国内腿同机 ttfb 0.32s。并发探两条腿、谁真读回字节且体积对账一致就走谁。
  // 应用内下载不再先探腿 —— 多分片腿自带版本/体积对账,先探只会白等最多 8s(见 downloadApk)。
  if (!canInstallInApp()) {
    const leg = await resolveApkDownloadUrl(downloadUrl)
    enterInstalling({ installMode: 'browser', lastError: null })
    try {
      await openInBrowser(leg.url)
      return 'installing'
    } catch (e) {
      patch({
        state: 'error',
        installMode: null,
        lastError: toUserFriendlyMessage(e),
      })
      return 'error'
    }
  }

  // A:应用内下载 → 拉起安装器
  patch({
    state: 'downloading',
    installMode: 'in-app',
    progress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    bytesPerSecond: 0,
    connections: isSelfHostedApkDownloadUrl(downloadUrl) ? 1 : APK_PARTS_CONCURRENCY,
    finalBytesPerSecond: 0,
    finalElapsedMs: 0,
    sourceHost: null,
    // 自建直出源优先(原生单流直写盘);回退到 Gitee 分片腿时 downloadApk 会按真实路径更新。
    downloadLeg: isSelfHostedApkDownloadUrl(downloadUrl) ? 'site' : 'cn',
    lastError: null,
  })
  let downloaded: { uri: string; url: string }
  try {
    downloaded = await downloadApk(downloadUrl, latestVersion)
  } catch (e) {
    // 用户点取消:cancelApkDownload 已把状态复位成 available,这里不能再盖成 error。
    if (e instanceof DownloadCancelledError) return store.state
    patch({
      state: 'error',
      installMode: null,
      lastError: toUserFriendlyMessage(e),
    })
    return 'error'
  }
  const uri = downloaded.uri

  enterInstalling({ fileUri: uri, progress: 100 })
  try {
    await launchInstaller(uri)
    return 'installing'
  } catch (installError) {
    // C:文件已经在本地了,先原地重试一次(有些机型首次授权后第二次才放行)
    try {
      await launchInstaller(uri)
      return 'installing'
    } catch {
      patch({
        state: 'error',
        installMode: 'browser',
        lastError: toUserFriendlyMessage(installError),
      })
      // 最后一道:把本次真正可用的那条直链给浏览器,至少让用户能升级完成(临时文件由系统缓存清理)
      try {
        await openInBrowser(downloaded.url)
      } catch {
        /* 浏览器也打不开就停在 error,由 UI 如实告知 */
      }
      return 'error'
    }
  }
}

/** 取消下载:回到 available,让用户能重新点(不把半截文件当成"已下载")。 */
export async function cancelApkDownload(): Promise<void> {
  const active = activeDownload
  activeDownload = null
  if (active?.kind === 'ranged' || active?.kind === 'parts') {
    // 令牌一置,分片腿立刻停派新片并 abort 在飞请求(见 ranged-download / multipart-download 的 onCancel)
    active.cancellation.cancel()
  } else if (active?.kind === 'legacy') {
    active.cancelled = true
    try {
      await active.task.pauseAsync()
    } catch {
      /* 已经结束的下载 pause 会抛,忽略即可 */
    }
  }
  patch({
    state: 'available',
    progress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    bytesPerSecond: 0,
  })
}

/** 关掉提示卡(仅本次会话;下一轮查到更新会再出现)。 */
export function dismissApkPrompt(): void {
  // 安装等待也要一并收口,否则看门狗还在后台跑、状态仍钉在 installing
  if (store.state === 'installing') settleApkInstall()
  patch({ dismissed: true })
}

/**
 * 回到前台要不要补查一次。口径同 ota-update.shouldAutoRecheck:
 * 已经 available/在下载/用户已关掉,都不打扰。
 *
 * installing 不再「永久跳过」(2026-11-11):旧写法见它就 `return false`,状态被钉死后再也
 * 没有复查机会。正常情况下看门狗/回前台已把它复位成 available(上面那支);万一仍停在
 * installing 且已过看门狗窗口,允许补查一次,杜绝永久卡死这一型。
 */
export function shouldAutoRecheckApk(minIntervalMs: number): boolean {
  if (store.state === 'available' || store.dismissed) return false
  if (store.state === 'downloading') return false
  if (store.state === 'installing') {
    return installingSince !== null && Date.now() - installingSince >= APK_INSTALL_WATCHDOG_MS
  }
  if (store.lastCheckedAt === null) return true
  return Date.now() - store.lastCheckedAt >= minIntervalMs
}

/** 当前状态快照(非 React 环境读取用)。 */
export function apkSnapshot(): ApkStore {
  return store
}

/** 订阅状态(useSyncExternalStore:提示卡与设置页共享同一份)。 */
export function useApkUpdate(): ApkStore {
  return useSyncExternalStore(
    subscribe,
    () => store,
    () => store,
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
