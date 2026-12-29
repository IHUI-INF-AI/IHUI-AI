// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FasciaCategory } from './fascia'

/**
 * 3D 人体解剖调色板（Web / RN 单一真相源）。
 *
 * 器官、经络、筋膜与九大系统的材质色属于数据可视化配色，不随明暗主题切换；
 * 统一收在共享层，避免 RN 组件内散落颜色字面量成为第二条色源。
 */
export const ANATOMY_ACTIVE_COLOR = '#f59e0b'
/** 节点/器官轮廓线的高对比描边色（不随明暗主题切换）。 */
export const ANATOMY_STROKE_COLOR = '#ffffff'
export const ANATOMY_BOARD_BG = 'rgba(148,163,184,0.09)'
export const ANATOMY_BODY_COLOR = '#94a3b8'
export const ANATOMY_WIRE_COLOR = '#64748b'
export const ANATOMY_MERIDIAN_COLOR = '#14b8a6'

export const FASCIA_CATEGORY_COLOR: Record<FasciaCategory, string> = {
  chain: '#38bdf8',
  fascia: '#22d3ee',
  tendon: '#f97316',
  ligament: '#a3e635',
  aponeurosis: '#c084fc',
  retinaculum: '#facc15',
}

export const ANATOMY_SCHEMATIC_COLOR = {
  skeletal: '#475569',
  muscular: '#ef4444',
  arterial: '#ef4444',
  nervous: '#facc15',
  lymphatic: '#10b981',
} as const

export const ANATOMY_ORGAN_COLOR = {
  cerebrum: '#fda4af',
  cerebellum: '#fbcfe8',
  brainstem: '#e9d5ff',
  trachea: '#93c5fd',
  heart: '#ef4444',
  lung: '#60a5fa',
  oesophagus: '#fca5a5',
  liver: '#b45309',
  gallbladder: '#65a30d',
  stomach: '#f59e0b',
  spleen: '#7c3aed',
  pancreas: '#fde047',
  kidney: '#92400e',
  bladder: '#fbbf24',
} as const
