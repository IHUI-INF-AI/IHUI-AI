// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 推送服务 provider 抽象层。
 *
 * 设计原则（按 AGENTS.md "做减法"）：
 * - 不引入 firebase-admin / 个推 SDK 等重型 npm 包
 * - 直接 HTTP 调用 FCM HTTP v1 API + 个推 REST API
 * - 无配置时降级为 stub（记录日志，不抛错），与 pdf-service / email-service 一致
 * - 单一 sendPush 入口，按 provider 字段分发
 *
 * 配置环境变量：
 * - FCM_PROJECT_ID: Firebase 项目 ID（启用 FCM 必填）
 * - FCM_SERVICE_ACCOUNT_KEY: Firebase 服务账号 JSON（base64 编码，启用 FCM 必填）
 * - GETUI_APP_ID / GETUI_APP_KEY / GETUI_MASTER_SECRET: 个推凭证（启用个推必填）
 * - HUAWEI_PUSH_APP_ID / HUAWEI_PUSH_APP_SECRET: Android HMS Push 的应用级 OAuth 凭据
 *   （AGC 项目设置 -> 应用 -> OAuth 2.0 客户端；项目级 Client Secret 不能用于 Push）
 * - HUAWEI_HARMONY_PUSH_APP_ID / HUAWEI_HARMONY_PUSH_APP_SECRET: HarmonyOS 应用
 *   （智汇AI鸿蒙版 / zh.ai.sq.hm / 6917623203991477542）的独立 OAuth 凭据；
 *   v3 下发必须用这一套，不能复用 Android 的 token。
 * - HUAWEI_HARMONY_PUSH_PROJECT_ID: AGC 项目 ID（v3 路径 `/v3/{projectId}`）。
 *
 * 2026-11-26 补 Expo 直发腿：RN 客户端用 `getExpoPushTokenAsync()` 注册，拿到的是
 * `ExponentPushToken[...]` 形态，FCM v1 会直接拒收（token 不是 FCM registration token）。
 * 故 sendPush 先按 **token 形态** 路由：Expo 形态走 exp.host（Expo 代为转发到 FCM/APNs），
 * 其余 token 才按 env 选 FCM/个推。Expo 托管推送不需要本项目自持 Firebase 私钥；
 * 若项目在 Expo 侧开启了推送访问控制，则配 EXPO_ACCESS_TOKEN（可选）。
 */

import { fetchWithTimeout as fetchWithTimeoutBase } from '../utils/fetch-with-timeout.js'

function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  return fetchWithTimeoutBase(url, options, timeoutMs)
}
import { env } from 'node:process'
import { createHash, randomUUID, sign, constants } from 'node:crypto'

/** P1 修复:fetch 加 AbortController 超时,防止网络异常时请求挂起耗尽连接池 */

// =============================================================================
// 类型定义
// =============================================================================

type PushProvider = 'fcm' | 'getui' | 'expo' | 'huawei' | 'huawei-harmony' | 'stub'

/**
 * 华为通知消息自分类 category。仅允许使用已在 AGC「自分类权益」审批通过的类型：
 * - IM：用户间点对点/群聊天消息（桌面与 Harmony 端均已获批）；
 * - WORK：工作事项提醒（待办、审批、任务进度等，桌面与 Harmony 端均已获批）；
 * - MARKETING：资讯营销兜底（无需申请，静默展示）。
 * 未通过权益的类别传了也会被华为强制归回资讯营销，不能拿来“提权”。
 */
export type HuaweiPushCategory = 'IM' | 'WORK' | 'MARKETING'

export interface PushMessage {
  /** 推送标题 */
  title: string
  /** 推送正文 */
  body: string
  /** 点击跳转 URL（可选） */
  clickUrl?: string
  /** 业务自定义数据（可选） */
  data?: Record<string, unknown>
  /**
   * 华为消息自分类 category（可选）。Android 写入 message.android.category；
   * HarmonyOS v3 写入 payload.notification.category（必填，未传时回落 MARKETING）。
   * 其他厂商通道不读取。
   */
  category?: HuaweiPushCategory
  /**
   * Android 通知渠道 id（可选）。仅对 FCM/Android 生效：App 不在前台时由系统按渠道
   * 响铃/静音；iOS 与 web 推送不读取该字段，行为不受影响。取值由
   * `resolveAndroidNotificationTarget` 派生，服务端不另抄渠道映射。
   */
  channelId?: string
  /**
   * Android res/raw 音源名（不含扩展名，可选）。仅对 FCM/Android 生效；静音渠道不带。
   * iOS/web 不读取。
   */
  sound?: string
  /**
   * 锁屏隐私（可选）。PRIVATE = 内容只在解锁后显示；用于工资/财务/安全等敏感通知。
   * 仅 FCM/Android 读取；个推/Expo/web 没有等价字段，由业务层把正文替换成通用文案。
   */
  visibility?: 'private'
}

