// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import Constants from 'expo-constants'
import { Platform } from 'react-native'
import mobilePackage from '../../package.json'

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
const APP_NATIVE_VERSION = NATIVE_APP_INFO.version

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
  mobilePackage.version

/** 语义版本(OTA runtimeVersion 基座同源),与对外展示版本区分开。 */
export const APP_SEMVER_VERSION = mobilePackage.version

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

// 2026-12-17: 国内 IPv6 直连入口（仅 RN 原生端启用）。旧服务器家宽 IPv4 入站不可用，
// 但 IPv6 入站可达（国内实测 30ms 级），用来绕开 Cloudflare 隧道跨境慢与抖动；
// 设备无 IPv6 或直连失败时传输层自动回退 API_BASE_URL，不破坏既有用户网络。
// 统一只用 fast.aizhs.top:8443（IHUI-PUBLIC-EDGE，与 Web 公网直连同一入口）：
//   - 非 /ws 路径 → 8801 Next Web 前门（REST/SSE，保留全部 Next rewrite）；
//   - /ws、/ws/* → 8802 API（WebSocket 升级直通）。
// 不再使用 direct.aizhs.top / api-direct.aizhs.top 这两个重复入口。
const FAST_DIRECT_BASE_URL = 'https://fast.aizhs.top:8443'
/**
 * 稳定主入口。fast 域名在国内 DNS 可能同时返回不可达的 Cloudflare IP（8443 连接挂死），
 * 因此它只能做「直连加速候选」，不能当 API/WS/Web 主基址：主基址必须是可稳定回落的本域名，
 * 由 direct-transport 先试快线、5s 不可达自动回落本主入口。eas.json 即使把主基址钉到 fast，
 * 这里也统一归一到本主入口，避免出现「主基址挂死且没有第二条路」的死局。
 */
const STABLE_PUBLIC_BASE_URL = 'https://www.aizhs.top'
function stablePrimaryBase(url: string): string {
  return url.replace(/\/+$/, '') === FAST_DIRECT_BASE_URL ? STABLE_PUBLIC_BASE_URL : url
}

const ENV_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8802'

// 10.0.2.2 是 Android 模拟器访问宿主机的专用 IP,web 平台浏览器无法访问,替换为 localhost。
// 生产环境配置的真实域名(如 https://api.example.com)不受影响。
export const API_BASE_URL = stablePrimaryBase(
  Platform.OS === 'web' && ENV_API_BASE_URL.includes('10.0.2.2')
    ? ENV_API_BASE_URL.replace('10.0.2.2', 'localhost')
    : ENV_API_BASE_URL,
)

const ENV_DIRECT_API_BASE_URL = process.env.EXPO_PUBLIC_API_DIRECT_BASE_URL
export const DIRECT_API_BASE_URL =
  ENV_DIRECT_API_BASE_URL === 'off'
    ? ''
    : ENV_DIRECT_API_BASE_URL
      ? ENV_DIRECT_API_BASE_URL.replace(/\/$/, '')
      : Platform.OS !== 'web' && /^https:\/\/(?:www|api)\.aizhs\.top$/.test(API_BASE_URL)
        ? FAST_DIRECT_BASE_URL
        : ''

/**
 * 原生远控（OkHttp/MediaCodec）公网中继专用直连通道（2027-01-02）：
 * fast.aizhs.top:8444 由 Caddy 直接在 Go 进程内把 /ws/remote* 反代到 API 路由 127.0.0.1:8802，
 * 不经过带大堆缓存/预热/GC 的公网边缘 Node（实测边缘每 30~60 秒停顿 0.3~1.0 秒会让手机收包断流再突发补帧）。
 * 仅在已启用国内直连传输（DIRECT_API_BASE_URL 非空）时启用；未启用时回落稳定主入口。
 */
export const DIRECT_REMOTE_WS_BASE_URL = DIRECT_API_BASE_URL ? 'wss://fast.aizhs.top:8444' : ''

