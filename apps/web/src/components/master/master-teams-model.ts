// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { formatFileSize } from '@ihui/shared/utils/format'
import type { AgentTeamInboxEntry, AgentTeamListRow, AgentTeamMember } from '@/lib/agent-team'
import { createDateFormatter } from '@/lib/date-format'

const TIME_FORMAT = createDateFormatter('zh-CN', 'monthNumericDayTime')

export type TeamsTranslator = (key: string, values?: Record<string, unknown>) => string

export type AgentTeamOption = { id: string; name: string }

export function formatTeamTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : TIME_FORMAT.format(date)
}

export function formatTeamBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0B'
  return formatFileSize(value)
}

export function memberName(
  member: AgentTeamMember,
  ownerId: string,
  agentNames: Record<string, string>,
  t: TeamsTranslator,
): string {
  if (member.memberKind === 'human') {
    return member.memberId === ownerId ? t('teamsMe') : t('teamsMember')
  }
  return agentNames[member.memberId] || member.memberId
}

/** 收件人默认落到第一个智能体；旧选择若已离队则改选。单一实现，详情打开与成员增删共用。 */
export function defaultInboxPick(members: AgentTeamMember[], prev: string): string {
  if (members.some((m) => m.memberKind === 'agent' && m.memberId === prev)) return prev
  return members.find((m) => m.memberKind === 'agent')?.memberId ?? ''
}

export function inboxPerson(
  kind: 'agent' | 'human',
  id: string,
  ownerId: string,
  agentNames: Record<string, string>,
  t: TeamsTranslator,
): string {
  if (kind === 'human') return id === ownerId ? t('teamsMe') : t('teamsMember')
  return agentNames[id] || id
}

export const INBOX_KIND_KEY: Record<
  string,
  'teamsKindMessage' | 'teamsKindHandoff' | 'teamsKindSystem'
> = {
  message: 'teamsKindMessage',
  handoff: 'teamsKindHandoff',
  system: 'teamsKindSystem',
}

/** 派单与全队研讨由后台智能体写回，团队通讯每 5 秒静默拉一次最新流水。 */
export const INBOX_POLL_MS = 5000

export function buildTeamOverview(rows: AgentTeamListRow[]) {
  const activeRows = rows.filter((row) => row.team.status === 'active')
  return {
    activeCount: activeRows.length,
    memberCount: activeRows.reduce((sum, row) => sum + row.memberCount, 0),
    dissolvedCount: rows.length - activeRows.length,
  }
}

/** 与后端同一条权限线：本人人类收件箱可标已读，agent 收件箱只有 lead 能代管。 */
export function teamInboxAccess(members: AgentTeamMember[], ownerId: string) {
  return {
    iAmLead: members.some(
      (member) =>
        member.memberKind === 'human' && member.memberId === ownerId && member.role === 'lead',
    ),
    viewer: { memberKind: 'human' as const, memberId: ownerId },
  }
}

export function canMarkInboxEntry(
  entry: AgentTeamInboxEntry,
  ownerId: string,
  iAmLead: boolean,
): boolean {
  return (
    entry.readAt === null &&
    (entry.toMemberKind === 'human' ? entry.toMemberId === ownerId : iAmLead)
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