interface PushTarget {
  /** FCM 的 device token，或个推的 client id，或华为 Push 的 HMS token */
  token: string
  /**
   * 显式厂商通道。HMS token 与 FCM token 都是长随机串，不能按形态区分；
   * 注册时把厂商写进 device_tokens.push_provider，发送时按这里路由。
   * huawei = Android HMS / huawei-harmony = HarmonyOS NEXT Push Kit。
   * 不传 = 保持旧的 FCM/个推/Expo 自动分流。
   */
  provider?: 'huawei' | 'huawei-harmony'
}

export interface PushResult {
  provider: PushProvider
  success: boolean
  messageId?: string
  error?: string
}

// =============================================================================
// Provider 检测
// =============================================================================

export function detectPushProvider(): PushProvider {
  if (env.FCM_PROJECT_ID && env.FCM_SERVICE_ACCOUNT_KEY) return 'fcm'
  if (env.GETUI_APP_ID && env.GETUI_APP_KEY && env.GETUI_MASTER_SECRET) return 'getui'
  return 'stub'
}

// =============================================================================
// FCM (Firebase Cloud Messaging) HTTP v1 API
// =============================================================================

interface FcmServiceAccount {
  client_email: string
  private_key: string
  token_uri: string
}

let cachedFcmAccessToken: { token: string; expireAt: number } | null = null
/** F-682 同型：并发未命中共享同一次 OAuth 请求，避免同批多 token 各自等待/惊醒慢上游。 */
let fcmAccessTokenInFlight: Promise<string | null> | null = null

function isBase64(s: string): boolean {
  try {
    return Buffer.from(s, 'base64').toString('base64') === s.trim()
  } catch {
    return false
  }
}

function decodeFcmServiceAccount(): FcmServiceAccount | null {
  const raw = env.FCM_SERVICE_ACCOUNT_KEY
  if (!raw) return null
  try {
    const json = isBase64(raw) ? Buffer.from(raw, 'base64').toString('utf8') : raw
    return JSON.parse(json) as FcmServiceAccount
  } catch {
    return null
  }
}

/** 简易 JWT 签名（RS256），避免引入 jsonwebtoken 依赖。 */
async function signJwtRS256(
  payload: Record<string, unknown>,
  privateKeyPem: string,
): Promise<string> {
  const header = { alg: 'RS256', typ: 'JWT' }
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url').replace(/=/g, '')
  const input = `${enc(header)}.${enc(payload)}`
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(input))
  return `${input}.${Buffer.from(sig).toString('base64url').replace(/=/g, '')}`
}

function pemToDer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s/g, '')
  const der = Buffer.from(b64, 'base64')
  return der.buffer.slice(der.byteOffset, der.byteOffset + der.byteLength)
}

async function requestFcmAccessToken(now: number): Promise<string | null> {
  const sa = decodeFcmServiceAccount()
  if (!sa) return null
  const payload = {
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: sa.token_uri,
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + 3600,
  }
  const jwt = await signJwtRS256(payload, sa.private_key)
  const resp = await fetchWithTimeout(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  })
  if (!resp.ok) return null
  const data = (await resp.json()) as { access_token?: string; expires_in?: number }
  if (!data.access_token) return null
  const expiresIn = Number(data.expires_in)
  const ttlMs = (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000
  cachedFcmAccessToken = {
    token: data.access_token,
    expireAt: now + ttlMs,
  }
  return data.access_token
}

function getFcmAccessToken(): Promise<string | null> {
  const now = Date.now()
  if (cachedFcmAccessToken && cachedFcmAccessToken.expireAt > now + 60000) {
    return Promise.resolve(cachedFcmAccessToken.token)
  }
  if (fcmAccessTokenInFlight) return fcmAccessTokenInFlight
  const pending = requestFcmAccessToken(now).finally(() => {
    if (fcmAccessTokenInFlight === pending) fcmAccessTokenInFlight = null
  })
  fcmAccessTokenInFlight = pending
  return pending
}

