// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Sparkles } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import {
  buildCapabilityLaunchHref,
  buildStartExecution,
  getCapability,
  looksLikeStartAutomation,
  resolveCapabilityIntent,
  type CapabilityIntentMatch,
  type CapabilityIntentResolution,
  type StartExecutionPlan,
} from '@ihui/shared/capabilities'

import { Input } from '@/components/form'
import { apiOrThrow } from '@/lib/api'
import { useChatStore } from '@/stores/chat'

import {
  StartExecutionResult,
  StartExecutionRunning,
  startPlatformLabel,
  type StartAccountsResult,
  type StartAutomationListResult,
  type StartAutomationResult,
  type StartDraftResult,
  type StartQueueResult,
  type StartStatsResult,
} from './start-execution-result'

/**
 * /start 唯一入口的命令栏（2026-11-28 立，2026-11-29 升级为“真执行”）。
 *
 * 纪律：
 *  - 只做一件事：一句话 → 能力 → 能当场跑就跑完，跑不完才落页；
 *  - 认不出来不吞输入：原话写进 chat store 的 draftInput + draftAutoSend，跳 /chat 直接发；
 *  - 拿不准不硬跳：ambiguous 时列 3 个候选让用户点，另给“交给 AI”出口；
 *  - 草稿必须人去确认发布：这里只落到草稿箱，绝不代替用户点“发布”。
 */

const EXAMPLES = [
  '每天早上9点自动整理AI新闻并发到公众号',
  '看看我的自动化任务',
  '写一篇关于AI超级App的公众号文章',
  '看看上周发布数据',
  '我有哪些发布账号',
  '有哪些待确认的草稿',
] as const

type Phase =
  | { kind: 'idle' }
  | { kind: 'confirm'; plan: StartExecutionPlan }
  | { kind: 'running'; plan: StartExecutionPlan; label: string }
  | { kind: 'done'; plan: StartExecutionPlan; payload: unknown }
  | { kind: 'error'; plan?: StartExecutionPlan; message: string }
  | { kind: 'blocked'; plan: StartExecutionPlan; href: string | null }
  | { kind: 'platforms'; plan: StartExecutionPlan; accounts: StartAccountsResult }

function loadingLabel(plan: StartExecutionPlan): string {
  if (plan.kind === 'draft') return '正在出稿、过合规、落草稿（约 20–40 秒）'
  if (plan.kind === 'stats') return '正在读发布数据'
  if (plan.kind === 'queue') return '正在读任务队列'
  if (plan.kind === 'automation-list') return '正在读自动化任务'
  if (plan.kind === 'automation') return '正在创建自动化任务'
  return '正在读账号池'
}

/**
 * “识别为”必须说当前真正要做的事。
 *
 * 自动化控制（列表/立即执行/暂停/恢复/删除）都复用创建能力的 capabilityId 进入执行计划，
 * 不能把内部工具名 tool.automation.create 原样展示成“自动化创建”。只有真正的新建计划
 * 才显示能力 id；控制类只显示人话动作，避免用户看到“要立即执行”却写着“创建”。
 */
function planIntentLabel(plan: StartExecutionPlan): { title: string; id?: string } {
  if (plan.kind === 'automation-list') {
    if (plan.automationAction === 'run') return { title: '立即执行自动化' }
    if (plan.automationAction === 'pause') return { title: '暂停自动化' }
    if (plan.automationAction === 'resume') return { title: '恢复自动化' }
    if (plan.automationAction === 'delete') return { title: '删除自动化' }
    return { title: '自动化列表' }
  }
  const capability = getCapability(plan.capabilityId)
  return capability
    ? { title: capability.title, id: capability.id }
    : { title: '自动化创建', id: plan.capabilityId }
}

