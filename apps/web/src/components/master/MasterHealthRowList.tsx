// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { ChevronRight, Timer } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatMonthDayTime } from '@/lib/format'
import type { MasterHealthRow } from '@/hooks/use-master-health'
import { MasterRunErrorNotice } from './master-run-error'
import {
  VERDICT_META,
  diagnosePrompt,
  durationText,
  type MasterHealthTranslator,
} from './master-health-board-model'

const timeText = formatMonthDayTime

/** 全员体检的逐行清单（2026-12-19 拆分自 MasterHealthBoard）。 */
export function MasterHealthRowList({
  rows,
  windowDays,
  askMaster,
}: {
  rows: MasterHealthRow[]
  windowDays: number
  askMaster: (text: string) => void
}) {
  const t = useTranslations('masterHealth')
  const tr = t as unknown as MasterHealthTranslator
  return (
    <>
      {rows.some((row) => row.verdict === 'idle') ? (
        <p className="mb-1 px-2 text-size-badge leading-4 text-master-ink-faint">{t('idleHint')}</p>
      ) : null}
      <ul className="space-y-0.5">
        {rows.map((row) => {
          const meta = VERDICT_META[row.verdict]
          const Icon = meta.icon
          const lastError = row.lastErrorMessage?.trim()
          const avg = durationText(row.avgDurationMs, tr)
          const label = t(meta.labelKey)
          return (
            <li key={row.definitionId}>
              <TapTarget
                type="button"
                onClick={() => askMaster(diagnosePrompt(row, windowDays, tr))}
                aria-label={t('diagnoseAria', {
                  name: row.displayName,
                  verdict: label,
                  reason: row.reason,
                })}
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
                    {label}
                  </span>
                  {row.inFlight > 0 ? (
                    <span className="shrink-0 rounded-md bg-master-green-soft px-1 text-size-badge font-semibold leading-4 tabular-nums text-master-green">
                      {t('inFlight', { count: row.inFlight })}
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
  )
}