async function sendFcm(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const projectId = env.FCM_PROJECT_ID
  if (!projectId) {
    return { provider: 'fcm', success: false, error: 'FCM_PROJECT_ID 未配置' }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    let accessToken: string | null = null
    try {
      accessToken = await getFcmAccessToken()
    } catch (e) {
      return {
        provider: 'fcm',
        success: false,
        error: `FCM access token 获取失败: ${(e as Error).message}`,
      }
    }
    if (!accessToken) {
      return { provider: 'fcm', success: false, error: 'FCM access token 获取失败' }
    }
    const url = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`
    // F-687:FCM v1 的 message.data 契约是 map<string,string>,业务侧 data 允许
    // 数字/布尔/嵌套对象;不逐项转字符串会让整批推送被 FCM 判 400。
    const fcmData: Record<string, string> = {}
    for (const [k, v] of Object.entries(message.data ?? {})) {
      fcmData[k] = typeof v === 'string' ? v : (JSON.stringify(v) ?? '')
    }
    // Android 渠道/音源:只把实际存在的字段写进 android.notification;两个都没有时
    // 不出现空的 android 对象,保持现网消息体字节不变(FCM HTTP v1 结构)。
    const androidNotification: Record<string, string> = {}
    if (message.channelId) androidNotification.channel_id = message.channelId
    if (message.sound) androidNotification.sound = message.sound
    if (message.visibility === 'private') androidNotification.visibility = 'PRIVATE'
    const body = {
      message: {
        token: target.token,
        notification: { title: message.title, body: message.body },
        data: fcmData,
        ...(Object.keys(androidNotification).length > 0
          ? { android: { notification: androidNotification } }
          : {}),
        ...(message.clickUrl ? { webpush: { fcm_options: { link: message.clickUrl } } } : {}),
      },
    }
    try {
      const resp = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })
      if (!resp.ok) {
        const errText = await resp.text()
        if (resp.status === 401 && attempt === 0) {
          if (cachedFcmAccessToken?.token === accessToken) cachedFcmAccessToken = null
          continue
        }
        return { provider: 'fcm', success: false, error: `FCM ${resp.status}: ${errText}` }
      }
      const data = (await resp.json()) as { name?: string }
      return { provider: 'fcm', success: true, messageId: data.name }
    } catch (e) {
      return { provider: 'fcm', success: false, error: (e as Error).message }
    }
  }
  return { provider: 'fcm', success: false, error: 'FCM retry exhausted' }
}

// =============================================================================
// 个推 REST API
// =============================================================================

function signGetuiAuth(appKey: string, masterSecret: string, timestamp: string): string {
  return cryptoSha256(`${appKey}${timestamp}${masterSecret}`)
}

function cryptoSha256(s: string): string {
  return createHash('sha256').update(s).digest('hex')
}

/** F-682:个推 token 进程内缓存,提前 60s 视为过期;并发未命中共享同一次请求。 */
const GETUI_TOKEN_REFRESH_AHEAD_MS = 60000
const GETUI_TOKEN_FALLBACK_TTL_MS = 23 * 60 * 60 * 1000
let cachedGetuiAuthToken: { token: string; expireAt: number } | null = null
let getuiAuthTokenInFlight: Promise<string | null> | null = null

async function requestGetuiAuthToken(): Promise<string | null> {
  const appId = env.GETUI_APP_ID
  const appKey = env.GETUI_APP_KEY
  const masterSecret = env.GETUI_MASTER_SECRET
  if (!appId || !appKey || !masterSecret) return null
  const timestamp = String(Math.floor(Date.now() / 1000))
  const sign = signGetuiAuth(appKey, masterSecret, timestamp)
  const url = `https://restapi.getui.com/v2/${appId}/auth`
  try {
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sign, timestamp, appkey: appKey }),
    })
    if (!resp.ok) return null
    const data = (await resp.json()) as { data?: { token?: string; expire_time?: number } }
    const token = data.data?.token ?? null
    if (!token) return null
    const expireTime = Number(data.data?.expire_time)
    const expireAt =
      Number.isFinite(expireTime) && expireTime > Date.now()
        ? expireTime
        : Date.now() + GETUI_TOKEN_FALLBACK_TTL_MS
    cachedGetuiAuthToken = { token, expireAt }
    return token
  } catch {
    return null
  }
}

async function getGetuiAuthToken(): Promise<string | null> {
  if (
    cachedGetuiAuthToken &&
    cachedGetuiAuthToken.expireAt - GETUI_TOKEN_REFRESH_AHEAD_MS > Date.now()
  ) {
    return cachedGetuiAuthToken.token
  }
  if (getuiAuthTokenInFlight) return getuiAuthTokenInFlight
  const pending = requestGetuiAuthToken().finally(() => {
    if (getuiAuthTokenInFlight === pending) getuiAuthTokenInFlight = null
  })
  getuiAuthTokenInFlight = pending
  return pending
}

