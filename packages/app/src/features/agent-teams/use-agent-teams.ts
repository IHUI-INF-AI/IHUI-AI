// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体协作团队 · 共享数据与状态层（2026-12-17 立）。
 *
 * 立因：Web 侧 `SharedAgentTeamsPage` 原先自己养了一整套状态机，RN 端要
 * 补同一屏只能再抄一遍。这里把「取团队、选团队、拉人、派单、已读、解散」
 * 全部收进一个 props 注入式 hook，Web 与 RN 只注入各自的 HTTP 适配器，
 * 屏体与状态口径只有一份（单一真相源）。
 *
 * 平台无关：只 import React 与 `@ihui/shared/agent-teams`，不发 HTTP、不碰端内模块。
 */
import type { TFunction } from '../../types'
import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  classifyInboxEntry,
  countOwnUnread,
  makeIdempotencyKey,
  type AgentTeam,
  type AgentTeamInboxEntry,
  type AgentTeamListRow,
  type AgentTeamMemberKind,
  type AgentTeamRole,
  type AgentTeamView,
} from '@ihui/shared/agent-teams'
import type {
  AgentTeamsCandidate,
  AgentTeamsEntryRow,
  AgentTeamsMemberRow,
  AgentTeamsScreenProps,
  AgentTeamsTeamRow,
} from './AgentTeamsScreen'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

export interface AgentTeamsAgentOption {
  id: string
  label: string
}

export interface AgentTeamsApi {
  listTeams(options?: {
    includeDissolved?: boolean
    limit?: number
  }): Promise<{ items: AgentTeamListRow[] }>
  createTeam(name: string): Promise<AgentTeamView>
  getTeam(id: string): Promise<AgentTeamView>
  dissolveTeam(id: string): Promise<AgentTeam>
  addMember(
    id: string,
    input: { memberKind: AgentTeamMemberKind; memberId: string; role?: AgentTeamRole },
  ): Promise<unknown>
  removeMember(id: string, memberKind: AgentTeamMemberKind, memberId: string): Promise<unknown>
  listInbox(id: string): Promise<{ entries: AgentTeamInboxEntry[] }>
  sendMessage(
    id: string,
    input: {
      toMemberKind: AgentTeamMemberKind
      toMemberId: string
      text: string
      idempotencyKey: string
      dispatch?: boolean
    },
  ): Promise<{
    dispatch?: { state?: string; error?: string; reason?: string }
  }>
  markAllRead(id: string): Promise<{ marked: number }>
  /** 全队两轮研讨：任务原文交给队内所有智能体，先各自产出，再带着全队摘要接力。 */
  discussTeam(
    id: string,
    input: { text: string; idempotencyKey: string },
  ): Promise<{
    discussion?: { state?: string; reason?: string; agents?: number; rounds?: number }
  }>
  /** 产物转交：把真实产物路径（可带 SHA-256 校验）投递给队内智能体。 */
  handoffTeam(
    id: string,
    input: { artifactPath: string; sha256?: string; toMember: string; idempotencyKey: string },
  ): Promise<unknown>
  listAgents(): Promise<AgentTeamsAgentOption[]>
}

type AgentTeamsScreenDataProps = Omit<AgentTeamsScreenProps, 't' | 'colorScheme'>

const TIME_FMT = createDateFormatter('zh-CN', 'hourMinute')

/** 团队通讯后台自动拉取间隔：智能体回复是后台异步写入的，靠它边跑边出现在时间线里。 */
export const INBOX_POLL_MS = 5000

function timeText(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : TIME_FMT.format(date)
}

function describeError(err: unknown): string {
  return toUserFriendlyMessage(err)
}

