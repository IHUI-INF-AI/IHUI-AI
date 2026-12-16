// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { AiPanelToolTabKey } from '@ihui/shared/canvas'
import type { RootStackParamList } from '../../navigation/RootNavigator'

/**
 * RN 端 AI 面板节点 → 现有原生屏入口的唯一映射。
 * 画布节点保持与 Web 端同一份数据;移动端点「打开原生面板」跳到对应原生屏,
 * 返回后仍停留在画布原位置与视口。只登记无必填参数、语义明确对应的屏。
 */
type NoParamRoute = {
  [K in keyof RootStackParamList]-?: undefined extends RootStackParamList[K] ? K : never
}[keyof RootStackParamList]

export interface AiPanelNativeScreen {
  route: NoParamRoute
  label: string
}

export const AI_PANEL_NATIVE_SCREENS: Partial<
  Record<AiPanelToolTabKey | 'chat', AiPanelNativeScreen>
> = {
  chat: { route: 'Master', label: 'AI 总管对话' },
  memory: { route: 'Memory', label: '记忆' },
  plan: { route: 'Plan', label: '计划' },
  tasks: { route: 'MasterTasks', label: '我的任务' },
  progress: { route: 'AgentPlanProgress', label: '任务进度' },
  agents: { route: 'MyAgents', label: '我的智能体' },
  agentPlatform: { route: 'AgentMarket', label: '智能体市场' },
  background: { route: 'CloudRun', label: '云运行' },
  swarm: { route: 'Subagents', label: '子智能体集群' },
  orchestration: { route: 'AiOrchestration', label: 'AI 编排' },
  routines: { route: 'ScheduleTasks', label: '定时任务' },
  trace: { route: 'AgentTimeline', label: '活动时间线' },
  checkpoints: { route: 'ConversationHistory', label: 'AI 会话历史' },
  tokens: { route: 'Usage', label: '用量统计' },
  spec: { route: 'Spec', label: '规范模板' },
  runtime: { route: 'AgentRuntime', label: '智能体运行时' },
  worlds: { route: 'AiWorld', label: 'AI 世界' },
  unified: { route: 'TaskCenter', label: '任务中心' },
  kanban: { route: 'AgentKanban', label: 'Agent 任务看板' },
  wiki: { route: 'RepoWiki', label: '仓库知识库' },
  integrations: { route: 'Connectors', label: '连接器' },
  workspace: { route: 'Workspace', label: '工作区' },
}

export function aiPanelNativeScreenOf(tabKey: string | null): AiPanelNativeScreen | undefined {
  if (!tabKey) return undefined
  return AI_PANEL_NATIVE_SCREENS[tabKey as AiPanelToolTabKey]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
