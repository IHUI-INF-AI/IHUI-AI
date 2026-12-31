// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { formatFileSize as formatFileSizeShared } from '@ihui/shared/utils/format'

/**
 * 下载入口配置(2026-07-25 抽取,2026-08-06 深度扩展,2026-08-06 运营数据 env 化)
 *
 * 历史:原本 4 处运营待办(App Store ID / 4 端 href / APK path / 微信小程序 QR)
 *  内联在 `apps/web/src/lib/downloads.tsx` 的 DOWNLOADS 数组里,导致:
 *  1) 运营配置散落在 UI 数据层,缺单一事实源
 *  2) 上线流程需改 .tsx 文件,非运营同学容易误改其他字段
 *  3) 4 处 @doc 待接入占位与代码 @doc 待接入占位混杂,守门脚本无法区分运营待办 vs 技术待办
 *
 * 抽取后:
 *  - 所有"运营待接入"字段集中在 `DOWNLOADS_CONFIG`,以 `@doc 待接入(运营)` 注释标记
 *  - downloads.tsx 仅做 UI 渲染,无 @doc 待接入注释
 *  - 空字符串值视为"未接入",downloads.tsx 用占位状态展示"即将上线"
 *
 * 2026-08-06 深度扩展(用户反馈"所有端下载按钮点击后没有任何下载地址,也没有安装包可下载"):
 *  - 新增 `PLATFORM_META`:8 端完整元数据(版本号 / 发布日期 / 系统要求 / 安装指南 / 资源列表)
 *  - desktop 接入真实 NSIS .exe + MSI 安装包(从 apps/desktop 构建产物复制)
 *  - extension 接入真实 Chrome MV3 .zip 包(从 apps/extension 构建产物打包)
 *  - cli/mobile 走 /download/[platform] 详情页展示 npm 安装命令 / 构建说明
 *  - android-apk / wechat-miniapp 由 env 驱动,未配置时显示"即将上线"+ Web 端使用引导
 *  - ios 自 2026-11-16 起底稿自足(见下段),不再依赖 env 才能显示下载入口
 *  - 详情页路由 `apps/web/app/(main)/download/[platform]/page.tsx` 渲染 PLATFORM_META
 *
 * 2026-11-16 iOS 底稿自足(真浏览器实测收口,不要回退):
 *  - 病灶:此前 resolveIosHref() 未配 env 时返回 '';而运行期 /downloads.json 的 iOS 腿
 *    要同时探站点腿(实测 502)与 GitHub API(未认证 60 次/小时,实测 remaining=0),
 *    两腿皆挂 ⇒ source=snapshot ⇒ liveEntryView.hasLiveAsset=false。于是 iOS 成了
 *    「构建期 href 空 ∧ 运行期无资产」唯一双空的端 ⇒ 侧栏 iOS App 一格被置灰。
 *  - 修法:底稿自足,运行期只做增强 ——
 *    ① 侧栏落点回落到站内 `/download/ios`(与 desktop / extension / cli 同形),不再返回空串;
 *    ② 详情页 ios.assets 恒定给出一枚真实 IPA 直链(常量单源见 IOS_* 一组),
 *       于是 isDownloadAvailable / isPlatformLaunched / getLaunchedPlatforms 全部转真;
 *    ③ 运行期 mergeLiveMeta 仍是唯一覆盖口(站点腿 302 或 GitHub 资产会替换 assets/version),
 *       "发版即更新"不被破坏 —— 故**绝不能**把 IPA 直链塞进侧栏 href:
 *       liveEntryView 在 fallbackHref 非空时会锁定 href,那样运行期新直链将永不生效。
 *  - 上架 App Store 后,NEXT_PUBLIC_DOWNLOAD_APPSTORE_URL / _ID 仍按原优先级覆盖侧栏与详情页。
 *
 * 2026-08-06 运营数据 env 化(本次改造):
 *  - 原先 10 处 `@doc 待接入(运营)` 占位全部改为**运行时环境变量**配置,运营无需改代码。
 *  - 所有 env 以 `NEXT_PUBLIC_` 前缀暴露,未配置的 getter 返回 null(归一为空字符串);
 *    android-apk / wechat-miniapp 未配置时走"即将上线"占位,配置后生成下载入口 + assets。
 *  - **iOS 是例外**:env 只决定"是否改用 App Store 条目",不再决定"有没有下载入口"。
 *  - `DOWNLOADS_CONFIG` / `PLATFORM_META` 保留为模块级常量(由 env 计算)以兼容现有调用方;
 *    推荐新代码使用 `getDownloadsConfig()` / `getPlatformMetaMap()` getter。
 *
 * 环境变量清单(全部可选;未配置 = 未上架):
 *  | 环境变量                                   | 对应配置字段                          | 说明 |
 *  |--------------------------------------------|---------------------------------------|------|
 *  | NEXT_PUBLIC_DOWNLOAD_APPSTORE_ID           | appStoreId                            | iOS App Store 纯数字 ID,如 1234567890 |
 *  | NEXT_PUBLIC_DOWNLOAD_APPSTORE_URL          | hrefs.ios                            | 显式 App Store URL(优先于 ID 自动生成) |
 *  | NEXT_PUBLIC_DOWNLOAD_GOOGLE_PLAY_URL       | hrefs.android                        | Google Play 入口(优先于 APK 直链) |
 *  | NEXT_PUBLIC_DOWNLOAD_CDN_BASE              | —(拼 apkPath 用)                     | CDN 基础地址,如 https://cdn.example.com |
 *  | NEXT_PUBLIC_DOWNLOAD_APK_URL               | apkPath                              | APK 完整下载 URL(优先于 CDN_BASE 拼接) |
 *  | NEXT_PUBLIC_DOWNLOAD_APK_FILE_NAME         | apkFileName                          | APK 文件名(配合 CDN_BASE 拼接;默认 ihui-ai-latest.apk) |
 *  | NEXT_PUBLIC_DOWNLOAD_WECHAT_QR             | wechatMiniProgramQr                  | 微信小程序二维码落地页 URL 或 scheme |
 *  | NEXT_PUBLIC_DOWNLOAD_WECHAT_URL            | hrefs.wechat                         | 微信小程序入口 URL(优先于 QR) |
 *  | NEXT_PUBLIC_DOWNLOAD_IOS_VERSION           | PLATFORM_META.ios.version            | iOS 版本号(需与 APPSTORE_ID 同时配置) |
 *  | NEXT_PUBLIC_DOWNLOAD_IOS_RELEASE_DATE      | PLATFORM_META.ios.releaseDate        | iOS 发布日期 YYYY-MM-DD |
 *  | NEXT_PUBLIC_DOWNLOAD_APK_VERSION           | PLATFORM_META['android-apk'].version | APK 版本号(需与 APK_URL/GOOGLE_PLAY_URL 同时配置) |
 *  | NEXT_PUBLIC_DOWNLOAD_APK_RELEASE_DATE      | PLATFORM_META['android-apk'].releaseDate | APK 发布日期 YYYY-MM-DD |
 *  | NEXT_PUBLIC_DOWNLOAD_WECHAT_VERSION        | PLATFORM_META['wechat-miniapp'].version | 小程序版本号(需与 WECHAT_QR 同时配置) |
 *  | NEXT_PUBLIC_DOWNLOAD_WECHAT_RELEASE_DATE   | PLATFORM_META['wechat-miniapp'].releaseDate | 小程序发布日期 YYYY-MM-DD |
 *
 * 配置方式(apps/web/.env.local 或 .env.production,示例):
 *  # ---- iOS ----
 *  NEXT_PUBLIC_DOWNLOAD_APPSTORE_ID=1234567890
 *  NEXT_PUBLIC_DOWNLOAD_IOS_VERSION=1.0.0
 *  NEXT_PUBLIC_DOWNLOAD_IOS_RELEASE_DATE=2026-09-01
 *  # ---- Android(Google Play 与 APK 直链可二选一)----
 *  NEXT_PUBLIC_DOWNLOAD_GOOGLE_PLAY_URL=https://play.google.com/store/apps/details?id=com.ihui.ai
 *  NEXT_PUBLIC_DOWNLOAD_APK_URL=https://cdn.example.com/apk/ihui-ai-v1.0.0.apk
 *  NEXT_PUBLIC_DOWNLOAD_APK_VERSION=1.0.0
 *  NEXT_PUBLIC_DOWNLOAD_APK_RELEASE_DATE=2026-09-01
 *  # ---- 微信小程序 ----
 *  NEXT_PUBLIC_DOWNLOAD_WECHAT_QR=https://example.com/miniapp/qr
 *  NEXT_PUBLIC_DOWNLOAD_WECHAT_VERSION=1.0.0
 *  NEXT_PUBLIC_DOWNLOAD_WECHAT_RELEASE_DATE=2026-09-01
 *
 * 注意:
 *  - NEXT_PUBLIC_ 前缀变量在 Next.js **构建期**被 webpack DefinePlugin 内联,
 *    修改 env 后必须重新 build 才生效;服务端与浏览器端读取结果一致。
 *  - 保留默认值结构:未配置项 getter 返回 null,`DOWNLOADS_CONFIG`/`PLATFORM_META`
 *    内部归一为空字符串,现有调用方(`href.length > 0` 等真值判断)无需改动。
 *  - Desktop / Mobile / Extension / CLI 4 端走代码内路由(/download/[platform]),不依赖 env。
 *  - iOS 自 2026-11-16 起同样走代码内路由:未上架 App Store 时 resolveIosHref() 回落
 *    /download/ios,详情页 assets 用 IOS_IPA_DOWNLOAD_URL —— 不依赖任何 env。
 *
 * 接入流程(等价于旧版"改常量"流程,现在改 env):
 *  1. iOS 上架后:填 NEXT_PUBLIC_DOWNLOAD_APPSTORE_ID,自动生成 App Store URL + 详情页资源
 *  2. Android 上架 Google Play:填 NEXT_PUBLIC_DOWNLOAD_GOOGLE_PLAY_URL(或 APK 直链)
 *  3. APK 直链:填 NEXT_PUBLIC_DOWNLOAD_APK_URL(或 CDN_BASE + APK_FILE_NAME)
 *  4. 微信小程序:填 NEXT_PUBLIC_DOWNLOAD_WECHAT_QR
 *  5. 各端可选补 version / releaseDate,详情页头部展示版本号与发布日期
 *
 * 2026-08-31 桌面端动态解析(零手动维护):
 *  - desktop 段不再手写 GitHub Release URL / 大小 / 版本号,改为读取
 *    `desktop-feed.generated.ts` 快照(由 scripts/resolve-desktop-download.mjs 从
 *    GitHub Releases API 动态解析最新 desktop-v* release 资产生成,发版后 CI 自动刷新
 *    并提交回仓库)。
 *  - 快照资产为空 ⇒ 如实"没有可报的包"(assets 空,端读作未配置),不再供陈迹直链(见 DESKTOP_RELEASES_URL 注记)。
 *  - 每次发版(desktop-vX.Y.Z)后,下载页自动展示新版本号、日期与安装包,无需改代码。
 */

