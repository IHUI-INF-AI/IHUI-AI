// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CanvasConfigFieldSpec, CanvasNodeCategory, CanvasPortSpec } from './types'
import { CAPABILITY_CATALOG } from '../capabilities/catalog'
import { CANVAS_NODE_ACTIONS } from './actions'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_FILE_NODE_TYPE,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
} from './constants'
import { CANVAS_STYLE_PRESETS } from './style-presets'

/**
 * AI 面板全部工具 tab 的单一真相源。
 * Web ai-side-panel-tools.tsx 与画布节点注册表、RN 画板都从这里取 ——
 * 新增 AI 面板组件只改这一张表,两端自动出现同名节点。
 */
export const AI_PANEL_TOOL_TABS = [
  { key: 'goal', label: '目标', group: '任务与计划', description: '当前目标、步骤拆解与完成度' },
  {
    key: 'memory',
    label: '记忆',
    group: '知识与配置',
    description: '记住的偏好、事实与可复用经验',
  },
  { key: 'plan', label: '计划', group: '任务与计划', description: '计划审阅、步骤确认与修改' },
  { key: 'tasks', label: '任务', group: '任务与计划', description: '当前会话任务清单与执行状态' },
  {
    key: 'progress',
    label: '进度',
    group: '任务与计划',
    description: '多步骤执行的实时进度与阶段结果',
  },
  {
    key: 'agents',
    label: '代理',
    group: '智能体与协作',
    description: '会话内代理的启用、配置与分工',
  },
  {
    key: 'agentPlatform',
    label: '智能体',
    group: '智能体与协作',
    description: '选择智能体并查看能力与状态',
  },
  {
    key: 'background',
    label: '后台',
    group: '智能体与协作',
    description: '后台运行的智能体任务与结果',
  },
  { key: 'swarm', label: '集群', group: '智能体与协作', description: '多智能体集群协同与成员监控' },
  {
    key: 'orchestration',
    label: '编排',
    group: '智能体与协作',
    description: '编排运行状态、事件与预置流程',
  },
  {
    key: 'routines',
    label: '例行',
    group: '智能体与协作',
    description: '定时与周期例程的触发和历史',
  },
  { key: 'trace', label: '轨迹', group: '运行与观测', description: '按步骤回放智能体执行轨迹' },
  {
    key: 'checkpoints',
    label: '检查点',
    group: '运行与观测',
    description: '会话检查点与历史版本恢复',
  },
  { key: 'tokens', label: '用量', group: '运行与观测', description: '模型 token 用量与成本统计' },
  { key: 'spec', label: '规格', group: '知识与配置', description: '规范模板与需求规格生成' },
  {
    key: 'runtime',
    label: '运行时',
    group: '运行与观测',
    description: '智能体运行时会话、权限与恢复',
  },
  { key: 'bestof', label: '择优', group: '运行与观测', description: '多候选结果对比与择优' },
  { key: 'memorygraph', label: '记忆图谱', group: '知识与配置', description: '记忆实体与关系图谱' },
  {
    key: 'atomicrollback',
    label: '整栈回滚',
    group: '运行与观测',
    description: '整栈变更回滚与状态还原',
  },
  { key: 'worlds', label: '世界线', group: '运行与观测', description: '多条世界线方案对比与切换' },
  {
    key: 'unified',
    label: '任务中心',
    group: '任务与计划',
    description: '统一任务中心的待办、进行中与完成',
  },
  {
    key: 'kanban',
    label: '任务看板',
    group: '任务与计划',
    description: '六态任务看板的流转与筛选',
  },
  {
    key: 'hooks',
    label: '钩子',
    group: '知识与配置',
    description: '智能体生命周期钩子的配置与触发',
  },
  { key: 'wiki', label: '知识库', group: '知识与配置', description: '仓库与项目知识库文档' },
  {
    key: 'integrations',
    label: '集成',
    group: '知识与配置',
    description: '连接器、第三方服务与授权管理',
  },
  {
    key: 'workspace',
    label: '工作区',
    group: '知识与配置',
    description: '工作区目录与文件范围选择',
  },
  {
    key: 'inspector',
    label: '原始帧',
    group: '运行与观测',
    description: '流式响应原始帧与调试信息',
  },
] as const

export type AiPanelToolTabKey = (typeof AI_PANEL_TOOL_TABS)[number]['key']

interface CanvasNodeSpec {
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
  /** 未声明时默认单输入端口 in(任意类型) */
  inputs?: readonly CanvasPortSpec[]
  /** 未声明时默认单输出端口 out(任意类型) */
  outputs?: readonly CanvasPortSpec[]
  /** 节点可编辑配置;Web/RNS 两端共用同一份字段定义 */
  configFields?: readonly CanvasConfigFieldSpec[]
}

export const AI_PANEL_CHAT_TYPE = 'ai-panel:chat'

