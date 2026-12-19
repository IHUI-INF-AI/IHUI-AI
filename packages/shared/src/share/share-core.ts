// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全项目分享能力的唯一数据契约与纯逻辑(2026-12-20 立)。
 *
 * 目标:各端页面只负责给"分享什么内容",不再各自决定渠道顺序、文案拼接方式。
 * - RN 端:`apps/mobile-rn/src/share/share-service.ts` 消费本文件,统一弹 ShareSheet
 * - Web 端:`apps/web/src/lib/share.ts` 消费本文件,统一走系统分享 / 复制兜底
 * - 共享屏:只消费 `ShareButton` 组件 + 外部注入的 `onShare`,不直接碰平台 API
 *
 * 任何纯逻辑(去空白、拼正文、判断渠道)只能写在这里,禁止端内复制第二份。
 */

/** 分享渠道:统一面板里的四个动作 */
export type ShareChannel = 'wechat-session' | 'wechat-timeline' | 'copy' | 'system'

/**
 * 分享结果:
 * - shared    用户选目标并发出(系统分享/微信成功)
 * - copied    已复制链接或文本(含微信失败后的降级复制)
 * - dismissed 用户取消,不是错误
 * - failed    面板没起来 / 写入失败,需要提示
 */
export type ShareOutcome = 'shared' | 'copied' | 'dismissed' | 'failed'

/**
 * 一次分享的载荷。所有分享入口统一传这一种结构:
 * - title      标题(系统分享 chooser 标题 / 微信卡片标题)
 * - text       正文/摘要(系统分享正文、复制文本、微信描述)
 * - url        分享落地页(http/https 链接;决定能否走微信网页分享)
 * - fileUri    本地文件地址(仅系统分享可用)
 * - imageUrl   图片/封面地址(微信封面或系统分享链接)
 */
export interface SharePayload {
  title?: string
  text?: string
  url?: string
  fileUri?: string
  imageUrl?: string
}

export interface ShareOptions {
  /** 指定渠道直达(例如名片页单独的"朋友圈"按钮);缺省弹统一分享面板 */
  channel?: ShareChannel
  /** 分享完成后回调(用于"仅真实分享才计奖励"等业务语义) */
  onOutcome?: (outcome: ShareOutcome) => void
}

const HTTP_URL_RE = /^https?:\/\//i

/**
 * 站点对外链接的规范基址(单一真相源)。
 * 裸域 aizhs.top 会 308 跳到 www.aizhs.top,因此全端分享落地链接、Web canonical 统一用 www。
 */
export const SITE_ORIGIN = 'https://www.aizhs.top'

/** 拼站内分享落地页绝对地址(自动补前导斜杠;已是绝对地址原样返回) */
export function buildSiteShareUrl(path: string): string {
  const trimmed = path.trim()
  if (!trimmed) return SITE_ORIGIN
  if (HTTP_URL_RE.test(trimmed)) return trimmed
  return `${SITE_ORIGIN}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`
}

/** 是否是可分享的 http/https 网页链接(微信网页分享的前置条件) */
export function isHttpShareUrl(value: string | null | undefined): boolean {
  return typeof value === 'string' && HTTP_URL_RE.test(value.trim())
}

/** 归一化载荷:去首尾空白、去空字段;不知道的字段不落进结果 */
export function normalizeSharePayload(input: SharePayload): SharePayload {
  const clean = (v: string | undefined): string | undefined => {
    const trimmed = typeof v === 'string' ? v.trim() : ''
    return trimmed ? trimmed : undefined
  }
  const out: SharePayload = {}
  const title = clean(input.title)
  const text = clean(input.text)
  const url = clean(input.url)
  const fileUri = clean(input.fileUri)
  const imageUrl = clean(input.imageUrl)
  if (title) out.title = title
  if (text) out.text = text
  if (url) out.url = url
  if (fileUri) out.fileUri = fileUri
  if (imageUrl) out.imageUrl = imageUrl
  return out
}

/** 是否有任何可分享内容(空载荷直接判失败,不弹空面板) */
export function shareHasContent(payload: SharePayload): boolean {
  return Boolean(payload.url || payload.text || payload.fileUri || payload.imageUrl)
}

/** 是否可走微信网页分享(需要 http/https 落地页) */
export function canShareToWechat(payload: SharePayload): boolean {
  return isHttpShareUrl(payload.url)
}

/**
 * 拼"系统分享/复制"用的正文:
 * 文本和链接都有时拼成「正文\n链接」;链接已在正文里则不重复拼。
 * 没有任何 text/url 时依次回落 fileUri / imageUrl,保证 Android 只认 message 的系统分享也有内容。
 */
export function buildShareText(payload: SharePayload): string {
  const text = payload.text?.trim() ?? ''
  const url = payload.url?.trim() ?? ''
  if (text && url) {
    return text.includes(url) ? text : `${text}\n${url}`
  }
  if (text) return text
  if (url) return url
  return payload.fileUri?.trim() || payload.imageUrl?.trim() || ''
}

/** 分享面板里"复制"这一项到底复制什么:有链接优先复制链接,否则复制文本 */
export function buildCopyValue(payload: SharePayload): string {
  return payload.url?.trim() || payload.text?.trim() || ''
}

/** 复制动作的文案键语义:有链接叫"复制链接",纯文本叫"复制文本" */
export function copyActionKind(payload: SharePayload): 'link' | 'text' | 'none' {
  if (payload.url?.trim()) return 'link'
  if (payload.text?.trim()) return 'text'
  return 'none'
}

/**
 * 统一面板的渠道顺序(唯一真相源):
 * 1. 微信好友 / 朋友圈(仅当有 http(s) 链接且微信可用)
 * 2. 复制链接 / 复制文本(有可复制内容)
 * 3. 系统分享(有任意内容)
 */
export function resolveShareChannels(
  payload: SharePayload,
  opts: { wechatAvailable: boolean },
): ShareChannel[] {
  const channels: ShareChannel[] = []
  if (opts.wechatAvailable && canShareToWechat(payload)) {
    channels.push('wechat-session', 'wechat-timeline')
  }
  if (copyActionKind(payload) !== 'none') channels.push('copy')
  if (shareHasContent(payload)) channels.push('system')
  return channels
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
