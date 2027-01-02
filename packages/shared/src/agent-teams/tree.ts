/**
 * Agent Team 树视图与全树广播共享契约（AT6-P2-01）。
 * 与 apps/api/src/services/agent-team-service.ts 的 TeamTreeView / TreeBroadcastResult 同形，
 * 供 Web/RN/小程序共用，端内不得另写一套。
 */
import type { AgentTeam } from './model'

export interface AgentTeamTreeChild {
  team: AgentTeam
  memberCount: number
}

export interface AgentTeamTreeView {
  team: AgentTeam
  memberCount: number
  childCount: number
  children: AgentTeamTreeChild[]
}

export interface AgentTeamTreeBroadcastResult {
  rootTeamId: string
  teamCount: number
  total: number
  inserted: number
  duplicated: number
}
