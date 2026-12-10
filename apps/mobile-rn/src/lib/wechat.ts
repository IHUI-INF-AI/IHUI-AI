// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * 微信 SDK 封装(react-native-wechat-lib)
 *
 * 平台特有:依赖 RN NativeModules.WeChat 原生模块,不适合共享。
 *
 * 平台支持:
 * - Android/iOS native:完整支持(registerApp + sendAuthRequest + 拉起微信 App 授权)
 * - web:不支持(NativeModules.WeChat = undefined),所有函数返回 false/throw
 *
 * 初始化:App.tsx 启动时调用 registerWechat()。
 *   注册失败时后续 isWechatAvailable() 返回 false,handleThirdPartyLogin 走 Alert 兜底。
 *
 * 授权流程:handleThirdPartyLogin('wechat')
 *   → isWechatInstalled() → sendWechatAuth() → code → loginByWechat(code) → JWT
 */

import { Platform } from 'react-native'
import * as wechatLib from 'react-native-wechat-lib'
import appJson from '../../app.json'

/**
 * AppID / Universal Link 取值链:构建期 env 优先,缺失时回退 app.json extra。
 *
 * 为什么必须有这条回退:Metro 只内联 `EXPO_PUBLIC_*`,而 CI/EAS 与本地 build 脚本注入的是
 * 无前缀的 `WX_APP_APPID`。此前 `registerWechat()` 在 env 缺失时直接 `return false`
 * ⇒ 微信登录静默降级为 Alert 兜底,且症状(「未安装微信」/「开放平台不一致」)完全不像配置问题。
 * app.json 的 extra 随包走、且与 app.config.js 的兜底同源,是稳定权威源。
 */
const WECHAT_APP_ID = process.env.EXPO_PUBLIC_WECHAT_APP_ID || appJson.expo.extra.WX_APP_APPID
const WECHAT_UNIVERSAL_LINK =
  process.env.EXPO_PUBLIC_WECHAT_UNIVERSAL_LINK || appJson.expo.extra.WX_UNIVERSAL_LINK

// 微信 SDK 错误码常量(对齐微信开放平台文档)
// -2: 用户取消授权(非错误,handleThirdPartyLogin 应静默处理,不弹错误提示)
// -1: 普通错误(微信 App 通用错误,可能由网络/微信版本不兼容引起)
// 0: 成功
export const WECHAT_ERRCODE = {
  SUCCESS: 0,
  USER_CANCEL: -2,
  COMMON_ERROR: -1,
} as const

let isRegistered = false

/** 初始化微信 SDK(App.tsx 启动时调用,native only) */
export async function registerWechat(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  if (typeof wechatLib.registerApp !== 'function') return false
  if (!WECHAT_APP_ID) return false

  try {
    const result = await wechatLib.registerApp(WECHAT_APP_ID, WECHAT_UNIVERSAL_LINK)
    isRegistered = result
    return result
  } catch {
    return false
  }
}

/** 检查是否安装微信(native only) */
export async function isWechatInstalled(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  if (typeof wechatLib.isWXAppInstalled !== 'function') return false
  try {
    return await wechatLib.isWXAppInstalled()
  } catch {
    return false
  }
}

/**
 * 微信登录能力是否可用(同步检查,供 UI 层快速判断是否走兜底)。
 * 判定条件:① native 平台;② 已解析出 AppID(env 或 app.json extra 任一);③ SDK 已 registerApp 成功。
 * 注意:此函数只检查 SDK 是否就绪,不检查用户是否安装微信 App(用 isWechatInstalled 异步检查)。
 */
export function isWechatAvailable(): boolean {
  if (Platform.OS === 'web') return false
  if (!WECHAT_APP_ID) return false
  return isRegistered
}

/** 微信授权等待上限(毫秒):SDK 回调在用户取消/关闭授权页时可能永不返回,兜底超时把悬挂 Promise 收回,
 *  避免登录按钮 spinner 一直转、后续点击被 loading 遮住。超时按「用户取消」归类,不弹错误提示。 */
export const WECHAT_AUTH_TIMEOUT_MS = 90_000

/** 发送微信授权请求,返回 code(native only)。
 *  抛出错误时 message 含 errCode,errCode=USER_CANCEL(-2) 表示用户取消(非错误)。 */
export async function sendWechatAuth(scope = 'snsapi_userinfo', state?: string): Promise<string> {
  if (Platform.OS === 'web') throw new Error('微信原生 SDK 不支持 web 平台')
  if (!wechatLib || typeof wechatLib.sendAuthRequest !== 'function')
    throw new Error('微信 SDK 未初始化')

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('微信授权超时，已取消') as Error & { errCode: number }
      err.errCode = WECHAT_ERRCODE.USER_CANCEL
      reject(err)
    }, WECHAT_AUTH_TIMEOUT_MS)
  })

  try {
    const res = await Promise.race([wechatLib.sendAuthRequest(scope, state), timeout])
    if (res.errCode !== undefined && res.errCode !== WECHAT_ERRCODE.SUCCESS) {
      throw new Error(res.errStr ?? `微信授权失败(errCode=${res.errCode})`)
    }
    if (!res.code) throw new Error('微信授权未返回 code')
    return res.code
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** 微信 SDK 是否已初始化 */
export function isWechatRegistered(): boolean {
  return isRegistered
}

/** 网页分享载荷(scene 决定去向:WXSceneSession=聊天 / WXSceneTimeline=朋友圈) */
interface WechatWebPagePayload {
  title: string
  description?: string
  webpageUrl: string
  thumbImageUrl?: string
  /** wechat-lib WXScene:0=好友会话 1=朋友圈(lib 内 WXSceneSession/WXSceneTimeline) */
  scene: number
}

/** 分享网页卡片公共实现:web 抛错(调用方降级),原生走 shareWebpage。 */
async function shareWebPage(payload: WechatWebPagePayload): Promise<void> {
  if (Platform.OS === 'web') throw new Error('微信原生 SDK 不支持 web 平台')
  if (typeof wechatLib.shareWebpage !== 'function') throw new Error('微信 SDK 未初始化')
  if (!(await isWechatInstalled())) throw new Error('未安装微信')
  const res = await wechatLib.shareWebpage({
    webpageUrl: payload.webpageUrl,
    title: payload.title,
    description: payload.description,
    thumbImageUrl: payload.thumbImageUrl,
    // WXScene 是 lib 的值导出;web 走不到这里(stub 无该导出,提前 throw)
    scene: payload.scene as never,
  })
  if (
    res &&
    typeof res === 'object' &&
    res.errCode !== undefined &&
    res.errCode !== WECHAT_ERRCODE.SUCCESS
  ) {
    if (res.errCode === WECHAT_ERRCODE.USER_CANCEL) throw new Error('USER_CANCEL')
    throw new Error(res.errStr ?? `微信分享失败(errCode=${res.errCode})`)
  }
}

/** 分享到微信会话(好友)。前置:registerWechat 成功 + 微信 App 已安装,否则抛错。 */
export function shareWebPageToSession(payload: Omit<WechatWebPagePayload, 'scene'>): Promise<void> {
  return shareWebPage({ ...payload, scene: 0 })
}

/** 分享到朋友圈。前置与错误语义同 shareWebPageToSession。 */
export function shareWebPageToTimeline(
  payload: Omit<WechatWebPagePayload, 'scene'>,
): Promise<void> {
  return shareWebPage({ ...payload, scene: 1 })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
