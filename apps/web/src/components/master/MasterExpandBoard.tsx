// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扩编面板（2026-12-17 立，一人公司路线第二部）。
 *
 * 经营账本回答「花了多少」；这一屏回答「怎么把班子铺起来」：
 * 几套按业务线写好的现成班组，逐套列出岗位与一句话职责；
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

import { masterAgentSlug } from '@ihui/shared'
import { toast } from '@/components/common/Toaster'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import {
  EXPAND_PROMPT,
  MASTER_EXPAND_KITS,
  kitExistingNames,
  kitMissingRoles,
  type ExpandKit,
} from './master-expand-kits'

/** 一套班组上一次补岗的结果：建成了哪些、哪些没建成及原因。 */
interface ExpandHireResult {
  created: string[]
  failed: Array<{ name: string; reason: string }>
}

/** 建完岗位后递给总管的派活话术：先试单，再问排班。 */
function firstOrderPrompt(created: readonly string[]): string {
  return `我刚扩编了这些新岗位：${created.join('、')}。请先给每个新岗位派第一单试跑（用异步派活），跑完汇报结果；再告诉我各自适合的长期职责，并问我要不要给它们排定时任务。`
}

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
      const failed: Array<{ name: string; reason: string }> = []
      for (const item of missing) {
        try {
          await masterApi('/api/agent-registry/definitions', {
            method: 'POST',
            body: JSON.stringify({
              scope: 'personal',
              name: masterAgentSlug(item.displayName),
              displayName: item.displayName,
              description: item.summary,
              role: item.role,
              systemPrompt: item.systemPrompt,
              tools: [],
              skills: [],
            }),
          })
          made.push(item.displayName)
        } catch (err) {
          failed.push({ name: item.displayName, reason: describeMasterError(err, '没建成') })
        }
      }
      setResults((prev) => ({ ...prev, [kit.id]: { created: made, failed } }))
      if (made.length > 0) {
        setCreatedAll((prev) => [...prev, ...made])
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

  const enabledKits = MASTER_EXPAND_KITS.length

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <UserPlus className="h-4 w-4 text-master-ink-muted" aria-hidden />
          扩编
          <span className="text-caption font-normal text-master-ink-subtle">
            {enabledKits} 套现成班组 · 缺岗一键补齐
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
                className="rounded-lg border border-master-soft-4 bg-master-surface px-3 py-2.5"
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
