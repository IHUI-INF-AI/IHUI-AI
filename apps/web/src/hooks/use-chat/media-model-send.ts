// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模态模型发送分流(2026-11-21 立)。
 *
 * 背景:选择器从 2026-11-20 起把 image / video / tts 等专用模型一并展示
 * (`isSelectableChatModel` 只挡 embedding/rerank/guard/other 中间件)。但这些模型
 * **不能送进 /chat/completions** —— 上游是画图/出片端点,按对话协议发过去必然 400,
 * 用户在界面上看到的就是"显示了但选了不能用"。
 *
 * 本模块把"选中模态模型 ⇒ 走生成端点 ⇒ 结果以工具卡上屏"这一段收敛到一处:
 *   - image → `POST /api/image-gen/generate`(后端已接通 Agnes /v1/images/generations)
 *   - video → `POST /api/ai/agnes/video` + 轮询 `/api/ai/agnes/video/tasks/:taskId`
 *   - speech(语音合成)→ `POST /api/ai/audio/speech`(后端免费 edge-tts 优先)→ 上传站内文件 → 音频工具卡
 *   - asr(语音识别)/ 无通道的模型 → 明确说明卡(不占计费、不伪造生成)
 *
 * 判定只认模型 id 的分隔 token,不做模糊匹配:`vision`/`-vl` 这类对话档不会被误吞。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { generateImage } from '@ihui/api-client'
import { sleep } from '@ihui/shared/utils/async'
import {
  freeSpeechEngineOfModel,
  markdownMediaUrl,
  mediaKindOfModel,
  mediaModelUnavailableReason,
  mediaToolNameOfKind,
  type MediaModelKind,
} from '@ihui/shared/chat/media-model'
import { fetchApi } from '@/lib/api'
import type { ChatAttachmentInput, ToolCall } from '@ihui/types/chat'
import type { WorkspacePermissionMode } from '@ihui/api-client/endpoints/workspace'
import { createPrefixedClientId } from '@/lib/client-id'
import { openPaidConsentFromError, takePaidConsentToken } from '@/stores/ai-paid-consent-dialog'

export { mediaKindOfModel }
export type { MediaModelKind }

type MediaResultPayload = {
  text?: string
  model?: string
  engine?: string
  layout?: string
}

const AUDIO_EXT_RE = /\.(wav|mp3|m4a|aac|ogg|opus|flac|webm|amr|silk|pcm)$/i
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|bmp|tiff?|gif)$/i

/** 按所选媒体模型从本轮附件里挑输入：OCR 优先图片档，ASR 优先音频文件。 */
function pickMediaInputAttachment(
  kind: 'asr' | 'ocr',
  attachments?: readonly ChatAttachmentInput[],
): ChatAttachmentInput | null {
  const list = attachments ?? []
  if (kind === 'ocr') {
    return (
      list.find((a) => a.kind === 'image') ??
      list.find(
        (a) => IMAGE_EXT_RE.test(a.name) || a.mimeType?.toLowerCase().startsWith('image/'),
      ) ??
      null
    )
  }
  return (
    list.find((a) => AUDIO_EXT_RE.test(a.name) || a.mimeType?.toLowerCase().startsWith('audio/')) ??
    null
  )
}

/** 供 send-message 注入的最小依赖面(不把 store 类型搬进本模块,避免循环依赖)。 */
interface MediaSendDeps {
  addMessage: (msg: {
    role: 'user' | 'assistant'
    content: string
    model: string
    permissionMode?: WorkspacePermissionMode
    toolCalls?: ToolCall[]
  }) => string
  updateToolCall: (messageId: string, toolCallId: string, updates: Partial<ToolCall>) => void
  /** 更新助手消息正文（转写/识图文本需直接可读，不能只藏在工具卡结果里） */
  setMessageContent?: (messageId: string, content: string) => void
  /** 后台持久化(user/assistant 两条各一次,失败不阻断界面) */
  persist: (content: string, role: 'user' | 'assistant') => void
}

interface MediaSendParams {
  text: string
  model: string
  kind: MediaModelKind
  /** 本轮随消息上行的附件（文档/图片/音频/视频，带 fileId）。 */
  attachments?: readonly ChatAttachmentInput[]
  permissionMode?: WorkspacePermissionMode
  deps: MediaSendDeps
}

interface AgnesVideoTask {
  taskId?: string
  status?: string
  result?: { video_url?: string; videoUrl?: string }
}

/** 视频任务轮询上限:4s × 40 = 160s(Agnes 2.5-flash 实测 60-120s 出片)。 */
const VIDEO_POLL_INTERVAL_MS = 4_000
const VIDEO_POLL_MAX_TRIES = 40

/**
 * 语音合成音频落到站内文件服务,返回可播放 URL(CSP media-src 不放行 data:,必须站内地址)。
 * 上传失败时退回 blob: 本地地址,至少当前页可播放。
 */
