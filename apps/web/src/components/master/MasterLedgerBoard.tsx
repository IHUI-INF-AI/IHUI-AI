// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 经营账本面板（2026-12-17 立，一人公司路线）。
 *
 * 体检回答「谁不行了」，这本账回答「谁在产出、花了多少、钱花得值不值」：
 * 顶上一排是 7 天总账（派活 / 成功率 / 消耗积分 / Token 用量），中间按活种看分布，
 * 下面逐个员工列产出与成本。数据源 `use-master-ledger`（summary + unified + schedule 三路真实接口）。
 *
 * 三条硬规矩与体检同源：
 * 1. 统计口径全在后端（summarizeRuns / group by），前端只展示，不二次计算；
 * 2. 读不到就写读不到，绝不把「读不到」画成 0 消耗；
 * 3. 没派过活的员工不写「成功率 0%」，写「还没派过活」—— 0 不是结论。
 */

import * as React from 'react'
import {
  BookOpen,
  ChevronRight,
  CircleCheck,
  Coins,
  Gauge,
  RefreshCw,
  Sparkles,
  Timer,
  UserPlus,
  X,
} from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { useMasterLedger, type LedgerEmployee } from '@/hooks/use-master-ledger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { modeLabel } from './my-tasks-labels'
import { EXPAND_PROMPT } from './master-expand-kits'
import { formatMonthDayTime } from '@/lib/format'

const timeText = formatMonthDayTime

/** 递话给总管：要它用账本真数字算账，再给能当场动手的增收动作，不许编。 */
const LEDGER_PROMPT =
  '把经营账本读一遍：用 run_summary 和每只智能体的战绩数字，说清近 7 天派了多少活、成功率多少、花了多少积分和 Token，谁产出最高、谁在拖后腿；再给最多三条能当场执行的下一步（该加谁、该停谁、该把什么排成定时任务）。取不到就直说取不到，不要编。'

/** 积分：整数直接千分位；不足 100 的保留至多两位小数，不摆 4 位尾巴。 */
function costText(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100) return Math.round(value).toLocaleString('zh-CN')
  const rounded = Math.round(value * 100) / 100
  return rounded.toLocaleString('zh-CN')
}

/** Token 体积：过万按「万」、过亿按「亿」，不上屏一长串原始数字。 */
function tokenText(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1)} 亿`
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)} 万`
  return Math.round(value).toLocaleString('zh-CN')
}

function percentText(rate: number): string {
  return `${Math.round(rate * 100)}%`
}

/** 员工一行的人话摘要：没派过活的不写成功率，派过的三个数一起给。 */
function employeeText(emp: LedgerEmployee): string {
  if (emp.runs7d <= 0) {
    return emp.runsTotal > 0 ? `近 7 天没派过活（累计 ${emp.runsTotal} 次）` : '还没派过活'
  }
  return `派 ${emp.runs7d} 次 · 成功率 ${percentText(emp.successRate)} · 消耗 ${costText(emp.costPoints7d)} 积分`
}

/** 员工账本最多列 20 行，再多滚屏也没人看，其余用一行尾注交代。 */
const EMPLOYEE_LIMIT = 20

