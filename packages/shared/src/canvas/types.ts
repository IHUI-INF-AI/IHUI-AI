// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 无限画布 — 跨端共享文档模型。
 *
 * 同一份文档在 Web(ReactFlow 渲染)与 RN(原生手势画布渲染)之间互通:
 * 坐标一律为世界坐标,屏幕坐标 = 世界坐标 * viewport.zoom + viewport.(x|y)。
 */

import { CANVAS_SCHEMA_VERSION } from './constants'

export type CanvasNodeCategory =
  | 'media'
  | 'ai-panel'
  | 'control'
  | 'context'
  | 'knowledge'
  | 'document'
  | 'data'
  | 'tool'
  | 'environment'
  | 'app'
  | 'agent'
  | 'structure'

export type CanvasNodeAccent = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple'

export type CanvasPortDataType =
  'any' | 'text' | 'control' | 'context' | 'knowledge' | 'data' | 'artifact' | 'model' | 'app'

export interface CanvasPortSpec {
  id: string
  label: string
  dataType: CanvasPortDataType
  required?: boolean
}

export type CanvasConfigFieldKind = 'text' | 'textarea' | 'number' | 'select'

export interface CanvasConfigSelectOption {
  value: string
  label: string
}

export interface CanvasConfigFieldSpec {
  key: string
  label: string
  kind: CanvasConfigFieldKind
  placeholder?: string
  options?: readonly CanvasConfigSelectOption[]
  defaultValue?: unknown
}

export interface CanvasNode {
  id: string
  /** 节点类型(见 registry: text / image / video / audio / script / ai-panel:<tab> / control:* …) */
  type: string
  title: string
  x: number
  y: number
  width: number
  height: number
  z: number
  data: Record<string, unknown>
  /** 锁定后不可拖动与缩放(仍可选中/编辑属性/复制) */
  locked?: boolean
  /** 节点强调色,只用于轻量状态点,不改变画布主题与描边体系 */
  accent?: CanvasNodeAccent
  createdAt?: string
  updatedAt?: string
}

export interface CanvasEdge {
  id: string
  source: string
  target: string
  sourcePort?: string
  targetPort?: string
  createdAt?: string
}

export interface CanvasViewport {
  x: number
  y: number
  zoom: number
}

export interface CanvasDocument {
  schemaVersion: typeof CANVAS_SCHEMA_VERSION
  title: string
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  viewport: CanvasViewport
}

export interface CanvasProjectSummary {
  id: string
  title: string
  nodeCount: number
  edgeCount: number
  version: number
  createdAt: string
  updatedAt: string
}

export interface CanvasProjectRecord extends CanvasDocument {
  id: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface CanvasProjectCreateInput {
  title?: string
  document: CanvasDocument
}

export interface CanvasProjectSaveInput {
  title?: string
  document: CanvasDocument
  /** 乐观锁基线版本:服务端 version 不等于它时返回 409,避免多端互相覆盖 */
  baseVersion?: number
}

export interface CanvasPoint {
  x: number
  y: number
}

export interface CanvasSize {
  width: number
  height: number
}

export interface CanvasRect extends CanvasPoint, CanvasSize {}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
