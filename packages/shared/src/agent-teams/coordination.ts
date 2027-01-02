// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 团队页只能看到一支支队伍；总管才是总调度。这里把当前团队概况压成一句
 * 可直接交给总管的提示词（只预填、不自动发送），由总管去盘点阻塞、催办或接管。
 *
 * 单一真相源：Web 团队面板与 RN/小程序团队宿主共用同一份拼句逻辑，
 * 不再各端各写一份（Web `components/master/team-coordination.ts` 仅做兼容转出）。
 */
import type { AgentTeam } from './model'

export interface TeamCoordinationTeam {
  id: string
  name: string
  status: 'active' | 'dissolved'
  memberCount: number
  createdAtText?: string
}

interface TeamCoordinationSummary {
  activeCount: number
  totalMembers: number
  dissolvedCount: number
}

export function summarizeAgentTeams(teams: TeamCoordinationTeam[]): TeamCoordinationSummary {
  const active = teams.filter((team) => team.status === 'active')
  return {
    activeCount: active.length,
    totalMembers: active.reduce((sum, team) => sum + team.memberCount, 0),
    dissolvedCount: teams.length - active.length,
  }
}

export function buildTeamCoordinationPrompt(teams: TeamCoordinationTeam[]): string {
  const active = teams.filter((team) => team.status === 'active')
  const summary = summarizeAgentTeams(teams)
  const names = active
    .slice(0, 6)
    .map((team) => `「${team.name}」${team.memberCount} 人`)
    .join('、')
  const more = active.length > 6 ? ` 等 ${active.length} 支` : ''
  return `总管，请统一协调我的智能体协作团队：当前有 ${summary.activeCount} 支进行中团队、共 ${summary.totalMembers} 名成员${names ? `（${names}${more}）` : ''}。请盘点各团队进度与阻塞，给出催办和接管安排；需要时直接派活、调整成员或组织全队研讨。`
}

/**
 * AT6-P2-01 团队树视图：本团队 + 直接子团队（各自在队人数）。
 * 对齐 apps/api agent-team-service 的 TeamTreeView（GET /api/agent-teams/:id/tree 的 data）。
 */
export interface AgentTeamTreeView {
  team: AgentTeam
  memberCount: number
  childCount: number
  children: Array<{ team: AgentTeam; memberCount: number }>
}

/**
 * AT6-P2-01 全树广播结果：total = 去重后的收件人数；inserted + duplicated = total。
 * 对齐 apps/api agent-team-service 的 TreeBroadcastResult（POST /api/agent-teams/:id/broadcast-tree 的 data）。
 */
export interface AgentTeamTreeBroadcastResult {
  rootTeamId: string
  teamCount: number
  total: number
  inserted: number
  duplicated: number
}
