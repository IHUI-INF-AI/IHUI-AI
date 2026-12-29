// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 告警推送服务 -- 多渠道告警通知。
 * 迁移自旧架构 alert_service.py + alert_pagerduty.py + alert_webhook.py。
 *
 * 支持渠道:
 *   - 钉钉 (webhook + HmacSHA256 加签)
 *   - 企业微信 (webhook)
 *   - 飞书 (webhook)
 *   - 邮件 (SMTP via nodemailer)
 *   - PagerDuty (Events API v2: trigger / acknowledge / resolve)
 *   - Slack (incoming webhook)
 *   - Microsoft Teams (incoming webhook)
 *   - 自定义 Webhook (支持 auth header)
 *
 * 设计要点:
 *   - 每个渠道独立, 失败不影响其他渠道
 *   - 每个渠道 5s 超时, 失败重试 1 次
 *   - 多渠道并行推送 (Promise.allSettled)
 *   - 配置全部从环境变量读取
 */

import { parseJsonSafe } from '@ihui/shared/utils/json-parse'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { sleep } from '@ihui/shared/utils/async'
import { createHmac } from 'node:crypto'
import nodemailer from 'nodemailer'
import { pino, type Logger } from 'pino'
import { config } from '../config/index.js'
import { flattenUntrustedText, sanitizeAlertMessage } from '../utils/alert-text.js'
import { finalizeEmailHtml } from './email-assets.js'
import { sendEmail } from './email-service.js'
import {
  groupRecipientsByLocale,
  renderSystemAlertEmail,
  resolveBrandSmtpFrom,
} from './email-templates.js'

// 开发档判定从 config 对象取(理由同 services/clawdbot/logger.ts:顶层求值 + 测试手写
// 全量 mock 时,具名 import 缺键会当场抛在 import 链上)。
const logger: Logger = pino({
  name: 'alert-notification-service',
  level: process.env.LOG_LEVEL ?? 'info',
  transport:
    (config.isDevelopmentRuntime ?? config.NODE_ENV === 'development')
      ? { target: 'pino-pretty' }
      : undefined,
})

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

const HTTP_TIMEOUT_MS = 5_000
const SMTP_TIMEOUT_MS = 10_000
const PUSH_RETRY = 1
const PAGERDUTY_API_URL_DEFAULT = 'https://events.pagerduty.com/v2/enqueue'

/**
 * 2026-12-01 最终硬闸：这些标题代表“自动处置/预算趋势/测试/存证”，不是需要人到场的故障。
 * 任何生产者（包括尚未同步的旧调度器源码）只要把标题送到这个共同出口，都必须被拦下。
 * 这里拦的是所有渠道，不只邮件——假告警不应出现在任何到人渠道。
 */
const LOG_ONLY_ALERT_TITLE_RE =
  /(号池保活摘除|永久保活告警|SloApiAvailabilityBudgetLow|SloAiServiceAvailabilityBudgetLow|证据链外锚|通道自测)/i

// ---------------------------------------------------------------------------
// 类型定义
// ---------------------------------------------------------------------------

export interface AlertNotification {
  title: string
  message: string
  severity: 'info' | 'warning' | 'critical'
  source: string
  metadata?: Record<string, unknown>
}

interface AlertPushResult {
  dingtalk: boolean
  wechat: boolean
  feishu: boolean
  email: boolean
  pagerduty: boolean
  slack: boolean
  teams: boolean
  generic: boolean
}

type PagerDutyEventAction = 'trigger' | 'acknowledge' | 'resolve'

type ChannelKey = keyof AlertPushResult

// ---------------------------------------------------------------------------
// 配置加载
// ---------------------------------------------------------------------------

interface AlertConfig {
  dingtalk: { webhook: string; secret: string }
  wechatWork: { webhook: string }
  feishu: { webhook: string }
  /** 飞书自建应用私信：生产只配了应用凭据、没有任何 webhook/SMTP，这是唯一能把告警真正发到人的通道。 */
  feishuApp: { appId: string; appSecret: string; to: string; ready: boolean }
  email: { host: string; port: number; user: string; from: string; password: string; to: string[] }
  pagerduty: { routingKey: string; apiUrl: string }
  slack: { webhook: string }
  teams: { webhook: string }
  generic: { url: string; authHeader: string }
}

