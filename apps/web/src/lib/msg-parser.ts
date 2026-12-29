// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Outlook MSG (OLE2 复合文档) 邮件解析核心:
 * 基于 @kenjiuno/msgreader 读取主题/发件人/收件人/时间/正文(纯文本或 HTML)/附件,
 * 产出与 EML 相同的 ParsedEmail 结构,复用唯一邮件预览组件 EmailPreview。
 * 浏览器与 Node 单元测试共用同一实现;不依赖 Node Buffer,不写盘。
 */
import MsgReader, { type FieldsData } from '@kenjiuno/msgreader'
import type { EmlAttachment, ParsedEmail } from '@/lib/eml-parser'

/** OLE2 复合文档魔数(MSG 的容器格式)。 */
const CFB_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const

function hasCfbHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false
  return CFB_MAGIC.every((value, index) => bytes[index] === value)
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

function codepageToEncoding(codepage: number | undefined): string {
  switch (codepage) {
    case 65001:
      return 'utf-8'
    case 1200:
      return 'utf-16le'
    case 1201:
      return 'utf-16be'
    case 936:
      return 'gbk'
    case 950:
      return 'big5'
    case 932:
      return 'shift_jis'
    case 949:
      return 'euc-kr'
    case 1250:
      return 'windows-1250'
    case 1251:
      return 'windows-1251'
    case 1252:
      return 'windows-1252'
    case 1253:
      return 'windows-1253'
    case 1254:
      return 'windows-1254'
    case 1255:
      return 'windows-1255'
    case 1256:
      return 'windows-1256'
    case 1257:
      return 'windows-1257'
    case 1258:
      return 'windows-1258'
    case 874:
      return 'windows-874'
    default:
      return 'utf-8'
  }
}

function decodeHtmlBytes(bytes: Uint8Array, codepage: number | undefined): string {
  let start = 0
  // 去掉 UTF-8 BOM;UTF-16 交由 TextDecoder 自行识别 BOM。
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    start = 3
  }
  const view = bytes.subarray(start)
  try {
    return new TextDecoder(codepageToEncoding(codepage)).decode(view)
  } catch {
    return new TextDecoder('utf-8').decode(view)
  }
}

function formatMailbox(name: string | undefined, email: string | undefined): string {
  const displayName = (name ?? '').trim()
  const address = (email ?? '').trim()
  if (displayName && address && displayName.toLowerCase() !== address.toLowerCase()) {
    return `${displayName} <${address}>`
  }
  return address || displayName
}

function collectRecipients(
  recipients: readonly FieldsData[] | undefined,
  type: 'to' | 'cc',
): string {
  const seen = new Set<string>()
  const parts: string[] = []
  for (const recipient of recipients ?? []) {
    const recipType = recipient.recipType ?? 'to'
    const target = recipType === 'to' ? 'to' : 'cc'
    if (target !== type) continue
    const text = formatMailbox(recipient.name, recipient.email)
    if (!text || seen.has(text)) continue
    seen.add(text)
    parts.push(text)
  }
  return parts.join('; ')
}

function headerValue(headers: string | undefined, key: string): string {
  if (!headers) return ''
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`^${escaped}:\\s*(.+)$`, 'im').exec(headers)
  return match?.[1]?.trim() ?? ''
}

function stripTrailingNull(input: string): string {
  return input.replace(/\0+$/g, '').trim()
}

function collectAttachments(reader: MsgReader, data: FieldsData): EmlAttachment[] {
  const list = data.attachments ?? []
  const result: EmlAttachment[] = []
  for (let index = 0; index < list.length; index++) {
    const meta = list[index]
    if (!meta) continue
    try {
      const attachment = reader.getAttachment(meta)
      const filename = stripTrailingNull(
        attachment.fileName ||
          meta.fileName ||
          meta.fileNameShort ||
          meta.name ||
          `附件-${index + 1}`,
      )
      const rawContent = attachment.content ?? new Uint8Array()
      const bytes =
        rawContent instanceof Uint8Array
          ? rawContent
          : new Uint8Array(rawContent as unknown as ArrayBufferLike)
      // 复制一份独立字节,避免底层整封邮件的缓冲区被附件引用长期持有。
      const copy = new Uint8Array(bytes.byteLength)
      copy.set(bytes)
      result.push({
        filename: filename || `附件-${index + 1}`,
        contentType: meta.attachMimeTag || 'application/octet-stream',
        size: copy.byteLength,
        data: copy,
      })
    } catch {
      // 单个附件损坏不拖垮整封邮件;其余元数据与附件照常展示。
    }
  }
  return result
}

/**
 * 解析 Outlook MSG 原始字节。
 * 非 OLE2 复合文档、解析器报错时抛出中文可读错误;有效 MSG 缺失字段回落为空串/空数组。
 */
export function parseMsg(input: Uint8Array | ArrayBuffer): ParsedEmail {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (!hasCfbHeader(bytes)) {
    throw new Error('文件无法解析，可能已损坏（不是有效的 Outlook MSG 邮件）')
  }

  let reader: MsgReader
  let data: FieldsData
  try {
    reader = new MsgReader(toExactArrayBuffer(bytes))
    data = reader.getFileData()
  } catch {
    throw new Error('文件无法解析，可能已损坏（Outlook MSG 邮件解析失败）')
  }

  if (!data || data.error) {
    throw new Error('文件无法解析，可能已损坏（Outlook MSG 邮件结构无效）')
  }

  const senderEmail = data.senderEmail || data.senderSmtpAddress || ''
  const senderName = data.senderName || ''
  const from =
    formatMailbox(senderName, senderEmail) ||
    headerValue(data.headers, 'From') ||
    headerValue(data.headers, 'Sender')

  const recipients = data.recipients
  const subject = stripTrailingNull(data.subject || data.normalizedSubject || '')

  const htmlFromString = stripTrailingNull(data.bodyHtml ?? '')
  const htmlFromBytes = data.html?.byteLength
    ? stripTrailingNull(decodeHtmlBytes(data.html, data.internetCodepage))
    : ''
  const html = htmlFromString || htmlFromBytes || null

  const text = stripTrailingNull((data.body ?? '').replace(/\r\n/g, '\n'))

  return {
    subject,
    from,
    to: collectRecipients(recipients, 'to'),
    cc: collectRecipients(recipients, 'cc'),
    date:
      data.clientSubmitTime ||
      data.messageDeliveryTime ||
      data.creationTime ||
      data.lastModificationTime ||
      headerValue(data.headers, 'Date'),
    replyTo: headerValue(data.headers, 'Reply-To'),
    text,
    html,
    attachments: collectAttachments(reader, data),
  }
}
