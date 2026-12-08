// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { semanticIconPascalName } from '@/lib/generated/semantic-icons'

/** 工作流步骤类型(引擎支持的 type 字段) */
export type StepType =
  'trigger' | 'echo' | 'skill' | 'llm' | 'condition' | 'delay' | 'loop' | 'parallel' | 'tool'

/** 工作流单步定义 */
export interface WorkflowStep {
  name: string
  type: StepType
  input?: string
  skill?: string
  condition?: string
  thenSteps?: WorkflowStep[]
  elseSteps?: WorkflowStep[]
  duration?: number
  count?: number
  steps?: WorkflowStep[]
  config?: Record<string, unknown>
  continueOnFail?: boolean
}

/** React Flow 节点数据类型 */
export interface StepNodeData {
  label: string
  stepType: StepType
  step: WorkflowStep
  /** 节点在画布上的颜色主题 */
  color: 'blue' | 'amber' | 'emerald' | 'violet' | 'red' | 'slate'
  [key: string]: unknown
}

/**
 * 步骤类型 → lucide 组件名。
 * 与真相源语义重叠的 4 项(skill/tool/echo→terminal/llm→thinking)从生成物取,
 * 不再本地硬编码 —— skill 历史上错配成 Bot(与技能项语义无关),2026-12-05 收口。
 * trigger/condition/delay/loop/parallel 是工作流专属语义,真相源无对应 key,保留字面量。
 */
export const STEP_ICONS: Record<StepType, string> = {
  trigger: 'Zap',
  echo: semanticIconPascalName('terminal'),
  skill: semanticIconPascalName('skill'),
  llm: semanticIconPascalName('thinking'),
  condition: 'GitFork',
  delay: 'Clock',
  loop: 'Repeat',
  parallel: 'Layers',
  tool: semanticIconPascalName('tool'),
}

export const STEP_LABELS: Record<StepType, string> = {
  trigger: '触发器',
  echo: '测试回显',
  skill: 'AI 技能',
  llm: 'LLM 调用',
  condition: '条件分支',
  delay: '延迟',
  loop: '循环',
  parallel: '并行执行',
  tool: 'MCP 工具',
}

export const STEP_COLORS: Record<StepType, StepNodeData['color']> = {
  trigger: 'blue',
  echo: 'slate',
  skill: 'violet',
  llm: 'emerald',
  condition: 'amber',
  delay: 'slate',
  loop: 'blue',
  parallel: 'violet',
  tool: 'amber',
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