function loadConfig(): AlertConfig {
  const emailTo = (process.env.ALERT_EMAIL_TO ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  // 接收人：优先专用变量；没配就落到邮件收件人第一个（同一个老板，不重复维护两份名单）。
  const feishuAppTo = (process.env.IHUI_ALERT_FEISHU_TO ?? '').trim() || emailTo[0] || ''
  const feishuAppId = (process.env.FEISHU_APP_ID ?? '').trim()
  const feishuAppSecret = (process.env.FEISHU_APP_SECRET ?? '').trim()

  return {
    dingtalk: {
      webhook: process.env.DINGTALK_WEBHOOK ?? '',
      secret: process.env.DINGTALK_SECRET ?? '',
    },
    wechatWork: { webhook: process.env.WECHAT_WORK_WEBHOOK ?? '' },
    feishu: { webhook: process.env.FEISHU_WEBHOOK ?? '' },
    feishuApp: {
      appId: feishuAppId,
      appSecret: feishuAppSecret,
      to: feishuAppTo,
      ready: Boolean(feishuAppId && feishuAppSecret && feishuAppTo),
    },
    email: {
      host: process.env.SMTP_HOST ?? '',
      port: Number.parseInt(process.env.SMTP_PORT ?? '465', 10) || 465,
      user: process.env.SMTP_USER ?? '',
      // 只作「地址段候选」:显示名恒由 resolveBrandSmtpFrom 覆盖,配置改不到品牌名
      from: process.env.SMTP_FROM ?? '',
      password: process.env.SMTP_PASS ?? '',
      to: emailTo,
    },
    pagerduty: {
      routingKey: process.env.PAGERDUTY_ROUTING_KEY ?? '',
      apiUrl: process.env.PAGERDUTY_API_URL ?? PAGERDUTY_API_URL_DEFAULT,
    },
    slack: { webhook: process.env.SLACK_WEBHOOK ?? '' },
    teams: { webhook: process.env.TEAMS_WEBHOOK ?? '' },
    generic: {
      url: process.env.GENERIC_WEBHOOK_URL ?? '',
      authHeader: process.env.GENERIC_WEBHOOK_AUTH_HEADER ?? '',
    },
  }
}

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------

/**
 * 统一 POST + 重试封装。
 * 每个请求 5s 超时, 失败重试 1 次 (间隔 300ms * attempt)。
 * successCheck 接收 (statusCode, responseText), 返回是否成功。
 */
async function postWithRetry(
  url: string,
  body: unknown,
  successCheck: (status: number, text: string) => boolean,
  headers?: Record<string, string>,
): Promise<boolean> {
  let lastErr = ''

  for (let attempt = 0; attempt <= PUSH_RETRY; attempt++) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      })
      const text = await resp.text()
      if (resp.status >= 200 && resp.status < 300 && successCheck(resp.status, text)) {
        return true
      }
      lastErr = `http=${resp.status} body=${text.slice(0, 200)}`
    } catch (e) {
      lastErr = errorMessage(e)
    }
    if (attempt < PUSH_RETRY) {
      await sleep(300 * (attempt + 1))
    }
  }

  logger.warn({ url, err: lastErr }, 'push failed')
  return false
}

// ---------------------------------------------------------------------------
// 钉钉 (webhook + 加签)
// ---------------------------------------------------------------------------

/**
 * 生成钉钉加签。
 * 算法: HmacSHA256(secret, "${timestamp}\n${secret}") -> base64 -> URL-encode
 */
function signDingTalk(secret: string): { timestamp: string; sign: string } {
  const timestamp = String(Date.now())
  const stringToSign = `${timestamp}\n${secret}`
  const hmac = createHmac('sha256', secret).update(stringToSign, 'utf8')
  const sign = encodeURIComponent(hmac.digest('base64'))
  return { timestamp, sign }
}

