// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  CHART_BLUE,
  CHART_ORANGE,
  CHART_GREEN,
  CHART_PINK,
  CHART_PURPLE,
} from '@ihui/design-tokens'
import { TapTarget, CloseButton } from '@ihui/ui-react'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { parseNumeric } from './text-utils'
import { PriceChart } from './PriceChart'
import { CapabilityMatrix } from './CapabilityRadar'

interface Props {
  entries: LeaderboardEntry[]
  open: boolean
  onClose: () => void
}

const RADAR_COLORS = [CHART_BLUE, CHART_ORANGE, CHART_GREEN, CHART_PURPLE, CHART_PINK]

/** 层栈 id(见 @/lib/overlay-stack):本弹窗的 Esc 只在栈顶时被消费 */
const MODEL_COMPARE_OVERLAY_ID = 'ai-news-model-compare-dialog'

/** side-by-side 模型对比弹窗 + 价格柱状图 + 能力雷达叠加 */
export function ModelCompareDialog({ entries, open, onClose }: Props) {
  const t = useTranslations('aiNews')

  React.useEffect(() => {
    if (!open) return
    // 层栈:本弹窗打开即入栈为栈顶;Esc 只由栈顶消费(多层同时打开时不再一起关)
    pushOverlay(MODEL_COMPARE_OVERLAY_ID)
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isTopOverlay(MODEL_COMPARE_OVERLAY_ID)) return
        onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => {
      popOverlay(MODEL_COMPARE_OVERLAY_ID)
      window.removeEventListener('keydown', handler)
    }
  }, [open, onClose])

  if (!open) return null

  const inputs = entries
    .map((e) => ({ id: e.id, val: parseNumeric(e.inputPrice) }))
    .filter((x) => x.val !== null && x.val > 0)
  const outputs = entries
    .map((e) => ({ id: e.id, val: parseNumeric(e.outputPrice) }))
    .filter((x) => x.val !== null && x.val > 0)
  const minInputId =
    inputs.length > 0 ? inputs.reduce((m, x) => (x.val! < m.val! ? x : m)).id : null
  const minOutputId =
    outputs.length > 0 ? outputs.reduce((m, x) => (x.val! < m.val! ? x : m)).id : null

  const rows: Array<{
    label: string
    render: (e: LeaderboardEntry) => string
    hl?: (e: LeaderboardEntry) => boolean
  }> = [
    { label: t('detailDialog.rank'), render: (e) => (e.arenaRank ? `#${e.arenaRank}` : '-') },
    {
      label: t('detailDialog.arenaScore'),
      render: (e) => (e.arenaScore ? `${e.arenaScore}${e.scoreCi ? ` ±${e.scoreCi}` : ''}` : '-'),
    },
    {
      label: t('detailDialog.winRate'),
      render: (e) => (e.winRate !== null ? `${e.winRate.toFixed(1)}%` : '-'),
    },
    {
      label: t('detailDialog.voteCount'),
      render: (e) => (e.voteCount ? e.voteCount.toLocaleString() : '-'),
    },
    { label: t('detailDialog.contextWindow'), render: (e) => e.contextWindow ?? '-' },
    { label: t('detailDialog.maxOutput'), render: (e) => e.maxOutput ?? '-' },
    {
      label: t('detailDialog.inputPrice'),
      render: (e) => e.inputPrice ?? '-',
      hl: (e) => e.id === minInputId,
    },
    {
      label: t('detailDialog.outputPrice'),
      render: (e) => e.outputPrice ?? '-',
      hl: (e) => e.id === minOutputId,
    },
    { label: t('detailDialog.releaseDate'), render: (e) => e.releaseDate ?? '-' },
    { label: t('detailDialog.license'), render: (e) => e.license ?? '-' },
  ]

  const hasCaps = entries.some((e) => e.capabilities)
  const capsModels = entries.filter((e) => e.capabilities)

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮(X)提供等价交互
    <TapTarget asChild><div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-3"
      onClick={onClose}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态内容区阻止冒泡,键盘用户通过关闭按钮(X)提供等价交互 */}
      <TapTarget asChild><div
        className="max-h-full w-full max-w-4xl overflow-y-auto ui-card rounded-lg border border-line-container bg-card shadow-elevation-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-center gap-2 bg-muted-soft px-5 py-3">
          <h3 className="section-title-sm">{t('compare.label')}</h3>
          <span className="text-size-badge text-muted-foreground">
            {t('compare.selected', { count: entries.length })}
          </span>
          <CloseButton aria-label={t('close')} onClick={onClose} className="ml-auto" />
        </div>

        {/* side-by-side 对比表 */}
        <div className="overflow-x-auto px-5 py-4">
          <table className="w-full text-label">
            <thead>
              <tr>
                <th className="w-28 px-2 py-2 text-left text-size-badge font-medium uppercase text-muted-foreground">
                  {t('compare.colModel')}
                </th>
                {entries.map((e) => (
                  <th key={e.id} className="min-w-[120px] px-2 py-2 text-left">
                    <div className="text-label font-semibold leading-tight">{e.modelName}</div>
                    <div className="text-size-badge text-muted-foreground">{e.vendor}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className={ri % 2 === 0 ? 'bg-muted-soft' : ''}>
                  <td className="px-2 py-2 text-muted-foreground">{row.label}</td>
                  {entries.map((e) => (
                    <td
                      key={e.id}
                      className={`px-2 py-2 tabular-nums ${row.hl?.(e) ? 'font-bold text-emerald-600' : ''}`}
                    >
                      {row.render(e)}
                      {row.hl?.(e) ? (
                        <span className="ml-1 text-size-badge text-emerald-500">
                          {t('compare.cheapest')}
                        </span>
                      ) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 价格柱状图 */}
        <div className="px-5 py-3">
          <h4 className="mb-1 text-label font-semibold text-muted-foreground">
            {t('compare.priceChartTitle')}
          </h4>
          <p className="mb-2 text-size-badge text-muted-foreground">
            {t('compare.priceChartHint')}
          </p>
          <PriceChart entries={entries} />
        </div>

        {/* 能力雷达叠加 */}
        {hasCaps ? (
          <div className="px-5 py-3">
            <h4 className="mb-2 text-label font-semibold text-muted-foreground">
              {t('compare.capabilityOverlay')}
            </h4>
            <div className="flex flex-wrap items-start gap-4">
              <CapabilityMatrix
                size={420}
                series={capsModels.map((e, i) => ({
                  id: e.id,
                  label: e.modelName,
                  color: RADAR_COLORS[i % RADAR_COLORS.length],
                  capabilities: e.capabilities!,
                }))}
              />
              <div className="flex flex-col gap-1">
                {capsModels.map((e, i) => (
                  <div key={e.id} className="flex items-center gap-1.5 text-label">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-md"
                      style={{ backgroundColor: RADAR_COLORS[i % RADAR_COLORS.length] }}
                    />
                    <span className="min-w-0 max-w-[140px] truncate">{e.modelName}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div></TapTarget>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
