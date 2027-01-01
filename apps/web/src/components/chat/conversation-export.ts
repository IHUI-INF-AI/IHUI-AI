// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 会话级导出/分享能力(W15):会话无关的纯逻辑 + IO 封装,供侧边栏会话"..."菜单调用。
// - Markdown / JSON 导出:序列化后浏览器 Blob 下载
// - 快照图:Canvas 手绘对话(浅色固定配色,逐字换行兼容 CJK)
// - 分享卡片:Canvas 直接绘制(等待项目字体就绪后输出 PNG,避免 SVG 转图片丢字体)
// - 分享链接:POST /api/chat/conversations/{id}/share → 复制 /chat/share/{token}
// 消息来源按会话 ID 分页拉全量,不依赖前端当前加载的会话。

import { getMessages, exportConversationZip } from '@ihui/api-client'
import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { shareOnWeb } from '@/lib/share'
import { SITE_ORIGIN } from '@/lib/site-origin'
import { downloadBlob, downloadText } from '@/lib/download'
import {
  buildConversationMarkdown,
  buildConversationMessagesJson,
  normalizeExportToolCalls,
  type ConversationExportMessage,
} from '@ihui/shared/chat/conversation-export'
import {
  SHARE_CARD_WIDTH,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_BRAND_COLOR,
} from '@/components/chat/share-card-svg'
import { escapeHtmlLite as escapeHtml } from '@ihui/shared/utils/escape-html'

type ExportRole = 'user' | 'assistant'

/** 导出所需的最小消息结构(ChatMessage / ConversationMessage 均可结构化赋值) */
interface ExportMessage {
  id: string
  role: string
  content: string
  createdAt?: string
  model?: string | null
  reasoning?: string | null
  /** 原始 metadata;toolCalls 由共享序列化层统一收敛 */
  metadata?: unknown
}

export type ExportRoleLabel = Record<ExportRole, string>

const MESSAGES_PAGE_SIZE = 100

function isExportableMessage(m: ExportMessage): boolean {
  return (m.role === 'user' || m.role === 'assistant') && m.content.trim().length > 0
}

/** 按会话 ID 拉取全量消息(时间正序;pageSize 上限 100,循环翻页) */
async function fetchConversationMessages(id: string): Promise<ExportMessage[]> {
  const first = await getMessages(id, { page: 1, pageSize: MESSAGES_PAGE_SIZE })
  if (!first.success) throw new Error(first.error)
  const all: ExportMessage[] = [...first.data.messages]
  const totalPages = Math.ceil(first.data.total / MESSAGES_PAGE_SIZE)
  for (let p = 2; p <= totalPages; p++) {
    const res = await getMessages(id, { page: p, pageSize: MESSAGES_PAGE_SIZE })
    if (!res.success) throw new Error(res.error)
    all.push(...res.data.messages)
  }
  return all
}

/** 文件名前缀:去控制字符 + 非法字符替换 + 截断 40 */
function toFileBase(title: string): string {
  const safe = sanitizeText(title) || 'ai-chat'
  return safe.slice(0, 40).replace(/[\\/:*?"<>| ]+/g, '-')
}

/** 文本安全化:去掉控制字符,超长截断(快照图与导出共用上限口径) */
function sanitizeText(s: string): string {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim()
}

/** 逐字符换行(兼容 CJK 无空格断行;ASCII 长词也按字符切,快照图可接受) */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let current = ''
  for (const ch of text) {
    const candidate = current + ch
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current)
      current = ch
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines
}

/** 把前端消息投影为共享导出结构:metadata.toolCalls 收敛为导出工具调用。 */
function toExportMessages(messages: ExportMessage[]): ConversationExportMessage[] {
  return messages.map((m) => {
    const metadata = (m.metadata ?? null) as { toolCalls?: unknown } | null
    return {
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
      model: m.model ?? null,
      reasoning: m.reasoning ?? null,
      toolCalls: normalizeExportToolCalls(metadata?.toolCalls),
    }
  })
}

/** 序列化为 Markdown:`## 用户 / ## 助手` 分节 + 正文 + 工具调用(共享层单一实现) */
function buildMarkdown(
  title: string,
  messages: ExportMessage[],
  roleLabel: ExportRoleLabel,
): string {
  return buildConversationMarkdown(title, toExportMessages(messages), roleLabel)
}

/** 序列化为 JSON:字段白名单与 Markdown 共用同一份共享实现 */
function buildJson(title: string, messages: ExportMessage[]): string {
  return buildConversationMessagesJson(title, toExportMessages(messages), new Date().toISOString())
}

const EXPORT_FONT_STACK =
  "'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"

/** 导出画布前等待页面把项目字体(HarmonyOS Sans SC)加载完,避免首帧回退成系统字体。 */
async function awaitExportFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return
  try {
    await document.fonts.ready
  } catch {
    // 字体加载失败时继续使用可用回退字体,不阻断导出
  }
}