const MEDIA_NODE_SPECS: readonly CanvasNodeSpec[] = [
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
    type: CANVAS_FILE_NODE_TYPE,
    category: 'media',
    label: '文件',
    description:
      '上传文件或绑定地址;复用统一文件查看器打开、预览、AI 解读、修订、编辑与下载(文档/PDF/Office/表格/压缩包/3D/字体/图片音视频等,其他格式可下载)',
    group: '创作节点',
    defaultWidth: 340,
    defaultHeight: 260,
    minWidth: 220,
    minHeight: 160,
    acceptsInput: true,
    producesOutput: true,
    configFields: [
      {
        key: 'url',
        label: '文件地址',
        kind: 'text',
        placeholder: '/uploads/... 或 https://...',
      },
      { key: 'filename', label: '文件名', kind: 'text', placeholder: '例如 年度报告.pdf' },
      {
        key: 'mimeType',
        label: '文件类型',
        kind: 'text',
        placeholder: '例如 application/pdf',
      },
    ],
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

const AI_PANEL_CHAT_SPEC: CanvasNodeSpec = {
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
    description: tab.description,
    group: tab.group,
    defaultWidth: 380,
    defaultHeight: 340,
    minWidth: 280,
    minHeight: 180,
    acceptsInput: true,
    producesOutput: true,
  })),
]

const PORT_ANY_IN: CanvasPortSpec = { id: 'in', label: '输入', dataType: 'any', required: true }
const PORT_ANY_OUT: CanvasPortSpec = { id: 'out', label: '输出', dataType: 'any', required: true }

type WorkNodeSeed = Pick<CanvasNodeSpec, 'type' | 'category' | 'label' | 'description' | 'group'> &
  Partial<
    Pick<
      CanvasNodeSpec,
      | 'defaultWidth'
      | 'defaultHeight'
      | 'minWidth'
      | 'minHeight'
      | 'acceptsInput'
      | 'producesOutput'
      | 'inputs'
      | 'outputs'
      | 'configFields'
    >
  >

function workNode(seed: WorkNodeSeed): CanvasNodeSpec {
  return {
    defaultWidth: 320,
    defaultHeight: 220,
    minWidth: 220,
    minHeight: 140,
    acceptsInput: true,
    producesOutput: true,
    ...seed,
  }
}

