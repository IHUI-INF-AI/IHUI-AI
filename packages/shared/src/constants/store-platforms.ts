// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 程序发布(应用商店、小程序、浏览器应用商店等开发者后台)注册表 —— 号池「程序发布」分类的单一源。
 *
 * 刻意与内容「发布平台」(自媒体账号)分名分池:程序发布账号只用于「一键打开后台并保持登录态」,
 * 不参与 AI 中转转发、刷新、签到与指标。前后端都从这里取平台码/展示名/登录 URL,
 * 不允许各自再抄一份。
 */
export interface StorePlatform {
  /** 号池 provider_code(与 RELAY_PROVIDERS 不重叠) */
  providerCode: string
  /** 展示名 */
  label: string
  /** 开发者后台登录入口 */
  loginUrl: string
  /** 内置账号默认展示名(seed 用) */
  defaultName: string
  /** 内置账号唯一标识/开发者 ID(seed 去重键) */
  defaultUid: string
  /** 账号补充说明(展示用,如"企业认证") */
  note?: string
  /**
   * 掉线判定主机(只登记有实证的登录/SSO 域):当前页 host 命中即视为需要重登。
   * 未登记的平台不做臆测,页面只显示"窗口已打开/未打开",不冒充已登录。
   */
  loggedOutHosts?: readonly string[]
  /**
   * 页面自身会请求的 API 主机(含跨域)。只登记 2026-11-14 在内置浏览器实测到的域,
   * 供账号窗口抓取心跳/会话接口与带 Cookie 重放;不登记分析/埋点域。
   */
  apiHosts?: readonly string[]
  /**
   * 已验证的保活入口:优先用平台自己的会话接口,识别不到心跳时兜底。
   * 相对路径按登录页 origin 解析;跨域接口用绝对 URL。
   */
  keepaliveHint?: string
  /**
   * 保活探针应返回 JSON；2xx 却回落 HTML 登录壳判为掉线（华为 AGC 等）。
   */
  keepaliveExpectJson?: boolean
  /**
   * HTTP 2xx 但响应体携带平台业务失效码/文案时的判定片段（如 OPPO errno=800029）。
   * 只用于保活探针结果分类，不改任何业务请求。
   */
  keepaliveLoggedOutMarkers?: readonly string[]
}

export const STORE_CATEGORY_LABEL = '程序发布'

