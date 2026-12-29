// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 主对话输入框「拍照批改」确定性指令识别与结果排版（单一真相源）。
 *
 * 目的:用户在 AI 输入框里上传作业图片并说「帮我批改这份作业」时，
 * 网关在进入模型之前直接复用 /api/ai-marking/grade 完成批改，
 * 不依赖对话模型是否可用/是否愿意调工具，零聊天 token、不扣智汇值。
 */
import type { AiMarkingResult } from './ai-marking-grade.js'

export interface AiMarkingChatCommand {
  images: string[]
  subject?: string
  maxScore?: number
}

const MARKING_INTENT_RE =
  /(批改|改作业|判作业|批作业|检查作业|作业检查|判分|评分|打分|对错|错了没|错在哪|错哪了|得多少分|多少分)/

const NEGATED_RE = /(不要|别|先不|不用|无需)\s*(批改|判作业|批作业|检查作业|判分|评分|打分)/

const SUBJECTS = ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治', '道法']

function messageTextAndImages(content: unknown): { text: string; images: string[] } {
  if (typeof content === 'string') return { text: content, images: [] }
  if (!Array.isArray(content)) return { text: '', images: [] }
  const parts: string[] = []
  const images: string[] = []
  for (const raw of content) {
    if (typeof raw === 'string') {
      parts.push(raw)
      continue
    }
    if (raw === null || typeof raw !== 'object') continue
    const part = raw as Record<string, unknown>
    if (part['type'] === 'text' && typeof part['text'] === 'string') parts.push(part['text'])
    const imageUrl = part['image_url']
    if (typeof imageUrl === 'string') images.push(imageUrl)
    else if (imageUrl && typeof imageUrl === 'object') {
      const url = (imageUrl as Record<string, unknown>)['url']
      if (typeof url === 'string') images.push(url)
    }
  }
  return { text: parts.join('\n'), images }
}

function extractImageRefs(text: string, extraImages: string[]): string[] {
  const found: string[] = []
  const add = (raw: string) => {
    const url = raw.trim().replace(/^<|>$/g, '')
    if (!url) return
    if (!/^(https?:\/\/|\/uploads\/)/i.test(url)) return
    if (!found.includes(url)) found.push(url)
  }
  const mdRe = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  let m: RegExpExecArray | null
  while ((m = mdRe.exec(text)) !== null) add(m[1] ?? '')
  const uploadRe = /(\/uploads\/[A-Za-z0-9._/-]+)/g
  while ((m = uploadRe.exec(text)) !== null) add(m[1] ?? '')
  for (const img of extraImages) add(img)
  return found.slice(0, 6)
}

/** 从 OpenAI 风格 messages 的最后一条 user 消息识别批改指令；未命中返回 null。 */
export function extractAiMarkingCommand(
  messages: ReadonlyArray<{ role: string; content?: unknown }>,
): AiMarkingChatCommand | null {
  // 主输入框上传附件时，文本与图片 markdown 可能作为同轮相邻两条 user 消息入库
  // (界面显示为「输入」+「输入·续2」)，所以从末尾往回并到**最近一条带批改意图**
  // 的用户消息为止。不能把更早的孤立 user 消息(例如上一轮失败/中止、没留下助手
  // 回复的消息)也并进来，否则旧图片会被误当作本轮第二个附件再次送去批改。
  const texts: string[] = []
  const extraImages: string[] = []
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i]
    if (!msg || msg.role !== 'user') break
    const parsedPart = messageTextAndImages(msg.content)
    if (parsedPart.text) texts.unshift(parsedPart.text)
    if (parsedPart.images.length > 0) extraImages.unshift(...parsedPart.images)
    if (MARKING_INTENT_RE.test(parsedPart.text) || texts.length >= 3) break
  }
  const text = texts.join('\n')
  if (!text || NEGATED_RE.test(text) || !MARKING_INTENT_RE.test(text)) return null
  const images = extractImageRefs(text, extraImages)
  if (images.length === 0) return null

  const subject = SUBJECTS.find((s) => text.includes(s))
  const maxScoreMatch = /满分\s*(\d{1,4})/.exec(text)
  const rawMax = maxScoreMatch?.[1]
  const maxScore = rawMax ? Number(rawMax) : undefined
  return {
    images,
    ...(subject ? { subject } : {}),
    ...(typeof maxScore === 'number' && Number.isFinite(maxScore) && maxScore > 0
      ? { maxScore }
      : {}),
  }
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim() || '—'
}

function truncate(value: string, max = 60): string {
  return value.length > max ? `${value.slice(0, max)}…` : value
}

/** 将批改结果排成聊天消息可读 Markdown（与页面同一批结果字段）。 */
export function formatAiMarkingChatReply(
  result: AiMarkingResult,
  recordId?: string | null,
): string {
  const lines: string[] = ['### 作业批改结果', '']
  const items = result.items ?? []
  const wrongCount = items.filter(
    (item) =>
      item.verdict.includes('错') ||
      item.score < (result.maxScore || 100) / Math.max(items.length, 1),
  ).length
  const scoreLine = `**总分：${result.score} / ${result.maxScore}**${
    items.length > 0 ? ` · 共 ${items.length} 题，错 ${wrongCount} 题` : ''
  }`
  lines.push(scoreLine, '')
  if (result.comment.trim()) lines.push(result.comment.trim(), '')

  if (items.length > 0) {
    lines.push('| 题号 | 题目 | 学生答案 | 正确答案 | 判定 |', '| --- | --- | --- | --- | --- |')
    items.forEach((item, index) => {
      const verdict = item.verdict || (item.score > 0 ? '正确' : '错误')
      const mark = verdict.includes('错')
        ? `❌ ${verdict}`
        : verdict.includes('部分')
          ? `⚠️ ${verdict}`
          : `✅ ${verdict}`
      lines.push(
        `| ${index + 1} | ${cell(truncate(item.question))} | ${cell(item.studentAnswer)} | ${cell(
          item.correctAnswer,
        )} | ${cell(mark)} |`,
      )
    })
    lines.push('')
  }

  const wrongItems = items.filter(
    (item) => item.verdict.includes('错') || item.verdict.includes('部分'),
  )
  if (wrongItems.length > 0) {
    lines.push('### 错题讲解', '')
    for (const item of wrongItems) {
      const idx = items.indexOf(item) + 1
      const detail = item.comment.trim() || '请对照正确答案检查这一步。'
      lines.push(`- **第 ${idx} 题（${cell(item.question)}）**：${detail}`)
    }
    lines.push('')
  }

  if (result.strengths.length > 0) {
    lines.push('### 做得好的地方', '')
    for (const s of result.strengths) lines.push(`- ${s}`)
    lines.push('')
  }
  if (result.weaknesses.length > 0) {
    lines.push('### 需要改进的地方', '')
    for (const s of result.weaknesses) lines.push(`- ${s}`)
    lines.push('')
  }
  if (result.suggestions.length > 0) {
    lines.push('### 建议', '')
    result.suggestions.forEach((s, i) => lines.push(`${i + 1}. ${s}`))
    lines.push('')
  }

  const meta: string[] = []
  if (result.model) meta.push(`批改模型：${result.model}`)
  meta.push('使用你个人号池算力，不扣智汇值')
  meta.push(recordId ? '已保存到「AI 一键批改作业 → 批改记录」' : '已保存到批改记录')
  lines.push(`> ${meta.join(' · ')}`)
  return lines.join('\n')
}
