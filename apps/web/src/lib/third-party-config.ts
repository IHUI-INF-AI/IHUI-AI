// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三方登录统一配置管理
 *
 * 等价自旧架构 client/src/features/third-party-login/config/thirdPartyConfig.ts，
 * 适配新架构（Next.js，使用 NEXT_PUBLIC_* 前缀环境变量）。
 *
 * 生产环境只需在 .env 文件中配置对应的环境变量即可。
 */

import type { ThirdPartyPlatform } from '@/types/third-party'

/**
 * Next.js 客户端 env 变量映射表。
 *
 * ⚠️ 重要:Next.js 只在编译时静态替换 `process.env.NEXT_PUBLIC_*` 的**直接字面量引用**,
 * 不支持 `process.env[key]` 的动态访问。所以必须显式列出所有用到的变量名,
 * 让 Next.js 编译器能识别并内联到客户端 chunk。
 */
const ENV_DIRECT_ACCESS: Record<string, string | undefined> = {
  NEXT_PUBLIC_GOOGLE_ENABLED: process.env.NEXT_PUBLIC_GOOGLE_ENABLED,
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  NEXT_PUBLIC_GOOGLE_REDIRECT_URI: process.env.NEXT_PUBLIC_GOOGLE_REDIRECT_URI,
  NEXT_PUBLIC_GOOGLE_SCOPE: process.env.NEXT_PUBLIC_GOOGLE_SCOPE,
  NEXT_PUBLIC_APPLE_ENABLED: process.env.NEXT_PUBLIC_APPLE_ENABLED,
  NEXT_PUBLIC_APPLE_CLIENT_ID: process.env.NEXT_PUBLIC_APPLE_CLIENT_ID,
  NEXT_PUBLIC_APPLE_REDIRECT_URI: process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI,
  NEXT_PUBLIC_APPLE_SCOPE: process.env.NEXT_PUBLIC_APPLE_SCOPE,
  NEXT_PUBLIC_DINGTALK_ENABLED: process.env.NEXT_PUBLIC_DINGTALK_ENABLED,
  NEXT_PUBLIC_DINGTALK_APP_ID: process.env.NEXT_PUBLIC_DINGTALK_APP_ID,
  NEXT_PUBLIC_DINGTALK_CLIENT_ID: process.env.NEXT_PUBLIC_DINGTALK_CLIENT_ID,
  NEXT_PUBLIC_DINGTALK_REDIRECT_URI: process.env.NEXT_PUBLIC_DINGTALK_REDIRECT_URI,
  NEXT_PUBLIC_DINGTALK_SCOPE: process.env.NEXT_PUBLIC_DINGTALK_SCOPE,
  NEXT_PUBLIC_ENTERPRISE_WECHAT_ENABLED: process.env.NEXT_PUBLIC_ENTERPRISE_WECHAT_ENABLED,
  NEXT_PUBLIC_ENTERPRISE_WECHAT_APP_ID: process.env.NEXT_PUBLIC_ENTERPRISE_WECHAT_APP_ID,
  NEXT_PUBLIC_ENTERPRISE_WECHAT_AGENT_ID: process.env.NEXT_PUBLIC_ENTERPRISE_WECHAT_AGENT_ID,
  NEXT_PUBLIC_ENTERPRISE_WECHAT_REDIRECT_URI:
    process.env.NEXT_PUBLIC_ENTERPRISE_WECHAT_REDIRECT_URI,
  NEXT_PUBLIC_ENTERPRISE_WECHAT_SCOPE: process.env.NEXT_PUBLIC_ENTERPRISE_WECHAT_SCOPE,
  NEXT_PUBLIC_WECHAT_ENABLED: process.env.NEXT_PUBLIC_WECHAT_ENABLED,
  NEXT_PUBLIC_WECHAT_APP_ID: process.env.NEXT_PUBLIC_WECHAT_APP_ID,
  NEXT_PUBLIC_WECHAT_REDIRECT_URI: process.env.NEXT_PUBLIC_WECHAT_REDIRECT_URI,
  NEXT_PUBLIC_WECHAT_SCOPE: process.env.NEXT_PUBLIC_WECHAT_SCOPE,
  NEXT_PUBLIC_GITHUB_ENABLED: process.env.NEXT_PUBLIC_GITHUB_ENABLED,
  NEXT_PUBLIC_GITHUB_CLIENT_ID: process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID,
  NEXT_PUBLIC_GITHUB_REDIRECT_URI: process.env.NEXT_PUBLIC_GITHUB_REDIRECT_URI,
  NEXT_PUBLIC_GITHUB_SCOPE: process.env.NEXT_PUBLIC_GITHUB_SCOPE,
  NEXT_PUBLIC_FEISHU_ENABLED: process.env.NEXT_PUBLIC_FEISHU_ENABLED,
  NEXT_PUBLIC_FEISHU_APP_ID: process.env.NEXT_PUBLIC_FEISHU_APP_ID,
  NEXT_PUBLIC_FEISHU_CLIENT_ID: process.env.NEXT_PUBLIC_FEISHU_CLIENT_ID,
  NEXT_PUBLIC_FEISHU_REDIRECT_URI: process.env.NEXT_PUBLIC_FEISHU_REDIRECT_URI,
  NEXT_PUBLIC_FEISHU_SCOPE: process.env.NEXT_PUBLIC_FEISHU_SCOPE,
  NEXT_PUBLIC_ALIPAY_ENABLED: process.env.NEXT_PUBLIC_ALIPAY_ENABLED,
  NEXT_PUBLIC_ALIPAY_APP_ID: process.env.NEXT_PUBLIC_ALIPAY_APP_ID,
  NEXT_PUBLIC_ALIPAY_REDIRECT_URI: process.env.NEXT_PUBLIC_ALIPAY_REDIRECT_URI,
  NEXT_PUBLIC_ALIPAY_SCOPE: process.env.NEXT_PUBLIC_ALIPAY_SCOPE,
  NEXT_PUBLIC_OIDC_ENABLED: process.env.NEXT_PUBLIC_OIDC_ENABLED,
}