export function StartCommandBar() {
  const router = useRouter()
  const [value, setValue] = React.useState('')
  const [resolution, setResolution] = React.useState<CapabilityIntentResolution | null>(null)
  const [phase, setPhase] = React.useState<Phase>({ kind: 'idle' })
  const [pickerSelected, setPickerSelected] = React.useState<Set<string>>(new Set())

  const handoffToChat = React.useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (!trimmed) return
      useChatStore.setState({ draftInput: trimmed, draftAutoSend: true })
      router.push('/chat')
    },
    [router],
  )

  const runPlan = React.useCallback(async (plan: StartExecutionPlan) => {
    setPhase({ kind: 'running', plan, label: loadingLabel(plan) })
    try {
      if (plan.kind === 'draft') {
        // 出稿要跑模型+合规，常超过 EdgeOne 对 www 源的 15s 上限；
        // 生产窗口直接走 api 子域（CORS 已放行 www），本地仍走同源反代。
        const draftUrl =
          typeof window !== 'undefined' && /(^|\.)aizhs\.top$/.test(window.location.hostname)
            ? 'https://api.aizhs.top/api/publish/prepare-draft'
            : '/api/publish/prepare-draft'
        const payload = await apiOrThrow<StartDraftResult>(draftUrl, {
          method: 'POST',
          body: JSON.stringify({ brief: plan.brief, platforms: plan.platforms }),
          headers: { 'Content-Type': 'application/json' },
          timeoutMs: 120_000,
        })
        setPhase({ kind: 'done', plan, payload })
        return
      }
      if (plan.kind === 'stats') {
        const payload = await apiOrThrow<StartStatsResult>(
          `/api/publish/stats?days=${plan.days ?? 30}`,
        )
        setPhase({ kind: 'done', plan, payload })
        return
      }
      if (plan.kind === 'queue') {
        const query = new URLSearchParams({ limit: '20' })
        if (plan.status) query.set('status', plan.status)
        const payload = await apiOrThrow<StartQueueResult>(`/api/publish/tasks?${query.toString()}`)
        setPhase({ kind: 'done', plan, payload })
        return
      }
      if (plan.kind === 'automation-list') {
        const payload = await apiOrThrow<StartAutomationListResult>(
          `/api/automations?limit=${plan.automationLimit ?? 20}`,
        )
        setPhase({ kind: 'done', plan, payload })
        return
      }
      if (plan.kind === 'automation') {
        if (!plan.automation) throw new Error('自动化计划为空，不能创建')
        const payload = await apiOrThrow<StartAutomationResult>('/api/automations', {
          method: 'POST',
          body: JSON.stringify({
            name: plan.automation.name,
            prompt: plan.automation.prompt,
            scheduleType: plan.automation.scheduleType,
            rrule: plan.automation.rrule,
            scheduledAt: plan.automation.scheduledAt,
            timezone: plan.automation.timezone,
          }),
          headers: { 'Content-Type': 'application/json' },
          timeoutMs: 30_000,
        })
        setPhase({ kind: 'done', plan, payload })
        return
      }
      const payload = await apiOrThrow<StartAccountsResult>('/api/publish/accounts/me', { method: 'GET' })
      setPhase({ kind: 'done', plan, payload })
    } catch (error) {
      const err = error as Error & { status?: number }
      const message =
        err.status === 401 ? '登录后才能真执行；登录回来这句话还在。' : err.message || '执行失败'
      setPhase({ kind: 'error', plan, message })
    }
  }, [])

  const openPlatformPicker = React.useCallback(async (plan: StartExecutionPlan) => {
    setPhase({ kind: 'running', plan, label: '正在读你已接入的平台' })
    try {
      const accounts = await apiOrThrow<StartAccountsResult>('/api/publish/accounts/me', { method: 'GET' })
      const usable = (accounts.items ?? []).filter(
        (item) => item.platform && item.status !== 'disabled' && item.status !== 'expired',
      )
      if (usable.length === 0) {
        setPhase({ kind: 'error', plan, message: '账号池里还没有可用账号，先接入一个再回来。' })
        return
      }
      setPickerSelected(new Set())
      setPhase({ kind: 'platforms', plan, accounts: { ...accounts, items: usable } })
    } catch (error) {
      const err = error as Error & { status?: number }
      setPhase({
        kind: 'error',
        plan,
        message: err.status === 401 ? '登录后才能读账号池。' : err.message || '账号池读取失败',
      })
    }
  }, [])

  const handlePlan = React.useCallback(
    (plan: StartExecutionPlan, fallbackHref: string | null) => {
      if (plan.blockedReason) {
        setPhase({ kind: 'blocked', plan, href: fallbackHref })
        return
      }
      if (plan.needsPlatforms) {
        void openPlatformPicker(plan)
        return
      }
      // 创建自动化是写操作：先把计划摊开给用户确认，确认后才 POST。
      if (plan.kind === 'automation') {
        setPhase({ kind: 'confirm', plan })
        return
      }
      void runPlan(plan)
    },
    [openPlatformPicker, runPlan],
  )

  const tryExecute = React.useCallback(
    (match: CapabilityIntentMatch) => {
      const text = value.trim()
      if (!text) return
      const plan = buildStartExecution({ text, capabilityId: match.capability.id })
      if (!plan) {
        const href = buildCapabilityLaunchHref(match, text)
        if (href) router.push(href)
        else handoffToChat(text)
        return
      }
      handlePlan(plan, buildCapabilityLaunchHref(match, text))
    },
    [handoffToChat, handlePlan, router, value],
  )

  const handleSubmit = React.useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const text = value.trim()
      if (!text) return
      setResolution(null)
      // “有时间计划 + 有任务动词”优先建自动化；否则再走普通能力意图。
      if (looksLikeStartAutomation(text)) {
        const automationPlan = buildStartExecution({
          text,
          capabilityId: 'tool.automation.create',
        })
        if (automationPlan) {
          handlePlan(automationPlan, null)
          return
        }
      }
      const next = resolveCapabilityIntent(text)
      if (next.kind === 'resolved' && next.best) {
        tryExecute(next.best)
        return
      }
      if (next.kind === 'ambiguous' && next.matches.length > 0) {
        setResolution(next)
        return
      }
      handoffToChat(text)
    },
    [handoffToChat, handlePlan, tryExecute, value],
  )

  const reset = React.useCallback(() => {
    setPhase({ kind: 'idle' })
    setResolution(null)
  }, [])

  const intentLabel = 'plan' in phase && phase.plan ? planIntentLabel(phase.plan) : null
  const pickerPlatforms = React.useMemo(() => {
    if (phase.kind !== 'platforms') return []
    const set = new Set<string>()
    for (const item of phase.accounts.items ?? []) {
      if (item.platform) set.add(item.platform)
    }
    return Array.from(set)
  }, [phase])

  return (
    <form className="mt-6" onSubmit={handleSubmit} aria-label="用一句话开始">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setResolution(null)
            if (phase.kind !== 'idle') setPhase({ kind: 'idle' })
          }}
          placeholder="说一句你要做的事，比如：每天早上9点自动整理AI新闻并发到公众号"
          aria-label="用一句话描述你要做的事"
          icon={Sparkles}
          autoComplete="off"
          enterKeyHint="send"
          className="h-10 text-body"
        />
        <Button
          type="submit"
          size="lg"
          className="shrink-0 gap-2"
          disabled={phase.kind === 'running'}
        >
          开始
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-caption text-muted-foreground">试试：</span>
        {EXAMPLES.map((example) => (
          <Button variant="outline"
            key={example}
            type="button"
            className="rounded-md border border-stroke-default px-3 py-1 text-caption text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={() => {
              setValue(example)
              setResolution(null)
              setPhase({ kind: 'idle' })
            }}
          >
            {example}
          </Button>
        ))}
      </div>

      {phase.kind !== 'idle' && intentLabel && (
        <p className="mt-3 text-caption text-muted-foreground">
          识别为：{intentLabel.title}
          {intentLabel.id ? ` · ${intentLabel.id}` : ''}
        </p>
      )}

      {phase.kind === 'running' && (
        <div className="mt-2">
          <StartExecutionRunning label={phase.label} />
        </div>
      )}

      {phase.kind === 'done' && (
        <div className="mt-2">
          <StartExecutionResult
            kind={phase.plan.kind}
            payload={phase.payload}
            brief={phase.plan.brief}
            scheduleLabel={phase.plan.automation?.scheduleLabel}
            controlAction={phase.plan.automationAction}
            controlTarget={phase.plan.automationTarget}
            onReset={reset}
          />
        </div>
      )}

      {phase.kind === 'error' && (
        <div className="mt-2 rounded-md border border-border bg-card p-3">
          <p className="text-caption text-muted-foreground">{phase.message}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {phase.plan && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (phase.plan?.needsPlatforms) void openPlatformPicker(phase.plan)
                  else if (phase.plan?.kind === 'automation')
                    setPhase({ kind: 'confirm', plan: phase.plan })
                  else if (phase.plan) void runPlan(phase.plan)
                }}
              >
                再试一次
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={() => handoffToChat(value)}>
              交给 AI
            </Button>
          </div>
        </div>
      )}

      {phase.kind === 'confirm' && phase.plan.automation && (
        <div className="mt-2 rounded-md border border-primary/30 bg-primary/5 p-3">
          <p className="text-caption font-medium text-foreground">确认创建这条自动化</p>
          <div className="mt-2 rounded-md border border-border bg-card p-3">
            <p className="text-body font-semibold">{phase.plan.automation.name}</p>
            <p className="mt-1 text-caption text-muted-foreground">
              {phase.plan.automation.scheduleLabel} · 时区 {phase.plan.automation.timezone}
            </p>
            {phase.plan.automation.rrule && (
              <p className="mt-1 break-all text-caption text-muted-foreground">
                重复规则：{phase.plan.automation.rrule}
              </p>
            )}
            {phase.plan.automation.scheduledAt && (
              <p className="mt-1 text-caption text-muted-foreground">
                执行时间：
                {new Date(phase.plan.automation.scheduledAt).toLocaleString('zh-CN', {
                  timeZone: 'Asia/Shanghai',
                })}
              </p>
            )}
            <p className="mt-2 line-clamp-3 text-caption leading-relaxed text-muted-foreground">
              {phase.plan.automation.prompt}
            </p>
          </div>
          <p className="mt-2 text-caption text-muted-foreground">
            创建只会登记计划，不会立刻发布任何内容；到点后由 AI 按任务说明执行。
          </p>
          {phase.plan.automation.scheduleType === 'recurring' && (
            <p className="mt-1 text-caption text-amber-600">
              这是循环任务，会按计划持续执行并消耗 AI 额度；可随时在自动化中心暂停。
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => void runPlan(phase.plan)}>
              确认创建
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={reset}>
              取消
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => handoffToChat(value)}>
              交给 AI 改计划
            </Button>
          </div>
        </div>
      )}

      {phase.kind === 'blocked' && (
        <div className="mt-2 rounded-md border border-border bg-card p-3">
          <p className="text-caption text-muted-foreground">{phase.plan.blockedReason}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {phase.href && (
              <Button size="sm" variant="outline" asChild>
                <a href={phase.href}>去处理这篇内容</a>
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={() => handoffToChat(value)}>
              交给 AI 补上下文
            </Button>
          </div>
        </div>
      )}

      {phase.kind === 'platforms' && (
        <div className="mt-2 rounded-md border border-border bg-card p-3">
          <p className="text-caption text-muted-foreground">
            这句话没说发到哪。选一个你已接入的平台，我只落草稿，不会自己发。
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {pickerPlatforms.map((platform) => {
              const active = pickerSelected.has(platform)
              return (
                <button
                  key={platform}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setPickerSelected((prev) => {
                      const next = new Set(prev)
                      if (next.has(platform)) next.delete(platform)
                      else next.add(platform)
                      return next
                    })
                  }
                  className={
                    active
                      ? 'rounded-md border border-stroke-selected bg-primary/10 px-3 py-1 text-caption font-medium text-primary'
                      : 'rounded-md border border-border px-3 py-1 text-caption text-muted-foreground hover:bg-muted/40'
                  }
                >
                  {startPlatformLabel(platform)}
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={pickerSelected.size === 0}
              onClick={() => {
                if (pickerSelected.size === 0) return
                void runPlan({
                  ...phase.plan,
                  platforms: Array.from(pickerSelected),
                  needsPlatforms: false,
                })
              }}
            >
              生成草稿
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={reset}>
              取消
            </Button>
          </div>
        </div>
      )}

      {resolution?.kind === 'ambiguous' && (
        <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3">
          <p className="text-caption text-muted-foreground">这句话可能对应多个能力，选一个：</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {resolution.matches.map((match) => (
              <Button
                key={match.capability.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => tryExecute(match)}
              >
                {match.capability.title}
              </Button>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => handoffToChat(value)}>
              都不是，交给 AI
            </Button>
          </div>
        </div>
      )}

      <p className="mt-3 text-caption text-muted-foreground">
        说得越具体越好；认不出来也不吞，原话会直接交给对话。
      </p>
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