const PLATFORMS = [
  {
    providerCode: 'huawei-agc',
    label: '华为AGC',
    loginUrl: 'https://developer.huawei.com/consumer/cn/',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '186******08',
    loggedOutHosts: ['login.huawei.com', 'oauth-login.cloud.huawei.com'],
    apiHosts: ['developer.huawei.com', 'svc-drcn.developer.huawei.com', 'agc-drcn.developer.huawei.com'],
    keepaliveHint: 'https://agc-drcn.developer.huawei.com/agc/edge/sfs/service-management/v1/user/queryMyFavorite',
    keepaliveExpectJson: true,
    keepaliveLoggedOutMarkers: ['"ret":{"code":401', '无权限'],
  },
  {
    providerCode: 'oppo-store',
    label: 'OPPO开放平台',
    loginUrl: 'https://open.oppomobile.com/new/ecological/app',
    defaultName: '智汇AI社区',
    defaultUid: '1267328360',
    apiHosts: ['open.oppomobile.com'],
    keepaliveHint: '/user/index/check-login.json',
    keepaliveLoggedOutMarkers: [
      '"errno":800003',
      '"errno":800029',
      '登录状态失效',
      '登录已经超过有效期',
    ],
  },
  {
    providerCode: 'vivo-store',
    label: 'vivo开放平台',
    loginUrl: 'https://dev.vivo.com.cn/manageCenter',
    defaultName: 'iHui_Inf',
    defaultUid: 'iHui_Inf',
    apiHosts: ['dev.vivo.com.cn'],
    keepaliveHint: '/webapi/user/info',
  },
  {
    providerCode: 'xiaomi-store',
    label: '小米开放平台',
    loginUrl: 'https://dev.mi.com/xiaomihyperos/console/app-manage/mobile',
    defaultName: '李春川',
    defaultUid: '851635970',
    loggedOutHosts: ['account.xiaomi.com'],
    apiHosts: ['dev.mi.com'],
    keepaliveHint: '/xiaomihyperos',
  },
  {
    providerCode: 'honor-store',
    label: '荣耀开发者平台',
    loginUrl: 'https://developer.honor.com/cn/manageCenter/overview',
    defaultName: '李春川',
    defaultUid: '李春川',
    note: '企业认证',
    apiHosts: ['developer.honor.com', 'auth-drcn.developer.honor.com', 'apigw.yun.hihonor.com'],
    keepaliveHint: '/portal/auth/csrf?withSite=true',
    keepaliveExpectJson: true,
    keepaliveLoggedOutMarkers: [
      '"code":"BE000401"',
      'BE000401',
      '"code":"BE000403"',
      'BE000403',
    ],
  },
  {
    providerCode: 'yyb-store',
    label: '腾讯应用宝',
    loginUrl: 'https://app.open.qq.com/',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '7350840021430848512',
    loggedOutHosts: ['graph.qq.com', 'ptlogin2.qq.com', 'xui.ptlogin2.qq.com'],
    apiHosts: ['app.open.qq.com'],
    keepaliveHint:
      '/api/xy/runtime/env/prod/manage/datasource/collection/request/open/home/current_user_info/request',
    keepaliveExpectJson: true,
    keepaliveLoggedOutMarkers: [
      '"error":"forbidden"',
      '"error": "forbidden"',
      'request auth fail',
      '"code":-7',
    ],
  },
  {
    providerCode: 'google-play',
    label: 'Google Play',
    loginUrl: 'https://play.google.com/console',
    defaultName: 'zh.ai.sq',
    defaultUid: 'ok502319984@gmail.com',
    loggedOutHosts: ['accounts.google.com'],
    apiHosts: [
      'play.google.com',
      'playconsoleplatform-pa.clients6.google.com',
      'playconsoleapps-pa.clients6.google.com',
    ],
    keepaliveHint: '/console/developers',
  },
  {
    providerCode: 'apkpure',
    label: 'APKPure',
    loginUrl: 'https://developer.apkpure.com/console/profile',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: 'ok502319984@gmail.com',
    apiHosts: ['developer.apkpure.com', 'apkpure.com'],
    keepaliveHint: '/console/profile',
  },
  {
    providerCode: '360-store',
    label: '360移动开放平台',
    loginUrl: 'https://dev.360.cn/mod3/mobile/listnew',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '360U1338832782',
    apiHosts: ['dev.360.cn'],
    keepaliveHint: '/mod3/mobile/listnew',
  },
  {
    providerCode: 'ali-store',
    label: '阿里应用分发',
    loginUrl: 'https://aliapp-open.9game.cn/app/mng/index',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '426208071',
    apiHosts: ['aliapp-open.9game.cn', 'open.9game.cn', '9game.cn'],
    keepaliveHint: '/app/mng/index',
  },
  {
    providerCode: 'meizu',
    label: '魅族开放平台',
    loginUrl: 'https://open.flyme.cn/',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '180338120',
    apiHosts: ['open.flyme.cn', 'developer.meizu.com'],
    keepaliveHint: '/',
  },
  {
    providerCode: 'samsung',
    label: '三星 Galaxy Store',
    loginUrl: 'https://seller.samsungapps.com/',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '355bd01e-f0a1-42aa-bcac-5cb5da1dfe68',
    apiHosts: ['seller.samsungapps.com', 'devapi.samsungapps.com'],
    keepaliveHint: '/member/getSellerDetail.as',
  },
  {
    providerCode: 'wechat-mp',
    label: '微信公众平台',
    loginUrl: 'https://mp.weixin.qq.com/',
    defaultName: '智汇AI社区',
    defaultUid: 'wx27028e276ffdbc5d',
    apiHosts: ['mp.weixin.qq.com'],
    keepaliveHint: '/',
  },
  {
    providerCode: 'alipay-open',
    label: '支付宝开放平台',
    loginUrl: 'https://open.alipay.com/develop/manage',
    defaultName: 'AI智汇社',
    defaultUid: '2021006179680080',
    loggedOutHosts: ['auth.alipay.com'],
    apiHosts: ['open.alipay.com', 'auth.alipay.com'],
    keepaliveHint: '/develop/manage',
  },
  {
    providerCode: 'douyin-open',
    label: '抖音开放平台',
    loginUrl: 'https://developer.open-douyin.com/console',
    defaultName: 'AI智汇社',
    defaultUid: '李春川',
    apiHosts: ['developer.open-douyin.com'],
    keepaliveHint: '/console',
  },
  {
    providerCode: 'baidu-miniapp',
    label: '百度智能小程序',
    loginUrl: 'https://smartprogram.baidu.com/developer/applist.html',
    defaultName: 'AI智汇社',
    defaultUid: '李春川',
    loggedOutHosts: ['passport.baidu.com'],
    apiHosts: ['smartprogram.baidu.com'],
    keepaliveHint: '/developer/applist.html',
  },
  {
    providerCode: 'kuaishou-open',
    label: '快手开放平台',
    loginUrl: 'https://open.kuaishou.com/',
    defaultName: 'AI智汇社',
    defaultUid: '李春川',
    apiHosts: ['open.kuaishou.com'],
    // 公开首页 `/` 匿名也返回 200，会把掉线误判成健康；必须打需要开发者登录态的接口。
    keepaliveHint: '/rest/portal/developer/getStatus',
    keepaliveExpectJson: true,
    keepaliveLoggedOutMarkers: [
      '"result":-1',
      '"result": -1',
      '"result":109',
      '"result": 109',
      'ACCOUNT_INVALID_GLOBAL_TOKEN',
      'loginUrl',
    ],
  },
  {
    providerCode: 'app-store-connect',
    label: 'App Store Connect',
    loginUrl: 'https://appstoreconnect.apple.com/',
    defaultName: '吉林省爱智汇人工智能科技有限公司',
    defaultUid: '李春川',
    loggedOutHosts: ['idmsa.apple.com', 'appleid.apple.com'],
    apiHosts: ['appstoreconnect.apple.com'],
    keepaliveHint: '/apps',
  },
  {
    providerCode: 'chrome-web-store',
    label: 'Chrome 应用商店',
    loginUrl: 'https://chrome.google.com/webstore/devconsole',
    defaultName: '智汇AI社区',
    defaultUid: 'ok502319984@gmail.com',
    loggedOutHosts: ['accounts.google.com'],
    apiHosts: ['chrome.google.com', 'chromewebstore.google.com'],
    keepaliveHint: '/webstore/devconsole',
  },
] as const

type StoreProviderCode = (typeof PLATFORMS)[number]['providerCode']

export const STORE_PLATFORMS: readonly StorePlatform[] = PLATFORMS

export const STORE_PROVIDER_CODES: readonly StoreProviderCode[] = PLATFORMS.map(
  (p) => p.providerCode,
)

export function storePlatformOf(code: string): StorePlatform | null {
  return STORE_PLATFORMS.find((p) => p.providerCode === code) ?? null
}

/**
 * 当前窗口 URL 是否已落到该平台的登录/SSO 域(⇒ 需要重新登录)。
 * 只认注册表里登记过的实证主机;未登记的平台返回 false(不臆测)。
 */
export function isStoreLoggedOutUrl(url: string, platform: StorePlatform): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return (platform.loggedOutHosts ?? []).some((h) => host === h || host.endsWith(`.${h}`))
  } catch {
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