/** 控制流与编排节点:从「摆卡片」升级到可执行工作流的骨架 */
export const CONTROL_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'control:condition',
    category: 'control',
    label: '条件分支',
    description: '按条件把上游结果路由到真/假两个分支',
    group: '控制流',
    defaultHeight: 240,
    inputs: [PORT_ANY_IN],
    outputs: [
      { id: 'true', label: '真分支', dataType: 'control' },
      { id: 'false', label: '假分支', dataType: 'control' },
    ],
    configFields: [
      {
        key: 'expression',
        label: '分支条件',
        kind: 'textarea',
        placeholder: '例如: result.score >= 80',
      },
      {
        key: 'mode',
        label: '判断方式',
        kind: 'select',
        options: [
          { value: 'expression', label: '表达式' },
          { value: 'ai', label: '交给 AI 判断' },
        ],
        defaultValue: 'expression',
      },
    ],
  }),
  workNode({
    type: 'control:loop',
    category: 'control',
    label: '循环批量',
    description: '对文件列表、数据集或多项任务逐项/并行执行',
    group: '控制流',
    defaultHeight: 240,
    inputs: [{ id: 'in', label: '列表/上游', dataType: 'any', required: true }],
    outputs: [
      { id: 'item', label: '当前项', dataType: 'any' },
      { id: 'done', label: '完成', dataType: 'control' },
    ],
    configFields: [
      {
        key: 'items',
        label: '列表来源',
        kind: 'textarea',
        placeholder: '上游输出或逗号分隔的列表',
      },
      {
        key: 'mode',
        label: '执行方式',
        kind: 'select',
        options: [
          { value: 'sequential', label: '逐项执行' },
          { value: 'parallel', label: '并行执行' },
        ],
        defaultValue: 'sequential',
      },
      { key: 'concurrency', label: '最大并发', kind: 'number', defaultValue: 3 },
    ],
  }),
  workNode({
    type: 'control:merge',
    category: 'control',
    label: '合并汇聚',
    description: '把多路上游结果汇总后交给下游节点',
    group: '控制流',
    defaultHeight: 220,
    inputs: [
      { id: 'a', label: '输入 A', dataType: 'any', required: true },
      { id: 'b', label: '输入 B', dataType: 'any', required: true },
    ],
    outputs: [PORT_ANY_OUT],
    configFields: [
      {
        key: 'strategy',
        label: '合并方式',
        kind: 'select',
        options: [
          { value: 'all', label: '全部汇总' },
          { value: 'first', label: '取第一个' },
          { value: 'last', label: '取最后一个' },
          { value: 'merge', label: '合并为对象' },
        ],
        defaultValue: 'all',
      },
    ],
  }),
  workNode({
    type: 'control:variable',
    category: 'control',
    label: '变量参数',
    description: '保存一个可被多个节点引用的变量或参数',
    group: '控制流',
    inputs: [{ id: 'in', label: '更新值', dataType: 'any' }],
    outputs: [{ id: 'out', label: '当前值', dataType: 'any', required: true }],
    configFields: [
      { key: 'name', label: '变量名', kind: 'text', placeholder: '例如: topic' },
      { key: 'value', label: '初始值', kind: 'textarea', placeholder: '变量内容或默认值' },
    ],
  }),
  workNode({
    type: 'control:wait',
    category: 'control',
    label: '等待延时',
    description: '延迟指定秒数后继续执行下游节点',
    group: '控制流',
    defaultHeight: 170,
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      { key: 'seconds', label: '等待秒数', kind: 'number', defaultValue: 3 },
      { key: 'reason', label: '等待说明', kind: 'text', placeholder: '为什么需要等待' },
    ],
  }),
  workNode({
    type: 'control:approval',
    category: 'control',
    label: '人工审批',
    description: '暂停流程等待人工确认,通过或驳回后走不同分支',
    group: '控制流',
    defaultHeight: 240,
    inputs: [PORT_ANY_IN],
    outputs: [
      { id: 'approved', label: '通过', dataType: 'control' },
      { id: 'rejected', label: '驳回', dataType: 'control' },
    ],
    configFields: [
      { key: 'prompt', label: '审批说明', kind: 'textarea', placeholder: '需要人工确认的内容' },
      { key: 'approver', label: '审批人/角色', kind: 'text', placeholder: '例如: 项目负责人' },
    ],
  }),
  workNode({
    type: 'control:subflow',
    category: 'control',
    label: '子画布',
    description: '把另一张画布或子流程折叠成一个可复用节点',
    group: '控制流',
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      { key: 'template', label: '子画布/模板', kind: 'text', placeholder: '画布 ID 或模板名称' },
      { key: 'description', label: '子流程说明', kind: 'textarea', placeholder: '这组步骤做什么' },
    ],
  }),
  workNode({
    type: 'control:trigger',
    category: 'control',
    label: '触发器',
    description: '手动、Webhook 或定时触发整条工作流的入口',
    group: '控制流',
    defaultWidth: 280,
    defaultHeight: 200,
    acceptsInput: false,
    inputs: [],
    outputs: [{ id: 'out', label: '触发', dataType: 'control', required: true }],
    configFields: [
      {
        key: 'kind',
        label: '触发方式',
        kind: 'select',
        options: [
          { value: 'manual', label: '手动触发' },
          { value: 'webhook', label: 'Webhook' },
          { value: 'schedule', label: '定时触发' },
        ],
        defaultValue: 'manual',
      },
      {
        key: 'config',
        label: '触发配置',
        kind: 'textarea',
        placeholder: 'Webhook 地址、Cron 表达式或触发参数',
      },
    ],
  }),
]