/** 按 canvas 实测宽度逐字折行,超过 maxLines 时末行截断并追加省略号。 */
function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = []
  let current = ''
  for (const ch of text) {
    const candidate = current + ch
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current)
      current = ch
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1] ?? ''
  while (last && ctx.measureText(`${last}…`).width > maxWidth) {
    last = Array.from(last).slice(0, -1).join('')
  }
  kept[maxLines - 1] = `${last}…`
  return kept
}

/** 快照画布几何参数(浅色固定配色,不读 CSS 变量 — 离屏 canvas 无主题上下文) */
const SNAPSHOT = {
  width: 720,
  padding: 24,
  headerHeight: 64,
  lineHeight: 20,
  roleBadgeWidth: 52,
  maxCanvasHeight: 16000, // canvas 单幅高度上限(浏览器限制 32767,留安全余量)
  fontSize: 13,
  maxTextCharsPerMessage: 4000, // 单消息导出字符上限(防极端长文撑爆画布)
}

/** Canvas 手绘对话快照:标题头部 + 逐消息(角色徽章色条 + 正文)。
 *  内容超出画布高度上限时截断并在底部标注。 */
async function renderSnapshotBlob(
  title: string,
  messages: ExportMessage[],
  roleLabel: ExportRoleLabel,
): Promise<Blob | null> {
  await awaitExportFonts()
  const canvas = document.createElement('canvas')
  canvas.width = SNAPSHOT.width
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.font = `${SNAPSHOT.fontSize}px ${EXPORT_FONT_STACK}`
  const textMaxWidth = SNAPSHOT.width - SNAPSHOT.padding * 2 - SNAPSHOT.roleBadgeWidth
  const titleLines = wrapText(ctx, sanitizeText(title) || 'AI Chat', textMaxWidth)

  // 预计算每消息行数以确定画布高度
  type Block = { role: ExportRole; lines: string[] }
  const blocks: Block[] = []
  let truncated = false
  for (const m of messages) {
    if (!isExportableMessage(m)) continue
    if (blocks.length >= 200) {
      truncated = true
      break
    }
    let text = sanitizeText(m.content)
    if (text.length > SNAPSHOT.maxTextCharsPerMessage) {
      text = `${text.slice(0, SNAPSHOT.maxTextCharsPerMessage)}…`
    }
    const lines = wrapText(ctx, text, textMaxWidth)
    blocks.push({ role: m.role as ExportRole, lines })
  }

  let height = SNAPSHOT.headerHeight + titleLines.length * 28 + 16
  for (const b of blocks) {
    height += 28 + b.lines.length * SNAPSHOT.lineHeight + 12
  }
  if (truncated) height += 28
  height = Math.min(height + SNAPSHOT.padding, SNAPSHOT.maxCanvasHeight)
  canvas.height = height

  // 背景
  ctx.fillStyle = '#fafafa'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // 头部:标题 + 时间戳
  ctx.fillStyle = '#111111'
  ctx.font = `bold 18px ${EXPORT_FONT_STACK}`
  let y = SNAPSHOT.padding
  for (const line of titleLines) {
    ctx.fillText(line, SNAPSHOT.padding, y + 18)
    y += 28
  }
  ctx.font = `12px ${EXPORT_FONT_STACK}`
  ctx.fillStyle = '#8a8a8a'
  ctx.fillText(new Date().toLocaleString() + ' · IHUI AI', SNAPSHOT.padding, y + 14)
  y = SNAPSHOT.headerHeight + titleLines.length * 28 + 16

  // 消息块:角色徽章色条 + 正文
  ctx.font = `${SNAPSHOT.fontSize}px ${EXPORT_FONT_STACK}`
  for (const b of blocks) {
    if (y + 28 > height) break
    const isUser = b.role === 'user'
    // 角色徽章(色块 + 白字)
    ctx.fillStyle = isUser ? '#2563eb' : '#10b981'
    ctx.fillRect(SNAPSHOT.padding, y, SNAPSHOT.roleBadgeWidth, 18)
    ctx.fillStyle = '#ffffff'
    ctx.font = `bold 11px ${EXPORT_FONT_STACK}`
    ctx.fillText(roleLabel[b.role], SNAPSHOT.padding + 6, y + 13)
    ctx.font = `${SNAPSHOT.fontSize}px ${EXPORT_FONT_STACK}`
    y += 28
    ctx.fillStyle = isUser ? '#1e3a8a' : '#1f2937'
    for (const line of b.lines) {
      if (y > height - SNAPSHOT.padding) break
      ctx.fillText(line, SNAPSHOT.padding + SNAPSHOT.roleBadgeWidth, y + 14)
      y += SNAPSHOT.lineHeight
    }
    y += 12
  }
  if (truncated) {
    ctx.fillStyle = '#8a8a8a'
    ctx.font = `12px ${EXPORT_FONT_STACK}`
    ctx.fillText('…', SNAPSHOT.padding, height - SNAPSHOT.padding)
  }

  try {
    const dataUrl = canvas.toDataURL('image/png')
    const bin = atob(dataUrl.split(',')[1] ?? '')
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: 'image/png' })
  } catch {
    return null
  }
}