async function sendGetui(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const appId = env.GETUI_APP_ID
  if (!appId) {
    return { provider: 'getui', success: false, error: 'GETUI_APP_ID 未配置' }
  }
  const token = await getGetuiAuthToken()
  if (!token) {
    return { provider: 'getui', success: false, error: '个推 token 获取失败' }
  }
  const url = `https://restapi.getui.com/v2/${appId}/push/single/cid`
  // 个推 REST 的 notification 没有 channel_id / sound 字段可映射:渠道与铃声由个推
  // 其 SDK/通道默认通知行为承载,这里不伪造对称字段。channelId/sound 仅在 FCM 腿生效。
  const body = {
    request_id: randomUUID(),
    audience: { cid: [target.token] },
    push_message: {
      notification: {
        title: message.title,
        body: message.body,
        click_type: message.clickUrl ? 'url' : 'payload',
        url: message.clickUrl,
        payload: message.clickUrl ? undefined : JSON.stringify(message.data ?? {}),
      },
    },
  }
  try {
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        token,
      },
      body: JSON.stringify(body),
    })
    if (!resp.ok) {
      const errText = await resp.text()
      return { provider: 'getui', success: false, error: `个推 ${resp.status}: ${errText}` }
    }
    const data = (await resp.json()) as { code?: number; msg?: string }
    if (data.code !== 10000) {
      return { provider: 'getui', success: false, error: data.msg ?? `个推错误码 ${data.code}` }
    }
    return { provider: 'getui', success: true, messageId: body.request_id }
  } catch (e) {
    return { provider: 'getui', success: false, error: (e as Error).message }
  }
}

// =============================================================================
// Expo 托管推送（expo-server-sdk 的 REST 等价形态，不引依赖）
// =============================================================================

/** RN 侧 `getExpoPushTokenAsync()` 产出的 token：`ExponentPushToken[...]` 或 `ExpoPushToken[...]`。 */
const EXPO_PUSH_TOKEN_PATTERN = /^(?:Exponent|Expo)PushToken\[\S+\]$/

/** 判断 token 是否为 Expo 托管推送 token（FCM v1 不能用这类 token）。 */
export function isExpoPushToken(token: string): boolean {
  return EXPO_PUSH_TOKEN_PATTERN.test(token)
}

interface ExpoTicket {
  status?: 'ok' | 'error'
  id?: string
  message?: string
  details?: { error?: string }
}

async function sendExpo(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const url = 'https://exp.host/--/api/v2/push/send'
  // Android 自定义提示音由**渠道**决定（渠道在 App 内经 setNotificationChannelAsync 预建，
  // 音源是打包进 App 的 res/raw）；这里只传 channelId、不传 sound —— 夸平台传 sound
  // 在 iOS 侧会变成「找不到声音文件 ⇒ 静音」，在 Android 侧又被渠道覆盖，等于白写。
  const payload: Record<string, unknown> = {
    to: target.token,
    title: message.title,
    body: message.body,
    priority: 'high',
    ...(message.channelId ? { channelId: message.channelId } : {}),
    ...(message.data ? { data: message.data } : {}),
  }
  const accessToken = env.EXPO_ACCESS_TOKEN
  try {
    const resp = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      // 官方契约是数组（单条也要包一层），响应 data 也可能是数组。
      body: JSON.stringify([payload]),
    })
    const bodyText = await resp.text()
    if (!resp.ok) {
      return {
        provider: 'expo',
        success: false,
        error: `Expo ${resp.status}: ${bodyText.slice(0, 200)}`,
      }
    }
    let ticket: ExpoTicket | undefined
    try {
      const parsed = JSON.parse(bodyText) as { data?: ExpoTicket | ExpoTicket[] }
      ticket = Array.isArray(parsed.data) ? parsed.data[0] : parsed.data
    } catch {
      return { provider: 'expo', success: false, error: 'Expo 响应不是 JSON' }
    }
    if (!ticket) return { provider: 'expo', success: false, error: 'Expo 响应缺 data' }
    if (ticket.status === 'error') {
      const detail = ticket.details?.error ? ` (${ticket.details.error})` : ''
      return {
        provider: 'expo',
        success: false,
        error: `${ticket.message ?? 'Expo 推送失败'}${detail}`,
      }
    }
    return { provider: 'expo', success: true, messageId: ticket.id }
  } catch (e) {
    return { provider: 'expo', success: false, error: (e as Error).message }
  }
}

