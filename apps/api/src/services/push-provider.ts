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

import { env } from 'node:process'
import { createHash, randomUUID, sign, constants } from 'node:crypto'

/** P1 修复:fetch 加 AbortController 超时,防止网络异常时请求挂起耗尽连接池 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

// =============================================================================
// 类型定义
// =============================================================================

export type PushProvider = 'fcm' | 'getui' | 'expo' | 'huawei' | 'huawei-harmony' | 'stub'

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

export interface PushTarget {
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

async function getFcmAccessToken(): Promise<string | null> {
  const now = Date.now()
  if (cachedFcmAccessToken && cachedFcmAccessToken.expireAt > now + 60000) {
    return cachedFcmAccessToken.token
  }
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
  const data = (await resp.json()) as { access_token?: string }
  if (!data.access_token) return null
  cachedFcmAccessToken = {
    token: data.access_token,
    expireAt: now + 3600 * 1000,
  }
  return data.access_token
}

async function sendFcm(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const projectId = env.FCM_PROJECT_ID
  if (!projectId) {
    return { provider: 'fcm', success: false, error: 'FCM_PROJECT_ID 未配置' }
  }
  const accessToken = await getFcmAccessToken()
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
      return { provider: 'fcm', success: false, error: `FCM ${resp.status}: ${errText}` }
    }
    const data = (await resp.json()) as { name?: string }
    return { provider: 'fcm', success: true, messageId: data.name }
  } catch (e) {
    return { provider: 'fcm', success: false, error: (e as Error).message }
  }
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
    getuiAuthTokenInFlight = null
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
/** HarmonyOS 应用与 Android 应用是两套 OAuth 凭据，不能共用 Android token。 */
let cachedHuaweiHarmonyOAuthToken: { token: string; expireAt: number } | null = null

/** 是否配置了华为 Push（不在日志中暴露 secret）。 */
export function isHuaweiPushConfigured(): boolean {
  return Boolean(env.HUAWEI_PUSH_APP_ID && env.HUAWEI_PUSH_APP_SECRET)
}