import cliPkg from '../../../cli/package.json'
import extensionPkg from '../../../extension/package.json'
import mobileRnPkg from '../../../mobile-rn/package.json'
import { withBasePath } from './base-path'
import { EFFECTIVE_DESKTOP_FEED as DESKTOP_FEED } from './desktop-feed-effective'

/* -------------------------------------------------------------------------- */
/* iOS 发布源单一真相源(2026-11-16 收口,构建期底稿与运行期解析共用)        */
/* -------------------------------------------------------------------------- */

/**
 * 发布仓坐标 + iOS IPA 的固定 tag / 资产名 / 站点腿指针名(2026-11-16 收口)。
 *
 * 此前 downloads-live.ts 另抄了一份 iOS 字面量、desktop-feed-live.ts 又抄了一份
 * repo 字面量,而构建期底稿根本没有 URL ⇒ 页面只能等运行期解析。现在只在这里定义一次:
 *  - 本文件用它拼出底稿直链 IOS_IPA_DOWNLOAD_URL(详情页 assets);
 *  - downloads-live.ts import 同一组常量去探站点腿 / 问 GitHub ios-nightly tag;
 *  - desktop-feed-live.ts 的 DEFAULT_REPO 改为本常量的别名(桌面 feed 地域分流同源);
 *  - scripts/publish-mobile-ipa.mjs 的 LATEST_IPA_KEY / IPA_ASSET_NAME / DEFAULT_TAG
 *    是发布侧镜像(Node 脚本无法 import .ts),改这几个值时必须同步那三处。
 *
 * tag 是固定指针(发版覆盖同名资产),所以底稿 URL 恒定有效,不存在"发版后链接腐烂";
 * 运行期仍可用站点腿 302 的更优直链覆盖 assets。
 */
