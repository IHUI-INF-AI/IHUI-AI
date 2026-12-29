// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AI 总管附件链路的跨端判据（2026-12-23）。
 *
 * Web 与 RN 共用同一份筛选上限、单轮读取上限与「附件正文」拼接方式：
 * - 入队前按 类型 → 单文件大小 → 数量 三档筛，超额仍收可收部分并回报被拒名单；
 * - 发送前按 fileId 取服务端转换好的 Markdown，拼进 attachment_context；
 * - 图片当前没有文本读取通道，如实回报失败，不假装看懂了。
 */
import type { ChatAttachmentInput } from '@ihui/types'
import { masterText, type MasterTextFn } from './i18n'
import { fileExtOf } from '../utils/file-ext'
import { UPLOADABLE_EXTS } from '../utils/upload-policy'

/** 单轮最多读几个附件 —— 与 api 层 MAX_CHAT_ATTACHMENTS 同值，超出直接不读、不静默截号。 */
export const MASTER_MAX_ATTACHMENTS_PER_TURN = 10

/** 单文件大小上限：50MB（与 Web 聊天附件、workspace 上传区同一口径）。 */
export const MASTER_ATTACHMENT_MAX_SIZE_BYTES = 50 * 1024 * 1024

/** 单条消息附件数量上限：30（与 Web 聊天附件同一口径）。 */
export const MASTER_ATTACHMENT_MAX_FILES = 30

/** 附件正文总预算：与 api 的 MAX_CHAT_ATTACHMENT_CHARS 同值（60k 字符，约 1.5 万 token）。 */
export const MASTER_MAX_ATTACHMENT_CONTEXT_CHARS = 60_000

export type MasterAttachmentRejectCode = 'accept' | 'max_file_size' | 'max_files'

export interface MasterAttachmentRejection {
  code: MasterAttachmentRejectCode
  /** 被拒文件名（同 code 聚合为一个条目，禁止逐文件各报一条）。 */
  fileNames: string[]
}

/** 候选附件的最小结构：Web File 与 RN DocumentPicker asset 都能直接传入。 */
export interface MasterAttachmentCandidate {
  name: string
  size?: number
  /** Web 用 `type`，RN 用 `mimeType`；两者其一提供即可。 */
  type?: string
  mimeType?: string
}

function pushRejection(
  rejections: MasterAttachmentRejection[],
  code: MasterAttachmentRejectCode,
  name: string,
): void {
  const hit = rejections.find((item) => item.code === code)
  if (hit) hit.fileNames.push(name)
  else rejections.push({ code, fileNames: [name] })
}

/**
 * 附件准入判据（服务端闸的镜像）：有扩展名一律按 shared 上传白名单判；
 * 无扩展名才退回 MIME 前缀。Web / RN 都只走这一份。
 */
export function isMasterAttachmentTypeAllowed(name: string, mimeType?: string): boolean {
  const ext = fileExtOf(name)
  if (ext !== '') return UPLOADABLE_EXTS.has(ext)
  const mime = (mimeType ?? '').toLowerCase()
  return mime.startsWith('image/') || mime.startsWith('video/')
}

/**
 * 按 类型 → 单文件大小 → 数量容量 三档依次筛一批候选附件。
 * 超额（数量）时仍收前 capacity 个，被拒项以结构化 code + 名单回报，不静默丢弃。
 */
export function screenMasterAttachmentCandidates<T extends MasterAttachmentCandidate>(
  candidates: readonly T[],
  currentCount: number,
): { accepted: T[]; rejections: MasterAttachmentRejection[] } {
  const rejections: MasterAttachmentRejection[] = []
  const typed = candidates.filter((file) => {
    if (isMasterAttachmentTypeAllowed(file.name, file.mimeType ?? file.type)) return true
    pushRejection(rejections, 'accept', file.name)
    return false
  })
  const sized = typed.filter((file) => {
    if ((file.size ?? 0) <= MASTER_ATTACHMENT_MAX_SIZE_BYTES) return true
    pushRejection(rejections, 'max_file_size', file.name)
    return false
  })
  const capacity = Math.max(0, MASTER_ATTACHMENT_MAX_FILES - currentCount)
  const accepted = sized.slice(0, capacity)
  if (sized.length > capacity) {
    for (const file of sized.slice(capacity)) pushRejection(rejections, 'max_files', file.name)
  }
  return { accepted, rejections }
}

export interface MasterAttachmentConvertResult {
  success: boolean
  markdown?: string
  error?: string
}