/** 上下文、提示词、模型与规格节点 */
const CONTEXT_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'context:pack',
    category: 'context',
    label: '上下文包',
    description: '把系统提示词、工作区、知识、记忆与 token 预算打包给智能体',
    group: '上下文与规格',
    defaultWidth: 360,
    defaultHeight: 300,
    inputs: [{ id: 'in', label: '来源/知识', dataType: 'any' }],
    outputs: [{ id: 'out', label: '上下文', dataType: 'context', required: true }],
    configFields: [
      {
        key: 'systemPrompt',
        label: '系统提示词',
        kind: 'textarea',
        placeholder: '角色、规则与输出要求',
      },
      {
        key: 'scope',
        label: '工作区/来源范围',
        kind: 'text',
        placeholder: '目录、知识库或文件范围',
      },
      { key: 'tokenBudget', label: 'Token 预算', kind: 'number', defaultValue: 32000 },
      {
        key: 'strategy',
        label: '压缩策略',
        kind: 'select',
        options: [
          { value: 'smart', label: '智能压缩' },
          { value: 'recent', label: '保留最近' },
          { value: 'strict', label: '严格截断' },
        ],
        defaultValue: 'smart',
      },
    ],
  }),
  workNode({
    type: 'context:prompt',
    category: 'context',
    label: '提示词模板',
    description: '可复用的提示词模板,可连给对话或智能体节点',
    group: '上下文与规格',
    acceptsInput: false,
    inputs: [],
    outputs: [{ id: 'out', label: '提示词', dataType: 'text', required: true }],
    configFields: [
      {
        key: 'template',
        label: '提示词内容',
        kind: 'textarea',
        placeholder: '写下可复用提示词,支持 {{变量}}',
      },
      { key: 'tags', label: '标签', kind: 'text', placeholder: '用逗号分隔' },
    ],
  }),
  workNode({
    type: 'context:model',
    category: 'context',
    label: '模型配置',
    description: '选择模型与采样参数,作为对话/智能体节点的执行配置',
    group: '上下文与规格',
    inputs: [PORT_ANY_IN],
    outputs: [{ id: 'out', label: '模型配置', dataType: 'model', required: true }],
    configFields: [
      { key: 'model', label: '模型', kind: 'text', placeholder: '模型名称或自动选择' },
      { key: 'temperature', label: '温度', kind: 'number', defaultValue: 0.7 },
      {
        key: 'reasoning',
        label: '推理强度',
        kind: 'select',
        options: [
          { value: 'low', label: '低' },
          { value: 'medium', label: '中' },
          { value: 'high', label: '高' },
        ],
        defaultValue: 'medium',
      },
    ],
  }),
  workNode({
    type: 'context:spec',
    category: 'context',
    label: '规格文档',
    description: '需求、方案与验收标准,可作为任务、代码与测试的上游',
    group: '上下文与规格',
    defaultWidth: 360,
    defaultHeight: 280,
    acceptsInput: false,
    inputs: [],
    outputs: [{ id: 'out', label: '规格', dataType: 'text', required: true }],
    configFields: [
      {
        key: 'status',
        label: '状态',
        kind: 'select',
        options: [
          { value: 'draft', label: '草稿' },
          { value: 'review', label: '评审中' },
          { value: 'confirmed', label: '已确认' },
        ],
        defaultValue: 'draft',
      },
      {
        key: 'content',
        label: '规格内容',
        kind: 'textarea',
        placeholder: '目标、范围、约束、验收标准…',
      },
    ],
  }),
  workNode({
    type: 'context:research',
    category: 'context',
    label: '深度研究',
    description: '围绕问题检索来源、生成证据与研究报告',
    group: '上下文与规格',
    defaultHeight: 240,
    inputs: [{ id: 'in', label: '研究需求', dataType: 'text' }],
    outputs: [{ id: 'out', label: '研究报告', dataType: 'artifact', required: true }],
    configFields: [
      { key: 'question', label: '研究问题', kind: 'textarea', placeholder: '要研究清楚什么问题' },
      {
        key: 'depth',
        label: '研究深度',
        kind: 'select',
        options: [
          { value: 'quick', label: '快速' },
          { value: 'standard', label: '标准' },
          { value: 'deep', label: '深入' },
        ],
        defaultValue: 'standard',
      },
    ],
  }),
]

/** 知识、记忆与来源节点 */
const KNOWLEDGE_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'knowledge:source',
    category: 'knowledge',
    label: '来源卡片',
    description: '网页、文献或外部资料的来源与摘要',
    group: '知识与来源',
    acceptsInput: false,
    inputs: [],
    outputs: [{ id: 'out', label: '来源', dataType: 'knowledge', required: true }],
    configFields: [
      { key: 'url', label: '来源地址', kind: 'text', placeholder: 'https://' },
      {
        key: 'note',
        label: '摘要/证据',
        kind: 'textarea',
        placeholder: '摘录关键信息与可信度判断',
      },
    ],
  }),
  workNode({
    type: 'knowledge:base',
    category: 'knowledge',
    label: '知识库',
    description: '引用一个知识库或 RAG 检索范围',
    group: '知识与来源',
    outputs: [{ id: 'out', label: '知识', dataType: 'knowledge', required: true }],
    configFields: [
      { key: 'scope', label: '知识库/集合', kind: 'text', placeholder: '知识库名称或 ID' },
      { key: 'query', label: '检索词', kind: 'text', placeholder: '需要检索的主题' },
    ],
  }),
  workNode({
    type: 'knowledge:memory',
    category: 'knowledge',
    label: '记忆',
    description: '个人或团队记忆条目,可注入上下文包',
    group: '知识与来源',
    outputs: [{ id: 'out', label: '记忆', dataType: 'knowledge', required: true }],
    configFields: [
      {
        key: 'scope',
        label: '记忆范围',
        kind: 'select',
        options: [
          { value: 'personal', label: '个人' },
          { value: 'team', label: '团队' },
        ],
        defaultValue: 'personal',
      },
      { key: 'content', label: '记忆内容', kind: 'textarea', placeholder: '偏好、事实或经验' },
    ],
  }),
]

