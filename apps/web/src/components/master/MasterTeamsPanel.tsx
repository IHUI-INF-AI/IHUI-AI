// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 总管 · 协作团队面板（2026-12-08 立）。
// 后端 agent-teams 是「多智能体 + 人」的协作实体：成员表、收件箱、产物转交。
// 之前只有接口没有入口，总管里看不到也管不了；这里补上最小闭环：
// 列表 / 建队 / 看成员 / 拉智能体 / 移出 / 解散。成员里的 agentId 就是注册表
// `agent_definitions.id`，与后端注释同一口径，不另造映射。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { formatFileSize } from '@ihui/shared/utils/format'
import * as React from 'react'
import {
  AlertCircle,
  ArrowLeft,
  CheckCheck,
  ChevronRight,
  Inbox,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react'

import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import {
  addAgentTeamMember,
  createAgentTeam,
  discussTeam,
  dissolveAgentTeam,
  getAgentTeam,
  listAgentTeams,
  listTeamInbox,
  markAllTeamInboxRead,
  markTeamInboxRead,
  removeAgentTeamMember,
  sendTeamMessage,
  type AgentTeamInboxEntry,
  type AgentTeamListRow,
  type AgentTeamMember,
} from '@/lib/agent-team'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import { useAiPanelStore } from '@/stores/ai-panel'
import { buildTeamCoordinationPrompt } from './team-coordination'
import { masterApi } from './master-api'
// 未读归属与派单失败两条判据直接取共享层(不经过 `@/lib/agent-team` 的 HTTP 门):
// 这样测试 mock 掉 HTTP 模块时判据仍是真实实现,也不会被端内复制第二份。
import { isDispatchFailed, isOwnUnread } from '@ihui/shared/agent-teams'
import { createClientId } from '@/lib/client-id'
import { createDateFormatter } from '@/lib/date-format'

const TIME_FORMAT = createDateFormatter('zh-CN', 'monthNumericDayTime')

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : TIME_FORMAT.format(date)
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0B'
  return formatFileSize(value)
}

function memberName(
  member: AgentTeamMember,
  ownerId: string,
  agentNames: Record<string, string>,
): string {
  if (member.memberKind === 'human') {
    return member.memberId === ownerId ? '我' : '成员'
  }
  return agentNames[member.memberId] || member.memberId
}

/** 收件人默认落到第一个智能体；旧选择若已离队则改选。单一实现，详情打开与成员增删共用。 */
function defaultInboxPick(members: AgentTeamMember[], prev: string): string {
  if (members.some((m) => m.memberKind === 'agent' && m.memberId === prev)) return prev
  return members.find((m) => m.memberKind === 'agent')?.memberId ?? ''
}

function inboxPerson(
  kind: 'agent' | 'human',
  id: string,
  ownerId: string,
  agentNames: Record<string, string>,
): string {
  if (kind === 'human') return id === ownerId ? '我' : '成员'
  return agentNames[id] || id
}

const INBOX_KIND_LABEL: Record<string, string> = {
  message: '消息',
  handoff: '产物',
  system: '系统',
}

/** 派单与全队研讨由后台智能体写回，团队通讯每 5 秒静默拉一次最新流水。 */
const INBOX_POLL_MS = 5000

