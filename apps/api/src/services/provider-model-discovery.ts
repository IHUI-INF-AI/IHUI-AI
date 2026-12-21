// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 从上游 /models 返回里挑选可用于对话的模型：
 * - 过滤 embedding / tts / whisper / 图像 / 视频 / 重排 / 审核等非对话模型
 * - 归一模型名、按小写去重、限制上限，模板默认模型排最前
 * 纯函数，零外部调用，便于单测覆盖。
 */
import { normalizeModelId } from '@ihui/shared'

export interface UpstreamModelLike {
  id?: unknown
  context_length?: unknown
}

export interface ChatModelCandidate {
  modelId: string
  contextLength: number
}

const NON_CHAT_PATTERNS: RegExp[] = [
  /embed/i,
  /(^|[-_/])tts([-_/.]|$)/i,
  /whisper/i,
  /moderation/i,
  /rerank/i,
  /dall[-_]?e/i,
  /stable[-_]?diffusion/i,
  /cogview/i,
  /wanx/i,
  /(^|[-_/])flux([-_/.]|$)/i,
  /sora/i,
  /(^|[-_/])veo([-_/.]|$)/i,
  /imagen/i,
  /speech/i,
  /transcri/i,
  /realtime/i,
  /music/i,
  /video/i,
  /(^|[-_/])image([-_/.]|$)/i,
  /text-to-image/i,
  /(^|[-_/])(davinci|babbage|curie|ada)([-_/.]|$)/i,
]

export function isLikelyChatModel(rawId: string): boolean {
  const id = rawId.trim()
  if (!id) return false
  return !NON_CHAT_PATTERNS.some((re) => re.test(id))
}

export interface PickChatModelOptions {
  templateDefaultModelId?: string | null
  defaultContextLength?: number
  max?: number
}

export function pickChatModelCandidates(
  upstream: ReadonlyArray<UpstreamModelLike>,
  options: PickChatModelOptions = {},
): ChatModelCandidate[] {
  const defaultId = options.templateDefaultModelId?.trim()
    ? normalizeModelId(options.templateDefaultModelId).toLowerCase()
    : ''
  const fallbackContext = options.defaultContextLength ?? 128000
  const max = options.max ?? 150
  const seen = new Set<string>()
  const out: ChatModelCandidate[] = []
  for (const item of upstream) {
    const rawId = typeof item?.id === 'string' ? item.id.trim() : ''
    if (!rawId || !isLikelyChatModel(rawId)) continue
    const normalized = normalizeModelId(rawId)
    if (!normalized || normalized.length > 128) continue
    const key = normalized.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const rawContext =
      typeof item.context_length === 'number' ? item.context_length : Number(item.context_length)
    const contextLength =
      Number.isFinite(rawContext) && rawContext >= 512 && rawContext <= 2_000_000
        ? Math.round(rawContext)
        : fallbackContext
    out.push({ modelId: normalized, contextLength })
  }
  if (defaultId) {
    const idx = out.findIndex((m) => m.modelId.toLowerCase() === defaultId)
    if (idx > 0) {
      const [picked] = out.splice(idx, 1)
      if (picked) out.unshift(picked)
    }
  }
  return out.slice(0, Math.max(1, max))
}