export const IHUI_GITHUB_REPO = 'IHUI-INF-AI/IHUI-AI'
export const IOS_RELEASE_TAG = 'ios-nightly'
export const IOS_IPA_ASSET_NAME = 'ihui-ai-latest.ipa'
/** 站点腿 /downloads/mobile/ 下的恒定指针名(与发布侧 LATEST_IPA_KEY 同形);旧 /remote-images/download 由 CDN 兼容 */
export const IOS_POINTER_KEY = IOS_IPA_ASSET_NAME
/** 构建期底稿用的 IPA 直链;唯一拼装点,别在别处再拼一份 */
export const IOS_IPA_DOWNLOAD_URL = `https://github.com/${IHUI_GITHUB_REPO}/releases/download/${IOS_RELEASE_TAG}/${IOS_IPA_ASSET_NAME}`

/**
 * 下载中心「已上线」平台的唯一运行时清单(2026-11-03 收口)。
 *
 * 此前这里是一份**类型**、`DownloadDetailContent.tsx` 里另抄了一份同义的
 * `validPlatforms` **数组** —— 两份真相各自演化,而那份数组把未知平台静默折成 desktop,
 * 于是 `/download/harmony`(harmony 已在 `apps/api/src/routes/app-version.ts` 的 platform
 * 枚举里,只是下载中心还没上)渲染成桌面版详情页,用户以为那就是鸿蒙版。
 * 现在 `DownloadPlatform` 类型由本数组派生:新增一端只改这一处,
 * `PLATFORM_META: Record<DownloadPlatform, PlatformMeta>` 与 `generateStaticParams`
 * 会跟着编译器一起要求补齐 —— 漏改是编译错误,不是静默错配。
 *
 * 注意:本清单只登记**下载中心已上线**的端,与 API 侧 `app-version` 的 platform 枚举
 * (ios/android/web/harmony/cli,那是「版本检查」的另一根轴)不必等值;
 * 未登记的端在详情页走显式「尚未上线」态,不再回落任何平台。
 */
export const DOWNLOAD_PLATFORMS = [
  'web',
  'desktop',
  'ios',
  'android-apk',
  'mobile',
  'wechat-miniapp',
  'extension',
  'cli',
] as const

/** 项目所有支持的下载端(8 端),与 apps/* 目录一一对应;取值即上面的清单 */
export type DownloadPlatform = (typeof DOWNLOAD_PLATFORMS)[number]

/** URL 平台段 / 外部入参是否为下载中心已登记的端(类型收窄,供详情页与静态参数共用) */
export function isDownloadPlatform(value: string | undefined | null): value is DownloadPlatform {
  return typeof value === 'string' && (DOWNLOAD_PLATFORMS as readonly string[]).includes(value)
}

/** 无效/缺失的 platform 参数一律归到 desktop(与详情页既有回落行为一致,且只在这里判一次) */
export function normalizeDownloadPlatform(raw: string | undefined | null): DownloadPlatform {
  return typeof raw === 'string' && isDownloadPlatform(raw) ? raw : 'desktop'
}

