// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { CANVAS_STYLE_NODE_TYPE } from './constants'
import type { CanvasDocument, CanvasNode } from './types'

/**
 * 无限画布样式预设(Web / RN / 小程序共用单一真相源)。
 *
 * 画布里的「画布样式」节点(style:theme)引用这里的预设;
 * Web 通过 canvasStyleCssVars 把圆角/点阵变量挂到画布容器,RN 取 nodeRadius 等数值。
 */

export type CanvasStylePresetId = 'default' | 'compact' | 'spacious' | 'focus'

export interface CanvasStylePreset {
  id: CanvasStylePresetId
  label: string
  description: string
  /** 节点卡片圆角(px) */
  nodeRadius: number
  /** 画布点阵网格间距(px) */
  gridGap: number
  /** 画布点阵网格点大小(px) */
  gridSize: number
  /** 专注样式:隐藏小地图等辅助层 */
  hideMiniMap: boolean
  keywords: string
}

export const CANVAS_STYLE_PRESETS: readonly CanvasStylePreset[] = [
  {
    id: 'default',
    label: '默认',
    description: '标准圆角与点阵间距,适合大多数场景',
    nodeRadius: 8,
    gridGap: 24,
    gridSize: 1,
    hideMiniMap: false,
    keywords: '默认 default 标准 经典',
  },
  {
    id: 'compact',
    label: '紧凑',
    description: '更小的圆角与更密的点阵,一屏放下更多节点',
    nodeRadius: 4,
    gridGap: 16,
    gridSize: 1,
    hideMiniMap: false,
    keywords: '紧凑 compact 密 小',
  },
  {
    id: 'spacious',
    label: '宽松',
    description: '更大的圆角与更疏的点阵,适合总览与演示',
    nodeRadius: 14,
    gridGap: 36,
    gridSize: 1.5,
    hideMiniMap: false,
    keywords: '宽松 spacious 疏 大 演示',
  },
  {
    id: 'focus',
    label: '专注',
    description: '略小圆角并隐藏小地图,把注意力留给节点内容',
    nodeRadius: 6,
    gridGap: 24,
    gridSize: 1,
    hideMiniMap: true,
    keywords: '专注 focus 极简 隐藏小地图',
  },
]

export function isCanvasStylePresetId(value: unknown): value is CanvasStylePresetId {
  return typeof value === 'string' && CANVAS_STYLE_PRESETS.some((preset) => preset.id === value)
}

/** 非法/缺失预设回落默认样式,保证画布永远有可用的样式参数 */
export function getCanvasStylePreset(value: unknown): CanvasStylePreset {
  return CANVAS_STYLE_PRESETS.find((preset) => preset.id === value) ?? CANVAS_STYLE_PRESETS[0]!
}

/** 画布当前生效样式:取层级最高的 style:theme 节点,没有样式节点则用默认预设 */
export function canvasStylePresetOfDocument(
  document: Pick<CanvasDocument, 'nodes'>,
): CanvasStylePreset {
  let picked: CanvasNode | null = null
  for (const node of document.nodes) {
    if (node.type !== CANVAS_STYLE_NODE_TYPE) continue
    if (!picked || node.z >= picked.z) picked = node
  }
  return getCanvasStylePreset(picked?.data.preset)
}

/** 画布容器上的样式变量(Web 直接进 style;RN 读取预设数值自行换算) */
export function canvasStyleCssVars(preset: CanvasStylePreset): Record<string, string> {
  return {
    '--canvas-node-radius': `${preset.nodeRadius}px`,
    '--canvas-grid-gap': `${preset.gridGap}px`,
    '--canvas-grid-size': `${preset.gridSize}px`,
  }
}

/** 画布样式节点输出的「样式上下文」:下游节点用 {{upstream.output.preset}} 等引用它 */
export interface CanvasStyleContext {
  readonly kind: 'style'
  readonly preset: CanvasStylePresetId
  readonly label: string
  readonly description: string
  readonly nodeRadius: number
  readonly gridGap: number
  readonly gridSize: number
  readonly hideMiniMap: boolean
}

/**
 * 汇总「画布样式」节点(style:theme)当前的样式上下文。
 * 与画布容器实际生效的样式共用 getCanvasStylePreset:非法或缺失预设回落默认样式;
 * 传入的不是画布样式节点时返回 null。
 */
export function canvasStyleContextOf(
  node: CanvasNode | null | undefined,
): CanvasStyleContext | null {
  if (!node || node.type !== CANVAS_STYLE_NODE_TYPE) return null
  const preset = getCanvasStylePreset(node.data?.preset)
  return {
    kind: 'style',
    preset: preset.id,
    label: preset.label,
    description: preset.description,
    nodeRadius: preset.nodeRadius,
    gridGap: preset.gridGap,
    gridSize: preset.gridSize,
    hideMiniMap: preset.hideMiniMap,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
