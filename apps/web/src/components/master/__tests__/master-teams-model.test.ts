// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'
import type { AgentTeam } from '@ihui/shared/agent-teams'
import type { AgentTeamInboxEntry, AgentTeamListRow, AgentTeamMember } from '@/lib/agent-team'
import {
  buildTeamOverview,
  canMarkInboxEntry,
  defaultInboxPick,
  INBOX_KIND_KEY,
  formatTeamBytes,
  formatTeamTime,
  inboxPerson,
  memberName,
  teamInboxAccess,
} from '../master-teams-model'

const activeTeam: AgentTeam = {
  id: 't-active',
  ownerId: 'u-owner',
  name: '内容生产线',
  status: 'active',
  createdAt: '2026-12-08T02:00:00.000Z',
  dissolvedAt: null,
}
const dissolvedTeam: AgentTeam = {
  ...activeTeam,
  id: 't-old',
  name: '旧项目组',
  status: 'dissolved',
  dissolvedAt: '2026-12-05T02:00:00.000Z',
}
const members: AgentTeamMember[] = [
  {
    id: 'm-1',
    teamId: activeTeam.id,
    memberKind: 'human',
    memberId: 'u-owner',
    role: 'lead',
    joinedAt: '2026-12-08T02:00:00.000Z',
    leftAt: null,
  },
  {
    id: 'm-2',
    teamId: activeTeam.id,
    memberKind: 'agent',
    memberId: 'writer',
    role: 'member',
    joinedAt: '2026-12-08T02:10:00.000Z',
    leftAt: null,
  },
  {
    id: 'm-3',
    teamId: activeTeam.id,
    memberKind: 'agent',
    memberId: 'reviewer',
    role: 'member',
    joinedAt: '2026-12-08T02:20:00.000Z',
    leftAt: null,
  },
]
const rows: AgentTeamListRow[] = [
  { team: activeTeam, memberCount: 3 },
  { team: dissolvedTeam, memberCount: 2 },
]
const t = (key: string) => key

function inboxEntry(overrides: Partial<AgentTeamInboxEntry> = {}): AgentTeamInboxEntry {
  return {
    id: 'e-1',
    teamId: activeTeam.id,
    fromMemberKind: 'human',
    fromMemberId: 'u-owner',
    toMemberKind: 'agent',
    toMemberId: 'writer',
    kind: 'message',
    payload: { text: '把周报框架先搭出来' },
    readAt: null,
    createdAt: '2026-12-08T02:40:00.000Z',
    ...overrides,
  }
}

describe('master-teams-model', () => {
  it('总览只把进行中团队计入团队数与成员数，已解散单独计数', () => {
    expect(buildTeamOverview(rows)).toEqual({
      activeCount: 1,
      memberCount: 3,
      dissolvedCount: 1,
    })
    expect(buildTeamOverview([])).toEqual({ activeCount: 0, memberCount: 0, dissolvedCount: 0 })
  })

  it('收件人默认选第一个智能体，旧选择仍在队里则保留', () => {
    expect(defaultInboxPick(members, '')).toBe('writer')
    expect(defaultInboxPick(members, 'reviewer')).toBe('reviewer')
    expect(defaultInboxPick(members, 'gone')).toBe('writer')
    expect(defaultInboxPick([], 'writer')).toBe('')
  })

  it('本人收件箱可标已读，发给智能体的未读仅 lead 可代管，已读不可重复标', () => {
    const ownerEntry = inboxEntry({ toMemberKind: 'human', toMemberId: 'u-owner' })
    const otherHuman = inboxEntry({ toMemberKind: 'human', toMemberId: 'u-other' })
    const agentEntry = inboxEntry()
    const readEntry = { ...ownerEntry, readAt: '2026-12-08T03:00:00.000Z' }
    const access = teamInboxAccess(members, activeTeam.ownerId)
    expect(access).toEqual({
      iAmLead: true,
      viewer: { memberKind: 'human', memberId: activeTeam.ownerId },
    })
    expect(canMarkInboxEntry(ownerEntry, activeTeam.ownerId, access.iAmLead)).toBe(true)
    expect(canMarkInboxEntry(otherHuman, activeTeam.ownerId, access.iAmLead)).toBe(false)
    expect(canMarkInboxEntry(agentEntry, activeTeam.ownerId, access.iAmLead)).toBe(true)
    expect(canMarkInboxEntry(agentEntry, activeTeam.ownerId, false)).toBe(false)
    expect(canMarkInboxEntry(readEntry, activeTeam.ownerId, access.iAmLead)).toBe(false)
  })

  it('成员与通讯显示名稳定回落，时间与字节格式对非法输入兜底', () => {
    expect(memberName(members[0]!, activeTeam.ownerId, { writer: '写手' }, t)).toBe('teamsMe')
    expect(memberName(members[1]!, activeTeam.ownerId, { writer: '写手' }, t)).toBe('写手')
    expect(inboxPerson('agent', 'unknown', activeTeam.ownerId, { writer: '写手' }, t)).toBe(
      'unknown',
    )
    expect(formatTeamTime('not-a-date')).toBe('-')
    expect(formatTeamBytes(0)).toBe('0B')
    expect(formatTeamBytes(-1)).toBe('0B')
    expect(formatTeamBytes(2048)).not.toBe('0B')
  })
  it('INBOX_KIND_KEY 的五语言词条都存在于 Web 词包', () => {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const messagesRoot = path.resolve(here, '../../../../../../packages/i18n/messages/web')
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const cockpit = JSON.parse(fs.readFileSync(path.join(messagesRoot, `${locale}.json`), 'utf8'))
        .masterCockpit as Record<string, string>
      for (const key of Object.values(INBOX_KIND_KEY)) {
        expect(cockpit[key], `${locale}.${key}`).toBeTruthy()
        expect(cockpit[key]).not.toBe(key)
      }
    }
  })
})