async function pushDingTalk(
  webhook: string,
  title: string,
  message: string,
  secret: string,
): Promise<boolean> {
  const body: Record<string, unknown> = {
    msgtype: 'markdown',
    markdown: {
      title,
      text: `### ${title}\n\n${message}\n\n---\n[IHUI Platform 告警]`,
    },
  }

  if (secret) {
    const { timestamp, sign } = signDingTalk(secret)
    body.timestamp = timestamp
    body.sign = sign
  }

  return postWithRetry(webhook, body, (_status, text) => {
    const j = parseJsonSafe<Record<string, unknown>>(text)
    return j?.errcode === 0
  })
}

// ---------------------------------------------------------------------------
// 企业微信 (webhook)
// ---------------------------------------------------------------------------

async function pushWeChatWork(webhook: string, title: string, message: string): Promise<boolean> {
  const body = {
    msgtype: 'markdown',
    markdown: {
      content: `### ${title}\n${message}\n>[IHUI Platform 告警]`,
    },
  }

  return postWithRetry(webhook, body, (_status, text) => {
    const j = parseJsonSafe<Record<string, unknown>>(text)
    return j?.errcode === 0
  })
}

// ---------------------------------------------------------------------------
// 飞书 (webhook)
// ---------------------------------------------------------------------------

async function pushFeishu(webhook: string, title: string, message: string): Promise<boolean> {
  const body = {
    msg_type: 'interactive',
    card: {
      header: { title: { tag: 'plain_text', content: title } },
      elements: [{ tag: 'markdown', content: `${message}\n\n[IHUI Platform 告警]` }],
    },
  }

  return postWithRetry(webhook, body, (_status, text) => {
    const j = parseJsonSafe<Record<string, unknown>>(text)
    // 飞书响应: {"StatusCode": 0, "StatusMessage": "success", ...}
    // 兼容历史: {"code": 0, "msg": "ok"}
    return j?.StatusCode === 0 || j?.code === 0
  })
}

// ---------------------------------------------------------------------------
// 飞书自建应用私信（tenant_access_token）
// ---------------------------------------------------------------------------

const FEISHU_TOKEN_URL = 'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal'
const FEISHU_MSG_URL = 'https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=email'

/**
 * tenant_access_token 有效期 2 小时，换票接口有频率限制；进程内缓存，提前 1 分钟过期。
 * 缓存键带上 appId，避免多应用共用进程时串票。
 */
let feishuTokenCache: { appId: string; token: string; expiresAt: number } | null = null

async function getFeishuTenantToken(appId: string, appSecret: string): Promise<string | null> {
  if (feishuTokenCache && feishuTokenCache.appId === appId && feishuTokenCache.expiresAt - 60_000 > Date.now()) {
    return feishuTokenCache.token
  }
  try {
    const resp = await fetch(FEISHU_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    })
    const j = parseJsonSafe<{ code?: number; msg?: string; tenant_access_token?: string; expire?: number }>(
      await resp.text(),
    )
    if (!j || j.code !== 0 || !j.tenant_access_token) {
      logger.warn({ code: j?.code, msg: j?.msg }, '[alert] 飞书应用换票失败')
      return null
    }
    feishuTokenCache = {
      appId,
      token: j.tenant_access_token,
      expiresAt: Date.now() + (j.expire ?? 7200) * 1000,
    }
    return j.tenant_access_token
  } catch (e) {
    logger.warn({ err: errorMessage(e) }, '[alert] 飞书应用换票异常')
    return null
  }
}

/**
 * 2026-12-29 立：生产 .env 只有 FEISHU_APP_ID/SECRET，没有 webhook、没有 SMTP，
 * 于是掉线告警在服务端"跑了但发不出去"。这条通行证让服务器绕开 webhook，
 * 直接用应用凭据给老板发私信——本机关机也能收到。
 */
