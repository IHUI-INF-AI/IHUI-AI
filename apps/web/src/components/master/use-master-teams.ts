// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toFriendlyOr } from '@ihui/shared/utils'
import {
  addAgentTeamMember,
  createAgentTeam,
  dissolveAgentTeam,
  getAgentTeam,
  listAgentTeams,
  removeAgentTeamMember,
  type AgentTeamListRow,
  type AgentTeamMember,
} from '@/lib/agent-team'
import { masterApi } from './master-api'
import {
  defaultInboxPick,
  memberName,
  type AgentTeamOption,
  type TeamsTranslator,
} from './master-teams-model'
import { useMasterTeamInbox } from './use-master-team-inbox'

export function useMasterTeams() {
  const t = useTranslations('masterCockpit')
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

  const [agentOptions, setAgentOptions] = React.useState<AgentTeamOption[]>([])
  const [agentNames, setAgentNames] = React.useState<Record<string, string>>({})
  const [agentPick, setAgentPick] = React.useState('')
  const [agentLoadError, setAgentLoadError] = React.useState('')
  const [agentLoaded, setAgentLoaded] = React.useState(false)
  const [memberBusy, setMemberBusy] = React.useState(false)

  const inbox = useMasterTeamInbox({
    selected,
    members,
    agentNames,
    t: t as TeamsTranslator,
    setNotice,
  })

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
        setAgentLoadError(toFriendlyOr(cause, t('teamsAgentsLoadFailed')))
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
      setError(toFriendlyOr(cause, t('teamsLoadFailed')))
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
    inbox.resetInbox()
    setDetailLoading(true)
    setError('')
    try {
      const view = await getAgentTeam(row.team.id)
      const activeMembers = view.members.filter((member) => member.leftAt === null)
      setMembers(activeMembers)
      inbox.setMsgPick((prev) => defaultInboxPick(activeMembers, prev))
    } catch (cause) {
      setError(toFriendlyOr(cause, t('teamsDetailLoadFailed')))
    } finally {
      setDetailLoading(false)
    }
    await inbox.refreshInbox(row.team.id)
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
      setNotice(t('teamsCreatedNotice', { name: view.team.name }))
      await load()
      setSelected({
        team: view.team,
        memberCount: view.members.filter((member) => member.leftAt === null).length,
      })
      setMembers(view.members.filter((member) => member.leftAt === null))
    } catch (cause) {
      // 409 的原文已经说清「已属于一个 active 团队」，直接给用户看。
      setError(toFriendlyOr(cause, t('teamsCreateFailed')))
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
      setNotice(t('teamsDissolvedNotice', { name: selected.team.name }))
      await load()
    } catch (cause) {
      setError(toFriendlyOr(cause, t('teamsDissolveFailed')))
    } finally {
      setBusy(false)
    }
  }

  async function refreshMembers(teamId: string) {
    const view = await getAgentTeam(teamId)
    const next = view.members.filter((member) => member.leftAt === null)
    setMembers(next)
    // 收件人默认落到第一个智能体；成员变化后旧选择若已离队也同步改掉。
    inbox.setMsgPick((prev) => defaultInboxPick(next, prev))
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
      setNotice(t('teamsAddedMember', { name: pickedName }))
      await refreshMembers(selected.team.id)
      await load()
    } catch (cause) {
      setError(toFriendlyOr(cause, t('teamsAddMemberFailed')))
    } finally {
      setMemberBusy(false)
    }
  }

  async function removeMember(member: AgentTeamMember) {
    if (!selected || memberBusy) return
    const name = memberName(member, selected.team.ownerId, agentNames, t as TeamsTranslator)
    setMemberBusy(true)
    setError('')
    try {
      await removeAgentTeamMember(selected.team.id, member.memberKind, member.memberId)
      setNotice(t('teamsRemovedMember', { name }))
      await refreshMembers(selected.team.id)
      await load()
    } catch (cause) {
      setError(toFriendlyOr(cause, t('teamsRemoveMemberFailed')))
    } finally {
      setMemberBusy(false)
    }
  }

  function backToList() {
    setSelected(null)
    setMembers([])
    inbox.resetInbox()
    setError('')
    // 提示只属于刚才那一屏（如“已发到团队通讯”），回列表后不要带着走。
    setNotice('')
  }

  const activeAgentIds = new Set(
    members.filter((member) => member.memberKind === 'agent').map((member) => member.memberId),
  )
  const availableAgents = agentOptions.filter((option) => !activeAgentIds.has(option.id))

  return {
    t: t as TeamsTranslator,
    rows,
    loading,
    error,
    notice,
    name,
    setName,
    creating,
    selected,
    members,
    detailLoading,
    busy,
    confirmDissolve,
    setConfirmDissolve,
    agentOptions,
    agentNames,
    agentPick,
    setAgentPick,
    agentLoadError,
    agentLoaded,
    memberBusy,
    availableAgents,
    load,
    openTeam,
    create,
    dissolve,
    addMember,
    removeMember,
    backToList,
    ...inbox,
  }
}

export type MasterTeamsController = ReturnType<typeof useMasterTeams>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