/** 单个下载资源文件元数据(一个端可能有多种格式/架构,如 desktop 同时提供 .exe 和 .msi) */
export interface DownloadAsset {
  /** 文件下载 URL;http(s):// 开头视为外链,否则视为 /public 下相对路径 */
  href: string
  /** 文件大小(字节),UI 展示 "12.4 MB";商店链接/扫码落地页用 0 表示无体积 */
  sizeBytes: number
  /** 文件 SHA256 校验值(可选,接入后端 API 时填充) */
  sha256?: string
  /** 文件格式标签,如 "Windows NSIS exe" / "Windows MSI" / "Chrome MV3 ZIP" / "Android APK" */
  format: string
  /** 文件架构标签,如 "x64" / "arm64" / "universal"(可选) */
  arch?: string
}

/** 单个端的完整元数据(用于 /download/[platform] 详情页渲染) */
export interface PlatformMeta {
  /** 平台枚举值 */
  platform: DownloadPlatform
  /** 当前已发布版本号(如 "0.1.13");未接入时为 undefined */
  version?: string
  /** 发布日期 YYYY-MM-DD;未接入时为 undefined */
  releaseDate?: string
  /** i18n key:系统要求(nav 命名空间下),如 'downloadDesktopSysReq' */
  systemRequirementsKey?: string
  /** i18n key:安装指南 markdown(nav 命名空间下),如 'downloadDesktopInstallGuide' */
  installGuideKey?: string
  /** i18n key:发布说明(nav 命名空间下,可选) */
  releaseNotesKey?: string
  /** 该端的可下载资源列表(可能多种格式/架构);空数组表示"未接入",UI 显示"即将上线" */
  assets: DownloadAsset[]
  /** GitHub Releases 链接(可选,作为下载备选入口) */
  githubReleasesUrl?: string
  /** 文档链接(可选,如 CLI 的 npm 包页面) */
  docsUrl?: string
}

interface DownloadsConfig {
  /** iOS App Store 数字 ID(纯数字);空字符串表示未上架,自动用占位 URL */
  appStoreId: string
  /** APK 文件路径;以 http(s):// 开头视为 CDN 绝对 URL,否则视为 /public 下相对路径 */
  apkPath: string
  /** APK 文件名,与 apps/web/public/apk/ 实际文件对齐 */
  apkFileName: string
  /** 微信小程序扫码落地页 URL 或 scheme;空字符串表示未接入 */
  wechatMiniProgramQr: string
  /** 4 端 href 配置;空字符串表示该端未上架,UI 显示"即将上线" */
  hrefs: {
    /** iOS App Store URL;空时若 appStoreId 已填则自动生成,否则占位 */
    ios: string
    /** Android Google Play 或 APK 直链;空时若 apkPath 已填则用 apkPath,否则占位 */
    android: string
    /** 微信小程序入口;空时若 wechatMiniProgramQr 已填则用之,否则占位 */
    wechat: string
    /** Desktop 下载页或直链;空表示未接入 */
    desktop: string
    /** Mobile RN 下载页;空表示未接入 */
    mobile: string
    /** Extension 商店链接;空表示未接入 */
    extension: string
    /** CLI 安装文档;空表示未接入 */
    cli: string
  }
}

/* -------------------------------------------------------------------------- */
/* 环境变量读取(2026-08-06 起,运营配置的唯一入口)                            */
/* -------------------------------------------------------------------------- */

/**
 * 读取单个 NEXT_PUBLIC_ 环境变量。
 * 未配置 / 空白 → 返回 null(表示"未上架");配置 → 返回 trim 后字符串。
 * 注意:参数必须是字面量 `process.env.NEXT_PUBLIC_*` 表达式(非动态变量名),
 * 否则 Next.js 构建期无法用 DefinePlugin 内联,浏览器端将拿不到值。
 */
function readEnv(value: string | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

/** iOS App Store 纯数字 ID;未配置返回 null */
function getAppStoreId(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_APPSTORE_ID)
}

/** 显式 App Store URL;未配置返回 null */
function getAppStoreUrl(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_APPSTORE_URL)
}

/** Google Play 商店入口;未配置返回 null */
function getGooglePlayUrl(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_GOOGLE_PLAY_URL)
}

/** CDN 基础地址(用于拼接 APK 直链);未配置返回 null */
function getCdnBase(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_CDN_BASE)
}

/** APK 完整下载 URL;未配置返回 null */
export function getApkUrl(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_APK_URL)
}

/** APK 文件名(配合 CDN_BASE 拼接);默认保留历史值 'ihui-ai-latest.apk' */
function getApkFileName(): string {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_APK_FILE_NAME) ?? 'ihui-ai-latest.apk'
}

/** 微信小程序二维码落地页 URL 或 scheme;未配置返回 null */
function getWechatQr(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_WECHAT_QR)
}

/** 微信小程序入口 URL(优先于 QR);未配置返回 null */
function getWechatEntryUrl(): string | null {
  return readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_WECHAT_URL)
}

/**
 * 解析 APK 直链:
 *  1. NEXT_PUBLIC_DOWNLOAD_APK_URL 直接返回(生产唯一取值;由 deploy 脚本从单源
 *     `scripts/data/mobile-download-leg.json` 写入,禁止各页面各写一份 URL);
 *  2. NEXT_PUBLIC_DOWNLOAD_CDN_BASE 非空 → `${CDN_BASE}/${apkFileName}`(遗留兼容,部署不设置);
 *  3. 均未配置 → 返回空字符串(未上架)。
 */
function getApkPath(): string {
  const apkUrl = getApkUrl()
  if (apkUrl) return apkUrl
  const cdnBase = getCdnBase()
  if (cdnBase) return `${cdnBase.replace(/\/+$/, '')}/${getApkFileName()}`
  return ''
}

