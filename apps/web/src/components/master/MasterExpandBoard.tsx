// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扩编面板（2026-12-17 立，一人公司路线第二部）。
 *
 * 经营账本回答「花了多少」；这一屏回答「怎么把班子铺起来」：
 * 两条扩编路径 —— ① 顶部写一句经营目标，模型先拆出候选岗位给人过目、点头才建；
 * ② 下面是几套按业务线写好的现成班组，逐套列出岗位与一句话职责；
 * 已在编的同名岗位（三套体系全认）标「在位」，只把缺的岗位一键建成可派活的智能体。
 *
 * 三条硬规矩：
 * 1. 在位判据只有一处 —— `kitMissingRoles`（与在编花名册标题逐字比对）；花名册读不到时不许点，
 *    宁可让人刷新，也不凭空的「已齐」重复建岗；
 * 2. 每个岗位建的是个人作用域注册表定义（scope=personal、可派活、系统提示词带安全边界），
 *    与「新建智能体」表单同一条接口、同一套机器名生成（masterAgentSlug）；
 * 3. 建完不让人找下一站：当场给「让总管给新岗位派第一单」的入口，把建岗接到派活上。
 */

import * as React from 'react'
import { ChevronRight, CircleCheck, RefreshCw, Sparkles, UserPlus, X } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, TapTarget, Textarea } from '@ihui/ui-react'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import {
  ALWAYS_ON_INTERVAL_MINUTES,
  EXPAND_PROMPT,
  MASTER_EXPAND_KITS,
  TEAM_MAX_AGENTS,
  buildAlwaysOnSchedule,
  buildKitRoleDefinition,
  buildTeamRoleDefinition,
  firstOrderPrompt,
  kitExistingNames,
  kitMissingRoles,
  teamProposalsOf,
  type AlwaysOnMember,
  type ExpandHireResult,
  type ExpandKit,
  type TeamProposal,
} from './master-expand-kits'