export function useAgentTeams(api: AgentTeamsApi, t: TFunction): AgentTeamsScreenDataProps {
  const [rows, setRows] = useState<AgentTeamListRow[]>([])
  const [agents, setAgents] = useState<AgentTeamsAgentOption[]>([])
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
  const [discussing, setDiscussing] = useState(false)
  const [handingOff, setHandingOff] = useState(false)
  const [dissolving, setDissolving] = useState(false)
  const [readingAll, setReadingAll] = useState(false)
  const [confirmDissolve, setConfirmDissolve] = useState(false)
  const aliveRef = useRef(true)
  const selectedIdRef = useRef<string | null>(null)
  selectedIdRef.current = selectedId
  const handoffKeyRef = useRef<{ signature: string; key: string } | null>(null)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const loadTeams = useCallback(async () => {
    try {
      const payload = await api.listTeams({ includeDissolved: true, limit: 50 })
      if (!aliveRef.current) return
      setRows(Array.isArray(payload.items) ? payload.items : [])
      setError(null)
    } catch (err) {
      if (aliveRef.current) setError(describeError(err))
    } finally {
      if (aliveRef.current) setLoading(false)
    }
  }, [api])

  const loadAgents = useCallback(async () => {
    try {
      const list = await api.listAgents()
      if (aliveRef.current) setAgents(Array.isArray(list) ? list : [])
    } catch {
      // 候选拉不到只影响「拉人」列表,不阻断团队本身;错误由屏上的空候选提示兜住。
      if (aliveRef.current) setAgents([])
    }
  }, [api])

  useEffect(() => {
    void loadTeams()
    void loadAgents()
  }, [loadAgents, loadTeams])

  // 选中团队后自动轮询团队通讯：派单/全队研讨的回复由后台智能体写回，
  // 不需要用户反复手点刷新；失败静默（后台轮询不弹错打扰输入），下次 tick 重试。
  useEffect(() => {
    if (!selectedId) return
    let disposed = false
    let busy = false
    const tick = async () => {
      if (busy || disposed) return
      busy = true
      try {
        const box = await api.listInbox(selectedId)
        if (!disposed && aliveRef.current && selectedIdRef.current === selectedId) {
          setInbox(Array.isArray(box.entries) ? box.entries : [])
        }
      } catch {
        // 后台自动刷新失败不覆盖用户正在看的通讯，也不弹错。
      } finally {
        busy = false
      }
    }
    const timer = setInterval(() => {
      void tick()
    }, INBOX_POLL_MS)
    return () => {
      disposed = true
      clearInterval(timer)
    }
  }, [api, selectedId])

  const openTeam = useCallback(
    async (id: string) => {
      setSelectedId(id)
      setConfirmDissolve(false)
      setInboxLoading(true)
      setError(null)
      try {
        const [detail, box] = await Promise.all([api.getTeam(id), api.listInbox(id)])
        if (!aliveRef.current) return
        setView(detail)
        setInbox(Array.isArray(box.entries) ? box.entries : [])
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
      } finally {
        if (aliveRef.current) setInboxLoading(false)
      }
    },
    [api],
  )

  const refreshInbox = useCallback(async () => {
    const id = selectedIdRef.current
    if (!id) return
    setInboxLoading(true)
    try {
      const box = await api.listInbox(id)
      if (aliveRef.current) setInbox(Array.isArray(box.entries) ? box.entries : [])
    } catch (err) {
      if (aliveRef.current) setError(describeError(err))
    } finally {
      if (aliveRef.current) setInboxLoading(false)
    }
  }, [api])

  const handleCreate = useCallback(
    async (name: string) => {
      if (creating) return
      setCreating(true)
      setNotice(null)
      try {
        const created = await api.createTeam(name)
        if (!aliveRef.current) return
        setNotice(t('agentTeams.createNotice', { name }))
        await loadTeams()
        await openTeam(created.team.id)
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
      } finally {
        if (aliveRef.current) setCreating(false)
      }
    },
    [api, creating, loadTeams, openTeam, t],
  )

  const handleBackToList = useCallback(() => {
    setSelectedId(null)
    setView(null)
    setInbox([])
    setConfirmDissolve(false)
  }, [])

  const handleRefresh = useCallback(async () => {
    if (selectedIdRef.current) {
      await openTeam(selectedIdRef.current)
    } else {
      await loadTeams()
    }
  }, [loadTeams, openTeam])

  const handleDissolve = useCallback(async () => {
    const id = selectedIdRef.current
    if (!id || dissolving) return
    if (!confirmDissolve) {
      setConfirmDissolve(true)
      setNotice(t('agentTeams.confirmDissolve'))
      return
    }
    setDissolving(true)
    try {
      await api.dissolveTeam(id)
      if (!aliveRef.current) return
      setNotice(t('agentTeams.dissolved'))
      setConfirmDissolve(false)
      setSelectedId(null)
      setView(null)
      setInbox([])
      await loadTeams()
    } catch (err) {
      if (aliveRef.current) setError(describeError(err))
    } finally {
      if (aliveRef.current) setDissolving(false)
    }
  }, [api, confirmDissolve, dissolving, loadTeams, t])

  const handleAddMember = useCallback(
    async (memberId: string) => {
      const id = selectedIdRef.current
      if (!id || adding) return
      setAdding(true)
      try {
        await api.addMember(id, { memberKind: 'agent', memberId, role: 'member' })
        await openTeam(id)
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
      } finally {
        if (aliveRef.current) setAdding(false)
      }
    },
    [adding, api, openTeam],
  )

  const handleRemoveMember = useCallback(
    async (member: AgentTeamsMemberRow) => {
      const id = selectedIdRef.current
      if (!id) return
      try {
        await api.removeMember(id, member.memberKind, member.memberId)
        await openTeam(id)
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
      }
    },
    [api, openTeam],
  )

  const handleDispatch = useCallback(
    async (text: string, toMemberId: string) => {
      const id = selectedIdRef.current
      if (!id || dispatching) return
      setDispatching(true)
      setNotice(null)
      try {
        const result = await api.sendMessage(id, {
          toMemberKind: 'agent',
          toMemberId,
          text,
          idempotencyKey: makeIdempotencyKey(),
          dispatch: true,
        })
        if (!aliveRef.current) return
        const state = result.dispatch?.state
        if (state === 'failed') {
          setError(
            t('agentTeams.dispatchFailed', {
              reason: result.dispatch?.error ?? t('agentTeams.unknownReason'),
            }),
          )
        } else if (state === 'skipped') {
          setError(
            t('agentTeams.dispatchSkipped', {
              reason: result.dispatch?.reason ?? t('agentTeams.reasonUnspecified'),
            }),
          )
        } else {
          setNotice(t('agentTeams.dispatchNotice'))
        }
        await refreshInbox()
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
      } finally {
        if (aliveRef.current) setDispatching(false)
      }
    },
    [api, dispatching, refreshInbox, t],
  )

  const handleDiscuss = useCallback(
    async (text: string) => {
      const id = selectedIdRef.current
      if (!id || discussing) return
      setDiscussing(true)
      setNotice(null)
      try {
        const result = await api.discussTeam(id, {
          text,
          idempotencyKey: makeIdempotencyKey('discuss'),
        })
        if (!aliveRef.current) return
        const state = result.discussion?.state
        if (state === 'failed') {
          setError(
            t('agentTeams.discussFailed', {
              reason: result.discussion?.reason ?? t('agentTeams.unknownReason'),
            }),
          )
        } else if (state === 'skipped') {
          setNotice(
            result.discussion?.reason ?? t('agentTeams.discussSkippedFallback'),
          )
        } else {
          const agents = result.discussion?.agents
          const rounds = result.discussion?.rounds
          const noticeKey =
            agents && rounds
              ? 'agentTeams.discussNoticeAgentsRounds'
              : agents
                ? 'agentTeams.discussNoticeAgents'
                : rounds
                  ? 'agentTeams.discussNoticeRounds'
                  : 'agentTeams.discussNoticeAll'
          setNotice(t(noticeKey, { count: agents ?? 0, rounds: rounds ?? 0 }))
        }
        await refreshInbox()
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
      } finally {
        if (aliveRef.current) setDiscussing(false)
      }
    },
    [api, discussing, refreshInbox, t],
  )

  const handleHandoff = useCallback(
    async (artifactPath: string, toMemberId: string, sha256?: string): Promise<boolean> => {
      const id = selectedIdRef.current
      if (!id || handingOff) return false
      const signature = `${id}\u0000${toMemberId}\u0000${artifactPath.trim()}\u0000${(sha256 ?? '').trim().toLowerCase()}`
      let pending = handoffKeyRef.current
      if (!pending || pending.signature !== signature) {
        pending = { signature, key: makeIdempotencyKey('handoff') }
        handoffKeyRef.current = pending
      }
      setHandingOff(true)
      setNotice(null)
      try {
        await api.handoffTeam(id, {
          artifactPath,
          ...(sha256 ? { sha256 } : {}),
          toMember: toMemberId,
          idempotencyKey: pending.key,
        })
        handoffKeyRef.current = null
        if (!aliveRef.current) return false
        setNotice(t('agentTeams.handoffSuccess'))
        try {
          await refreshInbox()
        } catch {
          // 转交已经成功，通讯刷新失败不能反过来把成功回执改写成失败。
        }
        return true
      } catch (err) {
        if (aliveRef.current) setError(describeError(err))
        return false
      } finally {
        if (aliveRef.current) setHandingOff(false)
      }
    },
    [api, handingOff, refreshInbox, t],
  )

  const handleMarkAllRead = useCallback(async () => {
    const id = selectedIdRef.current
    if (!id || readingAll) return
    setReadingAll(true)
    try {
      const result = await api.markAllRead(id)
      await refreshInbox()
      if (aliveRef.current) {
        setNotice(
          result.marked > 0
            ? t('agentTeams.markedRead', { count: result.marked })
            : t('agentTeams.nothingUnread'),
        )
      }
    } catch (err) {
      if (aliveRef.current) setError(describeError(err))
    } finally {
      if (aliveRef.current) setReadingAll(false)
    }
  }, [api, readingAll, refreshInbox, t])

  const agentLabelOf = useCallback(
    (memberId: string) =>
      agents.find((item) => item.id === memberId)?.label ?? memberId.slice(0, 8),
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
      label: member.memberKind === 'agent' ? agentLabelOf(member.memberId) : t('agentTeams.me'),
      roleLabel: '',
      isOwner: member.memberKind === 'human' && member.memberId === view.team.ownerId,
    }))
  }, [agentLabelOf, t, view])

  const candidatesForScreen = useMemo<AgentTeamsCandidate[]>(() => {
    if (!view) return []
    const joined = new Set(
      view.members
        .filter((member) => member.memberKind === 'agent')
        .map((member) => member.memberId),
    )
    return agents
      .filter((item) => !joined.has(item.id))
      .map((item): AgentTeamsCandidate => ({ memberId: item.id, label: item.label }))
  }, [agents, view])

  const entriesForScreen = useMemo<AgentTeamsEntryRow[]>(() => {
    if (!viewer) return []
    return inbox.map((entry) => {
      const classified = classifyInboxEntry(entry, viewer)
      const isDiscussionSummary =
        entry.kind === 'system' &&
        (entry.payload.teamDiscussionSummary === true ||
          entry.payload.teamDiscussionSummary === 'true')
      return {
        id: entry.id,
        fromLabel: isDiscussionSummary
          ? t('agentTeams.discussionSummary')
          : entry.fromMemberKind === 'agent'
            ? agentLabelOf(entry.fromMemberId)
            : t('agentTeams.me'),
        text: classified.text,
        timeText: timeText(entry.createdAt),
        direction: classified.direction,
        failed: classified.failed,
        unread: classified.unread,
      }
    })
  }, [agentLabelOf, inbox, t, viewer])

  const unreadOwnCount = useMemo(
    () => (viewer ? countOwnUnread(inbox, viewer) : 0),
    [inbox, viewer],
  )

  return {
    teams: teamsForScreen,
    selectedTeamId: selectedId,
    onSelectTeam: (id) => void openTeam(id),
    onBackToList: handleBackToList,
    loading,
    error,
    notice,
    onRefresh: () => void handleRefresh(),
    creating,
    onCreate: (name) => void handleCreate(name),
    members: membersForScreen,
    memberCandidates: candidatesForScreen,
    adding,
    onAddMember: (memberId) => void handleAddMember(memberId),
    onRemoveMember: (member) => void handleRemoveMember(member),
    entries: entriesForScreen,
    inboxLoading,
    unreadOwnCount,
    readingAll,
    onMarkAllRead: () => void handleMarkAllRead(),
    onRefreshInbox: () => void refreshInbox(),
    dispatching,
    onDispatch: (text, toMemberId) => void handleDispatch(text, toMemberId),
    discussing,
    onDiscuss: (text) => void handleDiscuss(text),
    handingOff,
    onHandoff: (artifactPath, toMemberId, sha256) =>
      handleHandoff(artifactPath, toMemberId, sha256),
    dissolving,
    onDissolve: () => void handleDissolve(),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