/* -------------------------------------------------------------------------- */
/* 下载配置单一事实源(DOWNLOADS_CONFIG 兼容常量 + getDownloadsConfig getter)  */
/* -------------------------------------------------------------------------- */

/**
 * 由 env 计算完整下载配置。
 * 推荐新代码使用本 getter;`DOWNLOADS_CONFIG` 常量仅保留兼容现有调用方。
 */
function getDownloadsConfig(): DownloadsConfig {
  return {
    appStoreId: getAppStoreId() ?? '',
    apkPath: getApkPath(),
    apkFileName: getApkFileName(),
    wechatMiniProgramQr: getWechatQr() ?? '',
    hrefs: {
      ios: getAppStoreUrl() ?? '',
      android: getGooglePlayUrl() ?? '',
      wechat: getWechatEntryUrl() ?? '',
      // 4 端走代码内详情页路由,不依赖 env
      desktop: '/download/desktop',
      mobile: '/download/mobile',
      extension: '/download/extension',
      cli: '/download/cli',
    },
  }
}

/**
 * 下载配置单一事实源(向后兼容常量,2026-08-06 起由 env 计算)。
 *
 * 运营接入时仅需在 .env.local / .env.production 配置 NEXT_PUBLIC_DOWNLOAD_* 变量,
 * 本常量自动适配;所有空字符串值在 UI 中显示为"即将上线"占位。
 * NEXT_PUBLIC_ 变量构建期内联,模块初始化读取与构建时 env 一致。
 */
export const DOWNLOADS_CONFIG: DownloadsConfig = getDownloadsConfig()

/* -------------------------------------------------------------------------- */
/* URL 解析函数(优先显式 URL,其次自动生成;iOS 另有站内详情页兜底)             */
/* -------------------------------------------------------------------------- */

/**
 * 解析 iOS 侧栏落点:优先用 hrefs.ios,其次用 appStoreId 生成的 App Store 链接,
 * 最后回落到站内详情页 /download/ios(2026-11-16 起不再返回空串)。
 *
 * 为什么是站内详情页而不是 IPA 直链:liveEntryView(downloads-live-meta.ts)在
 * fallbackHref 非空时会锁定 href,侧栏若直接写死 IPA 直链,运行期探到的更优直链
 * (站点腿 302 / GitHub 资产)将永不生效 —— 等于把"发版即更新"废掉。
 * 真直链由详情页 assets 提供(见 IOS_IPA_DOWNLOAD_URL),运行期可覆盖。
 */
export function resolveIosHref(): string {
  if (DOWNLOADS_CONFIG.hrefs.ios) return DOWNLOADS_CONFIG.hrefs.ios
  if (DOWNLOADS_CONFIG.appStoreId) {
    return `https://apps.apple.com/cn/app/id${DOWNLOADS_CONFIG.appStoreId}`
  }
  return '/download/ios'
}

/**
 * 解析 Android 下载 URL:优先用 hrefs.android,其次用 apkPath,最后占位。
 */
export function resolveAndroidHref(): string {
  if (DOWNLOADS_CONFIG.hrefs.android) return DOWNLOADS_CONFIG.hrefs.android
  if (DOWNLOADS_CONFIG.apkPath) return DOWNLOADS_CONFIG.apkPath
  return ''
}

/**
 * 解析微信小程序入口:优先用 hrefs.wechat,其次用 wechatMiniProgramQr,最后占位。
 */
export function resolveWechatHref(): string {
  if (DOWNLOADS_CONFIG.hrefs.wechat) return DOWNLOADS_CONFIG.hrefs.wechat
  if (DOWNLOADS_CONFIG.wechatMiniProgramQr) return DOWNLOADS_CONFIG.wechatMiniProgramQr
  return ''
}

/* -------------------------------------------------------------------------- */
/* 8 端完整下载元数据(PLATFORM_META 兼容常量 + getPlatformMetaMap getter)    */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* Desktop 动态解析(2026-08-31:读快照,零手动维护)                            */
/* -------------------------------------------------------------------------- */

/**
 * Desktop 快照不可用时**只剩这一个常量**:GitHub Releases 页址(不是某个具体包)。
 *
 * 此前这里还写着 0.1.14 的 version/releaseDate 与两条 exe/msi 直链,自称"最近一次线上解析结果"。
 * 实测(2026-11-04):那两条 URL 指向的产物在全仓与生产签出都不存在,产物命名早已换成
 * `AI_0.1.77_*`;而快照 `desktop-feed.generated.ts` 是静态 import、缺失即构建失败 ⇒ 这条"兜底"
 * 结构上只在**快照被人为清空**时才生效,而那正是"我们不知道有任何包"的状态 ——
 * 拿一个编出来的旧号顶上,等于给用户一条 404 下载链(§0.3 取不到不猜)。
 * 现在:快照不可用 ⇒ assets 为空,详情页/下载栏按"未配置"如实显示,刷新出口仍是
 * `pnpm resolve:desktop-download`。
 */
const DESKTOP_RELEASES_URL = 'https://github.com/IHUI-INF-AI/IHUI-AI/releases'

/**
 * 已镜像到本地 CDN `/downloads/desktop` 的桌面安装包白名单(2026-11-24)。
 *
 * 为什么要有这一层:桌面端正式包历史上只挂 GitHub Release,而本站
 * `/downloads/*` 的统一出口是 cdn-server 直出的 `server-root/downloads`。
 * 这里只登记**已逐字节核对过 GitHub 官方 digest**的版本;未登记的新版本
 * 继续回落到 GitHub,避免把尚未镜像的包改写成 404。
 *
 * 更新方式:`scripts/sync-downloads.mjs` 把本机桌面构建产物同步进
 * `deploy/server-root/downloads/desktop` 后,把文件名追加到这里(或由
 * 发布流水线生成同形清单),再重建 Web。
 */
