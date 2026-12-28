// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 无限画布视觉语义(Web 与 RN 共用):
 * 节点色调由「用户强调色 > 节点分类」唯一决定,两端用同一份色调名与色值,
 * 避免 Web 一套紫、RN 一套蓝的漂移。色调只做轻量识别,不改变描边体系。
 */

import { getCanvasNodeSpec } from './registry'
import type { CanvasNode, CanvasNodeAccent, CanvasNodeCategory } from './types'

export type CanvasTone = 'neutral' | 'sky' | 'violet' | 'emerald' | 'amber' | 'rose'

export const CANVAS_TONE_HEX: Record<CanvasTone, string> = {
  neutral: '#737373',
  sky: '#0ea5e9',
  violet: '#8b5cf6',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
}

const CATEGORY_TONE: Record<CanvasNodeCategory, CanvasTone> = {
  media: 'sky',
  'ai-panel': 'violet',
  control: 'emerald',
  context: 'amber',
  knowledge: 'sky',
  document: 'amber',
  data: 'emerald',
  tool: 'violet',
  environment: 'neutral',
  app: 'rose',
  agent: 'violet',
  structure: 'neutral',
}

const ACCENT_TONE: Record<Exclude<CanvasNodeAccent, 'neutral'>, CanvasTone> = {
  blue: 'sky',
  green: 'emerald',
  amber: 'amber',
  red: 'rose',
  purple: 'violet',
}

/** 节点色调:用户设置的非中性强调色优先,否则按节点分类取统一色调 */
export function canvasToneOfNode(node: Pick<CanvasNode, 'type' | 'accent'>): CanvasTone {
  if (node.accent && node.accent !== 'neutral') return ACCENT_TONE[node.accent]
  return CATEGORY_TONE[getCanvasNodeSpec(node.type).category] ?? 'neutral'
}

/** 节点色调色值(线端渐变、缩略图与 RN 共用) */
export function canvasToneHexOfNode(node: Pick<CanvasNode, 'type' | 'accent'>): string {
  return CANVAS_TONE_HEX[canvasToneOfNode(node)]
}

/** 两个节点之间的连线渐变端点色(源 → 目标),供 Web SVG 与 RN Path 共用 */
export function canvasEdgeToneHexes(
  source: Pick<CanvasNode, 'type' | 'accent'> | undefined,
  target: Pick<CanvasNode, 'type' | 'accent'> | undefined,
): { from: string; to: string } {
  return {
    from: source ? canvasToneHexOfNode(source) : CANVAS_TONE_HEX.neutral,
    to: target ? canvasToneHexOfNode(target) : CANVAS_TONE_HEX.neutral,
  }
}

/**
 * 画布节点从「轻量预览」切换为「真实业务组件」的缩放阈值(1.75 = 175%)。
 * 低于阈值只挂纯 CSS/SVG 预览,避免 28 个真实组件同时挂载拖慢首帧;
 * 单独选中节点时不看缩放(点击即进入编辑),未选中时放大到阈值才切换。
 */
export const CANVAS_NODE_LIVE_ZOOM = 1.75

export function isCanvasNodeLive(selected: boolean, zoom: number): boolean {
  return selected || zoom >= CANVAS_NODE_LIVE_ZOOM
}

/** AI 面板总览卡片的轻量示意预览类型(Web 与 RN 共用,避免两端各写一张映射表) */
export type CanvasAiPanelPreviewKind =
  | 'chat'
  | 'goal'
  | 'steps'
  | 'docs'
  | 'graph'
  | 'team'
  | 'timeline'
  | 'stack'
  | 'bars'
  | 'board'
  | 'progress'

const AI_PANEL_PREVIEW_KIND: Record<string, CanvasAiPanelPreviewKind> = {
  chat: 'chat',
  goal: 'goal',
  plan: 'steps',
  tasks: 'steps',
  progress: 'progress',
  unified: 'steps',
  kanban: 'board',
  memory: 'docs',
  spec: 'docs',
  wiki: 'docs',
  hooks: 'docs',
  integrations: 'docs',
  workspace: 'docs',
  memorygraph: 'graph',
  agents: 'team',
  agentPlatform: 'team',
  background: 'team',
  swarm: 'team',
  orchestration: 'team',
  routines: 'team',
  trace: 'timeline',
  runtime: 'timeline',
  inspector: 'timeline',
  checkpoints: 'stack',
  atomicrollback: 'stack',
  worlds: 'stack',
  bestof: 'stack',
  tokens: 'bars',
}

export function aiPanelPreviewKindOf(tab: string): CanvasAiPanelPreviewKind {
  return AI_PANEL_PREVIEW_KIND[tab] ?? 'docs'
}