// =============================================================================
// 华为 Push Kit（HMS）
// =============================================================================

/**
 * 华为 Push V3 的服务端鉴权与下发。
 *
 * 关键点（2026-11-30 实测）：AGC 项目设置里有两个不同的 secret —— 项目级
 * Client Secret 与“OAuth 2.0 客户端”的应用级 Client Secret。Push 的
 * `client_credentials` 必须使用后者（appId + 应用级 secret），前者会返回
 * `invalid client_secret`。本文件的 env 只收应用级 secret。
 */
const HUAWEI_TOKEN_URL = 'https://oauth-login.cloud.huawei.com/oauth2/v3/token'
const HUAWEI_PUSH_BASE = 'https://push-api.cloud.huawei.com/v1'
const HUAWEI_TOKEN_REFRESH_AHEAD_MS = 60_000

let cachedHuaweiAccessToken: { token: string; expireAt: number } | null = null
/** 同批多台华为 Android 设备冷缓存只换取一次 OAuth token，避免并发重复请求上游。 */
let huaweiAccessTokenInFlight: Promise<string | null> | null = null

/** 是否配置了华为 Push（不在日志中暴露 secret）。 */
export function isHuaweiPushConfigured(): boolean {
  return Boolean(env.HUAWEI_PUSH_APP_ID && env.HUAWEI_PUSH_APP_SECRET)
}

async function requestHuaweiAccessToken(now: number): Promise<string | null> {
  const appId = env.HUAWEI_PUSH_APP_ID
  const appSecret = env.HUAWEI_PUSH_APP_SECRET
  if (!appId || !appSecret) return null
  try {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: appId,
      client_secret: appSecret,
    })
    const resp = await fetchWithTimeout(
      HUAWEI_TOKEN_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      },
      20_000,
    )
    if (!resp.ok) return null
    const data = (await resp.json()) as { access_token?: string; expires_in?: number }
    if (!data.access_token) return null
    const expiresIn = Number(data.expires_in)
    cachedHuaweiAccessToken = {
      token: data.access_token,
      expireAt:
        now +
        (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000 -
        HUAWEI_TOKEN_REFRESH_AHEAD_MS,
    }
    return data.access_token
  } catch {
    return null
  }
}

function getHuaweiAccessToken(): Promise<string | null> {
  const now = Date.now()
  if (cachedHuaweiAccessToken && cachedHuaweiAccessToken.expireAt > now) {
    return Promise.resolve(cachedHuaweiAccessToken.token)
  }
  if (huaweiAccessTokenInFlight) return huaweiAccessTokenInFlight
  const pending = requestHuaweiAccessToken(now).finally(() => {
    if (huaweiAccessTokenInFlight === pending) huaweiAccessTokenInFlight = null
  })
  huaweiAccessTokenInFlight = pending
  return pending
}