const DESKTOP_MIRRORED_ASSETS = new Set([
  'AI_0.1.84_x64-setup.exe',
  'AI_0.1.84_universal.dmg',
  'AI_0.1.84_amd64.AppImage',
  'AI_0.1.84_amd64.deb',
  'ihui-1.40.8-macos-universal.dmg',
  'ihui-1.40.9-macos-universal.app.tar.gz',
  'ihui-1.40.9-macos-universal.dmg',
  'ihui-1.40.9-macos-universal.pkg',
  'ihui-1.40.9-macos-installer.dmg',
  'ihui-1.40.9-macos.dmg',
])

/** Windows 自更新 zip 的统一出口:与 v2 更新 feed 同一个 `/dl/update` 路由(国内同域可达)。 */
const DESKTOP_UPDATE_ZIP_RE = /^ihui-\d+\.\d+\.\d+-windows-(?:x86_64|x64|amd64)\.zip$/

/** GitHub Release 资产 → 本地 `/downloads/desktop` 同文件名;Windows 自更新 zip 走 `/dl/update`;未镜像的保持原链。 */
export function preferMirroredDesktopAsset(href: string): string {
  const name = desktopAssetFileName(href)
  if (DESKTOP_MIRRORED_ASSETS.has(name)) return `/downloads/desktop/${name}`
  if (DESKTOP_UPDATE_ZIP_RE.test(name)) return `/dl/update?file=${encodeURIComponent(name)}`
  return href
}

/**
 * 资产 href → 落地文件名(唯一定义,镜像判定与测试夹具都读这一份)。
 *
 * 2026-12-16 立:本站 1.33.4 的桌面包走统一出口 `https://www.aizhs.top/dl/update?file=ihui-…zip`,
 * 文件名在 **query 的 file 参数**里、路径末段只是 `update`。旧的 `split('/').pop()` 取数会得到
 * `update`,于是"本地已镜像"这一格永远判不出来(页面退回旧快照也毫无提示)。
 * 这里按"先看 file 参数,再看路径末段"归一,两种 href 形态共用同一判据。
 */
export function desktopAssetFileName(href: string): string {
  const raw = String(href ?? '')
  if (raw === '') return ''
  try {
    const url = new URL(raw, 'https://placeholder.invalid')
    const named = url.searchParams.get('file')
    const fallback = url.pathname.split('/').filter(Boolean).pop() ?? ''
    return decodeURIComponent((named ?? fallback).trim())
  } catch {
    return raw.split('?')[0]?.split('/').pop() ?? ''
  }
}

/**
 * 解析 Desktop 端元数据:
 *  - 快照(desktop-feed.generated.ts)存在且资产非空 → 用快照(version/releaseDate/githubReleasesUrl/assets 全动态);
 *  - 否则 → 如实"没有可报的包"(assets 空 ⇒ 端读作未配置),不供陈迹直链。
 */
function resolveDesktopMeta(): Pick<
  PlatformMeta,
  'version' | 'releaseDate' | 'githubReleasesUrl' | 'assets'
> {
  const feed = DESKTOP_FEED
  if (feed?.version && Array.isArray(feed.assets) && feed.assets.length > 0) {
    return {
      version: feed.version,
      releaseDate: feed.releaseDate ?? '',
      githubReleasesUrl: feed.githubReleasesUrl ?? DESKTOP_RELEASES_URL,
      assets: feed.assets.map((asset) => ({
        ...asset,
        href: preferMirroredDesktopAsset(asset.href),
      })),
    }
  }
  return {
    version: undefined,
    releaseDate: undefined,
    githubReleasesUrl: DESKTOP_RELEASES_URL,
    assets: [],
  }
}

/**
 * 由 env 计算 8 端完整元数据。
 *
 * android-apk / wechat-miniapp 两端 assets 由对应 env 配置自动生成:
 *  - 配置了 Google Play / APK 直链 → android-apk.assets 出现 APK 下载条目
 *  - 配置了小程序 QR / 入口 → wechat-miniapp.assets 出现扫码落地页条目
 * 未配置时 assets 保持空数组 → 详情页显示"即将上线"占位。
 *
 * iOS 底稿自足(2026-11-16):assets 恒有一枚 —— 未上架 App Store 时用
 * IOS_IPA_DOWNLOAD_URL(TrollStore IPA);配了 App Store URL / ID 时换成商店条目。
 * 这保证运行期解析腿(站点腿 502 / GitHub 限流)全挂时详情页仍可下载。
 */
