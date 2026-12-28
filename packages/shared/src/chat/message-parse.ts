// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 消息富内容解析 —— 跨端唯一实现（2026-12-23 从 mobile-rn 下沉到 shared）。
 *
 * 消息模型为纯文本 content，前端解析：
 *   ① ```lang\n...\n``` → code 段
 *   ② http(s) 图片 URL → image 段
 *   ③ [语音] <音频URL> <秒> → audio 段
 *   ④ `<video src="…" controls></video>` 整行 → video 段
 *   ⑤ 其余 → text 段
 */
import { safeMediaUrl } from './user-message-parts'

export type ContentSegment =
  | { type: 'text'; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'image'; url: string }
  | { type: 'audio'; url: string; durationSec: number }
  | { type: 'video'; url: string }

const IMAGE_URL_RE = /(https?:\/\/[^\s)]+\.(?:png|jpe?g|gif|webp)(?:\?[^\s)]*)?)/i
const VOICE_MARKER_RE =
  /\[语音\]\s*(https?:\/\/[^\s)]+\.(?:m4a|mp3|wav|aac|ogg|opus)(?:\?[^\s)]*)?)(?:\s+(\d{1,3}))?/gi
const VIDEO_LINE_RE = /^<video src="([^"]*)" controls><\/video>[ \t]*$/gm

/** 解析消息 content 为分段（代码块优先，再切视频/语音标记/图片 URL，其余文本） */
export function parseMessageContent(content: string): ContentSegment[] {
  if (!content) return []
  const segments: ContentSegment[] = []
  const codeRe = /```([\w+#.-]*)\r?\n([\s\S]*?)```/g
  let lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = codeRe.exec(content)) !== null) {
    if (m.index > lastIndex) pushTextSegments(segments, content.slice(lastIndex, m.index))
    const codeBody = m[2] ?? ''
    segments.push({ type: 'code', language: m[1] || '', code: codeBody.replace(/(?<!\r)\n$/, '') })
    lastIndex = m.index + m[0].length
  }
  if (lastIndex < content.length) pushTextSegments(segments, content.slice(lastIndex))
  return segments
}

function pushTextSegments(segments: ContentSegment[], text: string): void {
  let cursor = 0
  VIDEO_LINE_RE.lastIndex = 0
  let vd: RegExpExecArray | null
  while ((vd = VIDEO_LINE_RE.exec(text)) !== null) {
    if (vd.index > cursor) pushVoiceSegments(segments, text.slice(cursor, vd.index))
    const url = safeMediaUrl(vd[1] ?? '')
    segments.push(url ? { type: 'video', url } : { type: 'text', text: vd[0] })
    cursor = vd.index + (vd[0]?.length ?? 0)
  }
  if (cursor < text.length) pushVoiceSegments(segments, text.slice(cursor))
}

/**
 * 语音与图片的切法不同：VOICE_MARKER_RE 带 g（游标 + 原串），
 * IMAGE_URL_RE 不带 g（切串）；禁止互相抄，否则要么漏段要么死循环。
 */
function pushVoiceSegments(segments: ContentSegment[], text: string): void {
  let cursor = 0
  VOICE_MARKER_RE.lastIndex = 0
  let vm: RegExpExecArray | null
  while ((vm = VOICE_MARKER_RE.exec(text)) !== null) {
    if (vm.index > cursor) pushTextAndImages(segments, text.slice(cursor, vm.index))
    const url = vm[1] ?? ''
    if (url) segments.push({ type: 'audio', url, durationSec: Number(vm[2] ?? 0) })
    cursor = vm.index + (vm[0]?.length ?? 0)
  }
  if (cursor < text.length) pushTextAndImages(segments, text.slice(cursor))
}

function pushTextAndImages(segments: ContentSegment[], text: string): void {
  let rest = text
  let im: RegExpExecArray | null
  while ((im = IMAGE_URL_RE.exec(rest)) !== null) {
    if (im.index > 0) segments.push({ type: 'text', text: rest.slice(0, im.index) })
    const url = im[1] ?? ''
    if (url) segments.push({ type: 'image', url })
    rest = rest.slice(im.index + (im[0]?.length ?? 0))
  }
  if (rest) segments.push({ type: 'text', text: rest })
}