export function MasterExpandBoard({
  onClose,
  className,
}: {
  onClose: () => void
  className?: string
}) {
  const ledger = useMasterLedger()
  const loading = !ledger.settled
  const staffUnread = ledger.settled && ledger.roster === null
  const existing = React.useMemo(() => kitExistingNames(ledger.staff), [ledger.staff])

  const [busyKit, setBusyKit] = React.useState('')
  const [results, setResults] = React.useState<Record<string, ExpandHireResult>>({})
  const [createdAll, setCreatedAll] = React.useState<string[]>([])
  // 最近一批建成的岗位（来自套件或按目标拆班子）：一键 7×24 常驻开工只针对这一批，最多 9 人。
  const [lastBatch, setLastBatch] = React.useState<{
    teamName: string
    goal: string
    members: AlwaysOnMember[]
  } | null>(null)
  const [alwaysOnState, setAlwaysOnState] = React.useState<{
    status: 'idle' | 'saving' | 'ok' | 'error'
    message?: string
  }>({ status: 'idle' })

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success('已递给总管', { description: '右下面板里它已经接上话了' })
      onClose()
    },
    [onClose],
  )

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
          failed.push({ name: item.displayName, reason: describeMasterError(err, '没建成') })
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
        toast.success(`「${kit.name}」补进 ${made.length} 个岗位`, {
          description: '已在你的智能体库里，可派活、可排班',
        })
      }
      if (failed.length > 0) {
        toast.error(`有 ${failed.length} 个岗位没建成`, {
          description: failed[0] ? `${failed[0].name}：${failed[0].reason}` : undefined,
        })
      }
      setBusyKit('')
    },
    [busyKit, existing, ledger],
  )

  /**
   * 按目标自动拆岗位（2026-12-17 立）：先让模型拆成候选岗位给人过目，
   * 老板点头才建岗 —— 不先建再问，也绝不会点一次建两遍（teamCreated 兜住花名册刷新前的重名）。
   */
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
        setProposeError(
          '这次没拆出可用岗位（模型可能正忙或超时）。可以再点一次，或直接挑下面的现成班组。',
        )
        return
      }
      setProposals(list)
    } catch (err) {
      setProposeError(describeMasterError(err, '拆岗位没成功，可以再试一次'))
    } finally {
      setProposing(false)
    }
  }, [goal, proposing])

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
          body: JSON.stringify(buildTeamRoleDefinition(item)),
        })
        made.push(item.displayName)
        madeMembers.push({ name: item.displayName, duty: item.goal || item.displayName })
      } catch (err) {
        failed.push({ name: item.displayName, reason: describeMasterError(err, '没建成') })
      }
    }
    setTeamResult({ created: made, failed })
    if (made.length > 0) {
      setTeamCreated((prev) => [...prev, ...made])
      setCreatedAll((prev) => [...prev, ...made])
      setLastBatch({ teamName: '按目标拆出的新班子', goal: goal.trim(), members: madeMembers })
      setAlwaysOnState({ status: 'idle' })
      window.dispatchEvent(
        new CustomEvent('master:registry-changed', {
          detail: { requestId: `expand-team-${Date.now()}` },
        }),
      )
      ledger.refresh()
      toast.success(`按目标补进 ${made.length} 个岗位`, {
        description: '已在你的智能体库里，可派活、可排班',
      })
    }
    if (failed.length > 0) {
      toast.error(`有 ${failed.length} 个岗位没建成`, {
        description: failed[0] ? `${failed[0].name}：${failed[0].reason}` : undefined,
      })
    }
    setHiringTeam(false)
  }, [hiringTeam, teamMissing, ledger])

  /**
   * 给刚建好的一批岗位一键开启 7×24 常驻运转（2026-12-17 立）：
   * 建岗只算「有人」，全天候自己转起来才是「开始创造价值」。不排任何钟点：
   * 约每 5 分钟自动接一轮、建完立刻先跑第一轮，结果回报到总管对话。
   * 请求体拼装走共享层 `buildAlwaysOnSchedule`，与 RN 扩编屏同一口径。
   */
  const startAlwaysOn = React.useCallback(async () => {
    if (!lastBatch || alwaysOnState.status === 'saving' || alwaysOnState.status === 'ok') return
    const payload = buildAlwaysOnSchedule({
      teamName: lastBatch.teamName,
      goal: lastBatch.goal,
      members: lastBatch.members,
    })
    if (!payload) {
      setAlwaysOnState({ status: 'error', message: '这批岗位里没有可开启常驻运转的岗位' })
      return
    }
    setAlwaysOnState({ status: 'saving' })
    try {
      await masterApi('/api/master/schedule', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const message = `已开启 7×24 常驻运转（${lastBatch.members.length} 个新岗位）：现在先跑第一轮，之后约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟接一轮，全天候不停；产出会回报到总管对话，可在「待办」里暂停或撤销。`
      setAlwaysOnState({ status: 'ok', message })
      toast.success('已开启 7×24 常驻运转', {
        description: `现在开第一轮，之后约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟接一轮，产出回报到总管对话`,
      })
    } catch (err) {
      const message = describeMasterError(err, '常驻运转没开启成功，可以到「待办」里手动建')
      setAlwaysOnState({ status: 'error', message })
      toast.error('常驻运转没开启成功', { description: message })
    }
  }, [lastBatch, alwaysOnState.status])

  const teamBusy = proposing || hiringTeam
  const enabledKits = MASTER_EXPAND_KITS.length

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <UserPlus className="h-4 w-4 text-master-ink-muted" aria-hidden />
          扩编
          <span className="text-caption font-normal text-master-ink-subtle">
            {enabledKits} 套现成班组 · 也可按目标自动拆岗位
          </span>
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="2xs"
            onClick={ledger.refresh}
            aria-label="重新读在编花名册"
            className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} aria-hidden />
            刷新
          </Button>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label="关闭扩编面板"
            className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </TapTarget>
        </div>
      </div>

      <div className="shrink-0 px-3 pb-1.5">
        <p className="text-size-badge leading-4 text-master-ink-faint">
          按业务线挑了几套现成班组：已在编的同名岗位标「在位」不会重复建，只把缺的岗位建成可派活的数字员工。
          <span className="ml-1">
            在编：
            {ledger.roster
              ? `${ledger.roster.total} 条（注册表 ${ledger.roster.registry} · 工作台 ${ledger.roster.workspace} · 自定义角色 ${ledger.roster.subagentRole}）`
              : loading
                ? '正在读花名册…'
                : '花名册暂时读不到'}
          </span>
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <section className="mb-2 rounded-lg border border-stroke-subtle bg-master-soft px-3 py-2.5">
          <h3 className="inline-flex items-center gap-1.5 text-size-label font-medium text-master-ink">
            <Sparkles className="h-3.5 w-3.5 text-master-gold" aria-hidden />
            一句话说目标：自动拆出一支新班子
          </h3>
          <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
            写下你要做成的事，总管先替你拆成几个岗位给你过目；你点头才招进来，不会先建再问。
          </p>
          <Textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="例如：把一个小众茶叶品牌的短视频账号做起来，每周更 3 条，能带货"
            aria-label="说说你要做成的事"
            className="mt-2 resize-none text-size-label"
            disabled={teamBusy}
          />
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-size-badge text-master-ink-faint">
              最多拆 {TEAM_MAX_AGENTS} 个岗位 · 约 15 秒
            </span>
            <Button
              variant="default"
              size="xs"
              disabled={!goal.trim() || teamBusy}
              onClick={() => void proposeTeam()}
              aria-label="按目标自动拆岗位"
              className="gap-1 px-2 text-size-caption"
            >
              {proposing ? (
                <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="h-3 w-3" aria-hidden />
              )}
              {proposing ? '正在拆岗位…' : '自动拆岗位'}
            </Button>
          </div>
          {proposeError ? (
            <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
              {proposeError}
            </p>
          ) : null}
          {proposals && proposals.length > 0 ? (
            <div className="mt-2 rounded-md bg-master-surface px-2 py-1.5">
              <ul className="space-y-1">
                {proposals.map((item) => {
                  const onDuty = teamOnDuty(item.displayName)
                  return (
                    <li key={item.displayName} className="flex items-start gap-2">
                      <span
                        className={cn(
                          'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                          onDuty ? 'bg-master-green' : 'bg-master-gold',
                        )}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-size-label text-master-ink">{item.displayName}</span>
                        <span
                          className={cn(
                            'ml-1.5 text-size-badge',
                            onDuty ? 'text-master-green' : 'text-master-gold',
                          )}
                        >
                          {onDuty ? '在位' : '新岗位'}
                        </span>
                        <p className="text-size-badge leading-4 text-master-ink-faint">
                          {item.goal || '模型没写职责说明，录用后可按岗位名补一句。'}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {teamResult ? (
                <p className="mt-1.5 text-size-badge leading-4 text-master-ink-subtle">
                  {teamResult.created.length > 0
                    ? `已建 ${teamResult.created.length} 个岗位：${teamResult.created.join('、')}。`
                    : ''}
                  {teamResult.failed.length > 0
                    ? `没建成 ${teamResult.failed.length} 个：${teamResult.failed
                        .map((f) => `${f.name}（${f.reason}）`)
                        .join('；')}。`
                    : ''}
                </p>
              ) : null}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-size-badge tabular-nums text-master-ink-subtle">
                  共 {proposals.length} 个 · 缺 {teamMissing.length} 个
                </span>
                <Button
                  variant={teamMissing.length > 0 ? 'default' : 'ghost'}
                  size="xs"
                  disabled={teamMissing.length === 0 || teamBusy || staffUnread || loading}
                  onClick={() => void hireTeam()}
                  aria-label={
                    teamMissing.length === 0
                      ? '拆出的岗位都已在位'
                      : `全部录用拆出的 ${teamMissing.length} 个岗位`
                  }
                  className={cn(
                    'gap-1 px-2 text-size-caption',
                    teamMissing.length === 0 &&
                      'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
                  )}
                >
                  {hiringTeam ? (
                    <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
                  ) : teamMissing.length === 0 ? (
                    <CircleCheck className="h-3 w-3" aria-hidden />
                  ) : (
                    <UserPlus className="h-3 w-3" aria-hidden />
                  )}
                  {hiringTeam
                    ? '正在招人…'
                    : teamMissing.length === 0
                      ? '这些岗位都已在位'
                      : `全部录用（建 ${teamMissing.length} 个岗）`}
                </Button>
              </div>
            </div>
          ) : null}
        </section>

        {staffUnread ? (
          <div className="mt-2 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">
              在编花名册暂时读不到 —— 现在不能判断哪些岗位已在位，先不建岗以免重复。
            </p>
            <Button
              variant="ghost"
              size="xs"
              onClick={ledger.refresh}
              className="mt-1 gap-1 px-2 py-1 text-size-caption text-master-ink-subtle hover:bg-master-surface hover:text-master-ink"
            >
              <RefreshCw className="h-3 w-3" aria-hidden />
              再试一次
            </Button>
          </div>
        ) : null}

        <div className="space-y-2">
          {MASTER_EXPAND_KITS.map((kit) => {
            const missing = kitMissingRoles(kit, existing)
            const present = kit.roles.length - missing.length
            const result = results[kit.id]
            const thisBusy = busyKit === kit.id
            const blocked = !!busyKit || staffUnread || loading
            return (
              <section
                key={kit.id}
                className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5"
              >
                <h3 className="text-size-label font-medium text-master-ink">{kit.name}</h3>
                <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
                  {kit.tagline}
                </p>

                <ul className="mt-2 space-y-1">
                  {kit.roles.map((item) => {
                    const onDuty = existing.has(item.displayName)
                    return (
                      <li key={item.displayName} className="flex items-start gap-2">
                        <span
                          className={cn(
                            'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                            onDuty ? 'bg-master-green' : 'bg-master-gold',
                          )}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <span className="text-size-label text-master-ink">
                            {item.displayName}
                          </span>
                          <span
                            className={cn(
                              'ml-1.5 text-size-badge',
                              onDuty ? 'text-master-green' : 'text-master-gold',
                            )}
                          >
                            {onDuty ? '在位' : '缺岗'}
                          </span>
                          <p className="text-size-badge leading-4 text-master-ink-faint">
                            {item.summary}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                {result ? (
                  <p className="mt-2 text-size-badge leading-4 text-master-ink-subtle">
                    {result.created.length > 0
                      ? `已建 ${result.created.length} 个岗位：${result.created.join('、')}。`
                      : ''}
                    {result.failed.length > 0
                      ? `没建成 ${result.failed.length} 个：${result.failed
                          .map((f) => `${f.name}（${f.reason}）`)
                          .join('；')}。`
                      : ''}
                  </p>
                ) : null}

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-size-badge tabular-nums text-master-ink-subtle">
                    已配 {present} / {kit.roles.length} 个岗
                  </span>
                  <Button
                    variant={missing.length > 0 ? 'default' : 'ghost'}
                    size="xs"
                    disabled={missing.length === 0 || blocked}
                    onClick={() => void hire(kit)}
                    aria-label={
                      missing.length === 0
                        ? `「${kit.name}」岗位已齐`
                        : `补齐「${kit.name}」缺的 ${missing.length} 个岗位`
                    }
                    className={cn(
                      'gap-1 px-2 text-size-caption',
                      missing.length === 0 &&
                        'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
                    )}
                  >
                    {thisBusy ? (
                      <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
                    ) : missing.length === 0 ? (
                      <CircleCheck className="h-3 w-3" aria-hidden />
                    ) : (
                      <UserPlus className="h-3 w-3" aria-hidden />
                    )}
                    {thisBusy
                      ? '正在补岗…'
                      : missing.length === 0
                        ? '这套已齐'
                        : `补齐缺的 ${missing.length} 个岗位`}
                  </Button>
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <div className="shrink-0 bg-master-soft px-2 py-2">
        {createdAll.length > 0 ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => askMaster(firstOrderPrompt(createdAll))}
            className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-green hover:bg-master-soft hover:text-master-ink"
            aria-label="让总管给刚扩编的新岗位派第一单活"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" aria-hidden />
              让总管给刚建好的 {createdAll.length} 个新岗位派第一单
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        {lastBatch && lastBatch.members.length > 0 ? (
          <div className="rounded-md bg-master-surface px-2 py-1.5">
            <Button
              variant="ghost"
              size="xs"
              disabled={alwaysOnState.status === 'saving' || alwaysOnState.status === 'ok'}
              onClick={() => void startAlwaysOn()}
              className={cn(
                'w-full justify-between gap-1 px-0 py-1 text-size-caption',
                alwaysOnState.status === 'ok'
                  ? 'text-master-green'
                  : 'text-master-ink-muted hover:text-master-ink',
              )}
              aria-label={`让「${lastBatch.teamName}」刚建好的 ${lastBatch.members.length} 个岗位 7×24 常驻开工`}
            >
              <span className="inline-flex items-center gap-1.5">
                {alwaysOnState.status === 'saving' ? (
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
                ) : alwaysOnState.status === 'ok' ? (
                  <CircleCheck className="h-3 w-3" aria-hidden />
                ) : (
                  <Sparkles className="h-3 w-3" aria-hidden />
                )}
                {alwaysOnState.status === 'saving'
                  ? '正在开启 7×24 常驻运转…'
                  : alwaysOnState.status === 'ok'
                    ? '7×24 常驻运转已开启'
                    : `7×24 常驻开工（${lastBatch.members.length} 个新岗位）`}
              </span>
              <ChevronRight className="h-3 w-3" aria-hidden />
            </Button>
            {alwaysOnState.message ? (
              <p
                role="status"
                className={cn(
                  'mt-1 text-size-badge leading-4',
                  alwaysOnState.status === 'error' ? 'text-master-gold' : 'text-master-ink-subtle',
                )}
              >
                {alwaysOnState.message}
              </p>
            ) : null}
          </div>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => askMaster(EXPAND_PROMPT)}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          aria-label="让总管按我的目标定制班子（不用现成套件）"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" aria-hidden />
            不套模板：让总管按我的目标定制班子
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
