// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体协作团队 —— Web 侧共享承载器(2026-12-08 立)。
 *
 * 立因:这个域的界面此前只有 `MasterTeamsPanel.tsx`(40KB,Web 独有),
 * RN/小程序零实现,同一套逻辑要想上移动端就得再抄一份。按项目既定路线,
 * 界面本体已在 `packages/app/src/features/agent-teams/AgentTeamsScreen.tsx` 做成一屏,
 * 本文件是它唯一的 Web 承载层:取数、身份、错误文案、二次确认全在这里,
 * 屏本身不含任何取数代码。移动端只需再写一份同构薄壳。
 *
 * 平台边界:本文件可以 import next-intl / Web 请求壳;屏不许。
 */
'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  AgentTeamsScreen,
  type AgentTeamsCandidate,
  type AgentTeamsEntryRow,
  type AgentTeamsMemberRow,
  type AgentTeamsTeamRow,
} from '@ihui/rn-app/features/agent-teams/AgentTeamsScreen'
import type { TFunction } from '@ihui/types'
import {
  classifyInboxEntry,
  countOwnUnread,
  makeIdempotencyKey,
  type AgentTeamInboxEntry,
  type AgentTeamView,
} from '@ihui/shared/agent-teams'
import { useTheme } from '@/hooks/use-theme'
import {
  addAgentTeamMember,
  createAgentTeam,
  dissolveAgentTeam,
  getAgentTeam,
  listAgentTeams,
  listTeamInbox,
  markAllTeamInboxRead,
  removeAgentTeamMember,
  sendTeamMessage,
  type AgentTeamListRow,
} from '@/lib/agent-team'
import { masterApi } from '@/components/master/master-api'

/** 可被拉进团队的智能体(来自注册表 definitions);`label` 已解析成展示名。 */
interface AgentOption {
  id: string
  label: string
}

interface AgentDefinitionLite {
  id: string
  displayName?: string
  name?: string
}

const TIME_FMT = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' })

function timeText(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : TIME_FMT.format(date)
}