async function uploadSpeechAudio(blob: Blob): Promise<string> {
  try {
    const fd = new FormData()
    // Piper 返回 WAV、Edge 返回 MP3；文件名扩展名必须与真实字节一致，
    // 否则服务端魔数校验会拒绝（历史写死 speech.mp3 导致 WAV 上传失败、刷新后无法回听）。
    const isWav = blob.type.includes('wav') || blob.type.includes('wave')
    const ext = isWav ? 'wav' : 'mp3'
    fd.append('file', blob, `speech.${ext}`)
    const resp = await fetch('/api/files/upload/form', {
      method: 'POST',
      body: fd,
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    })
    if (resp.ok) {
      const json = (await resp.json()) as {
        file?: { path?: string }
        data?: { file?: { path?: string }; data?: { file?: { path?: string } } }
      }
      const path = json.data?.file?.path ?? json.data?.data?.file?.path ?? json.file?.path ?? ''
      if (path) return path
    }
  } catch {
    // 上传失败走 blob 兜底
  }
  return URL.createObjectURL(blob)
}

/**
 * 处理一次"选中模态模型后的发送"。返回 true = 已接管本轮(调用方直接结束),
 * false = 本模块没接手(理论上不会发生,调用方已按 kind 判定过)。
 */
export async function handleMediaModelSend(params: MediaSendParams): Promise<boolean> {
  const { text, model, kind, attachments, permissionMode, deps } = params

  deps.addMessage({ role: 'user', content: text, model })
  deps.persist(text, 'user')

  // 没有通道的模态档：只给一句明确说明，不建工具卡、不调上游（不伪造"生成中"）
  const unavailable = mediaModelUnavailableReason(kind, model)
  if (unavailable) {
    deps.addMessage({ role: 'assistant', content: unavailable, model, permissionMode })
    deps.persist(unavailable, 'assistant')
    return true
  }

  const toolName = mediaToolNameOfKind(kind)
  const toolCallId = createPrefixedClientId('media')
  const assistantId = deps.addMessage({
    role: 'assistant',
    content: '',
    model,
    permissionMode,
    toolCalls: [
      {
        id: toolCallId,
        toolName,
        args: { prompt: text, model },
        status: 'running',
      },
    ],
  })

  // 语音合成：走站内 /api/ai/audio/speech（本地 Piper / 免费 Edge，零 key 零成本）
  if (kind === 'speech') {
    let audioUrl = ''
    let failure = ''
    let ttsEngine = ''
    try {
      const engine = freeSpeechEngineOfModel(model) ?? 'edge'
      const resp = await fetch('/api/ai/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({
          text,
          voice_id: 'longxiaoxia',
          response_format: 'mp3',
          model,
          engine,
        }),
      })
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => null)) as {
          message?: string
          error?: string
        } | null
        failure = errBody?.message || errBody?.error || `语音合成失败(${resp.status})`
      } else {
        ttsEngine = resp.headers.get('X-TTS-Engine') ?? engine
        const blob = await resp.blob()
        audioUrl = await uploadSpeechAudio(blob)
      }
    } catch (e) {
      failure = toFriendlyOr(e, '语音合成失败')
    }
    if (audioUrl) {
      const persistedContent = `已生成语音：${text}\n\n[播放语音](${markdownMediaUrl(audioUrl)})`
      deps.updateToolCall(assistantId, toolCallId, {
        status: 'success',
        audio_url: audioUrl,
        result: { audio_url: audioUrl, text, model, engine: ttsEngine },
      })
      deps.persist(persistedContent, 'assistant')
      return true
    }
    deps.updateToolCall(assistantId, toolCallId, {
      status: 'error',
      isError: true,
      error: failure,
      result: { error: failure },
    })
    deps.persist(failure || '语音合成失败', 'assistant')
    return true
  }

  // 语音识别 / OCR：本地离线引擎（SenseVoice / RapidOCR），按上传 fileId 读回原文件识别
  if (kind === 'asr' || kind === 'ocr') {
    const input =
      kind === 'ocr'
        ? pickMediaInputAttachment('ocr', attachments)
        : pickMediaInputAttachment('asr', attachments)
    const label = kind === 'ocr' ? '图片' : '音频'
    if (!input) {
      const msg = `请先在输入框上传${label}附件，再发送；当前选中的是本地离线${kind === 'ocr' ? ' OCR' : '语音识别'}模型「${model}」，识别过程零费用。`
      deps.updateToolCall(assistantId, toolCallId, {
        status: 'error',
        isError: true,
        error: msg,
        result: { error: msg },
      })
      deps.persist(msg, 'assistant')
      return true
    }
    let failure = ''
    let payload: MediaResultPayload | null = null
    try {
      const resp = await fetch('/api/ai/media/recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'include',
        body: JSON.stringify({ file_id: input.fileId, kind, model }),
      })
      const json = (await resp.json().catch(() => null)) as {
        code?: number
        message?: string
        data?: MediaResultPayload
      } | null
      if (!resp.ok || !json || json.code !== 0 || !json.data?.text) {
        failure =
          json?.message || `本地${kind === 'ocr' ? '文字识别' : '语音转写'}失败(${resp.status})`
      } else {
        payload = json.data
      }
    } catch (e) {
      failure = toFriendlyOr(e, kind === 'ocr' ? '图片文字识别失败' : '语音转写失败')
    }
    if (payload?.text) {
      deps.updateToolCall(assistantId, toolCallId, {
        status: 'success',
        result: {
          text: payload.text,
          transcript: payload.text,
          model: payload.model || model,
          engine: payload.engine || (kind === 'ocr' ? 'rapidocr' : 'sensevoice'),
          ...(payload.layout ? { layout: payload.layout } : {}),
        },
      })
      const summaryText =
        kind === 'ocr' ? `已识别图片文字：\n${payload.text}` : `已转写语音：\n${payload.text}`
      deps.setMessageContent?.(assistantId, summaryText)
      deps.persist(summaryText, 'assistant')
      return true
    }
    deps.updateToolCall(assistantId, toolCallId, {
      status: 'error',
      isError: true,
      error: failure,
      result: { error: failure },
    })
    deps.persist(failure, 'assistant')
    return true
  }

  if (kind === 'image') {
    const runImageGeneration = async (paidConsentToken?: string): Promise<boolean> => {
      let imageUrl: string | undefined
      let failure = ''
      let blockedCode: string | undefined
      try {
        const res = await generateImage({
          prompt: text,
          model,
          ...(paidConsentToken ? { paidConsentToken } : {}),
        })
        if (!res.success) {
          failure = res.error || '图像生成失败'
          blockedCode = res.errorCode
        } else {
          imageUrl = res.data?.imageUrl
        }
        if (!imageUrl && !failure) failure = '图像生成失败: 服务端未返回图片地址'
      } catch (e) {
        failure = toFriendlyOr(e, '图像生成失败')
      }
      if (imageUrl) {
        const persistedContent = `已生成图像：${text}\n\n![生成图像](${markdownMediaUrl(imageUrl)})`
        deps.updateToolCall(assistantId, toolCallId, {
          status: 'success',
          image_url: imageUrl,
          result: { image_url: imageUrl },
        })
        deps.persist(persistedContent, 'assistant')
        return true
      }
      deps.updateToolCall(assistantId, toolCallId, {
        status: 'error',
        isError: true,
        error: failure,
        result: { error: failure },
      })
      deps.persist(failure || '图像生成失败', 'assistant')
      if (blockedCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
        openPaidConsentFromError(
          blockedCode,
          { providerCode: 'swiftapi_image', modelId: model },
          failure,
          assistantId,
          async () => {
            const token = takePaidConsentToken(model)
            deps.updateToolCall(assistantId, toolCallId, {
              status: 'running',
              isError: false,
              error: '',
            })
            await runImageGeneration(token)
          },
        )
      }
      return false
    }
    await runImageGeneration()
    return true
  }

  // 视频:建任务 → 轮询到成片地址
  let taskId = ''
  let failure = ''
  try {
    const create = await fetchApi<{ taskId?: string }>('/api/ai/agnes/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: text, mode: 'text' }),
    })
    if (!create.success) failure = create.error || '视频任务创建失败'
    else taskId = create.data?.taskId ?? ''
    if (!taskId && !failure) failure = '视频任务创建失败: 未返回 taskId'
  } catch (e) {
    failure = toFriendlyOr(e, '视频任务创建失败')
  }
  if (!taskId) {
    deps.updateToolCall(assistantId, toolCallId, {
      status: 'error',
      isError: true,
      error: failure,
      result: { error: failure },
    })
    deps.persist(failure || '视频任务创建失败', 'assistant')
    return true
  }

  deps.updateToolCall(assistantId, toolCallId, {
    status: 'running',
    task_id: taskId,
    result: { task_id: taskId, status: 'queued' },
  })

  for (let i = 0; i < VIDEO_POLL_MAX_TRIES; i += 1) {
    await sleep(VIDEO_POLL_INTERVAL_MS)
    try {
      const r = await fetchApi<AgnesVideoTask>(`/api/ai/agnes/video/tasks/${taskId}`)
      if (!r.success) {
        failure = r.error || '视频任务查询失败'
        break
      }
      const videoUrl = r.data?.result?.video_url || r.data?.result?.videoUrl
      if (videoUrl) {
        const persistedContent = `已生成视频：${text}\n\n[播放视频](${markdownMediaUrl(videoUrl)})`
        deps.updateToolCall(assistantId, toolCallId, {
          status: 'success',
          video_url: videoUrl,
          task_id: taskId,
          result: { video_url: videoUrl, task_id: taskId },
        })
        deps.persist(persistedContent, 'assistant')
        return true
      }
      if (r.data?.status === 'failed') {
        failure = '视频生成失败(上游任务失败)'
        break
      }
      deps.updateToolCall(assistantId, toolCallId, {
        status: 'running',
        result: { task_id: taskId, status: r.data?.status ?? 'running' },
      })
    } catch (e) {
      failure = toFriendlyOr(e, '视频任务查询失败')
      break
    }
  }
  if (!failure) failure = '视频生成超时(160s 未出片)'
  deps.updateToolCall(assistantId, toolCallId, {
    status: 'error',
    isError: true,
    error: failure,
    result: { task_id: taskId, error: failure },
  })
  deps.persist(failure, 'assistant')
  return true
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