/** 文档、审阅与便签节点 */
const DOCUMENT_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'document:doc',
    category: 'document',
    label: '文档',
    description: 'Markdown、纯文本或办公文件内容的文档节点',
    group: '文档与审阅',
    defaultWidth: 360,
    defaultHeight: 280,
    inputs: [{ id: 'in', label: '输入', dataType: 'any' }],
    outputs: [{ id: 'out', label: '文档内容', dataType: 'text', required: true }],
    configFields: [
      {
        key: 'format',
        label: '格式',
        kind: 'select',
        options: [
          { value: 'markdown', label: 'Markdown' },
          { value: 'plain', label: '纯文本' },
          { value: 'office', label: 'Office 文件' },
        ],
        defaultValue: 'markdown',
      },
      {
        key: 'content',
        label: '文档内容',
        kind: 'textarea',
        placeholder: '在这里写文档内容或粘贴要点',
      },
    ],
  }),
  workNode({
    type: 'document:review',
    category: 'document',
    label: '审阅修订',
    description: '对上游文档进行审阅、批注并给出通过/驳回结论',
    group: '文档与审阅',
    defaultHeight: 240,
    inputs: [{ id: 'in', label: '待审文档', dataType: 'text', required: true }],
    outputs: [{ id: 'out', label: '审阅结果', dataType: 'text', required: true }],
    configFields: [
      { key: 'comment', label: '审阅意见', kind: 'textarea', placeholder: '修改建议或风险提示' },
      {
        key: 'decision',
        label: '审阅结论',
        kind: 'select',
        options: [
          { value: 'pending', label: '待审阅' },
          { value: 'approved', label: '通过' },
          { value: 'rejected', label: '驳回' },
        ],
        defaultValue: 'pending',
      },
    ],
  }),
  workNode({
    type: 'document:note',
    category: 'structure',
    label: '便签',
    description: '画布上的说明、备注与灵感便签',
    group: '画布结构',
    defaultWidth: 240,
    defaultHeight: 160,
    minWidth: 160,
    minHeight: 110,
    acceptsInput: false,
    producesOutput: false,
    inputs: [],
    outputs: [],
    configFields: [{ key: 'text', label: '便签内容', kind: 'textarea', placeholder: '写点备注…' }],
  }),
]

/** 数据、表格、图表与金融数据节点 */
const DATA_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'data:dataset',
    category: 'data',
    label: '数据集',
    description: '文件、数据库或接口数据源的统一引用',
    group: '数据与分析',
    acceptsInput: false,
    inputs: [],
    outputs: [{ id: 'out', label: '数据', dataType: 'data', required: true }],
    configFields: [
      { key: 'source', label: '数据来源', kind: 'text', placeholder: '文件、表名或数据接口' },
      { key: 'query', label: '取数说明', kind: 'textarea', placeholder: '筛选条件、字段与范围' },
    ],
  }),
  workNode({
    type: 'data:table',
    category: 'data',
    label: '表格',
    description: '把数据集整理成表格或电子表格视图',
    group: '数据与分析',
    defaultWidth: 360,
    defaultHeight: 280,
    inputs: [{ id: 'in', label: '数据', dataType: 'data', required: true }],
    outputs: [{ id: 'out', label: '表格', dataType: 'data', required: true }],
    configFields: [
      { key: 'columns', label: '列定义', kind: 'text', placeholder: '用逗号分隔列名' },
      {
        key: 'rows',
        label: '表格内容',
        kind: 'textarea',
        placeholder: '粘贴 CSV / TSV 或由上游填充',
      },
    ],
  }),
  workNode({
    type: 'data:chart',
    category: 'data',
    label: '图表',
    description: '把表格或数据渲染成可视化图表',
    group: '数据与分析',
    defaultWidth: 360,
    defaultHeight: 280,
    inputs: [{ id: 'in', label: '数据', dataType: 'data', required: true }],
    outputs: [{ id: 'out', label: '图表', dataType: 'artifact', required: true }],
    configFields: [
      {
        key: 'chartType',
        label: '图表类型',
        kind: 'select',
        options: [
          { value: 'bar', label: '柱状图' },
          { value: 'line', label: '折线图' },
          { value: 'pie', label: '饼图' },
          { value: 'scatter', label: '散点图' },
        ],
        defaultValue: 'bar',
      },
      { key: 'title', label: '图表标题', kind: 'text', placeholder: '这张图说明什么' },
      { key: 'mapping', label: '字段映射', kind: 'text', placeholder: 'X 轴字段, Y 轴字段' },
    ],
  }),
  workNode({
    type: 'data:query',
    category: 'data',
    label: '查询计算',
    description: '用 SQL 或自然语言对数据做筛选、聚合与计算',
    group: '数据与分析',
    inputs: [{ id: 'in', label: '数据', dataType: 'data' }],
    outputs: [{ id: 'out', label: '结果数据', dataType: 'data', required: true }],
    configFields: [
      {
        key: 'language',
        label: '查询方式',
        kind: 'select',
        options: [
          { value: 'sql', label: 'SQL' },
          { value: 'natural', label: '自然语言' },
        ],
        defaultValue: 'sql',
      },
      {
        key: 'query',
        label: '查询语句',
        kind: 'textarea',
        placeholder: 'SELECT … 或 用中文描述计算需求',
      },
    ],
  }),
  workNode({
    type: 'data:finance',
    category: 'data',
    label: '金融数据',
    description: '股票、基金、汇率与财务指标的行情/基本面节点',
    group: '数据与分析',
    outputs: [{ id: 'out', label: '数据', dataType: 'data', required: true }],
    configFields: [
      {
        key: 'symbol',
        label: '代码/标的',
        kind: 'text',
        placeholder: '例如: 600519 / AAPL / 000001',
      },
      {
        key: 'metric',
        label: '数据类型',
        kind: 'select',
        options: [
          { value: 'quote', label: '行情' },
          { value: 'fundamental', label: '基本面' },
          { value: 'flow', label: '资金流' },
          { value: 'watchlist', label: '自选列表' },
        ],
        defaultValue: 'quote',
      },
    ],
  }),
]