async function pushFeishuApp(
  cfg: AlertConfig['feishuApp'],
  title: string,
  message: string,
): Promise<boolean> {
  if (!cfg.ready) return false
  const token = await getFeishuTenantToken(cfg.appId, cfg.appSecret)
  if (!token) return false
  const body = {
    receive_id: cfg.to,
    msg_type: 'text',
    content: JSON.stringify({ text: `${title}\n${message}\n\n[IHUI Platform 告警]` }),
  }
  return postWithRetry(
    FEISHU_MSG_URL,
    body,
    (_status, text) => parseJsonSafe<{ code?: number }>(text)?.code === 0,
    { Authorization: `Bearer ${token}` },
  )
}

// ---------------------------------------------------------------------------
// Slack (incoming webhook)
// ---------------------------------------------------------------------------

async function pushSlack(
  webhook: string,
  title: string,
  message: string,
  severity: string,
): Promise<boolean> {
  const emojiMap: Record<string, string> = {
    critical: ':rotating_light:',
    warning: ':warning:',
    info: ':information_source:',
  }
  const emoji = emojiMap[severity] ?? ':bell:'
  const body = {
    text: `${emoji} *${title}*\n${message}`,
    blocks: [
      {
        type: 'section',
        text: { type: 'mrkdwn', text: `${emoji} *${title}*\n${message}` },
      },
    ],
  }

  return postWithRetry(webhook, body, (_status, text) => {
    // Slack 成功响应: 纯文本 "ok"; 兼容自定义端点 {"ok": true}
    const lower = text.trim().toLowerCase()
    if (lower === 'ok') return true
    const j = parseJsonSafe<Record<string, unknown>>(text)
    return j?.ok === true || j?.success === true
  })
}

// ---------------------------------------------------------------------------
// Microsoft Teams (incoming webhook)
// ---------------------------------------------------------------------------

async function pushTeams(
  webhook: string,
  title: string,
  message: string,
  severity: string,
): Promise<boolean> {
  const colorMap: Record<string, string> = {
    critical: 'FF0000',
    warning: 'FFA500',
    info: '0078D7',
  }
  const body = {
    '@type': 'MessageCard',
    '@context': 'https://schema.org/extensions',
    themeColor: colorMap[severity] ?? 'FFA500',
    summary: title,
    title,
    text: message,
  }

  return postWithRetry(webhook, body, (_status, text) => {
    // Teams 成功响应: 纯文本 "1"; 兼容 {"ok": true}
    const lower = text.trim().toLowerCase()
    if (lower === '1' || lower === 'ok') return true
    const j = parseJsonSafe<Record<string, unknown>>(text)
    return j?.ok === true || j?.success === true
  })
}

// ---------------------------------------------------------------------------
// 自定义 Webhook (支持 auth header)
// ---------------------------------------------------------------------------

async function pushGenericWebhook(
  url: string,
  title: string,
  message: string,
  severity: string,
  source: string,
  authHeader: string,
): Promise<boolean> {
  const body = { title, message, severity, source, status: 'ok' }
  const headers: Record<string, string> = {}
  if (authHeader) {
    headers.Authorization = authHeader
  }

  return postWithRetry(
    url,
    body,
    (_status, text) => {
      // 2xx 即视为成功; 但排除响应体中明确的 error/fail
      const j = parseJsonSafe<Record<string, unknown>>(text)
      if (j?.ok === false || j?.success === false) return false
      const lower = text.trim().toLowerCase()
      if (lower.includes('error') || lower.includes('fail')) return false
      return true
    },
    headers,
  )
}

// ---------------------------------------------------------------------------
// PagerDuty Events API v2 (trigger / acknowledge / resolve)
// ---------------------------------------------------------------------------

function mapPagerDutySeverity(severity: string): string {
  const map: Record<string, string> = {
    critical: 'critical',
    warning: 'warning',
    info: 'info',
  }
  return map[severity] ?? 'warning'
}

