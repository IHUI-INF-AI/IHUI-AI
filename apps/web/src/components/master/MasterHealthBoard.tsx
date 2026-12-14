// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 全员体检面板（2026-12-14 立，数据源 `use-master-health`）。
 *
 * 解决的问题：智能体一多，「谁不行了」只能逐个点开才看得出来。
 * 这一屏把每个智能体压成一行红灯 / 黄灯 / 灰灯 / 绿灯，并直接给人话结论。
 *
 * 三条硬规矩：
 * 1. 结论由后端给（verdict + reason），前端只展示，不再按列数据自己推一遍——
 *    两边各算一次，迟早两个口径打架。
 * 2. 「没派过活」（idle）单独一档灰灯，绝不并入绿色：拿 0 冒充「一切正常」
 *    正是本仓明令禁止的那条（没判不能写成判过）。
 * 3. 读不到就写读不到，不画 0。红黄绿都有明确数字才敢下结论。
 */

import * as React from 'react'
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  RefreshCw,
  Stethoscope,
  Timer,
  X,
} from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import {
  refreshMasterHealth,
  useMasterHealth,
  type HealthVerdict,
  type MasterHealthRow,
} from '@/hooks/use-master-health'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { MasterRunErrorNotice, cleanRunError } from './master-run-error'

/**
 * 四档的读法：色、词、图标三样都要对得上，不能只靠颜色区分（色弱用户读不到色差）。
 */
const VERDICT_META: Record<
  HealthVerdict,
  { label: string; text: string; soft: string; icon: typeof CircleCheck }
> = {
  critical: {
    label: '需处置',
    text: 'text-master-red',
    soft: 'bg-master-red-soft',
    icon: AlertTriangle,
  },
  watch: { label: '留意', text: 'text-master-gold', soft: 'bg-master-gold-soft', icon: Activity },
  idle: {
    label: '未参战',
    text: 'text-master-ink-subtle',
    soft: 'bg-master-soft',
    icon: CircleDashed,
  },
  healthy: {
    label: '正常',
    text: 'text-master-green',
    soft: 'bg-master-green-soft',
    icon: CircleCheck,
  },
}