export function getPlatformMetaMap(): Record<DownloadPlatform, PlatformMeta> {
  // 只取「上架 App Store 后」的商店链接;未上架时为空,底稿走 IPA 直链。
  // 不用 resolveIosHref():它回落的是站内详情页 /download/ios,不是可下载资产。
  const iosStoreId = getAppStoreId()
  const iosStoreHref =
    getAppStoreUrl() ?? (iosStoreId ? `https://apps.apple.com/cn/app/id${iosStoreId}` : '')
  const androidHref = resolveAndroidHref()
  const wechatHref = resolveWechatHref()
  const desktopMeta = resolveDesktopMeta()

  return {
    web: {
      platform: 'web',
      // 2026-10-17:此处历史上写死 '1.0.0',而 apps/web 真实版本是 0.0.0 —— 一个从没对过的假号。
      // web 是 PWA(`href: '/'`),没有可下载的、有版本概念的安装包,
      // 展示一个"看起来像版本号"的字符串属于凭空给信息 ⇒ 改为不设版本(详情页不渲染该字段)。
      releaseDate: '2026-08-06',
      systemRequirementsKey: 'downloadWebSysReq',
      installGuideKey: 'downloadWebInstallGuide',
      assets: [
        {
          href: '/',
          sizeBytes: 0,
          format: 'PWA / Browser',
        },
      ],
    },
    desktop: {
      platform: 'desktop',
      ...desktopMeta,
      systemRequirementsKey: 'downloadDesktopSysReq',
      installGuideKey: 'downloadDesktopInstallGuide',
      releaseNotesKey: 'downloadDesktopReleaseNotes',
      // 安装包元数据由 scripts/resolve-desktop-download.mjs 动态解析
      // (GitHub Releases API → desktop-feed.generated.ts 快照 → 此处读取),
      // 发版后 CI 自动刷新快照并提交,无需手动改 URL/大小/版本号。
      // 安装包 ~230MB 超 GitHub 100MB 单文件限制不能入库,故 href 直接引用
      // release 资产 URL(与 tauri 构建产物同源)。
    },
    ios: {
      platform: 'ios',
      // env 只覆盖"上架 App Store 后的展示值";底稿可用性不再依赖 env(2026-11-16)
      version: readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_IOS_VERSION) ?? undefined,
      releaseDate: readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_IOS_RELEASE_DATE) ?? undefined,
      systemRequirementsKey: 'downloadIOSSysReq',
      installGuideKey: 'downloadIOSInstallGuide',
      // 底稿恒定有货:未上架用真实 IPA 直链,上架后换成商店条目。
      // sizeBytes 一律 0 = "未量"(§0.3 取不到不猜);运行期 mergeLiveMeta 会带真实字节。
      assets: [
        iosStoreHref
          ? { href: iosStoreHref, sizeBytes: 0, format: 'App Store' }
          : { href: IOS_IPA_DOWNLOAD_URL, sizeBytes: 0, format: 'iOS IPA (TrollStore)' },
      ],
    },
    'android-apk': {
      platform: 'android-apk',
      // 2026-10-17:env 优先(运营可覆盖),缺省回退到 apps/mobile-rn 的真实版本 ——
      // APK 就是从那端构建的,这个值必然与包内一致。历史上这里没有任何值,
      // 页面只会显示"即将上线",即使包已经发出来了也看不出版本。
      version:
        readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_APK_VERSION) ?? mobileRnPkg.version ?? undefined,
      releaseDate: readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_APK_RELEASE_DATE) ?? undefined,
      systemRequirementsKey: 'downloadAndroidSysReq',
      installGuideKey: 'downloadAndroidInstallGuide',
      assets: androidHref ? [{ href: androidHref, sizeBytes: 0, format: 'Android APK' }] : [],
    },
    mobile: {
      platform: 'mobile',
      // 同 web:写死的 '1.0.0' 与真实版本(0.0.5)从未一致。改为直读 apps/mobile-rn 的
      // package.json —— 该值又是 CI 构建 APK 时注入 versionName 的基准 ⇒ 详情页显示的
      // 与用户装到的包同史。
      version: mobileRnPkg.version || undefined,
      releaseDate: '2026-08-06',
      systemRequirementsKey: 'downloadMobileSysReq',
      installGuideKey: 'downloadMobileInstallGuide',
      githubReleasesUrl: 'https://github.com/IHUI-INF-AI/IHUI-AI/tree/main/apps/mobile-rn',
      // Mobile RN 走源码构建,无预编译包
      assets: [],
    },
    'wechat-miniapp': {
      platform: 'wechat-miniapp',
      // 2026-08-06 起由 env 驱动:填 NEXT_PUBLIC_DOWNLOAD_WECHAT_QR 后自动上架
      version: readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_WECHAT_VERSION) ?? undefined,
      releaseDate: readEnv(process.env.NEXT_PUBLIC_DOWNLOAD_WECHAT_RELEASE_DATE) ?? undefined,
      systemRequirementsKey: 'downloadWechatSysReq',
      installGuideKey: 'downloadWechatInstallGuide',
      assets: wechatHref ? [{ href: wechatHref, sizeBytes: 0, format: '微信小程序' }] : [],
    },
    extension: {
      platform: 'extension',
      version: extensionPkg.version || undefined,
      releaseDate: '2026-08-06',
      systemRequirementsKey: 'downloadExtensionSysReq',
      installGuideKey: 'downloadExtensionInstallGuide',
      githubReleasesUrl: 'https://github.com/IHUI-INF-AI/IHUI-AI/releases',
      // 真实扩展包(从 apps/extension/.output/chrome-mv3/ 打包)。
      // 体积这里**一律填 0** = "未量":此前写死的 6498757 与实物差 3 倍多,而实物在
      // 工作树与生产签出里也是两个不同字节数(2026-11-02 实测 1852871 / 1897977)。
      // 运行期由 downloads-live 枚举实物填真实字节与版本;取不到时 UI 显示 '-'。
      assets: [
        {
          // 站内绝对路径必须过 basePath:Pages 项目站点挂在 /<repo>/ 下,
          // 裸 `/downloads/...` 会解析到根域而 404(2026-11-05 公网实测)。
          href: withBasePath(
            `/downloads/extension/IHUI-AI-Extension-chrome-v${extensionPkg.version}.zip`,
          ),
          sizeBytes: 0,
          format: 'Chrome MV3 ZIP',
        },
      ],
    },
    cli: {
      platform: 'cli',
      version: cliPkg.version || undefined,
      releaseDate: '2026-08-06',
      systemRequirementsKey: 'downloadCliSysReq',
      installGuideKey: 'downloadCliInstallGuide',
      // 包名以 apps/cli/package.json 的 name 为准(unscoped: ihui-cli)。
      // `@ihui/cli` 这个 scope 属于 npm 上的第三方,链过去是别人的包。
      docsUrl: 'https://www.npmjs.com/package/ihui-cli',
      githubReleasesUrl: 'https://github.com/IHUI-INF-AI/IHUI-AI/releases',
      // CLI 走 npm install,无独立安装包
      assets: [],
    },
  }
}