export function MasterTeamsPanel({
  className = '',
  onAfterHandoff,
}: {
  className?: string
  /** 交接总管提示词后收起宿主抽屉，让用户直接看到已预填的输入框。 */
  onAfterHandoff?: () => void
}) {
  const [rows, setRows] = React.useState<AgentTeamListRow[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [notice, setNotice] = React.useState('')
  const [name, setName] = React.useState('')
  const [creating, setCreating] = React.useState(false)

  const [selected, setSelected] = React.useState<AgentTeamListRow | null>(null)
  const [members, setMembers] = React.useState<AgentTeamMember[]>([])
  const [detailLoading, setDetailLoading] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [confirmDissolve, setConfirmDissolve] = React.useState(false)

  const [agentOptions, setAgentOptions] = React.useState<Array<{ id: string; name: string }>>([])
  const [agentNames, setAgentNames] = React.useState<Record<string, string>>({})
  const [agentPick, setAgentPick] = React.useState('')
  const [agentLoadError, setAgentLoadError] = React.useState('')
  const [agentLoaded, setAgentLoaded] = React.useState(false)
  const [memberBusy, setMemberBusy] = React.useState(false)

  // 团队通讯：流水只读，发消息与标记已读是仅有的两个写动作。
  const [inbox, setInbox] = React.useState<AgentTeamInboxEntry[]>([])
  const [inboxLoading, setInboxLoading] = React.useState(false)
  const [inboxError, setInboxError] = React.useState('')
  const [msgText, setMsgText] = React.useState('')
  const [msgPick, setMsgPick] = React.useState('')
  // 默认勾上：给智能体发话的目的通常是让它干活；只留言时取消勾选即可（2026-12-08）。
  const [msgDispatch, setMsgDispatch] = React.useState(true)
  const [sending, setSending] = React.useState(false)
  const [discussing, setDiscussing] = React.useState(false)
  const [readingId, setReadingId] = React.useState('')
  const [readingAll, setReadingAll] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const data = await masterApi<{
          items?: Array<{ id: string; name?: string; displayName?: string }>
        }>('/api/agent-registry/definitions?status=active&limit=100')
        if (!alive) return
        const options = (data.items ?? [])
          .filter((item) => typeof item.id === 'string')
          .map((item) => ({
            id: item.id,
            name: item.displayName?.trim() || item.name?.trim() || item.id,
          }))
        setAgentOptions(options)
        setAgentNames(Object.fromEntries(options.map((item) => [item.id, item.name])))
        setAgentLoadError('')
      } catch (cause) {
        if (!alive) return
        setAgentLoadError(toFriendlyOr(cause, '智能体列表暂时读不到'))
      } finally {
        if (alive) setAgentLoaded(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const load = React.useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listAgentTeams({ includeDissolved: true, limit: 50 })
      const items = data.items ?? []
      setRows(items)
      // 详情开着时刷新，卡片跟着换成最新状态。
      setSelected((prev) =>
        prev ? (items.find((row) => row.team.id === prev.team.id) ?? prev) : null,
      )
    } catch (cause) {
      setError(toFriendlyOr(cause, '协作团队暂时读不到'))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  async function openTeam(row: AgentTeamListRow) {
    if (row.team.status !== 'active') return
    // 切团队时上一只看门狗会自然过期（有轮次上限），这里不单独持有它的句柄。
    setSelected(row)
    setMembers([])
    inboxKeyRef.current = ''
    setInbox([])
    setDetailLoading(true)
    setError('')
    setInboxError('')
    try {
      const view = await getAgentTeam(row.team.id)
      const activeMembers = view.members.filter((member) => member.leftAt === null)
      setMembers(activeMembers)
      setMsgPick((prev) => defaultInboxPick(activeMembers, prev))
    } catch (cause) {
      setError(toFriendlyOr(cause, '团队详情读不到'))
    } finally {
      setDetailLoading(false)
    }
    await refreshInbox(row.team.id)
  }

  /** 2026-12-23 性能：团队通讯 5 秒轮询内容没变就不换 inbox 引用，免整块面板空转重渲染。 */
  const inboxKeyRef = React.useRef('')

  async function refreshInbox(teamId: string) {
    setInboxLoading(true)
    setInboxError('')
    try {
      const data = await listTeamInbox(teamId)
      const entries = data.entries ?? []
      const key = JSON.stringify(entries)
      if (key !== inboxKeyRef.current) {
        inboxKeyRef.current = key
        setInbox(entries)
      }
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, '团队通讯读不到'))
    } finally {
      setInboxLoading(false)
    }
  }

  React.useEffect(() => {
    const teamId = selected?.team.id
    if (!teamId || selected?.team.status !== 'active') return
    let alive = true
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void (async () => {
        try {
          const data = await listTeamInbox(teamId)
          if (!alive) return
          const entries = data.entries ?? []
          const key = JSON.stringify(entries)
          if (key !== inboxKeyRef.current) {
            inboxKeyRef.current = key
            setInbox(entries)
          }
        } catch {
          // 后台轮询失败不打扰输入，手动点「看回复」时再显错。
        }
      })()
    }, INBOX_POLL_MS)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [selected?.team.id, selected?.team.status])

  async function sendMessage() {
    if (!selected || !msgPick || !msgText.trim() || sending || discussing) return
    const text = msgText.trim()
    setSending(true)
    setInboxError('')
    try {
      const sent = await sendTeamMessage(selected.team.id, {
        toMemberKind: 'agent',
        toMemberId: msgPick,
        text,
        // 幂等键一次点击一个：重试同一请求不会在团队里复制出第二条。
        idempotencyKey: `web_${createClientId()}`,
        dispatch: msgDispatch,
      })
      setMsgText('')
      if (sent.duplicated) {
        setNotice('这条消息刚才已经发过了。')
      } else if (!sent.dispatch) {
        setNotice('已发到团队通讯。')
      } else if (sent.dispatch.state === 'pending') {
        // 派单已受理，真实执行在后台跑（2026-12-08 起不再把长任务压在这次请求里）。
        // 这台开发机的浏览器里组件内定时器不可靠，所以不假装"会自己冒出来"：
        // 直接把「看回复」按钮留给用户，点一下就取最新时间线。
        setNotice(
          `派单已交到「${agentNames[msgPick] || '这个智能体'}」，它正在跑；过一会儿点右边“看回复”就能看到结果。`,
        )
      } else if (sent.dispatch.state === 'completed') {
        setNotice('已交给这个智能体，它的回复已经回到团队通讯里。')
      } else if (sent.dispatch.state === 'failed') {
        setNotice(`消息已发出，但执行没跑完：${sent.dispatch.error || '原因未明'}`)
      } else {
        setNotice(`消息已发出，这次没有执行：${sent.dispatch.reason || '条件不满足'}`)
      }
      // 发送态先落：刷新时间线是一次额外读，慢或失败都不能把按钮卡在「发送中…」
      //（2026-12-08 真实浏览器实锤：await 刷新会让整个发送区停在发送中，用户以为没发出去）。
      setSending(false)
      void refreshInbox(selected.team.id)
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, '发消息失败'))
    } finally {
      setSending(false)
    }
  }

  async function discuss() {
    if (!selected || !msgText.trim() || discussing || sending) return
    const agentCount = members.filter((member) => member.memberKind === 'agent').length
    if (agentCount < 2) return
    const text = msgText.trim()
    setDiscussing(true)
    setInboxError('')
    setNotice('')
    try {
      const result = await discussTeam(selected.team.id, {
        text,
        idempotencyKey: `web_discuss_${createClientId()}`,
      })
      const state = result.discussion?.state
      if (state === 'failed') {
        setInboxError(`全队研讨没有启动：${result.discussion?.reason ?? '未知原因'}`)
      } else if (state === 'skipped') {
        setNotice(result.discussion?.reason ?? '这次没有启动全队研讨。')
      } else {
        const agents = result.discussion?.agents
        const rounds = result.discussion?.rounds
        setNotice(
          `已交给全队${agents ? ` ${agents} 个` : ''}智能体${rounds ? `，自动 ${rounds} 轮研讨` : ''}，回复会自动出现在团队通讯里。`,
        )
        setMsgText('')
      }
      void refreshInbox(selected.team.id)
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, '全队研讨没有启动'))
    } finally {
      setDiscussing(false)
    }
  }

  async function markRead(entry: AgentTeamInboxEntry) {
    if (!selected || readingId) return
    setReadingId(entry.id)
    setInboxError('')
    try {
      await markTeamInboxRead(selected.team.id, entry.id)
      setInbox((prev) =>
        prev.map((item) =>
          item.id === entry.id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      )
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, '标记已读失败'))
    } finally {
      setReadingId('')
    }
  }

  async function markAllRead() {
    if (!selected || readingAll) return
    setReadingAll(true)
    setInboxError('')
    try {
      const { marked } = await markAllTeamInboxRead(selected.team.id)
      const now = new Date().toISOString()
      // 本地乐观更新只清「投给本人」的那些 —— 与服务端 read-all 同一口径,
      // 否则投给智能体的未读被本地抹掉、刷新后又回来。
      const viewer = { memberKind: 'human' as const, memberId: selected.team.ownerId }
      setInbox((prev) =>
        prev.map((item) => (isOwnUnread(item, viewer) ? { ...item, readAt: now } : item)),
      )
      setNotice(marked > 0 ? `已把 ${marked} 条标成已读。` : '这里没有未读的了。')
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, '批量标记已读失败'))
    } finally {
      setReadingAll(false)
    }
  }

  async function create() {
    const trimmed = name.trim()
    if (!trimmed || creating) return
    setCreating(true)
    setError('')
    setNotice('')
    try {
      const view = await createAgentTeam(trimmed)
      setName('')
      setNotice(`已建「${view.team.name}」，可以开始拉成员了。`)
      await load()
      setSelected({
        team: view.team,
        memberCount: view.members.filter((member) => member.leftAt === null).length,
      })
      setMembers(view.members.filter((member) => member.leftAt === null))
    } catch (cause) {
      // 409 的原文已经说清「已属于一个 active 团队」，直接给用户看。
      setError(toFriendlyOr(cause, '建队失败'))
    } finally {
      setCreating(false)
    }
  }

  async function dissolve() {
    if (!selected || busy) return
    setBusy(true)
    setError('')
    try {
      await dissolveAgentTeam(selected.team.id)
      setConfirmDissolve(false)
      setSelected(null)
      setMembers([])
      setNotice(`「${selected.team.name}」已解散。`)
      await load()
    } catch (cause) {
      setError(toFriendlyOr(cause, '解散失败'))
    } finally {
      setBusy(false)
    }
  }

  async function refreshMembers(teamId: string) {
    const view = await getAgentTeam(teamId)
    const next = view.members.filter((member) => member.leftAt === null)
    setMembers(next)
    // 收件人默认落到第一个智能体；成员变化后旧选择若已离队也同步改掉。
    setMsgPick((prev) => defaultInboxPick(next, prev))
    setSelected((prev) => (prev ? { ...prev, memberCount: next.length } : prev))
    return next
  }

  async function addMember() {
    if (!selected || !agentPick || memberBusy) return
    const pickedName = agentNames[agentPick] || agentPick
    setMemberBusy(true)
    setError('')
    try {
      await addAgentTeamMember(selected.team.id, {
        memberKind: 'agent',
        memberId: agentPick,
        role: 'member',
      })
      setAgentPick('')
      setNotice(`已把「${pickedName}」拉进团队。`)
      await refreshMembers(selected.team.id)
      await load()
    } catch (cause) {
      setError(toFriendlyOr(cause, '拉成员失败'))
    } finally {
      setMemberBusy(false)
    }
  }

  async function removeMember(member: AgentTeamMember) {
    if (!selected || memberBusy) return
    const name = memberName(member, selected.team.ownerId, agentNames)
    setMemberBusy(true)
    setError('')
    try {
      await removeAgentTeamMember(selected.team.id, member.memberKind, member.memberId)
      setNotice(`已把「${name}」移出团队。`)
      await refreshMembers(selected.team.id)
      await load()
    } catch (cause) {
      setError(toFriendlyOr(cause, '移出成员失败'))
    } finally {
      setMemberBusy(false)
    }
  }

  const activeAgentIds = new Set(
    members.filter((member) => member.memberKind === 'agent').map((member) => member.memberId),
  )
  const availableAgents = agentOptions.filter((option) => !activeAgentIds.has(option.id))

  const activeRows = rows.filter((row) => row.team.status === 'active')
  const overviewMembers = activeRows.reduce((sum, row) => sum + row.memberCount, 0)
  const overviewDissolved = rows.length - activeRows.length

  function coordinateMaster() {
    if (rows.length === 0) return
    const promptTeams = rows.map((row) => ({
      id: row.team.id,
      name: row.team.name,
      status: row.team.status,
      memberCount: row.memberCount,
      createdAtText: formatTime(row.team.createdAt),
    }))
    setPendingAiPrompt(buildTeamCoordinationPrompt(promptTeams))
    useAiPanelStore.getState().openMaster()
    onAfterHandoff?.()
  }

  if (selected) {
    const agentMembers = members.filter((member) => member.memberKind === 'agent')
    // 与后端同一条权限线：本人人类收件箱可标已读，agent 收件箱只有 lead 能代管。
    const iAmLead = members.some(
      (member) =>
        member.memberKind === 'human' &&
        member.memberId === selected.team.ownerId &&
        member.role === 'lead',
    )
    // 未读口径与共享模型同一份(投给本人的才算,投给智能体的不亮红点)。
    const viewer = { memberKind: 'human' as const, memberId: selected.team.ownerId }
    const canMarkRead = (entry: AgentTeamInboxEntry): boolean =>
      entry.readAt === null &&
      (entry.toMemberKind === 'human' ? entry.toMemberId === selected.team.ownerId : iAmLead)

    return (
      <div className={`flex h-full min-h-0 flex-col overflow-auto ${className}`}>
        <div className="flex shrink-0 items-center gap-2 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setSelected(null)
              setMembers([])
              inboxKeyRef.current = ''
              setInbox([])
              setError('')
              setInboxError('')
              // 提示只属于刚才那一屏（如“已发到团队通讯”），回列表后不要带着走。
              setNotice('')
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-size-label text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回协作团队
          </button>
        </div>

        {notice && (
          <div className="mx-4 mb-2 rounded-md border border-master-green-soft bg-master-green-soft px-3 py-2 text-size-label text-master-green sm:mx-6">
            {notice}
          </div>
        )}

        <div className="flex flex-col gap-3 px-4 pb-5 sm:px-6">
          <div className="rounded-lg border border-master-soft-4 bg-master-canvas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-size-strong leading-6 text-master-ink">{selected.team.name}</p>
                <p className="mt-1 text-size-label text-master-ink-subtle">
                  {selected.team.status === 'active' ? '协作中' : '已解散'}
                  {` · ${selected.memberCount} 名成员 · ${formatTime(selected.team.createdAt)}`}
                </p>
              </div>
              {selected.team.status === 'active' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDissolve(true)}
                  className="inline-flex h-8 items-center rounded-md border border-master-line-3 bg-master-canvas px-3 text-size-label text-master-red transition hover:bg-master-soft-2 disabled:opacity-50"
                >
                  解散团队
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-col gap-1.5">
              {detailLoading && (
                <p className="text-size-label text-master-ink-faint">正在读成员…</p>
              )}
              {!detailLoading && members.length === 0 && (
                <p className="text-size-label text-master-ink-faint">这个团队还没有成员。</p>
              )}
              {members.map((member) => {
                const label = memberName(member, selected.team.ownerId, agentNames)
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-2 rounded-md bg-master-soft-2 px-3 py-2 text-size-label"
                  >
                    <span className="min-w-0 truncate text-master-ink">{label}</span>
                    <span className="flex shrink-0 items-center gap-2 text-size-body-sm text-master-ink-subtle">
                      {member.memberKind === 'human' ? '人' : '智能体'} ·{' '}
                      {member.role === 'lead' ? '负责人' : '成员'}
                      {selected.team.status === 'active' && member.memberKind === 'agent' && (
                        <button
                          type="button"
                          disabled={memberBusy}
                          aria-label={`把${label}移出团队`}
                          onClick={() => void removeMember(member)}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition hover:bg-master-soft-4 hover:text-master-red disabled:opacity-40"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  </div>
                )
              })}
            </div>

            {selected.team.status === 'active' && (
              <div className="mt-2 flex items-center gap-2">
                <select
                  value={agentPick}
                  onChange={(event) => setAgentPick(event.target.value)}
                  aria-label="选择要拉进团队的智能体"
                  className="h-8 min-w-0 flex-1 rounded-md border border-master-line bg-master-surface px-2 text-size-label text-master-ink outline-none transition focus:border-stroke-focus"
                >
                  <option value="">拉一个智能体进来…</option>
                  {availableAgents.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!agentPick || memberBusy}
                  onClick={() => void addMember()}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-master-line-3 bg-master-canvas px-2.5 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-40"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  加入
                </button>
              </div>
            )}
            {selected.team.status === 'active' && agentLoadError && (
              <p className="mt-1.5 text-size-body-sm text-master-ink-faint">
                智能体列表暂时读不到：{agentLoadError}
              </p>
            )}
            {selected.team.status === 'active' &&
              agentLoaded &&
              !agentLoadError &&
              agentOptions.length === 0 && (
                <p className="mt-1.5 text-size-body-sm text-master-ink-faint">
                  还没有可加入的智能体，先去「我的智能体」建一个。
                </p>
              )}
          </div>

          <div className="rounded-lg border border-master-soft-4 bg-master-canvas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-size-label font-medium text-master-ink">
                <Inbox className="h-3.5 w-3.5 text-master-ink-muted" />
                团队通讯
              </p>
              <button
                type="button"
                onClick={() => void refreshInbox(selected.team.id)}
                aria-label="刷新团队通讯"
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-master-soft-4 px-2 text-size-label text-master-ink transition hover:bg-master-soft-4"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${inboxLoading ? 'animate-spin' : ''}`} />
                看回复
              </button>
              {inbox.some((entry) => isOwnUnread(entry, viewer)) && (
                <button
                  type="button"
                  disabled={readingAll}
                  onClick={() => void markAllRead()}
                  aria-label="全部标记已读"
                  className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-master-soft-4 px-2 text-size-label text-master-ink transition hover:bg-master-soft-4 disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  {readingAll ? '标记中…' : '全部已读'}
                </button>
              )}
            </div>
            <p className="mt-1 text-size-body-sm leading-5 text-master-ink-faint">
              团队里的消息全员可见；转交的产物连同摘要一起留在这里，总管也能在对话里替你做这件事。
            </p>

            {selected.team.status === 'active' &&
              (agentMembers.length > 0 ? (
                <>
                  <div className="mt-2 flex items-center gap-2">
                    <select
                      value={msgPick}
                      onChange={(event) => setMsgPick(event.target.value)}
                      aria-label="选择消息收件人"
                      className="h-8 w-28 shrink-0 rounded-md border border-master-line bg-master-surface px-2 text-size-label text-master-ink outline-none transition focus:border-stroke-focus"
                    >
                      <option value="">发给谁…</option>
                      {agentMembers.map((member) => (
                        <option key={member.id} value={member.memberId}>
                          {memberName(member, selected.team.ownerId, agentNames)}
                        </option>
                      ))}
                    </select>
                    <input
                      value={msgText}
                      onChange={(event) => setMsgText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void sendMessage()
                      }}
                      placeholder="写一句话给成员，或交给全队一起研讨…"
                      aria-label="团队消息内容"
                      maxLength={4000}
                      className="h-8 min-w-0 flex-1 rounded-md border border-master-line bg-master-surface px-2 text-size-label text-master-ink outline-none transition placeholder:text-master-ink-faint focus:border-stroke-focus"
                    />
                    <button
                      type="button"
                      aria-label="发送团队消息"
                      disabled={!msgPick || !msgText.trim() || sending || discussing}
                      onClick={() => void sendMessage()}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-master-line-3 bg-master-canvas px-2.5 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sending ? '发送中…' : '发送'}
                    </button>
                  </div>

                  {agentMembers.length >= 2 && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <button
                        type="button"
                        disabled={!msgText.trim() || discussing || sending}
                        onClick={() => void discuss()}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-master-line-3 bg-master-canvas px-2.5 text-size-label text-master-ink transition hover:bg-master-soft-2 disabled:opacity-40"
                      >
                        <Users className="h-3.5 w-3.5" />
                        {discussing ? '研讨中…' : '全队研讨'}
                      </button>
                      <span className="text-size-body-sm leading-5 text-master-ink-faint">
                        把上面这句话发给全队智能体，自动接龙研讨，汇总会回到团队通讯。
                      </span>
                    </div>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-size-body-sm text-master-ink-muted">
                      <input
                        type="checkbox"
                        checked={msgDispatch}
                        onChange={(event) => setMsgDispatch(event.target.checked)}
                        className="h-3.5 w-3.5 rounded-md border border-master-line"
                        style={{ accentColor: 'var(--color-master-gold)' }}
                      />
                      让 TA 立刻执行这句话
                    </label>
                    <span className="text-size-body-sm text-master-ink-faint">
                      {msgDispatch
                        ? '执行完，回复会以它的名义回到这里；可能花几十秒到几分钟。'
                        : '只留言不执行，对方不会动。'}
                    </span>
                  </div>
                </>
              ) : (
                <p className="mt-2 text-size-body-sm text-master-ink-faint">
                  先把智能体拉进团队，才能给它发消息。
                </p>
              ))}

            {inboxError && (
              <p className="mt-2 flex items-start gap-1.5 text-size-body-sm text-master-red">
                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                <span className="min-w-0 flex-1">{inboxError}</span>
              </p>
            )}
            {inboxLoading && inbox.length === 0 && (
              <p className="mt-2 text-size-label text-master-ink-faint">正在读团队通讯…</p>
            )}
            {!inboxLoading && inbox.length === 0 && !inboxError && (
              <p className="mt-2 text-size-label text-master-ink-faint">这个团队还没有通讯记录。</p>
            )}

            {inbox.length > 0 && (
              <ul className="mt-2 space-y-1">
                {inbox.map((entry) => {
                  const from = inboxPerson(
                    entry.fromMemberKind,
                    entry.fromMemberId,
                    selected.team.ownerId,
                    agentNames,
                  )
                  const to = inboxPerson(
                    entry.toMemberKind,
                    entry.toMemberId,
                    selected.team.ownerId,
                    agentNames,
                  )
                  const text = typeof entry.payload.text === 'string' ? entry.payload.text : ''
                  const artifactPath =
                    typeof entry.payload.artifactPath === 'string' ? entry.payload.artifactPath : ''
                  const sizeBytes =
                    typeof entry.payload.sizeBytes === 'number' ? entry.payload.sizeBytes : null
                  // 未读 / 派单失败两条判据都来自 @ihui/shared/agent-teams(2026-12-08 上收):
                  // 端内不再各写一份条件,RN 补界面时直接复用同一份口径。
                  const unread = isOwnUnread(entry, viewer)
                  const dispatchFailed = isDispatchFailed(entry.payload)
                  const discussionSummary =
                    entry.payload.teamDiscussionSummary === true ||
                    entry.payload.teamDiscussionSummary === 'true'
                  return (
                    <li
                      key={entry.id}
                      className={`rounded-md px-3 py-2 text-size-label ${
                        dispatchFailed ? 'bg-master-red-soft' : 'bg-master-soft-2'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-master-ink">
                          <span className="text-master-ink-muted">
                            {discussionSummary ? '全队研讨汇总' : from}
                          </span>
                          {!discussionSummary && (
                            <>
                              {' 发给 '}
                              <span>{to}</span>
                            </>
                          )}
                          <span
                            className={`ml-1.5 rounded-xs px-1 text-size-body-sm ${
                              dispatchFailed
                                ? 'bg-master-red text-master-canvas'
                                : 'bg-master-canvas text-master-ink-faint'
                            }`}
                          >
                            {dispatchFailed
                              ? '派单失败'
                              : (INBOX_KIND_LABEL[entry.kind] ?? entry.kind)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-size-body-sm text-master-ink-faint">
                          {formatTime(entry.createdAt)}
                          {unread && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-master-gold"
                              aria-label="未读"
                            />
                          )}
                          {canMarkRead(entry) && (
                            <button
                              type="button"
                              disabled={readingId === entry.id}
                              onClick={() => void markRead(entry)}
                              className="inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-master-ink-faint transition hover:bg-master-soft-4 hover:text-master-ink disabled:opacity-40"
                            >
                              <CheckCheck className="h-3 w-3" />
                              标记已读
                            </button>
                          )}
                        </span>
                      </div>
                      {text && (
                        <p
                          className={`mt-1 whitespace-pre-wrap break-words ${
                            dispatchFailed ? 'text-master-red' : 'text-master-ink'
                          }`}
                        >
                          {text}
                        </p>
                      )}
                      {artifactPath && (
                        <p className="mt-1 break-all text-master-ink-muted">
                          {'产物：'}
                          {artifactPath}
                          {sizeBytes !== null ? `（${formatBytes(sizeBytes)}）` : ''}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-master-red-soft bg-master-soft-2 p-3 text-size-label text-master-red">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 flex-1">{error}</span>
            </div>
          )}
        </div>

        <ConfirmDialog
          open={confirmDissolve}
          title="解散这个团队？"
          description={
            selected
              ? `「${selected.team.name}」解散后成员与收件箱都会停用，不能再收发或转交产物。`
              : undefined
          }
          confirmText="解散"
          variant="destructive"
          onCancel={() => setConfirmDissolve(false)}
          onConfirm={() => void dissolve()}
        />
      </div>
    )
  }

  return (
    <div className={`flex h-full min-h-0 flex-col ${className}`}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-size-strong font-medium text-master-ink">
          <Users className="h-4 w-4 text-master-ink-muted" />
          协作团队
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="刷新协作团队"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-4 hover:text-master-ink"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="shrink-0 px-4 pb-2 sm:px-6">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void create()
            }}
            placeholder="新团队名字，例如：内容生产线"
            aria-label="新团队名字"
            maxLength={128}
            className="h-9 min-w-0 flex-1 rounded-md border border-master-line bg-master-surface px-3 text-size-label text-master-ink outline-none transition placeholder:text-master-ink-faint focus:border-stroke-focus"
          />
          <button
            type="button"
            disabled={!name.trim() || creating}
            onClick={() => void create()}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md bg-master-ink px-3 text-size-label font-medium text-white transition hover:opacity-90 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            {creating ? '建队中…' : '建队'}
          </button>
        </div>
        <p className="mt-1.5 text-size-body-sm leading-5 text-master-ink-faint">
          一个团队是一张成员表：智能体和人都能进来，后面可以互相转交产物、发收件箱消息。
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-6">
        {notice && (
          <div className="mb-2 rounded-md border border-master-green-soft bg-master-green-soft px-3 py-2 text-size-label text-master-green">
            {notice}
          </div>
        )}
        {error && (
          <div className="mb-2 flex items-start gap-2 rounded-md border border-master-red-soft bg-master-soft-2 p-3 text-size-label text-master-red">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error}</span>
            <button type="button" onClick={() => void load()} className="shrink-0 underline">
              重试
            </button>
          </div>
        )}

        {loading && rows.length === 0 && !error && (
          <p className="mt-8 text-center text-size-label text-master-ink-faint">正在读协作团队…</p>
        )}

        {!loading && rows.length === 0 && !error && (
          <div className="mt-8 rounded-lg border border-dashed border-master-soft-4 px-4 py-8 text-center">
            <p className="text-size-label text-master-ink-muted">还没有协作团队。</p>
            <p className="mt-1 text-size-label text-master-ink-faint">
              在上面起一个名字就能建；建完把智能体拉进来。
            </p>
          </div>
        )}

        {!loading && rows.length > 0 && (
          <div className="mb-3 rounded-lg bg-master-soft-2 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-4">
                <div>
                  <p className="text-size-strong font-semibold leading-6 text-master-ink">
                    {activeRows.length}
                  </p>
                  <p className="text-size-body-sm text-master-ink-subtle">进行中团队</p>
                </div>
                <div>
                  <p className="text-size-strong font-semibold leading-6 text-master-ink">
                    {overviewMembers}
                  </p>
                  <p className="text-size-body-sm text-master-ink-subtle">在队成员</p>
                </div>
                <div>
                  <p className="text-size-strong font-semibold leading-6 text-master-ink">
                    {overviewDissolved}
                  </p>
                  <p className="text-size-body-sm text-master-ink-subtle">已解散</p>
                </div>
              </div>
              <button
                type="button"
                onClick={coordinateMaster}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-master-ink px-2.5 text-size-label font-medium text-white transition hover:opacity-90"
              >
                <Sparkles className="h-3.5 w-3.5" />
                让总管统一协调
              </button>
            </div>
          </div>
        )}

        <ul className="space-y-1">
          {rows.map((row) => {
            const active = row.team.status === 'active'
            return (
              <li key={row.team.id}>
                <button
                  type="button"
                  disabled={!active}
                  onClick={() => void openTeam(row)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left transition ${
                    active ? 'hover:bg-master-soft-2' : 'opacity-70'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      active ? 'bg-master-green' : 'bg-master-ink-faint'
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-size-label text-master-ink">
                      {row.team.name}
                    </span>
                    <span className="mt-0.5 block text-size-body-sm text-master-ink-subtle">
                      {active ? '协作中' : '已解散'}
                      {` · ${row.memberCount} 名成员 · ${formatTime(row.team.createdAt)}`}
                    </span>
                  </span>
                  {active && (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-master-ink-faint" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
