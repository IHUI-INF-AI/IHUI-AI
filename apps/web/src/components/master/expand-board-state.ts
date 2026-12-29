// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 扩编面板的状态与动作（2026-12-18 从 MasterExpandBoard.tsx 拆出）：状态、请求与提示都留在这里，外层只做排版。 */

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import {
  ALWAYS_ON_INTERVAL_MINUTES,
  TEAM_MAX_AGENTS,
  buildAlwaysOnSchedule,
  buildKitRoleDefinition,
  buildTeamRoleDefinition,
  kitExistingNames,
  kitMissingRoles,
  teamProposalsOf,
  type AlwaysOnMember,
  type ExpandHireResult,
  type ExpandKit,
  type TeamProposal,
} from './master-expand-kits'

type ExpandAlwaysOnStatus = 'idle' | 'saving' | 'ok' | 'error'
export type ExpandAlwaysOnState = { status: ExpandAlwaysOnStatus; message?: string }
/** 最近一批建成的岗位：一键 7×24 常驻开工只针对这一批，最多 9 人。 */
export type ExpandBatch = { teamName: string; goal: string; members: AlwaysOnMember[] }

export function useExpandBoard() {
  const t = useTranslations('masterExpand')
  const rootT = useTranslations()
  const ledger = useMasterLedger()
  const guest = ledger.guest === true
  const loading = !guest && !ledger.settled
  const staffUnread = !guest && ledger.settled && ledger.roster === null
  const existing = React.useMemo(() => kitExistingNames(ledger.staff), [ledger.staff])

  const [busyKit, setBusyKit] = React.useState('')
  const [results, setResults] = React.useState<Record<string, ExpandHireResult>>({})
  const [createdAll, setCreatedAll] = React.useState<string[]>([])
  const [lastBatch, setLastBatch] = React.useState<ExpandBatch | null>(null)
  const [alwaysOnState, setAlwaysOnState] = React.useState<ExpandAlwaysOnState>({ status: 'idle' })

  const hire = React.useCallback(
    async (kit: ExpandKit) => {
      if (busyKit) return
      const missing = kitMissingRoles(kit, existing)
      if (missing.length === 0) return
      setBusyKit(kit.id)
      const made: string[] = []
      const madeMembers: AlwaysOnMember[] = []
      const failed: Array<{ name: string; reason: string }> = []
      for (const item of missing) {
        try {
          await masterApi('/api/agent-registry/definitions', {
            method: 'POST',
            body: JSON.stringify(buildKitRoleDefinition(item)),
          })
          made.push(item.displayName)
          madeMembers.push({ name: item.displayName, duty: item.summary })
        } catch (err) {
          failed.push({
            name: item.displayName,
            reason: describeMasterError(err, t('buildFailed')),
          })
        }
      }
      setResults((prev) => ({ ...prev, [kit.id]: { created: made, failed } }))
      if (made.length > 0) {
        setCreatedAll((prev) => [...prev, ...made])
        setLastBatch({ teamName: kit.name, goal: kit.tagline, members: madeMembers })
        setAlwaysOnState({ status: 'idle' })
        // 左侧智能体库与在编花名册当场刷新，不让用户刷新页面才看见新岗位。
        window.dispatchEvent(
          new CustomEvent('master:registry-changed', {
            detail: { requestId: `expand-${kit.id}-${Date.now()}` },
          }),
        )
        ledger.refresh()
        toast.success(t('kitHiredTitle', { name: kit.name, count: made.length }), {
          description: t('kitHiredDesc'),
        })
      }
      if (failed.length > 0) {
        toast.error(t('rolesFailedTitle', { count: failed.length }), {
          description: failed[0]
            ? t('roleFailedLine', { name: failed[0].name, reason: failed[0].reason })
            : undefined,
        })
      }
      setBusyKit('')
    },
    [busyKit, existing, ledger, t],
  )

  // 按目标自动拆岗位（2026-12-17 立）：先让模型拆成候选岗位给人过目，老板点头才建岗，绝不点一次建两遍。
  const [goal, setGoal] = React.useState('')
  const [proposing, setProposing] = React.useState(false)
  const [proposeError, setProposeError] = React.useState('')
  const [proposals, setProposals] = React.useState<TeamProposal[] | null>(null)
  const [teamCreated, setTeamCreated] = React.useState<string[]>([])
  const [hiringTeam, setHiringTeam] = React.useState(false)
  const [teamResult, setTeamResult] = React.useState<ExpandHireResult | null>(null)

  const proposeTeam = React.useCallback(async () => {
    const text = goal.trim()
    if (!text || proposing) return
    setProposing(true)
    setProposeError('')
    setProposals(null)
    setTeamResult(null)
    setTeamCreated([])
    try {
      const res = await masterApi<{ agents?: unknown }>('/api/subagents/auto-plan', {
        method: 'POST',
        body: JSON.stringify({
          task: text,
          constraints: { maxAgents: TEAM_MAX_AGENTS },
          purpose: 'team',
        }),
      })
      const list = teamProposalsOf(res?.agents)
      if (list.length === 0) {
        setProposeError(t('planEmpty'))
        return
      }
      setProposals(list)
    } catch (err) {
      setProposeError(describeMasterError(err, t('planFailed')))
    } finally {
      setProposing(false)
    }
  }, [goal, proposing, t])

  const teamOnDuty = React.useCallback(
    (displayName: string) => existing.has(displayName) || teamCreated.includes(displayName),
    [existing, teamCreated],
  )
  const teamMissing = React.useMemo(
    () => (proposals ?? []).filter((item) => !teamOnDuty(item.displayName)),
    [proposals, teamOnDuty],
  )

  const hireTeam = React.useCallback(async () => {
    if (hiringTeam || teamMissing.length === 0) return
    setHiringTeam(true)
    const made: string[] = []
    const madeMembers: AlwaysOnMember[] = []
    const failed: Array<{ name: string; reason: string }> = []
    for (const item of teamMissing) {
      try {
        await masterApi('/api/agent-registry/definitions', {
          method: 'POST',
          body: JSON.stringify(buildTeamRoleDefinition(item, rootT)),
        })
        made.push(item.displayName)
        madeMembers.push({ name: item.displayName, duty: item.goal || item.displayName })
      } catch (err) {
        failed.push({ name: item.displayName, reason: describeMasterError(err, t('buildFailed')) })
      }
    }
    setTeamResult({ created: made, failed })
    if (made.length > 0) {
      setTeamCreated((prev) => [...prev, ...made])
      setCreatedAll((prev) => [...prev, ...made])
      setLastBatch({ teamName: t('teamDefaultName'), goal: goal.trim(), members: madeMembers })
      setAlwaysOnState({ status: 'idle' })
      window.dispatchEvent(
        new CustomEvent('master:registry-changed', {
          detail: { requestId: `expand-team-${Date.now()}` },
        }),
      )
      ledger.refresh()
      toast.success(t('teamHiredTitle', { count: made.length }), {
        description: t('kitHiredDesc'),
      })
    }
    if (failed.length > 0) {
      toast.error(t('rolesFailedTitle', { count: failed.length }), {
        description: failed[0]
          ? t('roleFailedLine', { name: failed[0].name, reason: failed[0].reason })
          : undefined,
      })
    }
    setHiringTeam(false)
  }, [hiringTeam, teamMissing, ledger, rootT, t])

  // 给刚建好的一批岗位一键开启 7×24 常驻运转：不排钟点，约每 5 分钟接一轮并立刻先跑第一轮。
  const startAlwaysOn = React.useCallback(async () => {
    if (!lastBatch || alwaysOnState.status === 'saving' || alwaysOnState.status === 'ok') return
    const payload = buildAlwaysOnSchedule(
      {
        teamName: lastBatch.teamName,
        goal: lastBatch.goal,
        members: lastBatch.members,
      },
      rootT,
    )
    if (!payload) {
      setAlwaysOnState({ status: 'error', message: t('alwaysOnMissing') })
      return
    }
    setAlwaysOnState({ status: 'saving' })
    try {
      await masterApi('/api/master/schedule', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const message = t('alwaysOnDoneMsg', {
        count: lastBatch.members.length,
        minutes: ALWAYS_ON_INTERVAL_MINUTES,
      })
      setAlwaysOnState({ status: 'ok', message })
      toast.success(t('alwaysOnDoneTitle'), {
        description: t('alwaysOnDoneDesc', { minutes: ALWAYS_ON_INTERVAL_MINUTES }),
      })
    } catch (err) {
      const message = describeMasterError(err, t('alwaysOnFailFallback'))
      setAlwaysOnState({ status: 'error', message })
      toast.error(t('alwaysOnFailTitle'), { description: message })
    }
  }, [lastBatch, alwaysOnState.status, rootT, t])

  const teamBusy = proposing || hiringTeam

  return {
    ledger,
    guest,
    loading,
    staffUnread,
    existing,
    busyKit,
    results,
    createdAll,
    lastBatch,
    alwaysOnState,
    hire,
    goal,
    setGoal,
    proposing,
    proposeError,
    proposals,
    hiringTeam,
    teamResult,
    proposeTeam,
    teamOnDuty,
    teamMissing,
    hireTeam,
    startAlwaysOn,
    teamBusy,
  }
}
