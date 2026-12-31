// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * iLink（腾讯官方 ClawBot）适配器。
 *
 * 协议参考（MIT，gfydfhcf/wechat-ilink-muse-bridge）：
 *  - GET  ilink/bot/get_bot_qrcode?bot_type=3          取登录二维码
 *  - GET  ilink/bot/get_qrcode_status?qrcode=...       轮询扫码状态
 *  - POST ilink/bot/getupdates                         长轮询收消息（hold ~35s）
 *  - POST ilink/bot/sendmessage                        发文本/媒体
 *  - POST ilink/bot/getconfig / sendtyping             "正在输入"
 *  - POST ilink/bot/getuploadurl + CDN /c2c/upload      媒体加密上传
 *
 * 本实现是独立 TypeScript 版本，只复用协议事实，不复制对方源码；
 * 保留 upstream 的能力说明与出处，遵守 MIT。
 */

import { createCipheriv, createHash, randomBytes, randomUUID } from 'node:crypto'
import QRCode from 'qrcode'
import type {
  WechatAccountStatus,
  WechatActionResult,
  WechatBackend,
  WechatMessageKind,
  WechatQrCodeView,
  WechatSendResult,
} from '@ihui/types'
import type {
  WechatAdapter,
  WechatAdapterContext,
  WechatInboundEvent,
  WechatMediaInput,
  WechatSendOptions,
} from './types.js'
import { localRejected, transportError } from './types.js'

const DEFAULT_BASE_URL = 'https://ilinkai.weixin.qq.com'
const CDN_BASE_URL = 'https://novac2c.cdn.weixin.qq.com/c2c'
const CHANNEL_VERSION = '2.4.10'
const MAX_MEDIA_BYTES = 100 * 1024 * 1024
const LOGIN_TIMEOUT_MS = 5 * 60 * 1000
const QR_REFRESH_LIMIT = 3
// getupdates 是长轮询（服务端约 hold 35–60s）。40s 会把"正常挂起"误判成超时，
// 实测表现为账号在线但 error_message 恒为 The operation was aborted due to timeout。
const POLL_TIMEOUT_MS = 65_000
const TYPING_TICKET_TTL_MS = 9 * 60 * 1000

/**
 * iLink 一轮互动（两条入站消息之间）最多约 10 条主动消息：2026-12-29 实测 18:47 入站后
 * 连续成功 10 条，第 11 条（04:04:54）起平台回 prepare failed。此前这一个「额度用满」
 * 会被当成「上下文过期」写死 pushHealth.ready=false ⇒ 触发「总管推送通道中断」告警邮件，
 * 并一直等到用户手工发一句话才恢复。
 * 本地自留 2 条余量：发满 8 条就不再打平台接口，让这条通知走留底（下次互动后合并补发），
 * 主动推送健康度保持可用，通道告警只留给真正的通道故障。
 */
export const ILINK_PROACTIVE_ROUND_BUDGET = 8
export const ILINK_ROUND_BUDGET_REASON =
  '本轮互动主动消息额度已用满（自留 2 条余量），这条通知已留底，下次您在微信里发消息后自动合并补发'

/** 长轮询超时是正常边界，不应写账号错误态；单独导出便于钉住判定。 */
export function isIlinkPollTimeoutError(message: string): boolean {
  return /aborted|timeout/i.test(message)
}

