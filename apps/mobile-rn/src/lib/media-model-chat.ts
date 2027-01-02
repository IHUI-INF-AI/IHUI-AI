// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 聊天页非对话媒体模型执行器（与 Web `media-model-send.ts` 共用同一份模态判型）。
 *
 * 选中图像/视频/语音合成/语音识别/OCR 模型时不再只回一句“非对话模型”提示，而是复用
 * 既有真实通道：Sana/Agnes 图像、Agnes 视频、本地 Piper/Edge 语音、本地 SenseVoice 转写、
 * 本地 RapidOCR 识图；结果以聊天工具卡上屏，全程零付费。
 */

import {
  fetchApi,
  fetchTextToSpeechAudio,
  generateImage,
  resolveFileUrl,
  uploadFileMultipart,
} from '@ihui/api-client'
import { sleep } from '@ihui/shared/utils/async'
import {
  freeSpeechEngineOfModel,
  markdownMediaUrl,
  mediaModelUnavailableReason,
  mediaToolNameOfKind,
  type MediaModelKind,
} from '@ihui/shared/chat/media-model'
import type { MessageInputFile } from '@ihui/types'
import { File, Paths } from '../platform/fs'
import { voiceSttFromFileUri } from './voice-stt'

const AUDIO_EXT_RE = /\.(wav|mp3|m4a|aac|ogg|opus|flac|webm|amr|silk|pcm)$/i
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|bmp|tiff?|gif)$/i

export interface MediaChatOutcome {
  status: 'success' | 'error'
  toolName: string
  args: Record<string, unknown>
  result: Record<string, unknown>
  error?: string
  /** 写入助手消息正文的摘要（工具卡 + 文本都可读） */
  content: string
}

interface AgnesVideoTask {
  taskId?: string
  status?: string
  result?: { video_url?: string; videoUrl?: string }
}

function pickInputFile(
  kind: 'asr' | 'ocr',
  files: readonly MessageInputFile[],
): MessageInputFile | null {
  if (kind === 'ocr') {
    return (
      files.find((f) => f.type === 'image') ??
      files.find((f) => IMAGE_EXT_RE.test(f.filename ?? f.url)) ??
      null
    )
  }
  return files.find((f) => AUDIO_EXT_RE.test(f.filename ?? f.url)) ?? null
}

function errorOutcome(
  toolName: string,
  args: Record<string, unknown>,
  message: string,
): MediaChatOutcome {
  return {
    status: 'error',
    toolName,
    args,
    result: { error: message },
    error: message,
    content: message,
  }
}

