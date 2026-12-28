// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 无限画布 AI 动作清单(单一真相源)。
 *
 * API 路由 `/api/agent-canvas/ai/action` 的 action 枚举、画布「功能调用」节点的下拉项、
 * 能力目录里的「功能动作」都从这里取,新增动作只改这一张表。
 *
 * `read_file` 需要服务端读取上传文件并提取正文,只能在 API / AI 对话里调用;
 * list/create/duplicate/set_active/undo/delete 会操作画布列表或历史,也只能由 AI 对话或 API 调用。
 * 画布「功能调用」节点只允许画布内可同步执行的 CANVAS_NODE_ACTION_IDS(见 CANVAS_NODE_ACTIONS)。
 */

export const CANVAS_AI_ACTION_IDS = [
  'catalog',
  'capabilities',
  'list',
  'get',
  'create',
  'rename',
  'delete',
  'set_active',
  'apply',
  'undo',
  'duplicate',
  'read_file',
] as const

/** 仅服务端异步执行、不能放进画布「功能调用」节点的动作 */
export const CANVAS_AI_ASYNC_ACTION_IDS = ['read_file'] as const

/**
 * 能在单张画布内的「功能调用」节点里同步执行的动作。
 * 功能调用节点的下拉项与能力目录的「功能动作」只认这一份白名单 ——
 * list/create/duplicate/set_active/undo/delete 会操作画布列表或历史,只能由 AI 对话或 API 调用。
 */
export const CANVAS_NODE_ACTION_IDS = ['capabilities', 'catalog', 'apply', 'get', 'rename'] as const

export type CanvasNodeActionId = (typeof CANVAS_NODE_ACTION_IDS)[number]

export function isCanvasNodeActionId(value: string): value is CanvasNodeActionId {
  return (CANVAS_NODE_ACTION_IDS as readonly string[]).includes(value)
}

export type CanvasAiActionId = (typeof CANVAS_AI_ACTION_IDS)[number]

export interface CanvasFunctionAction {
  id: CanvasAiActionId
  label: string
  description: string
  keywords: string
}

export const CANVAS_FUNCTION_ACTIONS: readonly CanvasFunctionAction[] = [
  {
    id: 'capabilities',
    label: '能力检索',
    description: '按关键词检索项目内全部界面(含全站页面)、全站能力、样式与功能能力',
    keywords: '能力 搜索 检索 capability 界面 样式 功能 screen style 全站页面 管理后台 全站能力',
  },
  {
    id: 'catalog',
    label: '节点类型目录',
    description: '查看全部可放进画布的节点类型、端口与配置字段',
    keywords: '目录 catalog 节点 类型 端口 配置',
  },
  {
    id: 'apply',
    label: '批量画布操作',
    description: '一次原子执行新增节点、连线、排版、样式等操作',
    keywords: '操作 apply 编辑 批量 排版 连线 新增',
  },
  {
    id: 'get',
    label: '读取画布',
    description: '读取当前画布的节点、连线与视口',
    keywords: '读取 get 查看 画布 节点',
  },
  {
    id: 'list',
    label: '画布列表',
    description: '列出我的全部画布',
    keywords: '列表 list 画布 项目',
  },
  {
    id: 'create',
    label: '新建画布',
    description: '按模板新建一张画布',
    keywords: '新建 create 画布 模板',
  },
  {
    id: 'duplicate',
    label: '复制画布',
    description: '复制一张已有画布',
    keywords: '复制 duplicate 副本',
  },
  {
    id: 'rename',
    label: '重命名画布',
    description: '修改画布标题',
    keywords: '重命名 rename 标题',
  },
  {
    id: 'set_active',
    label: '切换活跃画布',
    description: '把某张画布设为当前活跃画布',
    keywords: '切换 active 活跃 当前',
  },
  {
    id: 'undo',
    label: '撤销 AI 修改',
    description: '撤销上一次 AI 对画布做的修改',
    keywords: '撤销 undo 回退 恢复',
  },
  {
    id: 'delete',
    label: '删除画布',
    description: '删除指定画布(需明确画布 ID 或标题)',
    keywords: '删除 delete 移除',
  },
]

/** 功能调用节点下拉项 / 能力目录「功能动作」:只保留画布内可同步执行的动作 */
export const CANVAS_NODE_ACTIONS: readonly CanvasFunctionAction[] = CANVAS_FUNCTION_ACTIONS.filter(
  (action) => isCanvasNodeActionId(action.id),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
