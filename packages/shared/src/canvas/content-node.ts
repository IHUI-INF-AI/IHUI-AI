/**
 * 画布内容节点(文本/脚本/图片/视频/音频/文件)的内容上下文单一真相源。
 *
 * 有内容的内容节点可以作为上游被运行:runCanvasContentNode 把内容整理成
 * CanvasContentContext 写回节点 data 并作为 upstreamOutput 推给下游,
 * 下游功能调用节点 args 或功能界面节点 path/params 用 {{upstream.output.xxx}} 引用。
 */

import { CANVAS_FILE_NODE_TYPE } from './constants'
import { canvasFileNodeInfoOf, canvasFileNameFromUrl } from './file-node'

/** 可输出内容上下文的节点类型(创作节点 + 通用文件节点) */
export const CANVAS_CONTENT_NODE_TYPES = [
  'text',
  'script',
  'image',
  'video',
  'audio',
  CANVAS_FILE_NODE_TYPE,
] as const

export type CanvasContentNodeType = (typeof CANVAS_CONTENT_NODE_TYPES)[number]

export type CanvasContentKind = 'text' | 'script' | 'image' | 'video' | 'audio' | 'file'

/** 内容节点输出给下游的上下文(同时写入 data.runOutput 与 upstreamOutput.output) */
export type CanvasContentContext =
  | {
      readonly kind: 'text' | 'script'
      readonly title: string
      readonly text: string
      readonly chars: number
    }
  | {
      readonly kind: 'image' | 'video' | 'audio'
      readonly title: string
      readonly url: string
      readonly prompt: string
    }
  | {
      readonly kind: 'file'
      readonly title: string
      readonly url: string
      readonly filename: string
      readonly mimeType: string
      readonly size: number
    }

export function isCanvasContentNodeType(type: string): type is CanvasContentNodeType {
  return (CANVAS_CONTENT_NODE_TYPES as readonly string[]).includes(type)
}

/** 内容节点的中文类型名(界面按钮/运行摘要/失败提示共用) */
export function canvasContentKindLabelOf(type: string): string {
  if (type === 'text') return '文本'
  if (type === 'script') return '脚本'
  if (type === 'image') return '图片'
  if (type === 'video') return '视频'
  if (type === 'audio') return '音频'
  if (type === CANVAS_FILE_NODE_TYPE) return '文件'
  return '内容'
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

type ContentNodeLike =
  { type: string; data?: Record<string, unknown>; title?: string } | null | undefined

/**
 * 读取内容节点的内容上下文;节点为空内容(文本为空/素材无地址/文件未绑定)时返回 null。
 * 下游模板可引用的字段:text/script → text/chars;图片/视频/音频 → url/prompt;文件 → url/filename/mimeType/size。
 */
export function canvasContentContextOf(node: ContentNodeLike): CanvasContentContext | null {
  if (!node) return null
  const data = (node.data ?? {}) as Record<string, unknown>
  const title = node.title ?? ''
  if (node.type === 'text' || node.type === 'script') {
    const text = textOf(data.text)
    if (!text.trim()) return null
    return { kind: node.type, title, text, chars: text.length }
  }
  if (node.type === 'image' || node.type === 'video' || node.type === 'audio') {
    const url = textOf(data.url).trim()
    if (!url) return null
    return { kind: node.type, title, url, prompt: textOf(data.prompt).trim() }
  }
  if (node.type === CANVAS_FILE_NODE_TYPE) {
    const info = canvasFileNodeInfoOf(data)
    if (!info.url) return null
    return {
      kind: 'file',
      title,
      url: info.url,
      filename: info.filename,
      mimeType: info.mimeType,
      size: info.size,
    }
  }
  return null
}

/** 内容节点没有可输出内容时的中文原因 */
export function canvasContentEmptyMessageOf(type: string): string {
  const label = canvasContentKindLabelOf(type)
  if (type === 'text' || type === 'script') {
    return `${label}内容为空：请先在节点里输入${type === 'script' ? '脚本' : '文本'}`
  }
  if (type === CANVAS_FILE_NODE_TYPE) {
    return '文件还没有地址：请先上传文件或填写文件地址'
  }
  return `${label}还没有地址：请先上传${label}或填写地址`
}

function oneLinePreview(text: string, maxChars: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > maxChars ? `${flat.slice(0, maxChars)}…` : flat
}

/** 内容节点一次「输出上下文」的摘要行(写回 data.runSummary、链路结果与卡片展示) */
export function canvasContentRunSummaryOf(context: CanvasContentContext): string {
  if ('text' in context) {
    return `${canvasContentKindLabelOf(context.kind)}上下文：${oneLinePreview(context.text, 36)}`
  }
  if ('filename' in context) {
    return `文件上下文：${oneLinePreview(context.filename || context.url, 36)}`
  }
  const label = canvasContentKindLabelOf(context.kind)
  const detail = context.prompt || canvasFileNameFromUrl(context.url) || context.url
  return `${label}上下文：${oneLinePreview(detail, 36)}`
}