/**
 * 读取 Next.js 公开环境变量（客户端可见，必须以 NEXT_PUBLIC_ 前缀）。
 * 返回字符串；未配置时返回 fallback。
 */
function getEnv(key: string, fallback = ''): string {
  const v = ENV_DIRECT_ACCESS[key]
  return v === undefined || v === '' ? fallback : v
}

/** 读取布尔环境变量，未配置时返回 fallback。 */
function getEnvBool(key: string, fallback = true): boolean {
  const v = getEnv(key, '')
  if (v === '') return fallback
  return v === 'true' || v === '1'
}

/** 当前站点 origin（用于构造默认回调地址） */
function getOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}

/**
 * 第三方登录平台配置接口
 */
interface ThirdPartyPlatformConfig {
  /** 是否启用 */
  enabled: boolean
  /** OAuth client_id（Google/GitHub/Apple 等） */
  clientId?: string
  /** 应用 appId（钉钉/企微/微信等国内平台） */
  appId?: string
  /** client_secret，仅后端使用，前端不应暴露 */
  clientSecret?: string
  /** 授权回调地址 */
  redirectUri: string
  /** 授权范围 */
  scope?: string
  /** 后端代理入口（相对路径，由后端代理到各厂商授权页；无真实后端入口的平台不填） */
  proxyPath?: string
  /** 授权端点（直接跳转时使用；留空且无法直连时由调用方明确报未配置） */
  authUrl?: string
  /** 企业微信 agentid（自建应用 ID，仅 enterpriseWechat 使用） */
  agentId?: string
  /** 平台特定配置 */
  [key: string]: unknown
}

/**
 * Google 登录配置
 * 官方文档: https://developers.google.com/identity/protocols/oauth2/web-server
 */
const GOOGLE_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_GOOGLE_ENABLED', true),
  clientId: getEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID'),
  redirectUri: getEnv('NEXT_PUBLIC_GOOGLE_REDIRECT_URI', `${getOrigin()}/google/callback`),
  scope: getEnv('NEXT_PUBLIC_GOOGLE_SCOPE', 'openid email profile'),
  authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
}

/**
 * Apple 登录配置
 * 官方文档: https://developer.apple.com/documentation/sign_in_with_apple/sign_in_with_apple_js
 */
const APPLE_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_APPLE_ENABLED', true),
  clientId: getEnv('NEXT_PUBLIC_APPLE_CLIENT_ID'),
  redirectUri: getEnv('NEXT_PUBLIC_APPLE_REDIRECT_URI', `${getOrigin()}/apple/callback`),
  scope: getEnv('NEXT_PUBLIC_APPLE_SCOPE', 'name email'),
  authUrl: 'https://appleid.apple.com/auth/authorize',
}