/** 导出为 Markdown 文件。无可导出消息时返回 false(不触发下载)。 */

/** 导出为 JSON 文件。无可导出消息时返回 false(不触发下载)。 */
export async function downloadConversationJson(id: string, title: string): Promise<boolean> {
  const messages = await fetchConversationMessages(id)
  if (!messages.some(isExportableMessage)) return false
  const safeTitle = sanitizeText(title) || 'ai-chat'
  downloadText(buildJson(safeTitle, messages), `${toFileBase(title)}.json`, 'application/json')
  return true
}

/** 复制整段会话为 Markdown。无可导出消息时返回 false(不触碰剪贴板)。 */
export async function copyConversationMarkdown(
  id: string,
  title: string,
  roleLabel: ExportRoleLabel,
): Promise<boolean> {
  const messages = await fetchConversationMessages(id)
  if (!messages.some(isExportableMessage)) return false
  const safeTitle = sanitizeText(title) || 'ai-chat'
  const ok = await copyTextToClipboard(buildMarkdown(safeTitle, messages, roleLabel))
  if (!ok) throw new Error('copy failed')
  return true
}

/** 导出会话 ZIP(服务端二进制:conversation.md / messages.json / manifest.json)。 */
export async function downloadConversationZip(id: string, title: string): Promise<boolean> {
  const blob = await exportConversationZip(id)
  if (blob.size === 0) return false
  downloadBlob(blob, `${toFileBase(title)}.zip`)
  return true
}

/** 导出对话快照图 PNG。生成失败抛错;无可导出消息返回 false。 */
export async function downloadConversationSnapshot(
  id: string,
  title: string,
  roleLabel: ExportRoleLabel,
): Promise<boolean> {
  const messages = await fetchConversationMessages(id)
  if (!messages.some(isExportableMessage)) return false
  const blob = await renderSnapshotBlob(sanitizeText(title) || 'ai-chat', messages, roleLabel)
  if (!blob) throw new Error('snapshot render failed')
  downloadBlob(blob, `${toFileBase(title)}.png`)
  return true
}

