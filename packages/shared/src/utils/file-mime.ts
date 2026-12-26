// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全仓 MIME 唯一源(2026-12-14 立)。
 *
 * 分工:
 *  - `UPLOAD_MIME_ALIASES_BY_EXT` = 上传准入的扩展名 → 允许的 MIME 列表(服务端安全闸的基准);
 *  - `UPLOAD_DOCUMENT/IMAGE/VIDEO/AUDIO_MIME_BY_EXT` = 按档族拆开的 canonical 面;
 *  - `MIME_BY_EXT` = 全档 canonical MIME(含仅浏览器渲染/文本导出需要的扩展名);
 *  - `mimeOfFile` / `mimeOfExt` / `extOfMime` / `textMimeOfExt` 是唯一取 MIME 的入口。
 *
 * 任何端不得再写第二张 `MIME_BY_EXT` / `EXT_BY_MIME` / `MIME_BY_EXTENSION`。
 * 上传准入键集由 `upload-policy.ts` 从本表派生,禁止再维护第二份扩展名数组。
 */
import { fileExtOf } from './file-ext'

/** 上传准入的扩展名 → 允许的 MIME(首项为 canonical;与旧 EXT_MIME_MAP 逐项一致)。 */
export const UPLOAD_MIME_ALIASES_BY_EXT: Record<string, string[]> = {
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  gif: ['image/gif'],
  webp: ['image/webp'],
  bmp: ['image/bmp', 'image/x-bmp', 'image/x-ms-bmp'],
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  txt: ['text/plain'],
  csv: ['text/csv', 'text/plain'],
  tsv: ['text/tab-separated-values', 'text/plain'],
  json: ['application/json', 'text/json', 'text/plain'],
  ibase: ['application/json', 'text/json', 'text/plain'],
  zip: ['application/zip', 'application/x-zip-compressed'],
  md: ['text/markdown', 'text/plain'],
  markdown: ['text/markdown', 'text/x-markdown', 'text/plain'],
  text: ['text/plain'],
  m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  mp3: ['audio/mpeg', 'audio/mp3'],
  wav: ['audio/wav', 'audio/x-wav', 'audio/vnd.wave'],
  aac: ['audio/aac', 'audio/aacp'],
  ogg: ['audio/ogg', 'application/ogg', 'audio/x-ogg'],
  flac: ['audio/flac', 'audio/x-flac'],
  mp4: ['video/mp4', 'audio/mp4', 'application/mp4'],
  webm: ['video/webm', 'audio/webm'],
  m4v: ['video/x-m4v', 'video/mp4', 'application/mp4'],
  mov: ['video/quicktime', 'video/mov'],
  odt: ['application/vnd.oasis.opendocument.text'],
  odp: ['application/vnd.oasis.opendocument.presentation'],
  ods: ['application/vnd.oasis.opendocument.spreadsheet'],
  rtf: ['application/rtf', 'text/rtf'],
  epub: ['application/epub+zip'],
}

/** 上传档按族拆分的 canonical MIME(供选择器/分型使用)。 */
export const UPLOAD_DOCUMENT_MIME_BY_EXT: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  ibase: 'application/json',
  zip: 'application/zip',
  md: 'text/markdown',
  markdown: 'text/markdown',
  text: 'text/plain',
  odt: 'application/vnd.oasis.opendocument.text',
  odp: 'application/vnd.oasis.opendocument.presentation',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  rtf: 'application/rtf',
  epub: 'application/epub+zip',
}

/** 文档档 canonical MIME 去重集:文件选择器直接取,不得再写第二份 MIME 数组。 */
export const UPLOAD_DOCUMENT_MIMES: readonly string[] = Object.freeze([
  ...new Set(Object.values(UPLOAD_DOCUMENT_MIME_BY_EXT)),
])

export const UPLOAD_IMAGE_MIME_BY_EXT: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
}

export const UPLOAD_VIDEO_MIME_BY_EXT: Readonly<Record<string, string>> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
}

export const UPLOAD_AUDIO_MIME_BY_EXT: Readonly<Record<string, string>> = {
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
}

