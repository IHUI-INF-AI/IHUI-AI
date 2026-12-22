

// ============================================================================
// IM 平台 gateway 契约(P1-1)
// ============================================================================

/** IM 平台类型已扩展至 16 种,定义见文件末尾 P3-5 节(原 8 → 16,覆盖 Hermes Agent 15+ 渠道) */

/** IM 消息方向 */
export type ImMessageDirection = 'inbound' | 'outbound'

/** IM 消息类型 */
export type ImMessageType = 'text' | 'image' | 'file' | 'audio' | 'video' | 'card'

/** IM 入站消息(从 IM 平台到 IHUI-AI) */
export interface ImInboundMessage {
  /** 平台类型 */
  platform: ImPlatform
  /** 平台原始消息 ID */
  platformMessageId: string
  /** 发送者 ID(平台侧) */
  fromUserId: string
  /** 发送者昵称 */
  fromUserName?: string
  /** 会话/群 ID */
  chatId: string
  /** 消息类型 */
  messageType: ImMessageType
  /** 文本内容 */
  text?: string
  /** 媒体 URL(图片/文件/音视频) */
  mediaUrl?: string
  /** 是否群消息 */
  isGroup: boolean
  /** @机器人 标记 */
  mentionedBot: boolean
  /** 平台原始 payload(完整 webhook 数据) */
  rawPayload: unknown
  /** 接收时间(ISO) */
  receivedAt: string
}

/** IM 出站消息(从 IHUI-AI 到 IM 平台) */
export interface ImOutboundMessage {
  /** 平台类型 */
  platform: ImPlatform
  /** 目标会话/群 ID */
  chatId: string
  /** 消息类型 */
  messageType: ImMessageType
  /** 文本内容 */
  text?: string
  /** 媒体 URL */
  mediaUrl?: string
  /** 卡片结构(platform=feishu/wecom 时可用) */
  card?: unknown
  /** 回复的消息 ID(可选) */
  replyToMessageId?: string
}

/** IM gateway 适配器配置 */
export interface ImAdapterConfig {
  /** 平台类型 */
  platform: ImPlatform
  /** 是否启用 */
  enabled: boolean
  /** webhook secret(验签) */
  webhookSecret?: string
  /** bot token */
  botToken?: string
  /** app id(飞书/企业微信) */
  appId?: string
  /** app secret */
  appSecret?: string
  /** 回调 URL(出站消息 API) */
  callbackUrl?: string
}

/** IM gateway 状态 */
export interface ImGatewayStatus {
  platform: ImPlatform
  enabled: boolean
  connected: boolean
  lastMessageAt?: string
  messageCount: number
  error?: string
}

/** 多模态消息内容块(对齐 OpenAI vision 格式) */
export interface MultimodalContentBlock {
  /** 内容类型 */
  type: 'text' | 'image_url' | 'input_image' | 'input_video' | 'input_audio'
  /** 文本内容(type=text 时) */
  text?: string
  /** 图片 URL(type=image_url 时) */
  imageUrl?: { url: string; detail?: 'auto' | 'low' | 'high' }
  /** base64 编码的图片/视频/音频(type=input_* 时) */
  data?: string
  /** 媒体 MIME 类型 */
  mediaType?: string
}

/** Trace 上下文(跨端传递) */
export interface TraceContext {
  /** trace ID */
  traceId: string
  /** span ID */
  spanId: string
  /** 父 span ID(可选) */
  parentSpanId?: string
  /** baggage(跨端携带的键值对) */
  baggage?: Record<string, string>
}

/** 端到端 trace 事件 */
export interface TraceEvent {
  /** 事件名 */
  name: string
  /** 时间戳(ISO) */
  timestamp: string
  /** 端标识(web/api/ai-service/cli/desktop/extension/mobile-rn/miniapp-taro) */
  endpoint: string
  /** span ID */
  spanId: string
  /** 父 span ID */
  parentSpanId?: string
  /** 属性 */
  attributes?: Record<string, string | number | boolean>
  /** 状态(ok/error) */
  status: 'ok' | 'error'
  /** 错误信息(status=error 时) */
  error?: string
}

// ============================================================================
// IM 平台扩展契约(P3-5,2026-07-22 立)
// 对齐 Hermes Agent:15+ 消息渠道(原 8 + 新增 7+ = 15+)
// ============================================================================

/** IM 平台类型(扩展 8 → 16,覆盖 Hermes Agent 15+ 渠道) */
export type ImPlatform =
  | 'feishu' // 飞书(原)
  | 'wecom' // 企业微信(原)
  | 'dingtalk' // 钉钉(原)
  | 'discord' // Discord(原)
  | 'telegram' // Telegram(原)
  | 'slack' // Slack(原)
  | 'wechat' // 微信公众号/小程序(原)
  | 'webhook' // 通用 webhook(原)
  | 'whatsapp' // WhatsApp Business(新增)
  | 'line' // LINE(新增)
  | 'kakaotalk' // KakaoTalk(新增)
  | 'signal' // Signal(新增)
  | 'matrix' // Matrix(新增)
  | 'rocketchat' // Rocket.Chat(新增)
  | 'mattermost' // Mattermost(新增)
  | 'zulip'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