export type MasterAttachmentConverter = (fileId: string) => Promise<MasterAttachmentConvertResult>

export interface MasterAttachmentContextBlock {
  context: string
  failures: string[]
}

/**
 * 把附件读成正文块。转换器由各端注入（Web / RN 都走同一 `/api/files/:id/convert-markdown`），
 * 读取失败的附件写进 failures 由调用方如实告知用户，不阻断本轮。
 */
export async function readMasterAttachmentContext(
  files: readonly ChatAttachmentInput[],
  convert: MasterAttachmentConverter,
  translate: (key: string) => string,
  t?: MasterTextFn | null,
): Promise<MasterAttachmentContextBlock> {
  const chunks: string[] = []
  const failures: string[] = []
  const scoped = files.slice(0, MASTER_MAX_ATTACHMENTS_PER_TURN)

  for (const file of scoped) {
    const isImage = (file.mimeType ?? '').startsWith('image/')
    if (isImage) {
      failures.push(`${file.name}:${translate('attachmentImageUnreadable')}`)
      continue
    }
    try {
      const result = await convert(file.fileId)
      const markdown = result.success ? result.markdown : undefined
      if (!result.success || typeof markdown !== 'string' || !markdown.trim()) {
        failures.push(`${file.name}:${result.error || translate('attachmentParseFailed')}`)
        continue
      }
      chunks.push(
        masterText(t, 'master.chatContext.', 'attachmentHeader', '【附件:{name}】\n{body}', {
          name: file.name,
          body: markdown.trim(),
        }),
      )
    } catch {
      failures.push(`${file.name}:${translate('attachmentReadFailed')}`)
    }
  }

  let context = chunks.join('\n\n')
  if (context.length > MASTER_MAX_ATTACHMENT_CONTEXT_CHARS) {
    const suffix = masterText(
      t,
      'master.chatContext.',
      'attachmentTruncated',
      '(附件正文过长,已截断)',
    )
    context = `${context.slice(0, MASTER_MAX_ATTACHMENT_CONTEXT_CHARS)}\n\n${suffix}`
  }
  return { context, failures }
}

/** 相关智能体入口的最小数据形状（Web / RN 共用）。 */
export interface MasterAgentLinkToolCall {
  toolName?: string
  status?: string
  result?: unknown
}

export interface MasterAgentLink {
  id: string
  displayName: string
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function parseToolResult(result: unknown): Record<string, unknown> | null {
  if (typeof result === 'string') {
    try {
      return asRecord(JSON.parse(result))
    } catch {
      return null
    }
  }
  return asRecord(result)
}

function linkText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * 从助手消息的 toolCalls 里提取可跳转的智能体（按出现顺序去重，最多 6 只）。
 * 兼容 `agent_registry` 查看回执与 `agent_ops` 派单预演回执两种形状；只认真实回执，不从正文猜名字。
 */
export function extractMasterAgentLinks(
  toolCalls?: readonly MasterAgentLinkToolCall[] | null,
): MasterAgentLink[] {
  const found = new Map<string, string>()
  const add = (rawId: unknown, rawName: unknown) => {
    const id = linkText(rawId)
    if (!id) return
    const name = linkText(rawName)
    const existing = found.get(id)
    if (existing === undefined || (!existing && name)) found.set(id, name)
  }

  for (const call of toolCalls ?? []) {
    if (!call || call.status !== 'success') continue
    const envelope = parseToolResult(call.result)
    if (!envelope) continue
    const data = asRecord(envelope.data) ?? envelope
    if (call.toolName === 'agent_registry') {
      const definition = asRecord(data.definition) ?? data
      const meta = asRecord(data.meta) ?? asRecord(definition.meta)
      const id = linkText(definition.id) || linkText(meta?.id)
      if (id) add(id, linkText(data.displayName) || linkText(definition.displayName))
    } else if (call.toolName === 'agent_ops') {
      const plan = asRecord(data.plan)
      const pools: unknown[] = [plan?.participants, plan?.agents, data.participants, data.agents]
      for (const pool of pools) {
        if (!Array.isArray(pool)) continue
        for (const item of pool) {
          const row = asRecord(item)
          if (!row) continue
          add(row.definitionId ?? row.id, row.displayName ?? row.name)
        }
      }
      const lead = asRecord(plan?.lead)
      if (lead) add(lead.definitionId ?? lead.id, lead.displayName ?? lead.name)
    }
  }

  return Array.from(found.entries())
    .slice(0, 6)
    .map(([id, displayName]) => ({ id, displayName }))
}