/** 工具与执行环境节点 */
const TOOL_ENVIRONMENT_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'tool:http',
    category: 'tool',
    label: 'HTTP 请求',
    description: '向外部 API 发起请求并把响应交给下游',
    group: '工具与环境',
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      {
        key: 'method',
        label: '请求方法',
        kind: 'select',
        options: [
          { value: 'GET', label: 'GET' },
          { value: 'POST', label: 'POST' },
          { value: 'PUT', label: 'PUT' },
          { value: 'DELETE', label: 'DELETE' },
        ],
        defaultValue: 'GET',
      },
      { key: 'url', label: '请求地址', kind: 'text', placeholder: 'https://' },
      { key: 'headers', label: '请求头', kind: 'textarea', placeholder: '每行 Key: Value' },
      { key: 'body', label: '请求体', kind: 'textarea', placeholder: 'JSON 或文本' },
    ],
  }),
  workNode({
    type: 'tool:skill',
    category: 'tool',
    label: '技能工具',
    description: '调用技能、插件、MCP 或连接器工具',
    group: '工具与环境',
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      { key: 'name', label: '工具名称', kind: 'text', placeholder: '技能 / MCP 工具 / 插件名' },
      { key: 'args', label: '调用参数', kind: 'textarea', placeholder: 'JSON 或参数说明' },
    ],
  }),
  workNode({
    type: 'environment:terminal',
    category: 'environment',
    label: '终端会话',
    description: '绑定一个终端工作目录与 Shell 会话',
    group: '工具与环境',
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      { key: 'cwd', label: '工作目录', kind: 'text', placeholder: '例如: C:\\project' },
      { key: 'shell', label: 'Shell', kind: 'text', placeholder: 'pwsh / bash' },
    ],
  }),
  workNode({
    type: 'environment:browser',
    category: 'environment',
    label: '浏览器会话',
    description: '实时网页、截图或只读预览的浏览器节点',
    group: '工具与环境',
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      { key: 'url', label: '页面地址', kind: 'text', placeholder: 'https://' },
      {
        key: 'mode',
        label: '运行模式',
        kind: 'select',
        options: [
          { value: 'live', label: '实时操作' },
          { value: 'screenshot', label: '截图' },
          { value: 'readonly', label: '只读预览' },
        ],
        defaultValue: 'live',
      },
    ],
  }),
  workNode({
    type: 'environment:cloud',
    category: 'environment',
    label: '云主机',
    description: '引用一台云主机 / 容器及其工作目录',
    group: '工具与环境',
    inputs: [PORT_ANY_IN],
    outputs: [PORT_ANY_OUT],
    configFields: [
      { key: 'host', label: '主机/容器', kind: 'text', placeholder: '主机名、IP 或环境 ID' },
      { key: 'workdir', label: '工作目录', kind: 'text', placeholder: '/workspace' },
    ],
  }),
]