/**
 * 8 端完整下载元数据(向后兼容常量,2026-08-06 起由 env 计算)。
 *
 * 用于 /download/[platform] 详情页渲染:
 *  - assets 非空 → 显示下载按钮(支持多格式/架构)
 *  - assets 为空 + version 未填 → 显示"即将上线"占位
 *  - assets 为空 + installGuideKey 已填 → 显示安装/构建说明(CLI/Mobile)
 *
 * ios 自 2026-11-16 起底稿自足(见 getPlatformMetaMap 注释);
 * android-apk / wechat-miniapp 两端 assets 仍由 NEXT_PUBLIC_DOWNLOAD_* env 自动生成。
 */
export const PLATFORM_META: Record<DownloadPlatform, PlatformMeta> = getPlatformMetaMap()

/** 获取指定端的元数据(PLATFORM_META 类型安全访问) */
export function getPlatformMeta(platform: DownloadPlatform): PlatformMeta {
  return PLATFORM_META[platform]
}

/**
 * 一端的元数据是否构成「已上线」——详情页头部的「已发布」徽章与「尚未上线」态的
 * 可选平台清单**共用这一个判据**(2026-11-03 收口,此前判据长在页面里,别处想问只能重抄)。
 *  - assets 非空 → 有可直接下载的资源;
 *  - 或 version + installGuideKey 齐全 → 走 npm / 源码构建这类「没有独立安装包但能装」的端
 *    (CLI / Mobile 属这一型,只看 assets 会把它们误判成未上线,详情页却已给出安装入口)。
 */
export function isPlatformLaunched(meta: PlatformMeta): boolean {
  return meta.assets.length > 0 || Boolean(meta.version && meta.installGuideKey)
}

/**
 * 下载中心当前已上线的端(顺序沿用 `DOWNLOAD_PLATFORMS`)。
 * 供「尚未上线」态列出可点走的平台入口 —— 清单本身仍只有一个来源。
 */
export function getLaunchedPlatforms(): DownloadPlatform[] {
  return DOWNLOAD_PLATFORMS.filter((platform) => isPlatformLaunched(PLATFORM_META[platform]))
}

/** 单端配置状态(运营接入自检用,2026-08-06 新增)。 */
interface DownloadsStatusItem {
  platform: DownloadPlatform
  /** 该端是否已配置可下载资源(assets 非空 = 可下载) */
  configured: boolean
  /** 未配置时提示需填写的 env(配置后即生效,需重新 build) */
  hint: string
}

/**
 * 下载配置自检:返回 8 端配置状态,运营/运维可直接调用确认「哪些端已上架、缺什么」。
 * 判断口径与详情页一致:platform meta assets 非空 = 已配置;desktop/extension/mobile/cli/web
 * 为代码内资源(不依赖 env),恒为 configured=true;ios 自 2026-11-16 起同为代码内资源。
 */
export function getDownloadsStatus(): DownloadsStatusItem[] {
  const meta = getPlatformMetaMap()
  const hints: Record<DownloadPlatform, string> = {
    web: 'web 为 PWA 入口,无需配置',
    desktop: 'desktop 安装包随 CI 构建同步,无需配置',
    mobile: 'mobile 走源码构建(GitHub 链接),无需配置',
    extension: 'extension 安装包随 CI 构建同步,无需配置',
    cli: 'cli 走 npm install,无需配置',
    ios: '底稿自足(内置 IPA 直链);上架 App Store 后填 NEXT_PUBLIC_DOWNLOAD_APPSTORE_ID 或 _URL 覆盖',
    'android-apk':
      'NEXT_PUBLIC_DOWNLOAD_APK_URL(或 NEXT_PUBLIC_DOWNLOAD_GOOGLE_PLAY_URL / CDN_BASE)',
    'wechat-miniapp': 'NEXT_PUBLIC_DOWNLOAD_WECHAT_QR(或 NEXT_PUBLIC_DOWNLOAD_WECHAT_URL)',
  }
  return (Object.keys(meta) as DownloadPlatform[]).map((platform) => ({
    platform,
    configured: meta[platform].assets.length > 0,
    hint: hints[platform] ?? '',
  }))
}

/**
 * 格式化文件大小为人类可读字符串。
 * - < 1 KB → "123 B"
 * - < 1 MB → "12.3 KB"
 * - < 1 GB → "12.3 MB"
 * - ≥ 1 GB → "1.2 GB"
 */
export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '-'
  return formatFileSizeShared(bytes)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