/**
 * 钉钉登录配置
 * 官方文档: https://open.dingtalk.com/document/orgapp/tutorial-obtaining-user-personal-information
 */
const DINGTALK_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_DINGTALK_ENABLED', true),
  appId: getEnv('NEXT_PUBLIC_DINGTALK_APP_ID'),
  clientId: getEnv('NEXT_PUBLIC_DINGTALK_CLIENT_ID'),
  redirectUri: resolveOAuthRedirectUri(
    'dingtalk',
    getEnv('NEXT_PUBLIC_DINGTALK_REDIRECT_URI'),
    getOrigin(),
  ),
  scope: getEnv('NEXT_PUBLIC_DINGTALK_SCOPE', 'openid corpid'),
  authUrl: 'https://login.dingtalk.com/oauth2/auth',
}

/**
 * 企业微信登录配置
 * 官方文档: https://developer.work.weixin.qq.com/document/path/91022
 */
const ENTERPRISE_WECHAT_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_ENTERPRISE_WECHAT_ENABLED', true),
  appId: getEnv('NEXT_PUBLIC_ENTERPRISE_WECHAT_APP_ID'),
  agentId: getEnv('NEXT_PUBLIC_ENTERPRISE_WECHAT_AGENT_ID'),
  redirectUri: resolveOAuthRedirectUri(
    'enterpriseWechat',
    getEnv('NEXT_PUBLIC_ENTERPRISE_WECHAT_REDIRECT_URI'),
    getOrigin(),
  ),
  scope: getEnv('NEXT_PUBLIC_ENTERPRISE_WECHAT_SCOPE', 'snsapi_privateinfo'),
  proxyPath: '/api/auth/login/enterprise/pc/wxCode',
  authUrl: 'https://open.work.weixin.qq.com/wwopen/sso/qrConnect',
}

/**
 * 各平台生产已登记的回调地址（2026-12-26 统一收口）。
 *
 * 生产构建机曾把开发用的 localhost 回调烤进客户端 chunk 与租户配置：
 * - 微信：qrconnect 只认 `https://aizhs.top/callback?platform=wechat`；
 * - 企业微信：实测仅 `https://aizhs.top/callback?platform=enterpriseWechat` 不报域名不一致；
 * - 钉钉：生产白名单登记 `https://aizhs.top/callback?platform=dingtalk`；
 * - 飞书：按生产环境登记值用认证子域 `https://bsm.aizhs.top/callback?platform=feishu`。
 * 非本机 origin 下若配置仍是 localhost，一律纠偏到对应已登记地址。
 */
const PROD_OAUTH_REDIRECT_URIS: Partial<Record<ThirdPartyPlatform, string>> = {
  wechat: 'https://aizhs.top/callback?platform=wechat',
  enterpriseWechat: 'https://aizhs.top/callback?platform=enterpriseWechat',
  dingtalk: 'https://aizhs.top/callback?platform=dingtalk',
  feishu: 'https://bsm.aizhs.top/callback?platform=feishu',
}

function isLoopbackHttpUrl(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase()
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]'
  } catch {
    return false
  }
}

/** 解析 OAuth 扫码 redirect_uri：本机开发保留 localhost，线上拒绝把 localhost 回调发给厂商。 */
export function resolveOAuthRedirectUri(
  platform: ThirdPartyPlatform,
  configured: string,
  origin: string,
): string {
  const nonLocalOrigin = Boolean(origin) && !isLoopbackHttpUrl(origin)
  if (nonLocalOrigin && (!configured || isLoopbackHttpUrl(configured))) {
    const prod = PROD_OAUTH_REDIRECT_URIS[platform]
    if (prod) return prod
  }
  return configured || `${origin}/callback?platform=${platform}`
}

/** 兼容既有导出：微信扫码回调地址纠偏（统一走上面的解析器）。 */
export function resolveWechatRedirectUri(configured: string, origin: string): string {
  return resolveOAuthRedirectUri('wechat', configured, origin)
}

/**
 * 微信登录配置
 * 官方文档: https://open.weixin.qq.com/cgi-bin/showdocument?action=dir_list&t=resource/res_list&verify=1&id=open1419316505
 */
const WECHAT_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_WECHAT_ENABLED', true),
  appId: getEnv('NEXT_PUBLIC_WECHAT_APP_ID'),
  redirectUri: resolveWechatRedirectUri(
    getEnv('NEXT_PUBLIC_WECHAT_REDIRECT_URI'),
    getOrigin(),
  ),
  scope: getEnv('NEXT_PUBLIC_WECHAT_SCOPE', 'snsapi_login'),
  proxyPath: '/api/auth/wechat/mini/login',
  authUrl: 'https://open.weixin.qq.com/connect/qrconnect',
}