/** 应用、智能体、任务与工作流节点 */
const APP_AGENT_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: 'app:app',
    category: 'app',
    label: '生成应用',
    description: '一个生成出来的应用整体,可作为应用画布入口',
    group: '应用与智能体',
    inputs: [PORT_ANY_IN],
    outputs: [{ id: 'out', label: '应用', dataType: 'app', required: true }],
    configFields: [
      { key: 'appId', label: '应用 ID', kind: 'text', placeholder: '应用标识' },
      { key: 'name', label: '应用名称', kind: 'text', placeholder: '展示名称' },
    ],
  }),
  workNode({
    type: 'app:page',
    category: 'app',
    label: '应用页面',
    description: '生成应用里的一个页面/路由',
    group: '应用与智能体',
    inputs: [PORT_ANY_IN],
    outputs: [{ id: 'out', label: '页面', dataType: 'app', required: true }],
    configFields: [
      { key: 'appId', label: '应用 ID', kind: 'text', placeholder: '应用标识' },
      { key: 'pagePath', label: '页面路径', kind: 'text', placeholder: '/dashboard' },
    ],
  }),
  workNode({
    type: 'agent:agent',
    category: 'agent',
    label: '智能体',
    description: '可独立配置的智能体节点,接收上下文并产出结果',
    group: '应用与智能体',
    defaultWidth: 340,
    defaultHeight: 260,
    inputs: [
      { id: 'in', label: '输入', dataType: 'any' },
      { id: 'context', label: '上下文', dataType: 'context' },
    ],
    outputs: [{ id: 'out', label: '结果', dataType: 'artifact', required: true }],
    configFields: [
      { key: 'agentId', label: '智能体 ID', kind: 'text', placeholder: '绑定已有智能体或留空新建' },
      { key: 'role', label: '角色/任务', kind: 'textarea', placeholder: '这个智能体负责什么' },
      { key: 'model', label: '模型', kind: 'text', placeholder: '留空跟随全局默认' },
    ],
  }),
  workNode({
    type: 'agent:task',
    category: 'agent',
    label: '任务',
    description: '可分配、可跟踪状态的任务节点',
    group: '应用与智能体',
    inputs: [{ id: 'in', label: '任务上下文', dataType: 'any' }],
    outputs: [{ id: 'out', label: '任务结果', dataType: 'artifact', required: true }],
    configFields: [
      { key: 'assignee', label: '负责人', kind: 'text', placeholder: '人 / 智能体' },
      {
        key: 'status',
        label: '状态',
        kind: 'select',
        options: [
          { value: 'todo', label: '待办' },
          { value: 'doing', label: '进行中' },
          { value: 'waiting', label: '待审批' },
          { value: 'done', label: '完成' },
        ],
        defaultValue: 'todo',
      },
      {
        key: 'priority',
        label: '优先级',
        kind: 'select',
        options: [
          { value: 'low', label: '低' },
          { value: 'medium', label: '中' },
          { value: 'high', label: '高' },
        ],
        defaultValue: 'medium',
      },
    ],
  }),
  workNode({
    type: 'agent:workflow',
    category: 'agent',
    label: '工作流',
    description: '引用或启动一条工作流,接收触发控制流',
    group: '应用与智能体',
    inputs: [{ id: 'in', label: '触发', dataType: 'any' }],
    outputs: [{ id: 'out', label: '运行控制', dataType: 'control', required: true }],
    configFields: [
      { key: 'workflowId', label: '工作流 ID', kind: 'text', placeholder: '已有工作流标识' },
      {
        key: 'trigger',
        label: '启动方式',
        kind: 'select',
        options: [
          { value: 'manual', label: '手动' },
          { value: 'schedule', label: '定时' },
          { value: 'webhook', label: 'Webhook' },
        ],
        defaultValue: 'manual',
      },
    ],
  }),
]

export const WORK_NODE_SPECS: readonly CanvasNodeSpec[] = [
  ...CONTROL_NODE_SPECS,
  ...CONTEXT_NODE_SPECS,
  ...KNOWLEDGE_NODE_SPECS,
  ...DOCUMENT_NODE_SPECS,
  ...DATA_NODE_SPECS,
  ...TOOL_ENVIRONMENT_NODE_SPECS,
  ...APP_AGENT_NODE_SPECS,
]

/**
 * 全域能力节点:把项目里的任意功能界面、画布样式与功能动作放进无限画布。
 * 与「功能界面 / 画布样式 / 功能调用」三类能力一一对应,AI 与人工共用同一套规格。
 */
export const CAPABILITY_NODE_SPECS: readonly CanvasNodeSpec[] = [
  workNode({
    type: CANVAS_SURFACE_NODE_TYPE,
    category: 'app',
    label: '功能界面',
    description: '把项目里的任意功能界面放进画布,选中或放大即可内嵌打开',
    group: '界面与能力',
    defaultWidth: 440,
    defaultHeight: 380,
    minWidth: 240,
    minHeight: 180,
    inputs: [PORT_ANY_IN],
    outputs: [{ id: 'out', label: '界面上下文', dataType: 'app', required: true }],
    configFields: [
      {
        key: 'route',
        label: '功能路由',
        kind: 'text',
        placeholder: '例如 EduEnrollment、ChatWorkbench',
      },
      { key: 'path', label: '页面路径', kind: 'text', placeholder: 'Web 页面路径,例如 /chat' },
      {
        key: 'params',
        label: '界面参数',
        kind: 'textarea',
        placeholder:
          '拼到页面地址的查询参数,例如 {"id":"123"} 或 id=123&tab=2;可用 {{upstream.output.xxx}} 引用上游输出',
      },
    ],
  }),
  workNode({
    type: CANVAS_STYLE_NODE_TYPE,
    category: 'structure',
    label: '画布样式',
    description: '设置整张画布的样式:默认、紧凑、宽松或专注',
    group: '界面与能力',
    defaultWidth: 300,
    defaultHeight: 220,
    minWidth: 220,
    minHeight: 150,
    acceptsInput: false,
    producesOutput: true,
    inputs: [],
    outputs: [{ id: 'out', label: '样式上下文', dataType: 'any', required: true }],
    configFields: [
      {
        key: 'preset',
        label: '样式预设',
        kind: 'select',
        options: CANVAS_STYLE_PRESETS.map((preset) => ({
          value: preset.id,
          label: preset.label,
        })),
        defaultValue: 'default',
      },
      { key: 'note', label: '备注', kind: 'text', placeholder: '这套样式用在哪' },
    ],
  }),
  workNode({
    type: CANVAS_ACTION_NODE_TYPE,
    category: 'tool',
    label: '功能调用',
    description: '把项目的一项功能动作作为节点接入画布工作流,可串联上下游',
    group: '界面与能力',
    defaultWidth: 320,
    defaultHeight: 240,
    minWidth: 220,
    minHeight: 140,
    inputs: [PORT_ANY_IN],
    outputs: [{ id: 'out', label: '调用结果', dataType: 'artifact', required: true }],
    configFields: [
      {
        key: 'action',
        label: '功能动作',
        kind: 'select',
        options: CANVAS_NODE_ACTIONS.map((action) => ({
          value: action.id,
          label: action.label,
        })),
        defaultValue: 'capabilities',
      },
      {
        key: 'args',
        label: '调用参数',
        kind: 'textarea',
        placeholder: 'JSON 参数,例如 {"query":"课表"};可用 {{upstream.output.xxx}} 引用上游输出',
      },
    ],
  }),
  workNode({
    type: CANVAS_SITE_CAPABILITY_NODE_TYPE,
    category: 'tool',
    label: '全站能力',
    description:
      '把全站能力目录里的功能作为节点放进画布,输出能力上下文(含参数就绪度与缺参/类型校验)交给智能体或下游节点',
    group: '界面与能力',
    defaultWidth: 340,
    defaultHeight: 250,
    minWidth: 240,
    minHeight: 150,
    inputs: [PORT_ANY_IN],
    outputs: [{ id: 'out', label: '能力上下文', dataType: 'artifact', required: true }],
    configFields: [
      {
        key: 'capability',
        label: '全站能力',
        kind: 'select',
        options: CAPABILITY_CATALOG.map((capability) => ({
          value: capability.id,
          label: capability.title,
        })),
        defaultValue: CAPABILITY_CATALOG[0]?.id ?? '',
      },
      {
        key: 'args',
        label: '调用参数',
        kind: 'textarea',
        placeholder:
          'JSON 参数,例如 {"brief":"写一篇开学通知"};可用 {{upstream.output.xxx}} 引用上游输出',
      },
    ],
  }),
]