export function MasterLedgerBoard({
  onClose,
  onOpenExpand,
  onOpenMonetize,
  className,
}: {
  onClose: () => void
  /** 打开扩编面板（现成班组套件一键补岗）；不传就不出这颗按钮。 */
  onOpenExpand?: () => void
  /** 打开变现路径面板（盘点产出 → 出变现方案 → 去落地）；不传就不出这颗按钮。 */
  onOpenMonetize?: () => void
  className?: string
}) {
  const ledger = useMasterLedger()
  const loading = !ledger.settled
  const summary = ledger.summary

  const activeRows = ledger.employees.filter((emp) => emp.runs7d > 0)
  const activeEmployees = activeRows.slice(0, EMPLOYEE_LIMIT)
  const idleCount = ledger.employees.length - activeRows.length
  const hiddenActive = activeRows.length - activeEmployees.length

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success('已递给总管', { description: '右下面板里它已经翻开账本了' })
      onClose()
    },
    [onClose],
  )

  const showNumbers = ledger.settled && !ledger.unavailable && summary !== null
  const tiles = [
    {
      key: 'runs',
      label: '派活',
      icon: Timer,
      tone: 'text-master-ink',
      bg: 'bg-master-soft',
      value: showNumbers ? summary.total.toLocaleString('zh-CN') : '—',
    },
    {
      key: 'success',
      label: '成功率',
      icon: CircleCheck,
      tone: 'text-master-green',
      bg: 'bg-master-green-soft',
      value: showNumbers ? percentText(summary.successRate) : '—',
    },
    {
      key: 'cost',
      label: '消耗积分',
      icon: Coins,
      tone: 'text-master-gold',
      bg: 'bg-master-gold-soft',
      value: showNumbers ? costText(summary.totalCostPoints) : '—',
    },
    {
      key: 'tokens',
      label: 'Token 用量',
      icon: Gauge,
      tone: 'text-master-ink-subtle',
      bg: 'bg-master-soft',
      value: showNumbers ? tokenText(summary.totalTokens) : '—',
    },
  ]

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <BookOpen className="h-4 w-4 text-master-ink-muted" aria-hidden />
          经营账本
          {showNumbers ? (
            <span className="text-caption font-normal text-master-ink-subtle">
              近 {summary.windowDays} 天{ledger.roster ? ` · 花名册 ${ledger.roster.total} 条` : ''}
              {ledger.schedule ? ` · 排班 ${ledger.schedule.total} 条` : ''}
            </span>
          ) : null}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="2xs"
            onClick={ledger.refresh}
            aria-label="重新翻经营账本"
            className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} aria-hidden />
            刷新
          </Button>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label="关闭经营账本"
            className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </TapTarget>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-4 gap-1.5 px-3 pb-2">
        {tiles.map((tile) => {
          const Icon = tile.icon
          return (
            <div
              key={tile.key}
              className={cn('flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5', tile.bg)}
            >
              <span className={cn('inline-flex items-center gap-1 text-size-caption', tile.tone)}>
                <Icon className="h-3 w-3" aria-hidden />
                {tile.label}
              </span>
              <span className={cn('text-base font-semibold tabular-nums', tile.tone)}>
                {tile.value}
              </span>
            </div>
          )
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1 px-3 pb-1.5">
        <span className="text-size-badge leading-4 text-master-ink-faint">
          数字来自运行账本与员工战绩（近 7 天），不估算；Token 是模型读写文字的计量单位。
          {showNumbers && ledger.schedule?.nextRunAt
            ? ` 下次排班 ${timeText(ledger.schedule.nextRunAt)}。`
            : ''}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {loading ? (
          <p className="mt-4 text-size-label text-master-ink-subtle">正在翻经营账本…</p>
        ) : ledger.unavailable ? (
          <div className="mt-4 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">
              账本数据暂时读不到，这不是「没有花费」，只是没读到。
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
        ) : !summary || summary.total === 0 ? (
          <p className="mt-4 text-size-label leading-5 text-master-ink-subtle">
            这 {summary?.windowDays ?? 7}{' '}
            天还没有派活记录。从左边挑一个智能体派一单，或者让总管来安排。
          </p>
        ) : (
          <>
            {summary.byMode.length > 0 ? (
              <section className="mb-3">
                <h3 className="px-2 pb-1 text-size-caption font-medium text-master-ink-muted">
                  按活种看
                </h3>
                <ul className="space-y-0.5">
                  {summary.byMode.map((bucket) => (
                    <li key={bucket.mode} className="flex items-center gap-2 rounded-lg px-2 py-1">
                      <span className="min-w-0 truncate text-size-label text-master-ink">
                        {modeLabel(bucket.mode)}
                      </span>
                      <span className="ml-auto shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                        {bucket.total} 次 · 成功率 {percentText(bucket.successRate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <h3 className="px-2 pb-1 text-size-caption font-medium text-master-ink-muted">
                员工产出与成本
                <span className="ml-1 font-normal text-master-ink-faint">按消耗从高到低</span>
              </h3>
              {ledger.employees.length === 0 ? (
                <p className="px-2 text-size-label leading-5 text-master-ink-subtle">
                  花名册还没读到员工战绩，这一块先空着。
                </p>
              ) : activeEmployees.length === 0 ? (
                <p className="px-2 text-size-label leading-5 text-master-ink-subtle">
                  花名册上的员工近 7 天都还没派过活。
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {activeEmployees.map((emp) => (
                    <li key={emp.id} className="rounded-lg px-2 py-1">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 truncate text-size-label font-medium text-master-ink">
                          {emp.title}
                        </span>
                        <span className="ml-auto shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                          {employeeText(emp)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {hiddenActive > 0 ? (
                <p className="mt-1 px-2 text-size-badge leading-4 text-master-ink-faint">
                  另有 {hiddenActive} 人有派单，按消耗排在后面没列出来。
                </p>
              ) : null}
              {idleCount > 0 ? (
                <p className="mt-1 px-2 text-size-badge leading-4 text-master-ink-faint">
                  另有 {idleCount} 人在花名册里但近 7 天没派过活 —— 不代表它们坏了，也不代表它们好。
                </p>
              ) : null}
            </section>
          </>
        )}
      </div>

      <div className="shrink-0 bg-master-soft px-2 py-2">
        {onOpenExpand ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={onOpenExpand}
            className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            aria-label="打开扩编套件：按现成班组一键补齐缺的岗位"
          >
            <span className="inline-flex items-center gap-1.5">
              <UserPlus className="h-3 w-3" aria-hidden />
              一键补岗：现成班组套件（缺什么补什么）
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        {onOpenMonetize ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={onOpenMonetize}
            className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            aria-label="打开变现路径：把手里的产出变成钱"
          >
            <span className="inline-flex items-center gap-1.5">
              <Coins className="h-3 w-3" aria-hidden />
              变现路径：把手里的产出变成钱（盘点 → 方案 → 落地）
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => askMaster(EXPAND_PROMPT)}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          aria-label="让总管按目标扩编数字员工"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" aria-hidden />
            让总管按目标给我配一套班子（扩编）
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => askMaster(LEDGER_PROMPT)}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        >
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3 w-3" aria-hidden />
            让总管把账本读一遍并给下一步
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