/** 仅渲染/文本导出需要的档(不在上传白名单;不得据此放行上传)。 */
const RENDER_ONLY_MIME_BY_EXT: Readonly<Record<string, string>> = {
  svg: 'image/svg+xml',
  avif: 'image/avif',
  ico: 'image/x-icon',
  heic: 'image/heic',
  heif: 'image/heif',
  html: 'text/html',
  htm: 'text/html',
  log: 'text/plain',
  jsonl: 'application/x-ndjson',
  xml: 'application/xml',
  yaml: 'application/yaml',
  yml: 'application/yaml',
}

/** 全档 canonical MIME(上传档 + 仅渲染档)。 */
export const MIME_BY_EXT: Readonly<Record<string, string>> = {
  ...UPLOAD_DOCUMENT_MIME_BY_EXT,
  ...UPLOAD_IMAGE_MIME_BY_EXT,
  ...UPLOAD_VIDEO_MIME_BY_EXT,
  ...UPLOAD_AUDIO_MIME_BY_EXT,
  ...RENDER_ONLY_MIME_BY_EXT,
}

/** canonical MIME → 首选扩展名(无点;固定首选,避免同名 MIME 的多个扩展名+jitter)。 */
const EXT_BY_CANONICAL_MIME: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(MIME_BY_EXT).map(([ext, mime]) => [mime.toLowerCase(), ext]),
  ),
  'text/plain': 'txt',
  'text/markdown': 'md',
  'image/jpeg': 'jpg',
  'application/zip': 'zip',
}

/** 服务端/客户端常见的非 canonical MIME 别名(只用于反查扩展名,不进上传白名单)。 */
const EXT_BY_MIME_ALIAS: Readonly<Record<string, string>> = {
  'image/jpg': 'jpg',
  'image/pjpeg': 'jpg',
  'image/x-png': 'png',
  'image/x-icon': 'ico',
  'application/x-zip-compressed': 'zip',
  'text/x-markdown': 'md',
  'audio/x-m4a': 'm4a',
  'audio/mp3': 'mp3',
  'audio/x-wav': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/x-ogg': 'ogg',
  'audio/x-flac': 'flac',
  'video/x-m4v': 'm4v',
  'video/mov': 'mov',
}

/** 扩展名(可带点/可带路径)→ canonical MIME;未登记返回 fallback。 */
export function mimeOfExt(ext: string, fallback = 'application/octet-stream'): string {
  const key = ext.toLowerCase().replace(/^\./, '')
  return MIME_BY_EXT[key] ?? fallback
}

/** 文件名/路径/URL → canonical MIME;未登记返回 fallback。 */
export function mimeOfFile(
  name: string | null | undefined,
  fallback = 'application/octet-stream',
): string {
  return mimeOfExt(fileExtOf(name ?? ''), fallback)
}

/** MIME → 首选扩展名(无点);忽略 charset 等参数;未登记返回空串。 */
export function extOfMime(mime: string | null | undefined): string {
  const normalized = (mime ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
  return EXT_BY_CANONICAL_MIME[normalized] ?? EXT_BY_MIME_ALIAS[normalized] ?? ''
}

/** 图片档 canonical MIME;非图片档(含未知)返回 fallback。 */
export function imageMimeOfFile(name: string | null | undefined, fallback = 'image/jpeg'): string {
  const mime = mimeOfFile(name, fallback)
  return mime.startsWith('image/') ? mime : fallback
}

/** 文本导出用 MIME(统一带 charset=utf-8);未知文本档回退 text/plain。 */
export function textMimeOfExt(ext: string): string {
  const mime = mimeOfExt(ext, 'text/plain')
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/x-ndjson' ||
    mime === 'application/xml' ||
    mime === 'application/yaml'
  ) {
    return `${mime};charset=utf-8`
  }
  return 'text/plain;charset=utf-8'
}

/** 上传准入键集(唯一派生入口;upload-policy 直接用,不再维护第二份数组)。 */
export const UPLOAD_MIME_EXTS: readonly string[] = Object.freeze(
  Object.keys(UPLOAD_MIME_ALIASES_BY_EXT),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
