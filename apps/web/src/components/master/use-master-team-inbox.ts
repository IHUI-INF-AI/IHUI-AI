// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toFriendlyOr } from '@ihui/shared/utils'
import { isOwnUnread } from '@ihui/shared/agent-teams'
import {
  discussTeam,
  listTeamInbox,
  markAllTeamInboxRead,
  markTeamInboxRead,
  sendTeamMessage,
  type AgentTeamInboxEntry,
  type AgentTeamListRow,
  type AgentTeamMember,
} from '@/lib/agent-team'
import { createClientId } from '@/lib/client-id'
import { INBOX_POLL_MS, type TeamsTranslator } from './master-teams-model'

export function useMasterTeamInbox({
  selected,
  members,
  agentNames,
  t,
  setNotice,
}: {
  selected: AgentTeamListRow | null
  members: AgentTeamMember[]
  agentNames: Record<string, string>
  t: TeamsTranslator
  setNotice: React.Dispatch<React.SetStateAction<string>>
}) {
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

  /** 2026-12-23 性能：团队通讯 5 秒轮询内容没变就不换 inbox 引用，免整块面板空转重渲染。 */
  const inboxKeyRef = React.useRef('')

  function resetInbox() {
    inboxKeyRef.current = ''
    setInbox([])
    setInboxError('')
  }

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
      setInboxError(toFriendlyOr(cause, t('teamsInboxLoadFailed')))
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
        setNotice(t('teamsNoticeDuplicate'))
      } else if (!sent.dispatch) {
        setNotice(t('teamsNoticeSent'))
      } else if (sent.dispatch.state === 'pending') {
        // 派单已受理，真实执行在后台跑（2026-12-08 起不再把长任务压在这次请求里）。
        // 这台开发机的浏览器里组件内定时器不可靠，所以不假装"会自己冒出来"：
        // 直接把「看回复」按钮留给用户，点一下就取最新时间线。
        setNotice(t('teamsNoticePending', { name: agentNames[msgPick] || t('teamsKindAgent') }))
      } else if (sent.dispatch.state === 'completed') {
        setNotice(t('teamsNoticeCompleted'))
      } else if (sent.dispatch.state === 'failed') {
        setNotice(
          t('teamsNoticeFailed', { reason: sent.dispatch.error || t('teamsReasonUnknown') }),
        )
      } else {
        setNotice(t('teamsNoticeNoRun', { reason: sent.dispatch.reason || t('teamsReasonNotMet') }))
      }
      // 发送态先落：刷新时间线是一次额外读，慢或失败都不能把按钮卡在「发送中…」
      //（2026-12-08 真实浏览器实锤：await 刷新会让整个发送区停在发送中，用户以为没发出去）。
      setSending(false)
      void refreshInbox(selected.team.id)
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, t('teamsSendFailed')))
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
        setInboxError(
          t('teamsDiscussFailed', { reason: result.discussion?.reason ?? t('teamsKnowUnknown') }),
        )
      } else if (state === 'skipped') {
        setNotice(result.discussion?.reason ?? t('teamsDiscussNoStart'))
      } else {
        const agents = result.discussion?.agents
        const rounds = result.discussion?.rounds
        setNotice(
          t('teamsDiscussDone', {
            agents: agents ? t('teamsAgentsCount', { count: agents }) : '',
            rounds: rounds ? t('teamsRoundsCount', { count: rounds }) : '',
          }),
        )
        setMsgText('')
      }
      void refreshInbox(selected.team.id)
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, t('teamsDiscussStartFailed')))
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
      setInboxError(toFriendlyOr(cause, t('teamsMarkReadFailed')))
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
      setNotice(marked > 0 ? t('teamsMarkedRead', { count: marked }) : t('teamsNoUnread'))
    } catch (cause) {
      setInboxError(toFriendlyOr(cause, t('teamsMarkAllFailed')))
    } finally {
      setReadingAll(false)
    }
  }

  return {
    inbox,
    inboxLoading,
    inboxError,
    msgText,
    setMsgText,
    msgPick,
    setMsgPick,
    msgDispatch,
    setMsgDispatch,
    sending,
    discussing,
    readingId,
    readingAll,
    refreshInbox,
    resetInbox,
    sendMessage,
    discuss,
    markRead,
    markAllRead,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