function makeDedupKey(source: string, title: string): string {
  const parts = [source, title].filter(Boolean)
  return parts.join('/') || 'ihui/unknown'
}

interface PagerDutyEventParams {
  routingKey: string
  title: string
  message: string
  severity: string
  source: string
  dedupKey?: string
  customDetails?: Record<string, unknown>
  eventAction?: PagerDutyEventAction
  apiUrl?: string
}

/**
 * 推送 PagerDuty Events API v2 事件。
 * 支持 trigger / acknowledge / resolve 三种 event_action。
 */
async function pushPagerDutyEvent(params: PagerDutyEventParams): Promise<boolean> {
  const {
    routingKey,
    title,
    message,
    severity,
    source,
    dedupKey,
    customDetails,
    eventAction = 'trigger',
    apiUrl,
  } = params

  if (!routingKey) {
    logger.warn('PagerDuty routing_key 未配置, 跳过推送')
    return false
  }

  const url = apiUrl ?? PAGERDUTY_API_URL_DEFAULT
  const details: Record<string, unknown> = { ...customDetails, message }
  const body = {
    routing_key: routingKey,
    event_action: eventAction,
    dedup_key: dedupKey ?? makeDedupKey(source, title),
    payload: {
      summary: title,
      source,
      severity: mapPagerDutySeverity(severity),
      timestamp: new Date().toISOString(),
      custom_details: details,
    },
  }

  return postWithRetry(url, body, (_status, text) => {
    const j = parseJsonSafe<Record<string, unknown>>(text)
    // PagerDuty v2 成功: {"status": "success", ...}; 兼容 mock: {"ok": true}
    return j?.status === 'success' || j?.ok === true || j?.received === true
  })
}

// ---------------------------------------------------------------------------
// 邮件 (SMTP via nodemailer)
// ---------------------------------------------------------------------------

