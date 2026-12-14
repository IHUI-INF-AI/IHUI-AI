// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 下载中心平台清单（App 原生「下载中心」屏的键表，2026-12-14）。
 *
 * 单一真相源分工：
 * - **键集与文案键**住在这里 —— `key` 是 web 路由段（`/download/<key>`），`labelKey`
 *   是词包键（`nav.download*`，已从 web 词包下沉到 shared 词包，五语言同源）。
 * - **运行期版本/资产**不在这里：web 侧由 `/downloads.json` 出口（`resolveLiveDownloads`）
 *   给出 live/snapshot/unavailable 三态真值，App 直接读同一条出口，绝不另造一份版本号。
 * - 图标不在这里：共享层不引任何一端的图标库，屏幕内按 `iconName` 自行映射。
 *
 * 键集由 `apps/web/src/lib/downloads.tsx` 的 `DOWNLOADS` 钉住（测试逐端断言两边一致），
 * 新增一端必须两处同改。
 */

export type DownloadPlatformKey =
  'web' | 'desktop' | 'ios' | 'android-apk' | 'mobile' | 'wechat-miniapp' | 'extension' | 'cli'

export type DownloadIconName =
  'globe' | 'monitor' | 'apple' | 'android' | 'smartphone' | 'wechat' | 'puzzle' | 'terminal'

export interface DownloadPlatformEntry {
  key: DownloadPlatformKey
  /** 词包键（nav 命名空间下的 download* 键） */
  labelKey: string
  /** 一句话说明的词包键 */
  descKey: string
  iconName: DownloadIconName
}

/** 展示顺序沿用 web 下载中心（Web → 桌面 → iOS → Android → 移动端 → 小程序 → 扩展 → CLI） */
export const DOWNLOAD_PLATFORMS: readonly DownloadPlatformEntry[] = [
  {
    key: 'web',
    labelKey: 'nav.downloadWeb',
    descKey: 'nav.downloadWebDesc',
    iconName: 'globe',
  },
  {
    key: 'desktop',
    labelKey: 'nav.downloadDesktop',
    descKey: 'nav.downloadDesktopDesc',
    iconName: 'monitor',
  },
  { key: 'ios', labelKey: 'nav.downloadIOS', descKey: 'nav.downloadIOSDesc', iconName: 'apple' },
  {
    key: 'android-apk',
    labelKey: 'nav.downloadAndroidApk',
    descKey: 'nav.downloadAndroidDesc',
    iconName: 'android',
  },
  {
    key: 'mobile',
    labelKey: 'nav.downloadMobile',
    descKey: 'nav.downloadMobileDesc',
    iconName: 'smartphone',
  },
  {
    key: 'wechat-miniapp',
    labelKey: 'nav.downloadWechatMiniApp',
    descKey: 'nav.downloadMiniDesc',
    iconName: 'wechat',
  },
  {
    key: 'extension',
    labelKey: 'nav.downloadExtension',
    descKey: 'nav.downloadExtensionDesc',
    iconName: 'puzzle',
  },
  { key: 'cli', labelKey: 'nav.downloadCli', descKey: 'nav.downloadCliDesc', iconName: 'terminal' },
]

export const DOWNLOAD_PLATFORM_KEYS: readonly DownloadPlatformKey[] = DOWNLOAD_PLATFORMS.map(
  (p) => p.key,
)

/** 系统要求词包键（有则展示，没有的端不展示这一行） */
export const DOWNLOAD_SYS_REQ_KEY: Readonly<Record<DownloadPlatformKey, string>> = {
  web: 'nav.downloadWebSysReq',
  desktop: 'nav.downloadDesktopSysReq',
  ios: 'nav.downloadIOSSysReq',
  'android-apk': 'nav.downloadAndroidSysReq',
  mobile: 'nav.downloadMobileSysReq',
  'wechat-miniapp': 'nav.downloadWechatSysReq',
  extension: 'nav.downloadExtensionSysReq',
  cli: 'nav.downloadCliSysReq',
}

/** 安装指南词包键 */
export const DOWNLOAD_INSTALL_KEY: Readonly<Record<DownloadPlatformKey, string>> = {
  web: 'nav.downloadWebInstallGuide',
  desktop: 'nav.downloadDesktopInstallGuide',
  ios: 'nav.downloadIOSInstallGuide',
  'android-apk': 'nav.downloadAndroidInstallGuide',
  mobile: 'nav.downloadMobileInstallGuide',
  'wechat-miniapp': 'nav.downloadWechatInstallGuide',
  extension: 'nav.downloadExtensionInstallGuide',
  cli: 'nav.downloadCliInstallGuide',
}

export function findDownloadPlatform(key: string): DownloadPlatformEntry | undefined {
  return DOWNLOAD_PLATFORMS.find((p) => p.key === key)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
