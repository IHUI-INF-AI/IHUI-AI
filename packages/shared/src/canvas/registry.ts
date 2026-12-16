// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CanvasNodeCategory } from './types'

/**
 * AI 面板全部工具 tab 的单一真相源。
 * Web ai-side-panel-tools.tsx 与画布节点注册表、RN 画板都从这里取 ——
 * 新增 AI 面板组件只改这一张表,两端自动出现同名节点。
 */
export const AI_PANEL_TOOL_TABS = [
  { key: 'goal', label: '目标', group: '任务与计划' },
  { key: 'memory', label: '记忆', group: '知识与配置' },
  { key: 'plan', label: '计划', group: '任务与计划' },
  { key: 'tasks', label: '任务', group: '任务与计划' },
  { key: 'progress', label: '进度', group: '任务与计划' },
  { key: 'agents', label: '代理', group: '智能体与协作' },
  { key: 'agentPlatform', label: '智能体', group: '智能体与协作' },
  { key: 'background', label: '后台', group: '智能体与协作' },
  { key: 'swarm', label: '集群', group: '智能体与协作' },
  { key: 'orchestration', label: '编排', group: '智能体与协作' },
  { key: 'routines', label: '例行', group: '智能体与协作' },
  { key: 'trace', label: '轨迹', group: '运行与观测' },
  { key: 'checkpoints', label: '检查点', group: '运行与观测' },
  { key: 'tokens', label: '用量', group: '运行与观测' },
  { key: 'spec', label: '规格', group: '知识与配置' },
  { key: 'runtime', label: '运行时', group: '运行与观测' },
  { key: 'bestof', label: '择优', group: '运行与观测' },
  { key: 'memorygraph', label: '记忆图谱', group: '知识与配置' },
  { key: 'atomicrollback', label: '整栈回滚', group: '运行与观测' },
  { key: 'worlds', label: '世界线', group: '运行与观测' },
  { key: 'unified', label: '任务中心', group: '任务与计划' },
  { key: 'kanban', label: '任务看板', group: '任务与计划' },
  { key: 'hooks', label: '钩子', group: '知识与配置' },
  { key: 'wiki', label: '知识库', group: '知识与配置' },
  { key: 'integrations', label: '集成', group: '知识与配置' },
  { key: 'workspace', label: '工作区', group: '知识与配置' },
  { key: 'inspector', label: '原始帧', group: '运行与观测' },
] as const

export type AiPanelToolTabKey = (typeof AI_PANEL_TOOL_TABS)[number]['key']

export interface CanvasNodeSpec {
  type: string
  category: CanvasNodeCategory
  label: string
  description: string
  /** 调色板分组(中文,直接上屏) */
  group: string
  defaultWidth: number
  defaultHeight: number
  minWidth: number
  minHeight: number
  acceptsInput: boolean
  producesOutput: boolean
}

export const AI_PANEL_CHAT_TYPE = 'ai-panel:chat'

export const MEDIA_NODE_SPECS: readonly CanvasNodeSpec[] = [
  {
    type: 'text',
    category: 'media',
    label: '文本',
    description: '文字灵感、提示词与素材说明',
    group: '创作节点',
    defaultWidth: 300,
    defaultHeight: 200,
    minWidth: 200,
    minHeight: 120,
    acceptsInput: true,
    producesOutput: true,
  },
  {
    type: 'image',
    category: 'media',
    label: '图片',
    description: '图片素材、参考图与生成结果',
    group: '创作节点',
    defaultWidth: 320,
    defaultHeight: 260,
    minWidth: 200,
    minHeight: 160,
    acceptsInput: true,
    producesOutput: true,
  },
  {
    type: 'video',
    category: 'media',
    label: '视频',
    description: '视频镜头、分镜与生成结果',
    group: '创作节点',
    defaultWidth: 340,
    defaultHeight: 260,
    minWidth: 200,
    minHeight: 160,
    acceptsInput: true,
    producesOutput: true,
  },
  {
    type: 'audio',
    category: 'media',
    label: '音频',
    description: '配音、音效与背景音乐',
    group: '创作节点',
    defaultWidth: 300,
    defaultHeight: 160,
    minWidth: 200,
    minHeight: 110,
    acceptsInput: true,
    producesOutput: true,
  },
  {
    type: 'script',
    category: 'media',
    label: '脚本',
    description: '剧本、分镜提纲与创作脚本',
    group: '创作节点',
    defaultWidth: 340,
    defaultHeight: 260,
    minWidth: 220,
    minHeight: 160,
    acceptsInput: true,
    producesOutput: true,
  },
]

export const AI_PANEL_CHAT_SPEC: CanvasNodeSpec = {
  type: AI_PANEL_CHAT_TYPE,
  category: 'ai-panel',
  label: 'AI 对话',
  description: '当前 AI 会话的消息摘要与快捷输入',
  group: '对话',
  defaultWidth: 380,
  defaultHeight: 440,
  minWidth: 280,
  minHeight: 240,
  acceptsInput: true,
  producesOutput: true,
}

export const AI_PANEL_NODE_SPECS: readonly CanvasNodeSpec[] = [
  AI_PANEL_CHAT_SPEC,
  ...AI_PANEL_TOOL_TABS.map<CanvasNodeSpec>((tab) => ({
    type: `ai-panel:${tab.key}`,
    category: 'ai-panel',
    label: tab.label,
    description: `AI 面板组件 · ${tab.label}`,
    group: tab.group,
    defaultWidth: 380,
    defaultHeight: 340,
    minWidth: 280,
    minHeight: 180,
    acceptsInput: true,
    producesOutput: true,
  })),
]

export const CANVAS_NODE_SPECS: readonly CanvasNodeSpec[] = [
  ...MEDIA_NODE_SPECS,
  ...AI_PANEL_NODE_SPECS,
]

const SPEC_BY_TYPE = new Map(CANVAS_NODE_SPECS.map((spec) => [spec.type, spec]))

export function getCanvasNodeSpec(type: string): CanvasNodeSpec {
  const found = SPEC_BY_TYPE.get(type)
  if (found) return found
  return {
    type,
    category: type.startsWith('ai-panel:') ? 'ai-panel' : 'media',
    label: type,
    description: '自定义节点',
    group: '其他',
    defaultWidth: 300,
    defaultHeight: 200,
    minWidth: 160,
    minHeight: 100,
    acceptsInput: true,
    producesOutput: true,
  }
}

export function isAiPanelNodeType(type: string): boolean {
  return type.startsWith('ai-panel:')
}

export function aiPanelTabOfNodeType(type: string): string | null {
  if (!type.startsWith('ai-panel:')) return null
  return type.slice('ai-panel:'.length) || null
}

export function aiPanelNodeType(tab: string): string {
  return `ai-panel:${tab}`
}

/** 按分组收集节点规格(调色板渲染用),保持注册表顺序 */
export function groupCanvasNodeSpecs(): Array<{ group: string; specs: CanvasNodeSpec[] }> {
  const groups: Array<{ group: string; specs: CanvasNodeSpec[] }> = []
  for (const spec of CANVAS_NODE_SPECS) {
    const existing = groups.find((g) => g.group === spec.group)
    if (existing) existing.specs.push(spec)
    else groups.push({ group: spec.group, specs: [spec] })
  }
  return groups
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