async function pushEmail(
  cfg: AlertConfig['email'],
  title: string,
  message: string,
  severity: string,
  source: string,
): Promise<boolean> {
  if (cfg.to.length === 0) {
    return false
  }

  /**
   * From 必须是品牌身份,不能是登录账号 —— 2026-11-10 定案。
   *
   * SMTP 可用时仍按品牌规则解析发件人；SMTP 未配置或投递失败时，
   * 回落到统一发信服务 sendEmail（生产走 Resend），避免 SMTP_ENABLED=false
   * 时告警邮件整条链路静默失败。
   */
  const from = cfg.host && cfg.user ? resolveBrandSmtpFrom(cfg.from, cfg.user) : ''
  const smtpReady = Boolean(cfg.host && cfg.user && from)

  // severity 白名单外按 warning 处理
  const known = severity === 'info' || severity === 'critical' ? severity : 'warning'

  /**
   * 收件人按语言分组各发一封 —— 2026-11-10 机主定案「国外用户发英文」。
   *
   * 一封邮件只有一种语言:混合收件人时若只渲染一次,总有一边收到看不懂的正文。
   * 分组判据与告警派发器同源(email-templates 的 `groupRecipientsByLocale`),
   * 时间格式也跟着语言走 —— 英文正文里塞 `2026/11/10 10:55:30` 的中式日期同样是语言外溢。
   */
  const groups = groupRecipientsByLocale(cfg.to)
  if (groups.length === 0) {
    return false
  }

  /**
   * 内嵌品牌图(CID)必须在这里挂上 —— 2026-10-15「邮件 Logo 永远加载不出来」的第二处缺口:
   * 模板层已统一改成 `src="cid:..."`(外链会被 QQ/Gmail/Outlook 的默认远程图片拦截挡掉),
   * 而本文件自建 nodemailer transport,此前只改了 email-service / notify-deploy-failure 两个
   * 出口,漏了这一支 ⇒ 告警邮件里出现"引用了 cid 却没有附件"的死图。
   * finalizeEmailHtml 只在 HTML 真引用了某个 cid 时才挂对应附件,并在资产缺席时把它改写回
   * 公网外链 —— 失效方向是"退回修复前的行为",绝不留死 cid,也绝不因缺图阻断告警到人。
   */
  // `family` 是 nodemailer 透给 net.connect 的运行时旋钮,@types/nodemailer 未登记它。
  // 经具名变量 spread 进去(与 notify-deploy-failure 的 makeSmtpTransport 同口径),
  // 而不是把整包选项 as any —— 后者会让真正的字段拼写错误也一起失去检查。
  const runtimeOnly: { family: 4 } = { family: 4 }

  const transporter = smtpReady
    ? nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.port === 465,
        auth: cfg.password ? { user: cfg.user, pass: cfg.password } : undefined,
        // IPv4 强制:2026-10-01 实测本机解析到 AAAA 记录而 IPv6 出网不通,
        // nodemailer 会以 ENETUNREACH 静默失败(重试也只重踩同一个地址)。
        // 派发器的 makeSmtpTransport 早已钉住这一条,本文件与中继通知器此前都没有。
        ...runtimeOnly,
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
      })
    : null

  let anyOk = false
  const failures: string[] = []

  try {
    for (const group of groups) {
      const time = new Date().toLocaleString(group.locale === 'zh' ? 'zh-CN' : 'en-US', {
        timeZone: 'Asia/Shanghai',
        hour12: false,
      })
      const rendered = renderSystemAlertEmail({
        severity: known,
        source,
        time,
        title,
        message,
        locale: group.locale,
      })
      const prepared = finalizeEmailHtml(rendered.html)
      if (prepared.downgraded.length > 0) {
        logger.warn(
          { downgraded: prepared.downgraded, locale: group.locale },
          'inline email asset missing, downgraded to remote url',
        )
      }

      let ok = false
      if (transporter) {
        let lastErr = ''
        for (let attempt = 0; attempt <= PUSH_RETRY; attempt++) {
          try {
            await transporter.sendMail({
              from,
              to: group.to.join(','),
              subject: rendered.subject,
              html: prepared.html,
              text: rendered.text,
              attachments: prepared.attachments.map((a) => ({
                cid: a.cid,
                filename: a.filename,
                contentType: a.contentType,
                content: a.content,
              })),
            })
            ok = true
            break
          } catch (e) {
            lastErr = errorMessage(e)
          }
          if (attempt < PUSH_RETRY) {
            await sleep(300 * (attempt + 1))
          }
        }
        if (!ok) failures.push(`[${group.locale}] SMTP ${lastErr}`)
      }

      if (!ok) {
        for (const recipient of group.to) {
          const result = await sendEmail({
            to: recipient,
            subject: rendered.subject,
            html: prepared.html,
            text: rendered.text,
            scene: 'alert',
          })
          if (result.sent) ok = true
          else failures.push(`[${group.locale}] ${result.provider} ${result.error ?? 'not sent'}`)
        }
      }
      if (ok) anyOk = true
    }
  } finally {
    transporter?.close()
  }

  // 任一组送达即视为「告警已到人」;失败组逐条留痕,便于定位是哪个语言面没出去。
  if (!anyOk) {
    logger.warn({ err: failures.join(' / ') }, 'email push failed')
  } else if (failures.length > 0) {
    logger.warn({ failed: failures.join(' / ') }, 'email push partially failed')
  }
  return anyOk
}

// ---------------------------------------------------------------------------
// 统一入口
// ---------------------------------------------------------------------------

/**
 * 推送告警到所有已配置的渠道 (并行)。
 * 任一渠道失败不影响其他渠道; 返回 void。
 *
 * 如需获取每个渠道的成功状态, 使用 pushAlertWithResult。
 */
export async function pushAlert(notification: AlertNotification): Promise<void> {
  await pushAlertWithResult(notification)
}

/**
 * 推送告警到所有已配置的渠道 (并行), 返回每个渠道的成功状态。
 */
