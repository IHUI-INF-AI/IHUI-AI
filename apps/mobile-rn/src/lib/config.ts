// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { SSO_CLIENT_IDS } from '@ihui/shared/constants'
import { version as PKG_VERSION } from '../../package.json'

/** app.config.js 把对外版本号写进 extra.appVersion(2026-11-28 全端统一后生效)。 */
const EXTRA_APP_VERSION = (() => {
  const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined
  const value = extra?.appVersion
  return typeof value === 'string' ? value : ''
})()

/**
 * 原生真值(2026-12-09 立,版本倒挂事故):装机包里 versionName/versionCode 由 gradle 决定,
 * 可能与构建时那份 app-version.json 不同(手工 `-PversionName` 覆盖即漂移)。更新判据必须
 * 优先信"机器上真实装的号",否则会把 1.30.x 的包按 1.29.2 去比,把降级包当新版推下去。
 *
 * 取法:直接读 expo-modules-core 的原生模块注册表(expo-application 若被 autolink 即命中),
 * 纯属性读取、模块不在返回 null,不会像静态 import 那样把 bundle 起不来(同 apk-update 的
 * lookupIntentLauncher 口径)。
 */
type ExpoApplicationModule = {
  nativeApplicationVersion?: string | null
  nativeBuildVersion?: string | null
}

function readNativeAppInfo(): { version: string; build: number | null } {
  try {
    const registry = (globalThis as unknown as { expo?: { modules?: Record<string, unknown> } })
      .expo?.modules
    const mod = registry?.ExpoApplication as ExpoApplicationModule | undefined
    const version =
      typeof mod?.nativeApplicationVersion === 'string' ? mod.nativeApplicationVersion : ''
    const rawBuild = mod?.nativeBuildVersion
    const build =
      rawBuild === null || rawBuild === undefined ? null : Number.parseInt(String(rawBuild), 10)
    return { version, build: Number.isFinite(build) ? build : null }
  } catch {
    return { version: '', build: null }
  }
}

const NATIVE_APP_INFO = readNativeAppInfo()

/** 原生 versionName(取不到为空串);用于界面展示与更新比较的真值。 */
export const APP_NATIVE_VERSION = NATIVE_APP_INFO.version

/** 原生 versionCode(取不到为 null);客户端"绝不装回更低 build"的硬判据。 */
export const APP_BUILD_NUMBER = NATIVE_APP_INFO.build

/**
 * 应用版本号的唯一消费点。
 *
 * 取值顺序(2026-12-09 起):
 *   1. `EXPO_PUBLIC_IHUI_MOBILE_VERSION` —— 发版脚本注入并内联进 bundle 的值;
 *   2. 原生 `versionName`(expo-application 常量) —— 机器上真正装的号,最高优先级;
 *   3. `extra.appVersion` —— app.config.js 读仓库根 `app-version.json` 后写进配置;
 *   4. 回退 apps/mobile-rn/package.json 的 version(语义版本,形如 1.28.0)。
 *
 * 治理史:2026-10-17 起此前只认 env + package.json,本地 gradlew 构建(不注入 env)会让
 * 界面号回落 0.0.12、原生号却是 displayVersion,同一个包两枚号;2026-11-28 全端统一到
 * `app-version.json` 后,extra 成为第二条同源通路。2026-12-09 真机出现 1.30.1 被降级装成
 * 1.29.4 —— 界面号仍是 app.json 的 1.29.2,而原生是另一次构建的号,故补上原生真值这一档。
 */
export const APP_VERSION =
  process.env.EXPO_PUBLIC_IHUI_MOBILE_VERSION ||
  APP_NATIVE_VERSION ||
  EXTRA_APP_VERSION ||
  PKG_VERSION

/** 语义版本(OTA runtimeVersion 基座同源),与对外展示版本区分开。 */
export const APP_SEMVER_VERSION = PKG_VERSION

/**
 * 首方 User-Agent(2026-09-24 立)。RN 的 fetch 由 okhttp 实现,而后端
 * `apps/api/src/utils/bot-detection.ts` 把 `okhttp` 列进 CURL_LIKE_KEYWORDS ——
 * 不设 UA 等于自家 App 的**每个**请求都被判为爬虫:
 *  ① 一旦出口 IP 越过挑战阈值,429 会带 `X-Challenge-Type: bot` 并要求完成一个
 *    RN 端根本无法渲染的 CAPTCHA(`/api/security/challenge` 无任何客户端实现);
 *  ② 每次请求都触发 `recordBadEvent(ip, 'automation-ua')`,持续拉低用户出口 IP 的
 *    信誉,可升级到 403「IP 已被临时封禁 15 分钟」。
 * 手机走运营商 NAT,一个出口 IP 承载大量真实用户,误判代价被成倍放大。
 * 字符串刻意不含任何 curl-like / bot 关键字。
 */
export const APP_USER_AGENT = `IHUIAI-App/${APP_VERSION} (${Platform.OS}/${
  typeof Platform.Version === 'number' ? Platform.Version : (Platform.Version ?? 'unknown')
})`

const ENV_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8802'

// 10.0.2.2 是 Android 模拟器访问宿主机的专用 IP,web 平台浏览器无法访问,替换为 localhost。
// 生产环境配置的真实域名(如 https://api.example.com)不受影响。
export const API_BASE_URL =
  Platform.OS === 'web' && ENV_API_BASE_URL.includes('10.0.2.2')
    ? ENV_API_BASE_URL.replace('10.0.2.2', 'localhost')
    : ENV_API_BASE_URL