type JsonRecord = Record<string, unknown>
type ContactEntry = {
  contextToken?: string
  typingTicket?: string
  typingTicketAt?: number
  updatedAt?: number
}

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : null
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** iLink 的 message_id 是雪花数字，JSON 解析后为 number；统一转成字符串。 */
function asIdString(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

/** 先把超长数字 id 包成字符串，避免 JSON.parse 丢失雪花 id 的低位。 */
function parseIlinkJson(text: string): unknown {
  return JSON.parse(text.replace(/("(?:message_id|msg_id)"\s*:\s*)(-?\d{15,})/g, '$1"$2"'))
}

/** iLink 返回的是扫码落地页 URL，不是图片；这里转成可直接 <img> 渲染的二维码。 */
async function qrImageContent(value: string): Promise<string> {
  if (value.startsWith('data:image/')) return value
  if (/^[A-Za-z0-9+/=]{200,}$/.test(value)) return `data:image/png;base64,${value}`
  return QRCode.toDataURL(value, { width: 480, margin: 2 })
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export class IlinkAdapter implements WechatAdapter {
  readonly backend: WechatBackend = 'ilink'

  private ctx: WechatAdapterContext | null = null
  private status: WechatAccountStatus = 'disconnected'
  private token: string | null = null
  private running = false
  private polling = false
  private lastPollTouchAt = 0
  private qr: WechatQrCodeView | null = null
  private cursor = ''
  private contacts: Record<string, ContactEntry> = {}
  private pushHealth: JsonRecord = {}
  /** 本轮互动（自最近一条带 context_token 的入站起）已成功发出的主动消息条数。 */
  private roundSent = 0
  private baseUrl = DEFAULT_BASE_URL

  async connect(ctx: WechatAdapterContext): Promise<void> {
    this.ctx = ctx
    this.contacts = this.readContacts()
    this.pushHealth = asRecord(ctx.account.metadata.pushHealth) ?? {}
    this.roundSent = Math.max(0, asNumber(ctx.account.metadata.pushRoundSent) ?? 0)
    this.baseUrl =
      asString(ctx.account.credentials.baseUrl) ??
      asString(ctx.account.metadata.baseUrl) ??
      DEFAULT_BASE_URL
    this.token = asString(ctx.account.credentials.token)
    this.cursor = ctx.account.cursor ?? ''

    if (this.token) {
      this.setStatus('online')
      await ctx.onStatus('online')
      this.startPollLoop()
      return
    }

    // 登录轮询依赖 running；token 路径由 startPollLoop 置位，扫码路径必须在这里置位。
    this.running = true
    this.setStatus('connecting')
    await ctx.onStatus('connecting')
    await this.beginLogin()
  }

  async disconnect(): Promise<void> {
    this.running = false
    this.polling = false
    this.qr = null
    this.setStatus('disconnected')
    if (this.ctx) await this.ctx.onStatus('disconnected')
  }

  getStatus(): WechatAccountStatus {
    return this.status
  }

  getQrCode(): WechatQrCodeView | null {
    return this.qr
  }

  private nextPushHealth(ready: boolean, reason: string | null): JsonRecord {
    const now = new Date().toISOString()
    return {
      ...this.pushHealth,
      ready,
      reason,
      updatedAt: now,
      ...(ready ? { lastSuccessAt: now } : { lastFailureAt: now }),
    }
  }

  /** 记录主动推送可用性：收信在线 ≠ 能主动发消息（iLink 要求最近入站换来的上下文令牌）。 */
  private async persistPushHealth(ready: boolean, reason: string | null): Promise<void> {
    const prev = this.pushHealth
    const sameState = prev.ready === ready && (prev.reason ?? null) === reason
    if (sameState && ready) return
    const next = this.nextPushHealth(ready, reason)
    this.pushHealth = next
    if (!this.ctx) return
    this.ctx.account.metadata = { ...this.ctx.account.metadata, pushHealth: next }
    try {
      await this.ctx.onMetadata({ pushHealth: next })
    } catch {
      // 健康度写库失败不阻断真实收发；下一次状态变化会再次尝试落库。
    }
  }

  /** 本轮额度是否已到自留上限：到线后本地拦下，绝不再打平台接口去撞 prepare failed。 */
  private roundBudgetExhausted(): boolean {
    return this.roundSent >= ILINK_PROACTIVE_ROUND_BUDGET
  }

  /** 一次主动发送成功：计数 +1 并落库（重启后仍记得本轮已发几条）。 */
  private noteRoundSend(): void {
    this.roundSent += 1
    void this.ctx?.onMetadata({ pushRoundSent: this.roundSent }).catch(() => undefined)
  }

  private roundBudgetRejected(): WechatSendResult {
    return {
      ok: false,
      status: 'business-rejected',
      platformMessageId: null,
      reason: ILINK_ROUND_BUDGET_REASON,
      attempts: 0,
      rejectedBy: 'ilink-round-budget',
    }
  }

  async sendText(
    target: string,
    text: string,
    options?: WechatSendOptions,
  ): Promise<WechatSendResult> {
    if (!this.token) return localRejected('iLink 尚未登录，请先扫码', 'ilink-not-logged-in')
    const contextToken = options?.contextToken ?? this.contacts[target]?.contextToken ?? null
    if (!contextToken) {
      const reason = '微信主动推送需要你最近在微信里给总管发过消息，当前上下文令牌已失效'
      await this.persistPushHealth(false, reason)
      return localRejected(reason, 'ilink-context-token-missing')
    }
    if (this.roundBudgetExhausted()) return this.roundBudgetRejected()
    const clientId = options?.idempotencyKey ?? `ihui-${randomUUID()}`
    const body: JsonRecord = {
      msg: {
        from_user_id: '',
        to_user_id: target,
        client_id: clientId,
        message_type: 2,
        message_state: 2,
        item_list: [{ type: 1, text_item: { text } }],
        ...(contextToken ? { context_token: contextToken } : {}),
      },
      base_info: { channel_version: CHANNEL_VERSION },
    }

    return this.sendWithRetry(body)
  }

  async sendMedia(
    target: string,
    media: WechatMediaInput,
    options?: WechatSendOptions,
  ): Promise<WechatSendResult> {
    if (!this.token) return localRejected('iLink 尚未登录，请先扫码', 'ilink-not-logged-in')
    if (this.roundBudgetExhausted()) return this.roundBudgetRejected()
    try {
      const raw = await this.downloadMedia(media.url)
      const uploaded = await this.uploadMedia(target, raw, media)
      const contextToken = options?.contextToken ?? this.contacts[target]?.contextToken ?? null
      const clientId = options?.idempotencyKey ?? `ihui-${randomUUID()}`
      const body: JsonRecord = {
        msg: {
          from_user_id: '',
          to_user_id: target,
          client_id: clientId,
          message_type: 2,
          message_state: 2,
          item_list: [uploaded.item],
          ...(contextToken ? { context_token: contextToken } : {}),
        },
        base_info: { channel_version: CHANNEL_VERSION },
      }
      return this.sendWithRetry(body)
    } catch (e) {
      return transportError(e instanceof Error ? e.message : '媒体发送失败')
    }
  }

  async typing(target: string, on: boolean): Promise<void> {
    if (!this.token) return
    try {
      const ticket = await this.getTypingTicket(target)
      if (!ticket) return
      await this.request(
        'POST',
        'ilink/bot/sendtyping',
        {
          ilink_user_id: target,
          typing_ticket: ticket,
          status: on ? 1 : 2,
          base_info: { channel_version: CHANNEL_VERSION },
        },
        this.token,
        20_000,
      )
    } catch {
      // typing 是装饰性功能，失败不影响回复链路
    }
  }

  async performAction(): Promise<WechatActionResult> {
    return {
      ok: false,
      status: 'unsupported',
      data: {},
      reason: 'iLink 官方通道不支持联系人同步、群管理和朋友圈发布，请使用 bridge 后端',
    }
  }

  // ===== 登录 =====

  private async beginLogin(refreshes = 0): Promise<void> {
    const data = await this.request('GET', 'ilink/bot/get_bot_qrcode?bot_type=3')
    const qrcode = asString(data.qrcode)
    if (!qrcode) {
      this.setStatus('error')
      await this.ctx?.onStatus('error', 'iLink 未返回 qrcode')
      return
    }
    const qrContent = asString(data.qrcode_img_content)
    let imageUrl: string | null = null
    if (qrContent) {
      try {
        imageUrl = await qrImageContent(qrContent)
      } catch {
        imageUrl = null
      }
    }
    this.qr = {
      accountId: this.ctx?.account.id ?? '',
      qrcode,
      imageUrl,
      expiresAt: null,
      status: 'awaiting_scan',
    }
    this.setStatus('awaiting_scan')
    await this.ctx?.onStatus('awaiting_scan')
    void this.loginLoop(qrcode, refreshes)
  }

  private async loginLoop(qrcode: string, refreshes: number): Promise<void> {
    const deadline = Date.now() + LOGIN_TIMEOUT_MS
    const current = qrcode
    while (this.running && !this.token && Date.now() < deadline) {
      await sleep(2_000)
      try {
        const data = await this.request(
          'GET',
          `ilink/bot/get_qrcode_status?qrcode=${encodeURIComponent(current)}`,
          undefined,
          null,
          35_000,
        )
        const scanStatus = asString(data.status)
        const botToken = asString(data.bot_token)
        if (scanStatus === 'confirmed' || (scanStatus === 'binded' && botToken)) {
          if (!botToken) {
            this.setStatus('error')
            await this.ctx?.onStatus('error', '扫码已确认但未返回 bot_token')
            return
          }
          this.token = botToken
          await this.ctx?.onCredentials({ token: botToken })
          this.qr = null
          this.setStatus('online')
          await this.ctx?.onStatus('online')
          this.startPollLoop()
          return
        }
        if (scanStatus === 'expired' && refreshes < QR_REFRESH_LIMIT) {
          await this.beginLogin(refreshes + 1)
          return
        }
        if (scanStatus === 'canceled') {
          this.setStatus('disconnected')
          await this.ctx?.onStatus('disconnected', '扫码已取消')
          return
        }
      } catch (e) {
        await this.ctx?.logger.warn(
          { err: e instanceof Error ? e.message : String(e) },
          '[wechat-hub/ilink] 扫码状态轮询失败',
        )
      }
    }
    if (!this.token && this.status === 'awaiting_scan') {
      this.setStatus('expired')
      await this.ctx?.onStatus('expired', '扫码超时，请重新获取二维码')
    }
  }

  // ===== 收消息 =====

  private startPollLoop(): void {
    if (this.polling) return
    this.running = true
    this.polling = true
    // 轮询循环是收信与状态自愈的唯一载体：万一意外异常退出（写库/回调抛错等），
    // 绝不能静默死掉——5 秒后自愈重启；disconnect 置 running=false 后不再复活。
    void this.pollLoop().catch(async (e) => {
      this.polling = false
      await this.ctx?.logger.error(
        { err: e instanceof Error ? e.message : String(e) },
        '[wechat-hub/ilink] 长轮询循环意外退出，5 秒后自动重启',
      )
      await sleep(5_000)
      if (this.running && this.token) this.startPollLoop()
    })
  }

  private async pollLoop(): Promise<void> {
    let failures = 0
    while (this.running && this.token) {
      try {
        const data = await this.request(
          'POST',
          'ilink/bot/getupdates',
          {
            get_updates_buf: this.cursor,
            base_info: { channel_version: CHANNEL_VERSION },
          },
          this.token,
          POLL_TIMEOUT_MS,
        )
        const code = asNumber(data.code)
        if (code === -14) {
          this.setStatus('expired')
          await this.ctx?.onStatus('expired', 'iLink token 已过期，请重新扫码')
          this.running = false
          break
        }
        failures = 0
        // 长轮询成功就证明通道已经恢复：连续失败被写成 error 后，原先的成功分支不回写状态，
        // 账号会永远停在 error（出站被判 409 离线、推送全停）。这里必须当场恢复 online。
        if (this.status !== 'online') {
          try {
            await this.ctx?.onStatus('online')
            this.setStatus('online')
            await this.ctx?.logger.info(
              { accountId: this.ctx?.account.id },
              '[wechat-hub/ilink] 长轮询已恢复，账号状态回到在线',
            )
          } catch (e) {
            await this.ctx?.logger.warn(
              { err: e instanceof Error ? e.message : String(e) },
              '[wechat-hub/ilink] 在线状态回写失败，下一轮成功轮询会再试',
            )
          }
        }
        if (Date.now() - this.lastPollTouchAt >= 60_000) {
          this.lastPollTouchAt = Date.now()
          try {
            await this.ctx?.onPoll?.()
          } catch {
            // 心跳写库失败不影响收信
          }
        }
        const nextCursor = asString(data.get_updates_buf)
        if (nextCursor && nextCursor !== this.cursor) {
          this.cursor = nextCursor
          await this.ctx?.onCursor(nextCursor)
        }
        const messages = asArray(data.msgs)
        for (const rawMessage of messages) {
          const message = asRecord(rawMessage)
          if (!message) continue
          if (asNumber(message.message_type) !== 1) continue
          const event = this.parseInbound(message)
          if (!event) continue
          try {
            await this.ctx?.onEvent(event)
          } catch (e) {
            await this.ctx?.logger.error(
              { err: e instanceof Error ? e.message : String(e) },
              '[wechat-hub/ilink] 入站消息入库失败',
            )
          }
        }
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        // 长轮询超时是正常边界（服务端挂起到点仍未回），重连即可，不能写入账号错误态。
        if (isIlinkPollTimeoutError(message)) {
          await this.ctx?.logger.warn(
            { err: message },
            '[wechat-hub/ilink] getupdates 长轮询超时，立即重试',
          )
          await sleep(1_000)
          continue
        }
        failures += 1
        this.setStatus(failures >= 3 ? 'error' : 'online')
        try {
          await this.ctx?.onStatus(this.status, message)
        } catch (statusError) {
          // 状态回写失败不能把轮询循环带走：下一轮成功/失败会继续尝试
          await this.ctx?.logger.warn(
            {
              err:
                statusError instanceof Error ? statusError.message : String(statusError),
            },
            '[wechat-hub/ilink] 账号状态回写失败',
          )
        }
        await sleep(Math.min(30_000, 2_000 * failures))
      }
    }
    this.polling = false
  }

  private parseInbound(message: JsonRecord): WechatInboundEvent | null {
    const messageId = asString(message.message_id)
    const fromUserId = asString(message.from_user_id)
    if (!messageId || !fromUserId) return null
    const contextToken = asString(message.context_token)
    const itemList = asArray(message.item_list)
    let kind: WechatMessageKind = 'text'
    const textParts: string[] = []
    const itemTypes: number[] = []
    let mediaUrl: string | null = null

    for (const rawItem of itemList) {
      const item = asRecord(rawItem)
      if (!item) continue
      const type = asNumber(item.type) ?? 0
      itemTypes.push(type)
      if (type === 1) {
        const textItem = asRecord(item.text_item)
        const text = asString(textItem?.text)
        if (text) textParts.push(text)
        kind = 'text'
      } else if (type === 2) {
        kind = 'image'
        mediaUrl = mediaUrl ?? this.extractMediaUrl(item, 'image_item')
      } else if (type === 3) {
        kind = 'voice'
        const voiceItem = asRecord(item.voice_item)
        const transcribed = asString(voiceItem?.text)
        if (transcribed) textParts.push(transcribed)
        mediaUrl = mediaUrl ?? this.extractMediaUrl(item, 'voice_item')
      } else if (type === 4) {
        kind = 'file'
        const fileItem = asRecord(item.file_item)
        const fileName = asString(fileItem?.file_name)
        if (fileName) textParts.push(`[文件] ${fileName}`)
        mediaUrl = mediaUrl ?? this.extractMediaUrl(item, 'file_item')
      } else if (type === 5) {
        kind = 'video'
        mediaUrl = mediaUrl ?? this.extractMediaUrl(item, 'video_item')
      }
    }

    if (contextToken) {
      this.contacts[fromUserId] = {
        ...(this.contacts[fromUserId] ?? {}),
        contextToken,
        updatedAt: Date.now(),
      }
      // 用户发来消息 ⇒ 新一轮互动开始，主动消息额度重新计满。
      this.roundSent = 0
      const patch: JsonRecord = { contacts: this.contacts, pushRoundSent: 0 }
      if (this.pushHealth.ready !== true || this.pushHealth.reason !== null) {
        const next = this.nextPushHealth(true, null)
        this.pushHealth = next
        patch.pushHealth = next
        if (this.ctx) {
          this.ctx.account.metadata = { ...this.ctx.account.metadata, pushHealth: next }
        }
      }
      void this.ctx?.onMetadata(patch).catch(() => undefined)
    }

    const createTime = asNumber(message.create_time)
    return {
      platformMessageId: messageId,
      platformChatId: fromUserId,
      conversationKind: 'private',
      conversationTitle: null,
      senderId: fromUserId,
      senderName: null,
      kind,
      content: textParts.join('\n').trim(),
      mediaUrl,
      sentAt: createTime ? new Date(createTime * 1000) : new Date(),
      raw: {
        messageType: 1,
        messageId,
        fromUserId,
        itemTypes,
        hasContextToken: Boolean(contextToken),
      },
      contextToken,
    }
  }

  private extractMediaUrl(item: JsonRecord, key: string): string | null {
    const sub = asRecord(item[key])
    const media = asRecord(sub?.media)
    return asString(media?.full_url) ?? null
  }

  // ===== 发送 =====

  private async sendWithRetry(body: JsonRecord): Promise<WechatSendResult> {
    let lastError = '发送失败'
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const data = await this.request('POST', 'ilink/bot/sendmessage', body, this.token, 40_000)
        const code = asNumber(data.code)
        const ret = asNumber(data.ret)
        if (code === -14) {
          this.setStatus('expired')
          await this.persistPushHealth(false, 'iLink 登录已过期，请重新扫码')
          await this.ctx?.onStatus('expired', 'iLink token 已过期，请重新扫码')
          return {
            ok: false,
            status: 'business-rejected',
            platformMessageId: null,
            reason: 'token expired',
            attempts: attempt,
            rejectedBy: 'ilink-token-expired',
          }
        }
        if ((ret !== null && ret !== 0) || (code !== null && code !== 0)) {
          const reason = asString(data.errmsg) ?? `ret=${ret ?? 'unknown'} code=${code ?? 'unknown'}`
          const contextExpired = ret === -2 || /prepare failed/i.test(reason)
          await this.persistPushHealth(
            false,
            contextExpired
              ? '微信主动推送额度已用完或上下文已过期：平台限制一轮互动最多约 10 条主动消息。运行「个人微信小助手」会自动续约，无需手工发消息；未安装时请在微信里给总管发任意一句话刷新（未送达通知会自动留底，续约后补发）'
              : `微信平台拒绝发送：${reason}`,
          )
          return {
            ok: false,
            status: 'business-rejected',
            platformMessageId: null,
            reason,
            attempts: attempt,
            rejectedBy: 'ilink-business',
          }
        }
        const messageId = asIdString(data.message_id) ?? asIdString(data.msg_id)
        if (!messageId) {
          return {
            ok: false,
            status: 'no-receipt',
            platformMessageId: null,
            reason: 'iLink 未回执 message_id',
            attempts: attempt,
            rejectedBy: null,
          }
        }
        await this.persistPushHealth(true, null)
        this.noteRoundSend()
        return {
          ok: true,
          status: 'delivered',
          platformMessageId: messageId,
          reason: null,
          attempts: attempt,
          rejectedBy: null,
        }
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e)
        if (attempt === 1) await sleep(5_000)
      }
    }
    return transportError(lastError, 2)
  }

  private async downloadMedia(url: string): Promise<Buffer> {
    const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
    if (!response.ok) throw new Error(`媒体下载失败 HTTP ${response.status}`)
    const length = Number(response.headers.get('content-length') ?? '0')
    if (length > MAX_MEDIA_BYTES) throw new Error('媒体超过 100MB 上限')
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.length > MAX_MEDIA_BYTES) throw new Error('媒体超过 100MB 上限')
    return buffer
  }

  private async uploadMedia(
    target: string,
    raw: Buffer,
    media: WechatMediaInput,
  ): Promise<{ item: JsonRecord }> {
    const key = randomBytes(16)
    const aeskeyHex = key.toString('hex')
    const filekey = randomBytes(16).toString('hex')
    const cipher = createCipheriv('aes-128-ecb', key, null)
    const ciphertext = Buffer.concat([cipher.update(raw), cipher.final()])
    const uploadType = { image: 1, video: 2, file: 3, voice: 4 }[media.kind]
    const itemType = { image: 2, video: 5, file: 4, voice: 3 }[media.kind]
    const md5 = createHash('md5').update(raw).digest('hex')
    const fileName = media.fileName ?? this.fileNameFromUrl(media.url)

    const uploadInfo = await this.request(
      'POST',
      'ilink/bot/getuploadurl',
      {
        filekey,
        media_type: uploadType,
        to_user_id: target,
        rawsize: raw.length,
        rawfilemd5: md5,
        filesize: ciphertext.length,
        aeskey: aeskeyHex,
        no_need_thumb: true,
        base_info: { channel_version: CHANNEL_VERSION },
      },
      this.token,
      20_000,
    )
    const uploadParam = asString(uploadInfo.upload_param)
    const fullUrl = asString(uploadInfo.upload_full_url)
    const url =
      fullUrl ??
      `${CDN_BASE_URL}/upload?encrypted_query_param=${encodeURIComponent(uploadParam ?? '')}&filekey=${filekey}`
    if (!uploadParam && !fullUrl) throw new Error('getuploadurl 未返回上传参数')

    const uploadResponse = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: ciphertext,
      signal: AbortSignal.timeout(120_000),
    })
    if (!uploadResponse.ok) throw new Error(`CDN 上传失败 HTTP ${uploadResponse.status}`)
    const downloadParam = uploadResponse.headers.get('x-encrypted-param')
    if (!downloadParam) throw new Error('CDN 上传未返回 x-encrypted-param')

    const mediaRef = {
      encrypt_query_param: downloadParam,
      aes_key: Buffer.from(aeskeyHex, 'ascii').toString('base64'),
      encrypt_type: 1,
    }
    const items: Record<number, JsonRecord> = {
      2: { type: 2, image_item: { media: mediaRef, mid_size: ciphertext.length } },
      5: { type: 5, video_item: { media: mediaRef, video_size: ciphertext.length } },
      4: {
        type: 4,
        file_item: {
          media: mediaRef,
          file_name: fileName,
          md5,
          len: String(raw.length),
        },
      },
      3: {
        type: 3,
        voice_item: {
          media: mediaRef,
          encode_type: 6,
          bits_per_sample: 16,
          sample_rate: 24_000,
          playtime: 0,
        },
      },
    }
    const item = items[itemType]
    if (!item) throw new Error(`不支持的媒体类型: ${media.kind}`)
    return { item }
  }

  private fileNameFromUrl(url: string): string {
    try {
      const pathname = new URL(url).pathname
      const name = pathname.split('/').filter(Boolean).pop()
      return name && name.length > 0 ? decodeURIComponent(name) : 'file.bin'
    } catch {
      return 'file.bin'
    }
  }

  // ===== typing =====

  private async getTypingTicket(target: string): Promise<string | null> {
    const entry = this.contacts[target]
    const now = Date.now()
    if (entry?.typingTicket && now - (entry.typingTicketAt ?? 0) < TYPING_TICKET_TTL_MS) {
      return entry.typingTicket
    }
    const contextToken = entry?.contextToken
    if (!contextToken || !this.token) return null
    try {
      const data = await this.request(
        'POST',
        'ilink/bot/getconfig',
        {
          ilink_user_id: target,
          context_token: contextToken,
          base_info: { channel_version: CHANNEL_VERSION },
        },
        this.token,
        20_000,
      )
      const ticket = asString(data.typing_ticket)
      if (!ticket) return null
      this.contacts[target] = {
        ...(entry ?? {}),
        typingTicket: ticket,
        typingTicketAt: now,
      }
      void this.ctx?.onMetadata({ contacts: this.contacts })
      return ticket
    } catch {
      return null
    }
  }

  // ===== HTTP =====

  private async request(
    method: 'GET' | 'POST',
    path: string,
    body?: JsonRecord,
    token: string | null = this.token,
    timeoutMs = 40_000,
  ): Promise<JsonRecord> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      AuthorizationType: 'ilink_bot_token',
      'X-WECHAT-UIN': Buffer.from(String(Math.floor(Math.random() * 0xffffffff))).toString(
        'base64',
      ),
    }
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await response.text()
    if (!response.ok) {
      throw new Error(`iLink ${method} ${path} HTTP ${response.status}: ${text.slice(0, 200)}`)
    }
    const parsed: unknown = parseIlinkJson(text)
    const record = asRecord(parsed)
    if (!record) throw new Error(`iLink ${path} 返回非对象 JSON`)
    return record
  }

  private setStatus(status: WechatAccountStatus): void {
    this.status = status
  }

  private readContacts(): Record<string, ContactEntry> {
    const raw = this.ctx?.account.metadata.contacts
    const record = asRecord(raw)
    if (!record) return {}
    const result: Record<string, ContactEntry> = {}
    for (const [key, value] of Object.entries(record)) {
      const entry = asRecord(value)
      if (!entry) continue
      result[key] = {
        contextToken: asString(entry.contextToken) ?? undefined,
        typingTicket: asString(entry.typingTicket) ?? undefined,
        typingTicketAt: asNumber(entry.typingTicketAt) ?? undefined,
        updatedAt: asNumber(entry.updatedAt) ?? undefined,
      }
    }
    return result
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
