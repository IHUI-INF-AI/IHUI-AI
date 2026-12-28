// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 通用文件节点(file:asset)跨端数据契约。
 *
 * 无限画布上的真实文件(文档、PDF、Office、图片、音视频、压缩包、3D、字体等)
 * 都落成同一个 file:asset 节点;字节仍由既有上传/文件链承载,本文件只负责:
 *  - 规范化文件地址与元数据(AI 落节点、Web 上传、RN 上传、API 读取共用同一口径);
 *  - 生成两端一致的卡片摘要与文件名/大小展示。
 * 判型表仍在 Web `lib/file-preview-kind`(统一预览链唯一真相源),这里不复制第二张格式表。
 */

import { CANVAS_FILE_NODE_TYPE } from './constants'
import type { CanvasNode } from './types'

const MAX_FILE_NAME_CHARS = 240
const MAX_FILE_URL_CHARS = 2048
const MAX_MIME_CHARS = 120
const MAX_FILE_ID_CHARS = 120

/** 节点上保存的文件元数据(所有字段都来自真实上传结果或 AI 传入的合法链接) */
export interface CanvasFileNodeInfo {
  readonly url: string
  readonly filename: string
  readonly mimeType: string
  readonly size: number
  readonly workspaceFileId: string
  readonly source: string
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function finiteSizeOf(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value)
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed) && parsed > 0) return Math.floor(parsed)
  }
  return 0
}

/**
 * 规范化文件地址:
 *  - `/uploads/...` 与 `/api/...` 站内路径原样保留;
 *  - 可信域(aizhs.top 及其子域、本机开发地址)的 `/uploads/...` 绝对地址收成站内 `/uploads/...`
 *    (与媒体节点同口径,Web 端只代理同源 `/uploads/*`);
 *  - 其它 http(s) 链接保持原样(外部域名即便路径含 `/uploads` 也绝不改写,避免误指向本站);
 *  - `javascript:`、`data:`、`blob:`、协议相对 `//host` 等一律拒绝,避免不可持久化或危险地址落库。
 */
function isTrustedUploadHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return (
    host === 'aizhs.top' ||
    host.endsWith('.aizhs.top') ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host === '::1'
  )
}

export function normalizeCanvasFileUrl(raw: unknown): string {
  const value = textOf(raw)
  if (!value || value.length > MAX_FILE_URL_CHARS) return ''
  if (value.startsWith('//')) return ''
  if (value.startsWith('/')) {
    if (/\s/.test(value)) return ''
    return value
  }
  if (!/^https?:\/\//i.test(value)) return ''
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return ''
    if (isTrustedUploadHost(parsed.hostname) && parsed.pathname.startsWith('/uploads/')) {
      return `${parsed.pathname}${parsed.search}`
    }
    return value
  } catch {
    return ''
  }
}

/** 从地址推导展示文件名(去掉查询串,解码失败则保留原样) */
export function canvasFileNameFromUrl(url: string): string {
  const clean = url.split(/[?#]/, 1)[0] ?? ''
  const base = clean.split('/').filter(Boolean).pop() ?? ''
  if (!base) return '未命名文件'
  try {
    return decodeURIComponent(base).slice(0, MAX_FILE_NAME_CHARS)
  } catch {
    return base.slice(0, MAX_FILE_NAME_CHARS)
  }
}

/** 取文件扩展名(小写、不带点;只认最后一个点后的字母数字,避免把 .env 当扩展名) */
export function canvasFileExtOf(filename: string): string {
  const name = filename.trim().toLowerCase()
  const dot = name.lastIndexOf('.')
  if (dot <= 0 || dot === name.length - 1) return ''
  const ext = name.slice(dot + 1)
  return /^[a-z0-9]{1,16}$/.test(ext) ? ext : ''
}

/** 把上传结果/AI 参数/画布节点 data 统一收成文件节点元数据 */
export function canvasFileNodeInfoOf(
  input: Record<string, unknown> | CanvasNode | null | undefined,
): CanvasFileNodeInfo {
  const data =
    input &&
    typeof input === 'object' &&
    'data' in input &&
    input.data &&
    typeof input.data === 'object'
      ? (input.data as Record<string, unknown>)
      : ((input ?? {}) as Record<string, unknown>)
  const url = normalizeCanvasFileUrl(data.url ?? data.src ?? data.path)
  const explicitName = textOf(data.filename) || textOf(data.name) || textOf(data.fileName)
  const filename = (explicitName || (url ? canvasFileNameFromUrl(url) : '')).slice(
    0,
    MAX_FILE_NAME_CHARS,
  )
  return {
    url,
    filename,
    mimeType: textOf(data.mimeType).slice(0, MAX_MIME_CHARS),
    size: finiteSizeOf(data.size),
    workspaceFileId: (textOf(data.workspaceFileId) || textOf(data.fileId)).slice(
      0,
      MAX_FILE_ID_CHARS,
    ),
    source: textOf(data.source),
  }
}

/** 生成写回节点 data 的标准字段(AI 落节点与两端上传共用) */
export function canvasFileNodeData(
  input: Record<string, unknown> | CanvasFileNodeInfo,
): Record<string, unknown> {
  const info = canvasFileNodeInfoOf(input as Record<string, unknown>)
  const data: Record<string, unknown> = {
    url: info.url,
    filename: info.filename,
    mimeType: info.mimeType,
    size: info.size,
  }
  if (info.workspaceFileId) data.workspaceFileId = info.workspaceFileId
  if (info.source) data.source = info.source
  return data
}

/** 文件大小展示(两端同口径,不依赖 i18n 运行时) */
export function formatCanvasFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
  }
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
}

/** 文件节点是否为 file:asset 且已有真实文件 */
export function isCanvasFileNodeWithAsset(node: CanvasNode | null | undefined): boolean {
  if (!node || node.type !== CANVAS_FILE_NODE_TYPE) return false
  return Boolean(canvasFileNodeInfoOf(node).url)
}

export function isCanvasFileNodeType(type: string): boolean {
  return type === CANVAS_FILE_NODE_TYPE
}

/** 文件节点卡片摘要(Web/RN/小程序同源):文件名 · 大小 · 格式/待绑定 */
export function canvasFileNodeSummaryOf(node: CanvasNode): string {
  const info = canvasFileNodeInfoOf(node)
  if (!info.url) return '点按上传文件或绑定文件地址'
  const ext = canvasFileExtOf(info.filename)
  const sizeText = formatCanvasFileSize(info.size)
  return [info.filename || '未命名文件', ext ? ext.toUpperCase() : '', sizeText]
    .filter(Boolean)
    .join(' · ')
}