// 2026-10-21 立:设备/发布包里 API 基址仍指向本机回环 = 构建配置错误,拒绝启动。
// 设备侧 localhost 不是宿主机(连不上);更严重的是它会把**生产 token** 送到 dev API ——
// 两边 JWT 密钥不同 ⇒ refresh 判 401 ⇒ App 按"服务端明确否定"清会话(实测:机主账号被登出)。
// 开发档豁免:__DEV__ / NODE_ENV≠production 时本机回环正是开发形态。
const IS_DEV_BUILD = typeof __DEV__ === 'boolean' ? __DEV__ : process.env.NODE_ENV !== 'production'
if (
  !IS_DEV_BUILD &&
  /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|10\.0\.2\.2)(?::\d+)?(?:\/|$)/.test(ENV_API_BASE_URL)
) {
  throw new Error(
    `[ihui-rn] 拒绝启动:EXPO_PUBLIC_API_BASE_URL 指向本机回环(${ENV_API_BASE_URL})。` +
      '设备/发布包必须显式带真实 API 域名(如 https://api.aizhs.top):否则既连不上,还会把生产 token 送到错误 API 导致会话被清。',
  )
}

/**
 * WebSocket 基址(实时通道专用,与 REST **刻意分域**;键名与解析优先级照搬 web 侧
 * `apps/web/src/lib/ws-url.ts` + `deploy/prod-bundle/svc/run-web.ps1`,不新造第二套口径)。
 *
 * 为什么 REST 与 WS 不能是同一个域名(2026-10-21 现测,非推测):
 *   - `wss://api.aizhs.top/ws/notifications` 带 Upgrade 头 3/3 拿到 **101**;
 *   - `wss://www.aizhs.top/ws/notifications` 同构造 3/3 拿到 **404**;
 *   - 决定性对照:www 那枚 404 的响应头带 `x-api-version: 1` / `x-trace-id` / `x-ratelimit-*`
 *     —— 与 `api.aizhs.top/ws/notifications` **不带 Upgrade 头**时的 404 同一副签名 ⇒
 *     请求确实抵达了 api(8802),是**升级语义没跟着走完整条腿**(EdgeOne → web 那一跳)。
 *     哪个具体层剥掉的不判、也不许照猜去改:判据只认"www 臂今天承载不了 WS 握手"这一条实测。
 *   - `/ws/ticket`(REST 换票)与 `/ws/broadcast`、`/ws/live-chat` 同源同域,一起跟着走。
 *
 * 因此:REST 走 www 臂(EdgeOne → 家宽源站,ttfb 现测 0.23~0.29s),WS 钉回 api 臂
 * (Cloudflare Tunnel,跨境慢但能握手)。**两个域名都必须一直活着** ——
 * `EXPO_PUBLIC_*` 是 metro 转换期内联进 JS 的,已经装在用户机上的旧包仍然指向
 * `api.aizhs.top`,撤掉那条臂等于把没升级的用户整体断网。
 *
 * 回退到 `API_BASE_URL`(而不是某个写死的域):开发构建里两者同为本机回环,行为零变化;
 * 生产由 `eas.json` / 两条 release 工作流显式钉住,漏钉即由镜像回归点名。
 */
export const WS_BASE_URL = process.env.EXPO_PUBLIC_WS_BASE_URL || API_BASE_URL

export { TOKEN_STORAGE_KEY, REFRESH_TOKEN_STORAGE_KEY } from '@ihui/shared/constants'

/**
 * SSO 配置(移动端作为 SSO client 接入 web 登录中心)
 *
 * 流程:
 * 1. 用户点"使用网页账号登录" → openAuthSession 打开 web /sso/login?redirect=ihui://sso/callback&client_id=mobile-rn
 * 2. 用户在 web 登录后,web 生成 30s sso_code,跳 ihui://sso/callback?sso_code=xxx
 * 3. 系统拦截 deep link,拿 sso_code 调 /api/auth/sso/exchange 换 token → 自动登录
 */
export const WEB_BASE_URL = process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:8801'
export const SSO_CLIENT_ID = SSO_CLIENT_IDS.MOBILE_RN
export const SSO_REDIRECT_URI = 'ihui://sso/callback'

/**
 * 连通性出口的**旁证**探针地址(台账 G-1113920)。
 *
 * 为什么单列一个常量而不是复用 `API_BASE_URL`:后者在开发构建里默认是 `http://localhost:8802`,
 * 而真机上的 `localhost` 是手机自己 ⇒ 永远拒绝连接。只用它做在线判据,等于把"我这台构建没连上
 * 开发机"渲染成"用户的网络已断开"(票面现场:设备 ping 通、两条 NetworkAgentInfo 均 VALIDATED,
 * 横幅却一路亮红)。取 `eas.json` production profile 的同一域名 ⇒ 与装机配置无关,答了就证明
 * 设备出口是通的。
 */
// 2026-11-12 真机实测更正落点:裸域 `aizhs.top/api/health` 返回 403 且耗时 4.93s,
// 6s 探测窗在移动网络上常态超时 ⇒ 旁证格长期判"没答",登录页跟着挂误导性错误条。
// `www.aizhs.top/api/health` 实测 200/0.33s,正是 eas.json production 的 WEB 域;
// 不取 `api.aizhs.top` 是因为它与 primary(API_BASE_URL)同源,两格重复探同一台机,
// 旁证就失去"换一条出口验证设备连通性"的意义。
export const EGRESS_PROBE_URL =
  process.env.EXPO_PUBLIC_EGRESS_PROBE_URL || 'https://www.aizhs.top/api/health'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