async function getHuaweiAccessToken(): Promise<string | null> {
  const now = Date.now()
  if (cachedHuaweiAccessToken && cachedHuaweiAccessToken.expireAt > now) {
    return cachedHuaweiAccessToken.token
  }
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

/**
 * HarmonyOS 应用的 OAuth token。2026-11-30 在 AGC 新建 `智汇AI鸿蒙版`
 * （App ID 6917623203991477542 / bundle zh.ai.sq.hm）后，HarmonyOS 与 Android
 * 是两套应用级 secret；v3 必须用 HarmonyOS 自己的凭据换 token，不能拿 Android
 * 的 `115751745` token 冒充，否则真机侧服务端鉴权会错配。
 */
async function getHuaweiHarmonyOAuthToken(): Promise<string | null> {
  const now = Date.now()
  if (cachedHuaweiHarmonyOAuthToken && cachedHuaweiHarmonyOAuthToken.expireAt > now) {
    return cachedHuaweiHarmonyOAuthToken.token
  }
  const appId = env.HUAWEI_HARMONY_PUSH_APP_ID || env.HUAWEI_PUSH_APP_ID
  const appSecret = env.HUAWEI_HARMONY_PUSH_APP_SECRET || env.HUAWEI_PUSH_APP_SECRET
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
    cachedHuaweiHarmonyOAuthToken = {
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

async function sendHuawei(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const appId = env.HUAWEI_PUSH_APP_ID
  if (!appId || !env.HUAWEI_PUSH_APP_SECRET) {
    return { provider: 'huawei', success: false, error: 'HUAWEI_PUSH_APP_ID/SECRET 未配置' }
  }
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
        notification: {
          title: message.title,
          body: message.body,
          ...(message.channelId ? { channel_id: message.channelId } : {}),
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
    if (!resp.ok) {
      return {
        provider: 'huawei',
        success: false,
        error: `Huawei ${resp.status}: ${text.slice(0, 300)}`,
      }
    }
    let data: { code?: string | number; msg?: string; requestId?: string } = {}
    try {
      data = JSON.parse(text) as typeof data
    } catch {
      return { provider: 'huawei', success: false, error: 'Huawei 响应不是 JSON' }
    }
    const code = String(data.code ?? '')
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

// =============================================================================
// 华为 HarmonyOS NEXT Push Kit（v3）
// =============================================================================

/**
 * HarmonyOS 5+ 的 v3 接口用 HarmonyOS 应用自己的应用级 OAuth token（AGC 应用
 * `智汇AI鸿蒙版`），服务账号 JWT 仅作 fallback。项目 ID 与 Android App ID
 * 不是同一个值：v3 路径是 `v3/{projectId}`，不是 `v1/{appId}`。
 */
const HUAWEI_HARMONY_PUSH_BASE = 'https://push-api.cloud.huawei.com/v3'
const HUAWEI_HARMONY_TOKEN_REFRESH_AHEAD_MS = 60_000

interface HuaweiServiceAccount {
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
    (env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON ||
      env.HUAWEI_HARMONY_PUSH_TOKEN ||
      (env.HUAWEI_HARMONY_PUSH_APP_ID && env.HUAWEI_HARMONY_PUSH_APP_SECRET) ||
      (env.HUAWEI_PUSH_APP_ID && env.HUAWEI_PUSH_APP_SECRET)),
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
  // 优先用 HarmonyOS 应用自己的 OAuth 凭据；v3 与 Android v1 的应用级 token 不能混用。
  const oauth = await getHuaweiHarmonyOAuthToken()
  if (oauth) {
    cachedHuaweiHarmonyJwt = { token: oauth, expireAt: now + 55 * 60 * 1000 }
    return oauth
  }
  // 静态 JWT / 服务账号只作 fallback（部分项目要求 5.x 服务账号鉴权）。
  if (env.HUAWEI_HARMONY_PUSH_TOKEN) {
    return env.HUAWEI_HARMONY_PUSH_TOKEN
  }
  const sa = decodeHuaweiServiceAccount()
  if (!sa) return null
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

async function sendHuaweiHarmony(target: PushTarget, message: PushMessage): Promise<PushResult> {
  const projectId = env.HUAWEI_HARMONY_PUSH_PROJECT_ID
  if (!projectId) {
    return {
      provider: 'huawei-harmony',
      success: false,
      error: 'HUAWEI_HARMONY_PUSH_PROJECT_ID 未配置',
    }
  }
  const accessToken = await getHuaweiHarmonyAccessToken()
  if (!accessToken) {
    return {
      provider: 'huawei-harmony',
      success: false,
      error: 'Huawei Harmony access token 获取失败（检查 HarmonyOS 应用 OAuth 凭据）',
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
        // Harmony v3 强制 category；IM = 服务与通讯类，课程/审批/系统提醒都走这里。
        category: env.HUAWEI_HARMONY_PUSH_CATEGORY || 'IM',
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
    if (!resp.ok) {
      return {
        provider: 'huawei-harmony',
        success: false,
        error: `Huawei Harmony ${resp.status}: ${text.slice(0, 300)}`,
      }
    }
    let data: { code?: string | number; msg?: string; requestId?: string } = {}
    try {
      data = JSON.parse(text) as typeof data
    } catch {
      return { provider: 'huawei-harmony', success: false, error: 'Huawei Harmony 响应不是 JSON' }
    }
    const code = String(data.code ?? '')
    if (code !== '0' && code !== '80000000') {
      return {
        provider: 'huawei-harmony',
        success: false,
        error: `Huawei Harmony code=${code || 'unknown'}: ${data.msg ?? text.slice(0, 200)}`,
      }
    }
    return { provider: 'huawei-harmony', success: true, messageId: data.requestId }
  } catch (e) {
    return { provider: 'huawei-harmony', success: false, error: (e as Error).message }
  }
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