export const CANVAS_NODE_SPECS: readonly CanvasNodeSpec[] = [
  ...MEDIA_NODE_SPECS,
  ...AI_PANEL_NODE_SPECS,
  ...CAPABILITY_NODE_SPECS,
  ...WORK_NODE_SPECS,
]

const SPEC_BY_TYPE = new Map(CANVAS_NODE_SPECS.map((spec) => [spec.type, spec]))

const DEFAULT_INPUT_PORTS: readonly CanvasPortSpec[] = [PORT_ANY_IN]
const DEFAULT_OUTPUT_PORTS: readonly CanvasPortSpec[] = [PORT_ANY_OUT]

function categoryFromType(type: string): CanvasNodeCategory {
  if (type.startsWith('ai-panel:')) return 'ai-panel'
  const prefix = type.split(':')[0]
  const known: readonly CanvasNodeCategory[] = [
    'control',
    'context',
    'knowledge',
    'document',
    'data',
    'tool',
    'environment',
    'app',
    'agent',
    'structure',
    'media',
  ]
  return known.includes(prefix as CanvasNodeCategory) ? (prefix as CanvasNodeCategory) : 'media'
}

export function getCanvasNodeSpec(type: string): CanvasNodeSpec {
  const found = SPEC_BY_TYPE.get(type)
  if (found) return found
  return {
    type,
    category: categoryFromType(type),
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

/** 节点输入端口(未声明规格的旧节点回落为单个 any 输入 in) */
export function canvasInputPortsOf(type: string): readonly CanvasPortSpec[] {
  const spec = getCanvasNodeSpec(type)
  return spec.inputs === undefined ? DEFAULT_INPUT_PORTS : spec.inputs
}

/** 节点输出端口(未声明规格的旧节点回落为单个 any 输出 out) */
export function canvasOutputPortsOf(type: string): readonly CanvasPortSpec[] {
  const spec = getCanvasNodeSpec(type)
  return spec.outputs === undefined ? DEFAULT_OUTPUT_PORTS : spec.outputs
}

/** 配置字段(直接取规格单一真相源) */
export function canvasConfigFieldsOf(type: string): readonly CanvasConfigFieldSpec[] {
  return getCanvasNodeSpec(type).configFields ?? []
}

/** 类型化端口连接校验:any 通配,其余必须同类型 */
export function isCanvasPortConnectionAllowed(
  sourceType: string,
  sourcePort: string | undefined,
  targetType: string,
  targetPort: string | undefined,
): boolean {
  const outputs = canvasOutputPortsOf(sourceType)
  const inputs = canvasInputPortsOf(targetType)
  const sourceId = sourcePort || (outputs.length === 1 ? outputs[0]!.id : 'out')
  const targetId = targetPort || (inputs.length === 1 ? inputs[0]!.id : 'in')
  const outPort = outputs.find((port) => port.id === sourceId)
  const inPort = inputs.find((port) => port.id === targetId)
  if (!outPort || !inPort) return false
  return (
    outPort.dataType === 'any' || inPort.dataType === 'any' || outPort.dataType === inPort.dataType
  )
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