function abortError(): Error {
  const err = new Error('已停止生成')
  err.name = 'AbortError'
  return err
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError()
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted) || (error instanceof Error && error.name === 'AbortError')
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) return sleep(ms)
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError())
      return
    }
    const onAbort = (): void => {
      clearTimeout(timer)
      reject(abortError())
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export async function executeMediaModelChat(params: {
  text: string
  model: string
  kind: MediaModelKind
  files: readonly MessageInputFile[]
  signal?: AbortSignal
}): Promise<MediaChatOutcome> {
  const { text, model, kind, files, signal } = params
  const toolName = mediaToolNameOfKind(kind)
  const args: Record<string, unknown> = { prompt: text, model }
  if (signal?.aborted) return errorOutcome(toolName, args, '已停止生成')

  const unavailable = mediaModelUnavailableReason(kind, model)
  if (unavailable) return errorOutcome(toolName, args, unavailable)

  if (kind === 'image') {
    try {
      const res = await generateImage({ prompt: text, model, ...(signal ? { signal } : {}) })
      throwIfAborted(signal)
      if (!res.success) {
        return errorOutcome(toolName, args, res.error || '图像生成失败')
      }
      const imageUrl = res.data?.imageUrl
      if (!imageUrl) return errorOutcome(toolName, args, '图像生成失败：服务端未返回图片地址')
      return {
        status: 'success',
        toolName,
        args,
        result: { image_url: imageUrl },
        content: `已生成图像：${text}\n\n![生成图像](${markdownMediaUrl(imageUrl)})`,
      }
    } catch (e) {
      if (isAbortError(e, signal)) return errorOutcome(toolName, args, '已停止生成')
      return errorOutcome(toolName, args, e instanceof Error ? e.message : '图像生成失败')
    }
  }

  if (kind === 'video') {
    try {
      const create = await fetchApi<AgnesVideoTask>('/api/ai/agnes/video', {
        method: 'POST',
        body: JSON.stringify({ model, prompt: text, mode: 'text' }),
        ...(signal ? { signal } : {}),
      })
      throwIfAborted(signal)
      if (!create.success) return errorOutcome(toolName, args, create.error || '视频任务创建失败')
      const taskId = create.data?.taskId ?? ''
      if (!taskId) return errorOutcome(toolName, args, '视频任务创建失败：未返回 taskId')
      const runningArgs = { ...args, task_id: taskId }
      for (let i = 0; i < 40; i += 1) {
        await sleepAbortable(4_000, signal)
        const r = await fetchApi<AgnesVideoTask>(
          `/api/ai/agnes/video/tasks/${encodeURIComponent(taskId)}`,
          { ...(signal ? { signal } : {}) },
        )
        throwIfAborted(signal)
        if (!r.success) return errorOutcome(toolName, runningArgs, r.error || '视频任务查询失败')
        const rawVideoUrl = r.data?.result?.video_url || r.data?.result?.videoUrl
        if (rawVideoUrl) {
          // 本地免费视频通道返回站内 `/uploads/...` 相对路径，必须补成 RN 可直接播放的绝对地址。
          const videoUrl = resolveFileUrl(rawVideoUrl)
          return {
            status: 'success',
            toolName,
            args: runningArgs,
            result: { video_url: videoUrl, task_id: taskId },
            content: `已生成视频：${text}\n\n[播放视频](${markdownMediaUrl(videoUrl)})`,
          }
        }
        if (r.data?.status === 'failed') {
          return errorOutcome(toolName, runningArgs, '视频生成失败（上游任务失败）')
        }
      }
      return errorOutcome(toolName, runningArgs, '视频生成超时（160 秒未出片）')
    } catch (e) {
      if (isAbortError(e, signal)) return errorOutcome(toolName, args, '已停止生成')
      return errorOutcome(toolName, args, e instanceof Error ? e.message : '视频生成失败')
    }
  }

  if (kind === 'speech') {
    try {
      const engine = freeSpeechEngineOfModel(model) ?? 'edge'
      const audio = await fetchTextToSpeechAudio(text, 'longxiaoxia', {
        model,
        engine,
        ...(signal ? { signal } : {}),
      })
      throwIfAborted(signal)
      const ext = audio.type.includes('wav') ? 'wav' : 'mp3'
      const audioFile = new File(Paths.cache, `media-tts-${Date.now()}.${ext}`)
      audioFile.write(new Uint8Array(await audio.arrayBuffer()))
      const up = await uploadFileMultipart({
        uri: audioFile.uri,
        type: audio.type || 'audio/mpeg',
        name: `speech.${ext}`,
      })
      throwIfAborted(signal)
      if (!up.success || !up.data?.path) {
        return errorOutcome(
          toolName,
          args,
          up.success ? '语音上传失败：未返回地址' : up.error || '语音上传失败',
        )
      }
      const audioUrl = resolveFileUrl(up.data.path)
      return {
        status: 'success',
        toolName,
        args,
        result: { audio_url: audioUrl, text, model, engine },
        content: `已生成语音：${text}\n\n[播放语音](${markdownMediaUrl(audioUrl)})`,
      }
    } catch (e) {
      if (isAbortError(e, signal)) return errorOutcome(toolName, args, '已停止生成')
      return errorOutcome(toolName, args, e instanceof Error ? e.message : '语音合成失败')
    }
  }

  // ASR / OCR：本地离线引擎
  const input = pickInputFile(kind, files)
  const label = kind === 'ocr' ? '图片' : '音频'
  if (!input) {
    return errorOutcome(
      toolName,
      args,
      `请先在输入框上传${label}附件，再发送；当前选中的是本地离线${kind === 'ocr' ? ' OCR' : '语音识别'}模型「${model}」，识别过程零费用。`,
    )
  }
  try {
    throwIfAborted(signal)
    if (kind === 'asr') {
      const transcript = await voiceSttFromFileUri(input.url)
      throwIfAborted(signal)
      if (!transcript.trim()) return errorOutcome(toolName, args, '未识别到语音内容')
      return {
        status: 'success',
        toolName,
        args: { ...args, attachment: input.filename ?? label },
        result: { text: transcript, transcript, model, engine: 'sensevoice' },
        content: `已转写语音：\n${transcript}`,
      }
    }
    const imageName = input.filename ?? `chat-image-${Date.now()}.jpg`
    const up = await uploadFileMultipart({
      uri: input.url,
      type: 'image/jpeg',
      name: imageName,
    })
    throwIfAborted(signal)
    if (!up.success || !up.data?.id) {
      return errorOutcome(
        toolName,
        args,
        up.success ? '图片上传失败：未返回文件标识' : up.error || '图片上传失败',
      )
    }
    const res = await fetchApi<{ text?: string; model?: string; engine?: string; layout?: string }>(
      '/api/ai/media/recognize',
      {
        method: 'POST',
        body: JSON.stringify({ file_id: up.data.id, kind: 'ocr', model }),
        ...(signal ? { signal } : {}),
      },
    )
    throwIfAborted(signal)
    if (!res.success) return errorOutcome(toolName, args, res.error || '图片文字识别失败')
    const recognized = (res.data?.text ?? '').trim()
    if (!recognized) return errorOutcome(toolName, args, '未识别到文字')
    return {
      status: 'success',
      toolName,
      args: { ...args, attachment: imageName },
      result: {
        text: recognized,
        model: res.data?.model || model,
        engine: res.data?.engine || 'rapidocr',
        ...(res.data?.layout ? { layout: res.data.layout } : {}),
      },
      content: `已识别图片文字：\n${recognized}`,
    }
  } catch (e) {
    if (isAbortError(e, signal)) return errorOutcome(toolName, args, '已停止生成')
    return errorOutcome(
      toolName,
      args,
      e instanceof Error ? e.message : kind === 'ocr' ? '图片文字识别失败' : '语音转写失败',
    )
  }
}