/**
 * GitHub 登录配置
 * 官方文档: https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
 */
const GITHUB_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_GITHUB_ENABLED', true),
  clientId: getEnv('NEXT_PUBLIC_GITHUB_CLIENT_ID'),
  redirectUri: getEnv('NEXT_PUBLIC_GITHUB_REDIRECT_URI', `${getOrigin()}/callback?platform=github`),
  scope: getEnv('NEXT_PUBLIC_GITHUB_SCOPE', 'read:user user:email'),
  authUrl: 'https://github.com/login/oauth/authorize',
}

/**
 * 飞书登录配置
 * 官方文档: https://open.feishu.cn/document/common-capabilities/sso/web-application-sso/qr-sdk-documentation
 */
const FEISHU_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_FEISHU_ENABLED', true),
  appId: getEnv('NEXT_PUBLIC_FEISHU_APP_ID'),
  clientId: getEnv('NEXT_PUBLIC_FEISHU_CLIENT_ID'),
  redirectUri: resolveOAuthRedirectUri(
    'feishu',
    getEnv('NEXT_PUBLIC_FEISHU_REDIRECT_URI'),
    getOrigin(),
  ),
  scope: getEnv('NEXT_PUBLIC_FEISHU_SCOPE', 'contact:user.base:readonly'),
  authUrl: 'https://passport.feishu.cn/suite/passport/oauth/authorize',
}

/**
 * 支付宝登录配置
 * 官方文档: https://opendocs.alipay.com/open/263/105809
 *
 * 支付宝登录使用 auth_code 模式(非标准 OAuth2 跳转),前端拿到 auth_code 后
 * 直接 GET /api/auth/alipay/pc/wxCode?code=xxx,后端用应用私钥换 access_token + user_id。
 * 未配置 ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY 时降级为 mock 模式(DEV)。
 *
 * 授权页地址: https://openauth.alipay.com/oauth2/publicAppAuthorize.htm
 * 关键差异: 参数名为 `app_id`(非 `client_id`),scope 默认 `auth_user`。
 */
const ALIPAY_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_ALIPAY_ENABLED', true),
  appId: getEnv('NEXT_PUBLIC_ALIPAY_APP_ID'),
  redirectUri: getEnv('NEXT_PUBLIC_ALIPAY_REDIRECT_URI', `${getOrigin()}/callback?platform=alipay`),
  scope: getEnv('NEXT_PUBLIC_ALIPAY_SCOPE', 'auth_user'),
  proxyPath: '/api/auth/alipay/pc/wxCode',
  authUrl: 'https://openauth.alipay.com/oauth2/publicAppAuthorize.htm',
}

/**
 * 本站 App 扫码登录配置(非 OAuth,走 /api/auth/qr/* 端点) */
const APP_CONFIG: ThirdPartyPlatformConfig = {
  enabled: true,
  redirectUri: '',
  proxyPath: '/api/auth/qr/generate', // method: POST
}

/**
 * 企业 OIDC SSO 配置(后端代理模式)
 *
 * 与国内平台不同,OIDC 采用"后端代理"闭环:
 *   - 前端不配置 clientId/authUrl 等机密,点击时经 useThirdPartyAuth.startLogin('oidc')
 *     命中 canDirectRedirect=false → 跳转 `${proxyPath}`(后端 /api/auth/oauth/oidc/redirect)
 *   - 后端自己 generateState + 302 到 IdP;回调由 IdP 直接打到后端 callback 端点,
 *     后端 exchangeCode → 写 httpOnly cookie → redirect 回前端,浏览器自带闭环
 *   因此本配置仅需 enabled + 后端代理入口即可。
 */
const OIDC_CONFIG: ThirdPartyPlatformConfig = {
  enabled: getEnvBool('NEXT_PUBLIC_OIDC_ENABLED', false),
  redirectUri: '',
  proxyPath: '/api/auth/oauth/oidc/redirect', // method: GET
}

