// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序聊天页非对话媒体模型执行器（与 Web / RN 共用同一份模态判型）。
 *
 * 选中图像/视频/语音合成/语音识别/OCR 模型时不再只回一句“非对话模型”提示，而是复用
 * 既有真实通道：Sana/Agnes 图像、Agnes 视频、本地 Piper/Edge 语音、本地 SenseVoice 转写、
 * 本地 RapidOCR 识图；全程零付费，不把媒体模型送进 /chat/completions。
 */

import Taro from '@tarojs/taro'
import { generateAgnesVideo, generateImage, getAgnesVideoTask, post } from '@/api'
import {
  freeSpeechEngineOfModel,
  markdownMediaUrl,
  mediaModelUnavailableReason,
  mediaToolNameOfKind,
  type MediaModelKind,
} from '@ihui/shared/chat/media-model'
import { voiceSttFromTaro } from '@ihui/api-client/endpoints/voice-stt.taro'
import type { InputFileItem } from '@/components'
import { BASE_URL } from '@/utils/api-config'
import { getToken } from '@/utils/auth'
import { uploadFormFile } from '@/utils/upload-image'
import { resolveWebAssetUrl } from '@/utils/web-asset-url'

const AUDIO_EXT_RE = /\.(wav|mp3|m4a|aac|ogg|opus|flac|webm|amr|silk|pcm)$/i
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|bmp|tiff?|gif)$/i
const VIDEO_POLL_INTERVAL_MS = 4_000
const VIDEO_POLL_MAX_TRIES = 40

export interface MediaChatOutcome {
  status: 'success' | 'error'
  toolName: string
  args: Record<string, unknown>
  result: Record<string, unknown>
  error?: string
  content: string
}

/** 站内 `/uploads/...` 相对地址补成小程序可渲染的绝对地址；已是绝对地址原样返回。 */
function resolveMediaUrl(url: string): string {
  return resolveWebAssetUrl(url) ?? url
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

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) return new Promise((resolve) => setTimeout(resolve, ms))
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