async function sendHuawei(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const appId = env.HUAWEI_PUSH_APP_ID
  if (!appId || !env.HUAWEI_PUSH_APP_SECRET) {
    return { provider: 'huawei', success: false, error: 'HUAWEI_PUSH_APP_ID/SECRET 未配置' }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const accessToken = await getHuaweiAccessToken()
    if (!accessToken) {
      return { provider: 'huawei', success: false, error: 'HUAWEI Push access token 获取失败' }
    }

    // Huawei Push V2 的 android.notification.click_action 是必填对象；没有深链时
    // 用 type=3（打开应用首页），有深链时用 type=2（打开 URL）。
    const clickAction = message.clickUrl ? { type: 2, url: message.clickUrl } : { type: 3 }

    const payload: Record<string, unknown> = {
      validate_only: false,
      message: {
        token: [target.token],
        notification: { title: message.title, body: message.body },
        ...(message.data
          ? {
              data: JSON.stringify({
                ...message.data,
                ...(message.clickUrl ? { clickUrl: message.clickUrl } : {}),
              }),
            }
          : {}),
        android: {
          collapse_key: 0,
          // AndroidConfig.category（不是 AndroidNotification 内）：自分类权益生效后，
          // 只有带已获批 category 的消息才走服务与通讯高优先级渠道（锁屏+响铃+振动）。
          ...(message.category ? { category: message.category } : {}),
          notification: {
            title: message.title,
            body: message.body,
            ...(message.channelId ? { channel_id: message.channelId } : {}),
            // 数据处理位置为中国区的应用不支持自定义渠道，且华为规定 NORMAL 才按
            // 服务与通讯强提醒（锁屏+铃声+振动）；只给已获批的 IM/WORK 显式设置，
            // 营销/未分类消息不传，避免误把营销内容标成强提醒触发违规处罚。
            ...(message.category === 'IM' || message.category === 'WORK'
              ? { importance: 'NORMAL' }
              : {}),
            click_action: clickAction,
          },
        },
      },
    }

    try {
      const resp = await fetchWithTimeout(
        `${HUAWEI_PUSH_BASE}/${appId}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
        20_000,
      )
      const text = await resp.text()
      let data: { code?: string | number; msg?: string; requestId?: string } = {}
      let hasJson = true
      try {
        data = JSON.parse(text) as typeof data
      } catch {
        hasJson = false
      }
      const code = String(data.code ?? '')
      if (HUAWEI_AUTH_EXPIRED_CODES.has(code) && attempt === 0) {
        if (cachedHuaweiAccessToken?.token === accessToken) cachedHuaweiAccessToken = null
        await new Promise((resolve) => setTimeout(resolve, 1000))
        continue
      }
      if (!resp.ok) {
        const detail = hasJson && code ? ` code=${code}: ${data.msg ?? ''}` : ''
        return {
          provider: 'huawei',
          success: false,
          error: `Huawei${detail || ` ${resp.status}: ${text.slice(0, 300)}`}`,
        }
      }
      if (!hasJson) {
        return { provider: 'huawei', success: false, error: 'Huawei 响应不是 JSON' }
      }
      if (code !== '0' && code !== '80000000') {
        return {
          provider: 'huawei',
          success: false,
          error: `Huawei code=${code || 'unknown'}: ${data.msg ?? text.slice(0, 200)}`,
        }
      }
      return { provider: 'huawei', success: true, messageId: data.requestId }
    } catch (e) {
      return { provider: 'huawei', success: false, error: (e as Error).message }
    }
  }
  return { provider: 'huawei', success: false, error: 'Huawei retry exhausted' }
}

// =============================================================================
// 华为 HarmonyOS NEXT Push Kit（v3）
// =============================================================================

/**
 * HarmonyOS 5+ 的 v3 接口使用 HarmonyOS 应用自己的服务账号 JWT（AGC 应用
 * `智汇AI鸿蒙版`）；HarmonyOS 5 起不再支持 OAuth2.0 开放鉴权，OAuth Access Token
 * 会返回 80200001。项目 ID 与 Android App ID 不是同一个值：v3 路径是
 * `v3/{projectId}`，不是 `v1/{appId}`。
 */
const HUAWEI_HARMONY_PUSH_BASE = 'https://push-api.cloud.huawei.com/v3'
const HUAWEI_HARMONY_TOKEN_REFRESH_AHEAD_MS = 60_000
/** 访问令牌已过期（旧文档 80200003 / 当前响应码 80200005）时清缓存重换/重签一次。 */
const HUAWEI_AUTH_EXPIRED_CODES = new Set(['80200003', '80200005'])

interface HuaweiServiceAccount {
  project_id?: string
  key_id: string
  private_key: string
  sub_account: string
  token_uri: string
}

let cachedHuaweiHarmonyJwt: { token: string; expireAt: number } | null = null

/** 是否配置了 HarmonyOS Push（不在日志中暴露私钥）。 */
export function isHuaweiHarmonyPushConfigured(): boolean {
  return Boolean(
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID &&
    (env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON || env.HUAWEI_HARMONY_PUSH_TOKEN),
  )
}

function decodeHuaweiServiceAccount(): HuaweiServiceAccount | null {
  const raw = env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
  if (!raw) return null
  try {
    const json = isBase64(raw) ? Buffer.from(raw, 'base64').toString('utf8') : raw
    const parsed = JSON.parse(json) as Partial<HuaweiServiceAccount>
    if (!parsed.key_id || !parsed.private_key || !parsed.sub_account || !parsed.token_uri)
      return null
    return parsed as HuaweiServiceAccount
  } catch {
    return null
  }
}

/** 华为服务账号 JWT：PS256 + kid；aud 必须是凭据文件里的 token_uri。 */
function signHuaweiJwtPS256(sa: HuaweiServiceAccount, nowMs: number): string {
  const header = { alg: 'PS256', typ: 'JWT', kid: sa.key_id }
  const payload = {
    iss: sa.sub_account,
    aud: sa.token_uri,
    iat: Math.floor(nowMs / 1000),
    exp: Math.floor(nowMs / 1000) + 3600,
  }
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url').replace(/=/g, '')
  const input = `${enc(header)}.${enc(payload)}`
  const signature = sign('sha256', Buffer.from(input), {
    key: sa.private_key,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
  })
  return `${input}.${signature.toString('base64url').replace(/=/g, '')}`
}

async function getHuaweiHarmonyAccessToken(): Promise<string | null> {
  const now = Date.now()
  if (cachedHuaweiHarmonyJwt && cachedHuaweiHarmonyJwt.expireAt > now) {
    return cachedHuaweiHarmonyJwt.token
  }
  // HarmonyOS 5+ v3 REST API 只支持服务账号 JWT；OAuth Access Token 会返回 80200001。
  const sa = decodeHuaweiServiceAccount()
  if (sa) {
    const projectId = env.HUAWEI_HARMONY_PUSH_PROJECT_ID
    if (sa.project_id && projectId && sa.project_id !== projectId) return null
    try {
      const token = signHuaweiJwtPS256(sa, now)
      cachedHuaweiHarmonyJwt = {
        token,
        expireAt: now + 3600 * 1000 - HUAWEI_HARMONY_TOKEN_REFRESH_AHEAD_MS,
      }
      return token
    } catch {
      return null
    }
  }
  // 静态 JWT 仅作回退；不要再回退到 OAuth Access Token。
  return env.HUAWEI_HARMONY_PUSH_TOKEN || null
}

/** v3 单 token 请求返回 80100000 时，msg 是 JSON；success=1 且 failure=0 才算真正送达。 */
function isSingleTokenPartialSuccess(rawMsg: unknown): boolean {
  if (typeof rawMsg !== 'string' || !rawMsg) return false
  try {
    const parsed = JSON.parse(rawMsg) as { success?: number; failure?: number }
    return parsed.success === 1 && parsed.failure === 0
  } catch {
    return false
  }
}

function parseHuaweiHarmonyResponse(text: string): {
  hasJson: boolean
  code: string
  msg: string
  requestId?: string
} {
  try {
    const parsed = JSON.parse(text) as {
      code?: string | number
      msg?: unknown
      requestId?: string
    }
    return {
      hasJson: true,
      code: String(parsed.code ?? ''),
      msg: typeof parsed.msg === 'string' ? parsed.msg : JSON.stringify(parsed.msg ?? ''),
      requestId: typeof parsed.requestId === 'string' ? parsed.requestId : undefined,
    }
  } catch {
    return { hasJson: false, code: '', msg: '' }
  }
}

async function sendHuaweiHarmony(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const projectId = env.HUAWEI_HARMONY_PUSH_PROJECT_ID
  if (!projectId) {
    return {
      provider: 'huawei-harmony',
      success: false,
      error: 'HUAWEI_HARMONY_PUSH_PROJECT_ID 未配置',
    }
  }

  // HarmonyOS 的点击行为：actionType=1 进入应用内页面，需要 module.json5 里
  // 同时声明 action/uris；actionType=0 回首页。深链统一走 `ihui://push`，
  // 页面收到的 Want.uri 里带 clickUrl，避免把 https URL 直接塞进 Want 匹配。
  const clickAction = message.clickUrl
    ? {
        actionType: 1,
        action: 'ihui.push.open',
        uri: 'ihui://push',
        data: { clickUrl: message.clickUrl },
      }
    : { actionType: 0 }

  const payload: Record<string, unknown> = {
    payload: {
      notification: {
        // Harmony v3 强制 category：按每条消息的真实分类传 IM/WORK，其余用
        // MARKETING 兜底，不能全局写死 IM（会把非聊天消息错标为即时聊天）。
        category: message.category ?? 'MARKETING',
        title: message.title,
        body: message.body,
        clickAction,
      },
      ...(message.data ? { extraData: JSON.stringify(message.data) } : {}),
    },
    target: {
      token: [target.token],
    },
    pushOptions: {
      ttl: 86400,
    },
  }

  const canRefreshJwt = Boolean(decodeHuaweiServiceAccount())
  for (let attempt = 0; attempt < 2; attempt++) {
    const accessToken = await getHuaweiHarmonyAccessToken()
    if (!accessToken) {
      return {
        provider: 'huawei-harmony',
        success: false,
        error:
          'Huawei Harmony access token 获取失败（检查 HarmonyOS 推送服务账号 JWT 或静态令牌配置）',
      }
    }

    try {
      const resp = await fetchWithTimeout(
        `${HUAWEI_HARMONY_PUSH_BASE}/${projectId}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'push-type': '0',
          },
          body: JSON.stringify(payload),
        },
        20_000,
      )
      const text = await resp.text()
      const parsed = parseHuaweiHarmonyResponse(text)

      // 无论 HTTP 状态码都先看业务响应码：官方 80300007/80200005 等业务失败
      // 可能伴随 HTTP 400/401，必须先保留 code/msg 才能正确分类失效 token 与鉴权过期。
      if (!resp.ok) {
        if (
          parsed.hasJson &&
          HUAWEI_AUTH_EXPIRED_CODES.has(parsed.code) &&
          canRefreshJwt &&
          attempt === 0
        ) {
          cachedHuaweiHarmonyJwt = null
          await new Promise((resolve) => setTimeout(resolve, 1_000))
          continue
        }
        return {
          provider: 'huawei-harmony',
          success: false,
          error:
            parsed.hasJson && parsed.code
              ? `Huawei Harmony code=${parsed.code}: ${parsed.msg || text.slice(0, 300)}`
              : `Huawei Harmony ${resp.status}: ${text.slice(0, 300)}`,
        }
      }

      if (!parsed.hasJson) {
        return { provider: 'huawei-harmony', success: false, error: 'Huawei Harmony 响应不是 JSON' }
      }

      if (parsed.code === '0' || parsed.code === '80000000') {
        return { provider: 'huawei-harmony', success: true, messageId: parsed.requestId }
      }

      if (parsed.code === '80100000' && isSingleTokenPartialSuccess(parsed.msg)) {
        return { provider: 'huawei-harmony', success: true, messageId: parsed.requestId }
      }

      if (HUAWEI_AUTH_EXPIRED_CODES.has(parsed.code) && canRefreshJwt && attempt === 0) {
        cachedHuaweiHarmonyJwt = null
        await new Promise((resolve) => setTimeout(resolve, 1_000))
        continue
      }

      return {
        provider: 'huawei-harmony',
        success: false,
        error: `Huawei Harmony code=${parsed.code || 'unknown'}: ${parsed.msg || text.slice(0, 200)}`,
      }
    } catch (e) {
      return { provider: 'huawei-harmony', success: false, error: (e as Error).message }
    }
  }

  return { provider: 'huawei-harmony', success: false, error: 'Huawei Harmony retry exhausted' }
}

// =============================================================================
// 统一入口
// =============================================================================

export async function sendPush(target: PushTarget, message: PushMessage): Promise<PushResult> {
  // 厂商显式优先：HMS token 与 FCM token 都是长随机串，只有注册时写入的
  // push_provider 能可靠区分；不能靠 token 形态猜。
  if (target.provider === 'huawei') return sendHuawei(target, message)
  if (target.provider === 'huawei-harmony') return sendHuaweiHarmony(target, message)
  // 形态优先：Expo 形态的 token 不属于任何自持 provider，必须先分流（否则 FCM 直接拒收）。
  if (isExpoPushToken(target.token)) return sendExpo(target, message)
  const provider = detectPushProvider()
  if (provider === 'fcm') return sendFcm(target, message)
  if (provider === 'getui') return sendGetui(target, message)
  // stub
  // P1 修复:push token 脱敏,防止日志泄露设备推送凭证(被未授权人员读取后可伪造推送)
  const maskedToken = target.token.length > 8 ? `${target.token.slice(0, 8)}***` : '***'
  console.info(`[push-stub] to=${maskedToken}, title=${message.title}, body=${message.body}`)
  // SDB-47:没有通道 = 一条都没发出去,必须按失败回报(fail-closed),
  // 与 email(stub sent:false)/SMS 口径一致;此前的 success:true 会让管理端群发显示「全部成功」。
  return {
    provider: 'stub',
    success: false,
    error: 'push_not_configured',
  }
}

/** F-682:批量扇出并发上限,避免群发时一次性打满上游与本地连接。 */
const PUSH_BATCH_CONCURRENCY = 5

async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  const runner = async (): Promise<void> => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await worker(items[index] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner))
  return results
}

/** 批量推送（逐条调用，避免批量 API 差异）。 */
export async function sendPushBatch(
  targets: PushTarget[],
  message: PushMessage,
): Promise<PushResult[]> {
  if (targets.length === 0) return []
  return runWithConcurrency(targets, PUSH_BATCH_CONCURRENCY, (t) => sendPush(t, message))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