const ENV_DIRECT_WEB_BASE_URL = process.env.EXPO_PUBLIC_WEB_DIRECT_BASE_URL
export const DIRECT_WEB_BASE_URL =
  ENV_DIRECT_WEB_BASE_URL === 'off'
    ? ''
    : ENV_DIRECT_WEB_BASE_URL
      ? ENV_DIRECT_WEB_BASE_URL.replace(/\/$/, '')
      : Platform.OS !== 'web' && /^https:\/\/www\.aizhs\.top$/.test(API_BASE_URL)
        ? FAST_DIRECT_BASE_URL
        : ''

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
      '设备/发布包必须显式带真实 API 域名(如 https://fast.aizhs.top:8443):否则既连不上,还会把生产 token 送到错误 API 导致会话被清。',
  )
}

/**
 * WebSocket 基址(实时通道专用,键名与解析优先级照搬 web 侧
 * `apps/web/src/lib/ws-url.ts` + `deploy/prod-bundle/svc/run-web.ps1`,不新造第二套口径)。
 *
 * 2026-12-17 统一定档:API、WS、Web 三路统一指向国内唯一公共边缘入口
 * `https://fast.aizhs.top:8443`(同端口承载 Web 前门、REST 转发与 WS 握手)。
 * 历史(2026-10-21 实测,仅作取证保留):www 臂曾剥掉 Upgrade 导致
 * `wss://www.aizhs.top/ws/notifications` 恒 404,WS 一度单独钉在 api.aizhs.top;
 * 旧域名现在只作为已安装旧包的兼容入口保留,新发布包由 `eas.json` 与发布工作流
 * 显式钉到 fast。仍回退到 `API_BASE_URL`(而不是某个写死的域):开发构建里两者同为
 * 本机回环,行为零变化;生产漏钉由镜像回归点名。
 */
export const WS_BASE_URL = stablePrimaryBase(process.env.EXPO_PUBLIC_WS_BASE_URL || API_BASE_URL)

export { TOKEN_STORAGE_KEY, REFRESH_TOKEN_STORAGE_KEY } from '@ihui/shared/constants'

/** Web 站点根地址(WebView、分享链接等用途)。 */
export const WEB_BASE_URL = stablePrimaryBase(
  process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:8801',
)

// 2026-12-11 产品定案:App 不再提供网页授权登录。原 SSO_CLIENT_ID / SSO_REDIRECT_URI
// (ihui://sso/callback)已随 src/lib/sso.ts 一并删除,App 登录只走验证码/账密与原生第三方 SDK。

/**
 * 连通性出口的**旁证**探针地址(台账 G-1113920)。
 *
 * 用途:与主探测(`${API_BASE_URL}/api/health`)互相独立 —— 主探测证明"我们的服务能连上",
 * 旁证只回答"这台设备的出口网络是否通"。两个判据合起来才能区分"服务器挂了"与"手机没网"。
 *
 * 2026-12-17 纠偏:旧默认值 `https://www.aizhs.top/api/health` 与生产构建注入的
 * `EXPO_PUBLIC_API_BASE_URL=https://www.aizhs.top` **完全同址**,两个探针打的是同一个 URL。
 * 于是隧道/服务端抖动时两个样本一起失败,共享判据连续 3 轮后把"连不上服务器"误报成
 * 用户的"网络已断开"(红条常驻)。旧基址与主探测同址时不能再拿自家域名当旁证。
 *
 * 现值取国内可达性稳定的百度站点图标(固定 200、体积小、无登录无地域限制),与本站基础设施
 * 零耦合:只要设备真的能上网(哪怕本站全挂),它就能答,判据落 `online` 而不是把用户判离线。
 * 仍可由 `EXPO_PUBLIC_EGRESS_PROBE_URL` 覆盖回自有域名(注:覆盖成主探测同址会失去旁证意义)。
 */
export const EGRESS_PROBE_URL =
  process.env.EXPO_PUBLIC_EGRESS_PROBE_URL || 'https://www.baidu.com/favicon.ico'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