function describeError(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export function SharedAgentTeamsPage() {
  const t = useTranslations() as unknown as TFunction
  const { resolvedTheme } = useTheme()
  const colorScheme = resolvedTheme === 'dark' ? 'dark' : 'light'

  const [rows, setRows] = useState<AgentTeamListRow[]>([])
  const [agents, setAgents] = useState<AgentOption[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [view, setView] = useState<AgentTeamView | null>(null)
  const [inbox, setInbox] = useState<AgentTeamInboxEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [inboxLoading, setInboxLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [adding, setAdding] = useState(false)
  const [dispatching, setDispatching] = useState(false)
  const [dissolving, setDissolving] = useState(false)
  const [readingAll, setReadingAll] = useState(false)
  const [confirmDissolve, setConfirmDissolve] = useState(false)

  const loadTeams = useCallback(async () => {
    try {
      const payload = await listAgentTeams({ includeDissolved: true, limit: 50 })
      setRows(payload.items)
      setError(null)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadAgents = useCallback(async () => {
    try {
      const payload = await masterApi<{ items?: AgentDefinitionLite[] }>(
        '/api/agent-registry/definitions?status=active&limit=100',
      )
      setAgents(
        (payload.items ?? []).map((item) => ({
          id: item.id,
          label: item.displayName?.trim() || item.name?.trim() || item.id.slice(0, 8),
        })),
      )
    } catch {
      // 候选拉不到只影响「拉人」列表,不阻断团队本身;错误由屏上的空候选提示兜住。
      setAgents([])
    }
  }, [])

  useEffect(() => {
    void loadTeams()
    void loadAgents()
  }, [loadTeams, loadAgents])

  const openTeam = useCallback(async (id: string) => {
    setSelectedId(id)
    setInboxLoading(true)
    setError(null)
    try {
      const [detail, box] = await Promise.all([getAgentTeam(id), listTeamInbox(id)])
      setView(detail)
      setInbox(box.entries)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setInboxLoading(false)
    }
  }, [])

  const refreshInbox = useCallback(async () => {
    if (!selectedId) return
    setInboxLoading(true)
    try {
      const box = await listTeamInbox(selectedId)
      setInbox(box.entries)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setInboxLoading(false)
    }
  }, [selectedId])

  const handleCreate = useCallback(
    async (name: string) => {
      if (creating) return
      setCreating(true)
      setNotice(null)
      try {
        const created = await createAgentTeam(name)
        setNotice(`已建好「${name}」。`)
        await loadTeams()
        await openTeam(created.team.id)
      } catch (err) {
        setError(describeError(err))
      } finally {
        setCreating(false)
      }
    },
    [creating, loadTeams, openTeam],
  )

  const handleBackToList = useCallback(() => {
    setSelectedId(null)
    setView(null)
    setInbox([])
    setConfirmDissolve(false)
  }, [])

  const handleRefresh = useCallback(async () => {
    if (selectedId) {
      await openTeam(selectedId)
    } else {
      await loadTeams()
    }
  }, [openTeam, loadTeams, selectedId])

  const handleDissolve = useCallback(async () => {
    if (!selectedId || dissolving) return
    if (!confirmDissolve) {
      setConfirmDissolve(true)
      setNotice('再点一次确认解散。')
      return
    }
    setDissolving(true)
    try {
      await dissolveAgentTeam(selectedId)
      setNotice('团队已解散。')
      setConfirmDissolve(false)
      setSelectedId(null)
      setView(null)
      setInbox([])
      await loadTeams()
    } catch (err) {
      setError(describeError(err))
    } finally {
      setDissolving(false)
    }
  }, [confirmDissolve, dissolving, loadTeams, selectedId])

  const handleAddMember = useCallback(
    async (memberId: string) => {
      if (!selectedId || adding) return
      setAdding(true)
      try {
        await addAgentTeamMember(selectedId, { memberKind: 'agent', memberId, role: 'member' })
        await openTeam(selectedId)
      } catch (err) {
        setError(describeError(err))
      } finally {
        setAdding(false)
      }
    },
    [adding, openTeam, selectedId],
  )

  const handleRemoveMember = useCallback(
    async (member: AgentTeamsMemberRow) => {
      if (!selectedId) return
      try {
        await removeAgentTeamMember(selectedId, member.memberKind, member.memberId)
        await openTeam(selectedId)
      } catch (err) {
        setError(describeError(err))
      }
    },
    [openTeam, selectedId],
  )

  const handleDispatch = useCallback(
    async (text: string, toMemberId: string) => {
      if (!selectedId || dispatching) return
      setDispatching(true)
      setNotice(null)
      try {
        const result = await sendTeamMessage(selectedId, {
          toMemberKind: 'agent',
          toMemberId,
          text,
          idempotencyKey: makeIdempotencyKey(),
          dispatch: true,
        })
        const state = result.dispatch?.state
        if (state === 'failed') {
          setError(`派单没有送达:${result.dispatch?.error ?? '未知原因'}`)
        } else if (state === 'skipped') {
          setError(`这次没有派给智能体:${result.dispatch?.reason ?? '原因未说明'}`)
        } else {
          setNotice('已交给这个智能体,它的回复会出现在团队通讯里。')
        }
        await refreshInbox()
      } catch (err) {
        setError(describeError(err))
      } finally {
        setDispatching(false)
      }
    },
    [dispatching, refreshInbox, selectedId],
  )

  const handleMarkAllRead = useCallback(async () => {
    if (!selectedId || readingAll) return
    setReadingAll(true)
    try {
      const result = await markAllTeamInboxRead(selectedId)
      await refreshInbox()
      setNotice(result.marked > 0 ? `已把 ${result.marked} 条标成已读。` : '没有需要标的未读。')
    } catch (err) {
      setError(describeError(err))
    } finally {
      setReadingAll(false)
    }
  }, [readingAll, refreshInbox, selectedId])

  const agentLabelOf = useCallback(
    (memberId: string) => agents.find((item) => item.id === memberId)?.label ?? memberId.slice(0, 8),
    [agents],
  )

  const teamsForScreen = useMemo<AgentTeamsTeamRow[]>(
    () =>
      rows.map((row) => ({
        id: row.team.id,
        name: row.team.name,
        status: row.team.status,
        memberCount: row.memberCount,
        createdAtText: timeText(row.team.createdAt),
      })),
    [rows],
  )

  const viewer = view ? { memberKind: 'human' as const, memberId: view.team.ownerId } : null

  const membersForScreen = useMemo<AgentTeamsMemberRow[]>(() => {
    if (!view) return []
    return view.members.map((member) => ({
      memberId: member.memberId,
      memberKind: member.memberKind,
      label: member.memberKind === 'agent' ? agentLabelOf(member.memberId) : '我',
      roleLabel: '',
      isOwner: member.memberKind === 'human' && member.memberId === view.team.ownerId,
    }))
  }, [agentLabelOf, t, view])

  const candidatesForScreen = useMemo<AgentTeamsCandidate[]>(() => {
    if (!view) return []
    const joined = new Set(view.members.filter((m) => m.memberKind === 'agent').map((m) => m.memberId))
    return agents
      .filter((item) => !joined.has(item.id))
      .map((item): AgentTeamsCandidate => ({ memberId: item.id, label: item.label }))
  }, [agents, view])

  const entriesForScreen = useMemo<AgentTeamsEntryRow[]>(() => {
    if (!viewer) return []
    return inbox.map((entry) => {
      const classified = classifyInboxEntry(entry, viewer)
      return {
        id: entry.id,
        fromLabel:
          entry.fromMemberKind === 'agent' ? agentLabelOf(entry.fromMemberId) : '我',
        text: classified.text,
        timeText: timeText(entry.createdAt),
        direction: classified.direction,
        failed: classified.failed,
        unread: classified.unread,
      }
    })
  }, [agentLabelOf, inbox, viewer])

  const unreadOwnCount = useMemo(
    () => (viewer ? countOwnUnread(inbox, viewer) : 0),
    [inbox, viewer],
  )

  return (
    <div className="mx-auto w-full max-w-3xl">
      <AgentTeamsScreen
        t={t}
        colorScheme={colorScheme}
        teams={teamsForScreen}
        selectedTeamId={selectedId}
        onSelectTeam={(id) => void openTeam(id)}
        onBackToList={handleBackToList}
        loading={loading}
        error={error}
        notice={notice}
        onRefresh={() => void handleRefresh()}
        creating={creating}
        onCreate={(name) => void handleCreate(name)}
        members={membersForScreen}
        memberCandidates={candidatesForScreen}
        adding={adding}
        onAddMember={(memberId) => void handleAddMember(memberId)}
        onRemoveMember={(member) => void handleRemoveMember(member)}
        entries={entriesForScreen}
        inboxLoading={inboxLoading}
        unreadOwnCount={unreadOwnCount}
        readingAll={readingAll}
        onMarkAllRead={() => void handleMarkAllRead()}
        onRefreshInbox={() => void refreshInbox()}
        dispatching={dispatching}
        onDispatch={(text, toMemberId) => void handleDispatch(text, toMemberId)}
        dissolving={dissolving}
        onDissolve={() => void handleDissolve()}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
