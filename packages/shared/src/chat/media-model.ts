// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 非对话媒体模型（图像 / 视频 / 语音合成 / 语音识别 / OCR）的跨端单一判型源。
 *
 * Web、RN、小程序聊天页共用这里的 modal 分类与通道准入，客户端只负责把结果渲染成
 * 工具卡；服务端通道是否接通由本模块的 unavailableReason 统一表态，三端不再各写一份
 * 正则和说明文案（历史漂移导致 Sana / RapidOCR 在 Web 被误送聊天补全）。
 */

import { isExecutableMediaModel } from '../constants/model-catalog'

export type MediaModelKind = 'image' | 'video' | 'speech' | 'asr' | 'ocr'

/** 图像档命名特征：image / imagen / seedream / flux / recraft / dall-e / ideogram / stable-diffusion / sana */
const IMAGE_ID_RE =
  /(^|[/_.-])(image|imagen|seedream|flux|recraft|dall-?e|ideogram|stable-diffusion|sana)([/_.-]|$)/i
/** 视频档命名特征：video / sora / kling / seedance / veo / runway / luma / pixverse / vidu */
const VIDEO_ID_RE = /(^|[/_.-])(video|sora|kling|seedance|veo|runway|luma|pixverse|vidu)([/_.-]|$)/i
/**
 * 语音合成档：只认明确的 TTS 词根，不再用 audio / voice 泛词——
 * `gpt-4o-audio-preview`、`qwen-omni-voice-preview` 等音频对话模型仍归对话链路。
 */
const SPEECH_ID_RE = /(^|[/_.-])(tts|speech|cosyvoice|melotts)([/_.-]|$)/i
/** 语音识别档：asr / whisper / paraformer / transcribe / sensevoice */
const ASR_ID_RE = /(^|[/_.-])(asr|whisper|paraformer|transcribe|sensevoice)([/_.-]|$)/i
/** OCR 档：ocr / paddleocr / tesseract / rapidocr */
const OCR_ID_RE = /(^|[/_.-])(ocr|paddleocr|tesseract|rapidocr)([/_.-]|$)/i

const PIPER_ID_RE = /(^|[/_.-])piper([/_.-]|$)/i
const EDGE_ID_RE = /(^|[/_.-])(edge|xiaoxiao)([/_.-]|$)/i

/** 取裸模型名（去掉 provider 前缀），用于通道判定。 */
export function bareMediaModelId(modelId: string): string {
  const id = modelId.trim().toLowerCase()
  return id.slice(id.lastIndexOf('/') + 1)
}

/** 判定模型属于哪个媒体模态；非媒体模型返回 null（照常走对话链路）。 */
export function mediaKindOfModel(modelId: string | null | undefined): MediaModelKind | null {
  const id = (modelId ?? '').trim()
  if (!id || id === 'auto') return null
  // 先判视频再判图像：`xxx-video-image-edit` 这类混写按视频优先（视频通道更窄）。
  if (VIDEO_ID_RE.test(id)) return 'video'
  if (IMAGE_ID_RE.test(id)) return 'image'
  if (ASR_ID_RE.test(id)) return 'asr'
  if (SPEECH_ID_RE.test(id)) return 'speech'
  if (OCR_ID_RE.test(id)) return 'ocr'
  return null
}

/** 免费语音合成通道：仅本地 Piper / Edge 两款，返回给服务端的 engine 名。 */
export function freeSpeechEngineOfModel(modelId: string): 'piper' | 'edge' | null {
  const bare = bareMediaModelId(modelId)
  if (PIPER_ID_RE.test(bare)) return 'piper'
  if (EDGE_ID_RE.test(bare)) return 'edge'
  return null
}

/** 该模态档此刻没有可执行通道时返回明确说明；返回 null = 可继续执行。 */
export function mediaModelUnavailableReason(kind: MediaModelKind, model: string): string | null {
  const bare = bareMediaModelId(model)
  if (kind === 'image') {
    if (isExecutableMediaModel(bare, 'image')) return null
    return `图像模型「${model}」当前没有接通的生成通道（可真实出图的为 gpt-image- 系列、Agnes 与免费 Sana）。请选用「图像」分组里的可用模型。`
  }
  if (kind === 'video') {
    // 复用目录单一真相源：agnes-video-2.5 / 2.5-flash 等禁用档不再被放行。
    if (isExecutableMediaModel(bare, 'video')) return null
    return `视频模型「${model}」当前没有接通的生成通道（可真实出片的为 Agnes 与本地 Agnes 视频模型）。请选用「视频生成」分组里的可用模型。`
  }
  if (kind === 'speech') {
    if (freeSpeechEngineOfModel(model)) return null
    return `语音模型「${model}」未接入零付费通道（当前免费可用的是本地 Piper 与 Edge 语音）。请选用「语音合成」分组里的本地免费模型。`
  }
  if (kind === 'asr') {
    if (bare.startsWith('sensevoice')) return null
    return `语音识别模型「${model}」当前没有接入零付费转写通道（免费可用的是本地 SenseVoice 离线引擎，模型名含 sensevoice）。请选用「语音识别」分组里的本地免费模型。`
  }
  if (bare.includes('rapidocr')) return null
  return `文字识别模型「${model}」当前没有接入零付费识别通道（免费可用的是本地 RapidOCR 离线引擎，模型名含 rapidocr）。请选用「文字识别」分组里的本地免费模型。`
}

/** 给聊天工具卡使用的工具名（Web 工具卡、RN/小程序 toolCalls 折叠共用）。 */
export function mediaToolNameOfKind(kind: MediaModelKind): string {
  if (kind === 'image') return 'image_generation'
  if (kind === 'video') return 'video_generation'
  if (kind === 'speech') return 'voice_tts'
  if (kind === 'asr') return 'voice_stt'
  return 'ocr'
}

/** Markdown 图片/链接目标里的圆括号转义，避免带括号的媒体地址把语法截断（三端共用）。 */
export function markdownMediaUrl(url: string): string {
  return url.replace(/\(/g, '%28').replace(/\)/g, '%29')
}