export async function pushAlertWithResult(
  notification: AlertNotification,
): Promise<AlertPushResult> {
  const cfg = loadConfig()
  const { severity, source, metadata } = notification
  /**
   * 闸门放在**这个共同出口**而不是各生产者头上:此前只有 scheduler-worker 的两个调用点
   * 自己调了归一化,而 `relay-alert-rules-service`(邮件正文里插管理员手填的 `rule.name`)
   * 与 `notification-worker`(插队列/`notifications` 表的自由文本)绕过它把原文直接寄出。
   * 尺子是幂等的(已净文本二次处理逐字不变),所以生产者自己先调过也不会被改坏。
   * 标题按单行处理;正文保住换行(版式层 `multiLineHtml` 靠它分段),只做逐行脱敏 + 整条封顶。
   */
  const title = flattenUntrustedText(notification.title)
  const message = sanitizeAlertMessage(notification.message)

  if (LOG_ONLY_ALERT_TITLE_RE.test(title)) {
    logger.info({ title, source, severity }, '[alert] 标题命中只记账规则，跳过全部到人渠道')
    return {
      dingtalk: false,
      wechat: false,
      feishu: false,
      email: false,
      pagerduty: false,
      slack: false,
      teams: false,
      generic: false,
    }
  }

  const tasks: Array<[ChannelKey, Promise<boolean>]> = []

  if (cfg.dingtalk.webhook) {
    tasks.push([
      'dingtalk',
      pushDingTalk(cfg.dingtalk.webhook, title, message, cfg.dingtalk.secret),
    ])
  }
  if (cfg.wechatWork.webhook) {
    tasks.push(['wechat', pushWeChatWork(cfg.wechatWork.webhook, title, message)])
  }
  // 飞书两个形态（群机器人 webhook / 应用私信）共用一个结果位：任一送达即视为飞书渠道成功。
  if (cfg.feishu.webhook || cfg.feishuApp.ready) {
    tasks.push([
      'feishu',
      (async () => {
        const settled = await Promise.allSettled([
          cfg.feishu.webhook ? pushFeishu(cfg.feishu.webhook, title, message) : Promise.resolve(false),
          cfg.feishuApp.ready ? pushFeishuApp(cfg.feishuApp, title, message) : Promise.resolve(false),
        ])
        return settled.some((s) => s.status === 'fulfilled' && s.value === true)
      })(),
    ])
  }
  if (cfg.email.to.length > 0) {
    tasks.push(['email', pushEmail(cfg.email, title, message, severity, source)])
  }
  if (cfg.pagerduty.routingKey) {
    tasks.push([
      'pagerduty',
      pushPagerDutyEvent({
        routingKey: cfg.pagerduty.routingKey,
        apiUrl: cfg.pagerduty.apiUrl,
        title,
        message,
        severity,
        source,
        customDetails: metadata,
      }),
    ])
  }
  if (cfg.slack.webhook) {
    tasks.push(['slack', pushSlack(cfg.slack.webhook, title, message, severity)])
  }
  if (cfg.teams.webhook) {
    tasks.push(['teams', pushTeams(cfg.teams.webhook, title, message, severity)])
  }
  if (cfg.generic.url) {
    tasks.push([
      'generic',
      pushGenericWebhook(cfg.generic.url, title, message, severity, source, cfg.generic.authHeader),
    ])
  }

  const result: AlertPushResult = {
    dingtalk: false,
    wechat: false,
    feishu: false,
    email: false,
    pagerduty: false,
    slack: false,
    teams: false,
    generic: false,
  }

  if (tasks.length === 0) {
    logger.warn('no alert channel configured, skip push')
    return result
  }

  // 并行推送所有渠道, 任一失败不阻塞其他渠道
  const settled = await Promise.allSettled(tasks.map(([, p]) => p))

  for (let i = 0; i < tasks.length; i++) {
    const [channel] = tasks[i]!
    const s = settled[i]!
    if (s.status === 'fulfilled' && s.value === true) {
      result[channel] = true
    }
  }

  const succeeded = Object.values(result).filter(Boolean).length
  logger.info({ succeeded, total: tasks.length, severity }, 'alert push completed')

  return result
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