function pickInputFile(kind: 'asr' | 'ocr', files: readonly InputFileItem[]): InputFileItem | null {
  if (kind === 'ocr') {
    return (
      files.find((f) => f.fileType === 'image') ??
      files.find((f) => IMAGE_EXT_RE.test(f.imgUrl)) ??
      null
    )
  }
  return (
    files.find((f) => f.fileType === 'audio') ??
    files.find((f) => AUDIO_EXT_RE.test(f.filename ?? f.imgUrl)) ??
    null
  )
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

export async function executeMediaModelChat(params: {
  text: string
  model: string
  kind: MediaModelKind
  files: readonly InputFileItem[]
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
      const res = await generateImage({ prompt: text, model })
      throwIfAborted(signal)
      const imageUrl = res?.url || ''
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
      const ack = await generateAgnesVideo({ prompt: text, model, mode: 'text' })
      throwIfAborted(signal)
      const taskId = ack?.taskId ?? ''
      if (!taskId) return errorOutcome(toolName, args, '视频任务创建失败：未返回 taskId')
      const runningArgs = { ...args, task_id: taskId }
      for (let i = 0; i < VIDEO_POLL_MAX_TRIES; i += 1) {
        await sleep(VIDEO_POLL_INTERVAL_MS, signal)
        const task = await getAgnesVideoTask(taskId)
        throwIfAborted(signal)
        const result = task?.result as Record<string, unknown> | null | undefined
        const rawVideoUrl =
          (typeof result?.video_url === 'string' && result.video_url) ||
          (typeof result?.videoUrl === 'string' && result.videoUrl) ||
          ''
        if (rawVideoUrl) {
          // 本地免费视频通道返回 `/uploads/...` 相对路径；不补全会既不能播放也写不出可回看的链接。
          const videoUrl = resolveMediaUrl(rawVideoUrl)
          return {
            status: 'success',
            toolName,
            args: runningArgs,
            result: { video_url: videoUrl, task_id: taskId },
            content: `已生成视频：${text}\n\n[播放视频](${markdownMediaUrl(videoUrl)})`,
          }
        }
        if (task?.status === 'failed') {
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
      const token = getToken()
      const res = await new Promise<{ statusCode: number; data: ArrayBuffer | string }>(
        (resolve, reject) => {
          let cleanup: () => void = () => {}
          const task = Taro.request({
            url: `${BASE_URL.replace(/\/$/, '')}/ai/audio/speech`,
            method: 'POST',
            responseType: 'arraybuffer',
            header: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              'X-Requested-With': 'XMLHttpRequest',
            },
            data: {
              text,
              voice_id: 'longxiaoxia',
              response_format: 'mp3',
              model,
              engine,
            },
            success: (r) => {
              cleanup()
              resolve({ statusCode: r.statusCode, data: r.data as ArrayBuffer | string })
            },
            fail: (err) => {
              cleanup()
              reject(new Error(err?.errMsg || '语音合成请求失败'))
            },
          })
          if (signal) {
            const onAbort = (): void => {
              task.abort()
            }
            if (signal.aborted) onAbort()
            else {
              signal.addEventListener('abort', onAbort, { once: true })
              cleanup = () => signal.removeEventListener('abort', onAbort)
            }
          }
        },
      )
      throwIfAborted(signal)
      if (res.statusCode < 200 || res.statusCode >= 300) {
        let msg = `语音合成失败(${res.statusCode})`
        if (typeof res.data === 'string') {
          try {
            const parsed = JSON.parse(res.data) as { message?: string; error?: string }
            msg = parsed.message || parsed.error || msg
          } catch {
            /* 非 JSON 错误体 */
          }
        }
        return errorOutcome(toolName, args, msg)
      }
      const audioData = res.data
      if (!(audioData instanceof ArrayBuffer) || audioData.byteLength === 0) {
        return errorOutcome(toolName, args, '语音合成失败：服务端未返回音频数据')
      }
      const fs = Taro.getFileSystemManager()
      // Piper 返回 WAV、Edge 返回 MP3；扩展名与真实字节保持一致，
      // 并复用表单上传拿站内公开地址（旧 uploadImage 走 /files/upload 且固定 img_ 前缀）。
      const ext = engine === 'piper' ? 'wav' : 'mp3'
      const tempPath = `${Taro.env.USER_DATA_PATH}/media-tts-${Date.now()}.${ext}`
      fs.writeFileSync(tempPath, audioData)
      const uploaded = await uploadFormFile(tempPath, {
        fileName: `speech-${Date.now()}.${ext}`,
        url: '/files/upload/form',
      })
      throwIfAborted(signal)
      const rawAudioUrl = uploaded.path || uploaded.url
      if (!rawAudioUrl) return errorOutcome(toolName, args, '语音上传失败：未返回音频地址')
      const audioUrl = resolveMediaUrl(rawAudioUrl)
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
      const transcript = await voiceSttFromTaro(input.imgUrl, { language: 'zh' })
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
    const uploaded = await uploadFormFile(input.imgUrl, {
      fileName: input.filename || `chat-image-${Date.now()}.jpg`,
      url: '/files/upload/form',
    })
    throwIfAborted(signal)
    const res = await post<{
      text?: string
      model?: string
      engine?: string
      layout?: string
    }>('/ai/media/recognize', { file_id: uploaded.id, kind: 'ocr', model })
    throwIfAborted(signal)
    const recognized = (res?.text ?? '').trim()
    if (!recognized) return errorOutcome(toolName, args, '未识别到文字')
    return {
      status: 'success',
      toolName,
      args: { ...args, attachment: input.filename || label },
      result: {
        text: recognized,
        model: res?.model || model,
        engine: res?.engine || 'rapidocr',
        ...(res?.layout ? { layout: res.layout } : {}),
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