/** 平台 → 配置映射 */
const PLATFORM_CONFIGS: Record<ThirdPartyPlatform, ThirdPartyPlatformConfig> = {
  google: GOOGLE_CONFIG,
  apple: APPLE_CONFIG,
  dingtalk: DINGTALK_CONFIG,
  enterpriseWechat: ENTERPRISE_WECHAT_CONFIG,
  wechat: WECHAT_CONFIG,
  github: GITHUB_CONFIG,
  feishu: FEISHU_CONFIG,
  alipay: ALIPAY_CONFIG,
  oidc: OIDC_CONFIG,
  app: APP_CONFIG,
}

/**
 * 运行时租户覆盖（2026-11-23）。
 *
 * 多企业 SaaS 一套 Web 镜像要服务多个租户，`NEXT_PUBLIC_*_APP_ID` 是编译期常量，
 * 无法按租户切换。登录页拿到 `GET /api/auth/oauth-status` 的 `providers` 后调用
 * `applyTenantProviderConfig()`，把 appId/redirectUri/agentId 覆盖成当前租户的值；
 * secret 永远只在后端。
 */
const RUNTIME_CONFIGS: Partial<Record<ThirdPartyPlatform, ThirdPartyPlatformConfig>> = {}

const TENANT_PLATFORM_TO_WEB: Record<string, ThirdPartyPlatform | undefined> = {
  feishu: 'feishu',
  dingtalk: 'dingtalk',
  wecom: 'enterpriseWechat',
  wechat: 'wechat',
}

export interface TenantProviderConfig {
  platform: string
  enabled: boolean
  appId: string
  extra: Record<string, string>
  source: string
}

export function applyTenantProviderConfig(providers: TenantProviderConfig[] | undefined): void {
  if (!providers?.length) return
  for (const item of providers) {
    const webPlatform = TENANT_PLATFORM_TO_WEB[item.platform]
    if (!webPlatform) continue
    const base = PLATFORM_CONFIGS[webPlatform]
    if (!base) continue
    // 租户自己的行缺字段就 fail-closed：绝不把平台环境里的 appId/agentId/redirectUri
    // 借给另一个企业，否则会把用户送到默认租户的回调上。
    const allowBaseFallback = item.source === 'platform_env'
    const origin = getOrigin()
    const candidateRedirect = item.extra.redirect_uri || (allowBaseFallback ? base.redirectUri : '')
    const nonLocalOrigin = Boolean(origin) && !isLoopbackHttpUrl(origin)
    const redirectUri =
      nonLocalOrigin && candidateRedirect && isLoopbackHttpUrl(candidateRedirect)
        ? allowBaseFallback
          ? (PROD_OAUTH_REDIRECT_URIS[webPlatform] ?? base.redirectUri)
          : ''
        : candidateRedirect
    RUNTIME_CONFIGS[webPlatform] = {
      ...base,
      enabled: item.enabled && Boolean(item.appId),
      appId: item.appId || (allowBaseFallback ? base.appId : ''),
      agentId: item.extra.agent_id || (allowBaseFallback ? base.agentId : ''),
      redirectUri,
      scope: item.extra.scope || base.scope,
    }
  }
}

/** 测试面：模块级覆盖只取一次，必须能清掉。 */
export const __test__ = {
  resetTenantProviderConfig: (): void => {
    for (const key of Object.keys(RUNTIME_CONFIGS)) {
      delete RUNTIME_CONFIGS[key as ThirdPartyPlatform]
    }
  },
}

/**
 * 获取所有平台配置
 */
export function getAllPlatformConfigs(): Record<ThirdPartyPlatform, ThirdPartyPlatformConfig> {
  return { ...PLATFORM_CONFIGS, ...RUNTIME_CONFIGS }
}

/**
 * 获取指定平台配置
 */
export function getPlatformConfig(platform: ThirdPartyPlatform): ThirdPartyPlatformConfig {
  return RUNTIME_CONFIGS[platform] ?? PLATFORM_CONFIGS[platform]
}

/**
 * 检查平台配置是否完整
 * @returns valid 表示是否有效，missing 为缺失项列表
 */
export function validatePlatformConfig(platform: ThirdPartyPlatform): {
  valid: boolean
  missing: string[]
} {
  const config = getPlatformConfig(platform)

  if (!config) {
    return { valid: false, missing: ['平台配置不存在'] }
  }

  if (!config.enabled) {
    return { valid: false, missing: ['平台未启用'] }
  }

  const missing: string[] = []
  if (!config.clientId && !config.appId) {
    missing.push('CLIENT_ID 或 APP_ID')
  }
  if (!config.redirectUri) {
    missing.push('REDIRECT_URI')
  }

  return { valid: missing.length === 0, missing }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