/** 导出分享图片卡 PNG(SVG 模板 → 离屏 canvas)。生成失败抛错;无可导出消息返回 false。 */
export async function downloadConversationShareCard(
  id: string,
  title: string,
  userLabel: string,
): Promise<boolean> {
  const messages = (await fetchConversationMessages(id)).filter(isExportableMessage)
  if (messages.length === 0) return false
  const firstUser = messages.find((m) => m.role === 'user')
  const firstAi = messages.find((m) => m.role === 'assistant')
  await awaitExportFonts()
  const canvas = document.createElement('canvas')
  canvas.width = SHARE_CARD_WIDTH
  canvas.height = SHARE_CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('snapshot render failed')
  const pad = 28
  const contentWidth = SHARE_CARD_WIDTH - pad * 2
  const brand = SHARE_CARD_BRAND_COLOR
  const cardTitle = sanitizeText(title) || 'ai-chat'
  const cardUser = (firstUser?.content ?? '').slice(0, 80)
  const cardAi = (firstAi?.content ?? '').slice(0, 200)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT)
  ctx.fillStyle = brand
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, 8)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#111111'
  ctx.font = `700 26px ${EXPORT_FONT_STACK}`
  fitCanvasText(ctx, cardTitle, contentWidth, 2).forEach((line, i) => {
    ctx.fillText(line, pad, 56 + i * 32)
  })
  ctx.fillStyle = brand
  ctx.font = `700 13px ${EXPORT_FONT_STACK}`
  ctx.fillText(userLabel || 'User', pad, 132)
  ctx.fillStyle = '#1e293b'
  ctx.font = `400 14px ${EXPORT_FONT_STACK}`
  fitCanvasText(ctx, cardUser, contentWidth, 2).forEach((line, i) => {
    ctx.fillText(line, pad, 152 + i * 20)
  })
  ctx.fillStyle = brand
  ctx.font = `700 13px ${EXPORT_FONT_STACK}`
  ctx.fillText('AI', pad, 212)
  ctx.fillStyle = '#334155'
  ctx.font = `400 14px ${EXPORT_FONT_STACK}`
  fitCanvasText(ctx, cardAi, contentWidth, 4).forEach((line, i) => {
    ctx.fillText(line, pad, 232 + i * 20)
  })
  ctx.fillStyle = '#94a3b8'
  ctx.font = `400 12px ${EXPORT_FONT_STACK}`
  ctx.fillText(new Date().toLocaleString(), pad, 336)
  ctx.fillStyle = brand
  ctx.textAlign = 'right'
  ctx.fillText(firstAi?.model ?? 'IHUI AI', SHARE_CARD_WIDTH - pad, 336)
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!png) throw new Error('snapshot render failed')
  downloadBlob(png, `${toFileBase(title)}.png`)
  return true
}

/**
 * 创建会话分享链接并走统一分享:支持系统分享则拉起,否则自动复制链接并 toast。
 * 获取分享令牌失败会抛错(消息文案由调用方兜底)。
 */
export async function shareConversationLink(
  id: string,
  title: string,
  options?: { copiedMessage?: string; failedMessage?: string },
): Promise<void> {
  const r = await fetchApi<{ token: string }>(`/api/chat/conversations/${id}/share`, {
    method: 'POST',
  })
  if (!r.success || !r.data?.token) throw new Error(r.error || options?.failedMessage || 'Share failed')
  const shareUrl = `${SITE_ORIGIN}/chat/share/${r.data.token}`
  await shareOnWeb({ title, url: shareUrl }, options)
}

/** 创建分享链接并写入剪贴板，返回分享 URL。失败抛错（消息已本地化由调用方兜底）。 */

/** D20(G-11):打印通道导出 PDF —— 隐藏 iframe 装载打印版 HTML,调起系统打印(用户选"另存为 PDF") */
export async function printConversationPdf(
  id: string,
  title: string,
  roleLabel: ExportRoleLabel,
): Promise<boolean> {
  const messages = await fetchConversationMessages(id)
  const printable = messages.filter(isExportableMessage)
  if (printable.length === 0) return false
  const body = printable
    .map(
      (m) =>
        `<section class="msg"><h2>${escapeHtml(
          roleLabel[m.role as ExportRole] ?? m.role,
        )}</h2><pre>${escapeHtml(m.content.trimEnd())}</pre></section>`,
    )
    .join('\n')
  const fontOrigin = window.location.origin
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
    title,
  )}</title><style>@font-face{font-family:'HarmonyOS Sans SC UI';src:url('${fontOrigin}/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC UI';src:url('${fontOrigin}/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2');font-weight:500;font-style:normal;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC UI';src:url('${fontOrigin}/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2');font-weight:600 700;font-style:normal;font-display:swap}body{font-family:${EXPORT_FONT_STACK};margin:32px;color:#111}h1{font-size:20px}.msg{margin:0 0 24px}.msg h2{font-size:12px;color:#666;margin:0 0 6px}pre{white-space:pre-wrap;word-break:break-word;font-family:inherit;margin:0;font-size:13px;line-height:1.6}@media print{body{margin:12mm}}</style></head><body><h1>${escapeHtml(
    title,
  )}</h1>${body}</body></html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)
  const win = iframe.contentWindow
  if (!win) {
    iframe.remove()
    return false
  }
  win.document.open()
  win.document.write(html)
  win.document.close()
  await win.document.fonts.ready
  await new Promise((r) => setTimeout(r, 50))
  win.focus()
  win.print()
  setTimeout(() => iframe.remove(), 1000)
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