function timeText(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** 平均耗时给人看的形态：不到 1 秒说毫秒，1 分钟内说秒，再往上说分。 */
function durationText(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return ''
  if (ms < 1000) return `${Math.round(ms)} 毫秒`
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} 秒`
  return `${Math.round(ms / 60_000)} 分钟`
}

/** 递给总管的诊断话术：点明是哪一只、已经是什么结论，要求它去查而不是再报一遍数。 */
function diagnosePrompt(row: MasterHealthRow, windowDays: number): string {
  const head = `「${row.displayName}」这个智能体最近 ${windowDays} 天跑了 ${row.total} 次，失败 ${row.failed} 次，当前结论是「${row.reason}」。`
  // 报错原文先清洗再递：不清洗的话模型读到的是 `…：True <一串内部编号>`，
  // 它会拿这串东西当线索去猜。展示与递话用同一条清洗口径。
  const cleaned = cleanRunError(row.lastErrorMessage)
  const tail = cleaned ? `它最近一次失败报的是：${cleaned.slice(0, 300)}。` : ''
  return `${head}${tail}请查清它为什么失败：用 run_summary 与它的运行记录核实数字，把失败原因归类，最后给最多两条能当场动手的改法。取不到数据就直说取不到，不要编。`
}

export function MasterHealthBoard({
  onClose,
  className,
}: {
  onClose: () => void
  className?: string
}) {
  const health = useMasterHealth()
  const [filter, setFilter] = React.useState<HealthVerdict | 'all'>('all')

  const rows = health.rows
  const visible = filter === 'all' ? rows : rows.filter((row) => row.verdict === filter)
  const loading = !health.settled

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success('已递给总管', { description: '右下面板里它已经开始查了' })
      onClose()
    },
    [onClose],
  )

  const tiles: Array<{ key: HealthVerdict; value: number | null }> = (
    ['critical', 'watch', 'idle', 'healthy'] as HealthVerdict[]
  ).map((key) => ({
    key,
    value: health.unavailable ? null : health.counts[key],
  }))

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <Stethoscope className="h-4 w-4 text-master-ink-muted" aria-hidden />
          全员体检
          {!health.unavailable ? (
            <span className="text-caption font-normal text-master-ink-subtle">
              近 {health.windowDays} 天 · {health.counts.agents} 个智能体
            </span>
          ) : null}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="2xs"
            onClick={refreshMasterHealth}
            aria-label="重新体检"
            className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} aria-hidden />
            刷新
          </Button>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label="关闭体检"
            className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </TapTarget>
        </div>
      </div>

      {/* 四档数字块本身就是筛选器：点一下只看这一档，再点一下回到全部。
          原先它下面还压着一行同样内容的「全部/需处置/留意/未参战/正常」，
          右栏本来就窄，两套筛选器并列纯属占地方，也让人不知道该点哪一排。 */}
      <div className="grid shrink-0 grid-cols-4 gap-1.5 px-3 pb-2">
        {tiles.map((tile) => {
          const meta = VERDICT_META[tile.key]
          const active = filter === tile.key
          const Icon = meta.icon
          return (
            <TapTarget
              key={tile.key}
              type="button"
              onClick={() => setFilter(active ? 'all' : tile.key)}
              aria-pressed={active}
              aria-label={
                active
                  ? `${meta.label} ${tile.value ?? '未取到'} 个，再点一次看全部`
                  : `只看${meta.label}的智能体，共 ${tile.value ?? '未取到'} 个`
              }
              className={cn(
                'flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left transition hover:opacity-90',
                meta.soft,
                active && 'ring-1 ring-inset ring-master-line',
              )}
            >
              <span className={cn('inline-flex items-center gap-1 text-size-caption', meta.text)}>
                <Icon className="h-3 w-3" aria-hidden />
                {meta.label}
              </span>
              <span className={cn('text-base font-semibold tabular-nums', meta.text)}>
                {tile.value === null ? (loading ? '…' : '—') : tile.value}
              </span>
            </TapTarget>
          )
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1 px-3 pb-1.5">
        <span className="text-size-badge leading-4 text-master-ink-faint">
          {filter === 'all'
            ? '全员都在这里，点任意一档可只看那一档'
            : `只看「${VERDICT_META[filter].label}」· 共 ${visible.length} 只`}
        </span>
        {filter === 'all' ? null : (
          <Button
            variant="ghost"
            size="2xs"
            onClick={() => setFilter('all')}
            className="px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink"
          >
            看全部
          </Button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {loading ? (
          <p className="mt-4 text-size-label text-master-ink-subtle">正在给全员体检…</p>
        ) : health.unavailable ? (
          <div className="mt-4 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">
              体检数据暂时读不到，这不是「一切正常」，只是没读到。
            </p>
            <Button
              variant="ghost"
              size="xs"
              onClick={refreshMasterHealth}
              className="mt-1 gap-1 px-2 py-1 text-size-caption text-master-ink-subtle hover:bg-master-surface hover:text-master-ink"
            >
              <RefreshCw className="h-3 w-3" aria-hidden />
              再试一次
            </Button>
          </div>
        ) : visible.length === 0 ? (
          <p className="mt-4 text-size-label leading-5 text-master-ink-subtle">
            {rows.length === 0
              ? '还没有智能体。先在左边建一个，或者让总管替你建。'
              : '这一档暂时没有智能体。'}
          </p>
        ) : (
          <>
            {visible.some((row) => row.verdict === 'idle') ? (
              <p className="mb-1 px-2 text-size-badge leading-4 text-master-ink-faint">
                灰灯＝这个窗口里一次都没派过活，不代表它坏了，也不代表它好。
              </p>
            ) : null}
            <ul className="space-y-0.5">
            {visible.map((row) => {
              const meta = VERDICT_META[row.verdict]
              const Icon = meta.icon
              const lastError = row.lastErrorMessage?.trim()
              const avg = durationText(row.avgDurationMs)
              return (
                <li key={row.definitionId}>
                  <TapTarget
                    type="button"
                    onClick={() => askMaster(diagnosePrompt(row, health.windowDays))}
                    aria-label={`让总管诊断「${row.displayName}」：${meta.label}，${row.reason}`}
                    className="group w-full rounded-lg px-2 py-1 text-left transition hover:bg-master-soft"
                  >
                    <div className="flex items-center gap-1.5">
                      <Icon className={cn('h-3.5 w-3.5 shrink-0', meta.text)} aria-hidden />
                      {/* 名字之后紧跟档位词：不加 flex-1，否则档位被推到最右边、
                          中间留一大片空白，眼睛要横跨整行才把名字和结论对上。 */}
                      <span className="min-w-0 truncate text-size-label font-medium text-master-ink">
                        {row.displayName}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded px-1 text-size-badge leading-4',
                          meta.soft,
                          meta.text,
                        )}
                      >
                        {meta.label}
                      </span>
                      {row.inFlight > 0 ? (
                        <span className="shrink-0 rounded-md bg-master-green-soft px-1 text-[10px] font-semibold leading-4 tabular-nums text-master-green">
                          {row.inFlight} 在跑
                        </span>
                      ) : null}
                      <span className="ml-auto flex shrink-0 items-center gap-2 text-size-badge text-master-ink-faint">
                        {avg ? (
                          <span className="inline-flex items-center gap-0.5 tabular-nums">
                            <Timer className="h-2.5 w-2.5" aria-hidden />
                            {avg}
                          </span>
                        ) : null}
                        {row.lastRunAt ? (
                          <span className="tabular-nums">{timeText(row.lastRunAt)}</span>
                        ) : null}
                      </span>
                      <ChevronRight
                        className="h-3 w-3 shrink-0 text-master-ink-faint opacity-0 transition group-hover:opacity-100"
                        aria-hidden
                      />
                    </div>
                    {/* 「未参战」不写第二行：11 只智能体各挂一句同样的话是纯噪声，
                        这一档的含义统一在列表上方讲一次。 */}
                    {row.verdict !== 'idle' ? (
                      <div className="mt-0.5 pl-5 text-size-badge text-master-ink-subtle">
                        <span className="line-clamp-1">{row.reason}</span>
                      </div>
                    ) : null}
                  </TapTarget>
                  {/* 失败原文放在点击区**外面**：一是红条是整段话，塞进按钮里属于
                      非法嵌套（p 不能是 button 的子元素）；二是想读报错的人不该
                      点一下就跳去总管——那是把「看」当成「派」。 */}
                  <MasterRunErrorNotice
                    message={row.verdict === 'critical' ? lastError : null}
                    lines={2}
                    className="mx-2 mt-1"
                  />
                </li>
              )
            })}
            </ul>
          </>
        )}
      </div>

      {/* 底部动作条用一层浅底跟列表分开，不画单边分割线（本仓禁纯分隔线）。 */}
      <div className="shrink-0 bg-master-soft px-2 py-2">
        <Button
          variant="ghost"
          size="xs"
          onClick={() =>
            askMaster(
              '给全部智能体做一次体检复盘：用 run_summary 的真实数字说清这几天的成功率，把需处置的几个逐个讲清错在哪、原因归成哪几类，最后给最多三条能当场执行的建议。取不到就直说取不到，不要编。',
            )
          }
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        >
          <span className="inline-flex items-center gap-1.5">
            <Stethoscope className="h-3 w-3" aria-hidden />
            让总管把体检结果讲一遍
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
