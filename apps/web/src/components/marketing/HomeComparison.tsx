// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Check, X } from 'lucide-react'
import { overviewValue, useHomeOverview } from '@/hooks/use-home-overview'
import { DOWNLOADS } from '@/lib/downloads'

/**
 * 第 5 页:智汇 AI vs Claude Code vs Cursor vs ChatGPT 8 行竞品对比表
 *
 * 2026-12-21 统一版式：去掉入场观察器与超大叠字，静态表格跳屏即见；
 * 我方列改用黑底反白表头 + 中性灰底，延续全站黑白极简的语义令牌体系。
 */

const COMPARISON_ROWS = [1, 2, 3, 4, 5, 6, 7, 8] as const

const COMPARISON_ROW_KEY: Record<
  number,
  { Us: string; Feature: string; Claude: string; Cursor: string; Chatgpt: string }
> = {
  1: {
    Us: 'row1Us',
    Feature: 'row1Feature',
    Claude: 'row1Claude',
    Cursor: 'row1Cursor',
    Chatgpt: 'row1Chatgpt',
  },
  2: {
    Us: 'row2Us',
    Feature: 'row2Feature',
    Claude: 'row2Claude',
    Cursor: 'row2Cursor',
    Chatgpt: 'row2Chatgpt',
  },
  3: {
    Us: 'row3Us',
    Feature: 'row3Feature',
    Claude: 'row3Claude',
    Cursor: 'row3Cursor',
    Chatgpt: 'row3Chatgpt',
  },
  4: {
    Us: 'row4Us',
    Feature: 'row4Feature',
    Claude: 'row4Claude',
    Cursor: 'row4Cursor',
    Chatgpt: 'row4Chatgpt',
  },
  5: {
    Us: 'row5Us',
    Feature: 'row5Feature',
    Claude: 'row5Claude',
    Cursor: 'row5Cursor',
    Chatgpt: 'row5Chatgpt',
  },
  6: {
    Us: 'row6Us',
    Feature: 'row6Feature',
    Claude: 'row6Claude',
    Cursor: 'row6Cursor',
    Chatgpt: 'row6Chatgpt',
  },
  7: {
    Us: 'row7Us',
    Feature: 'row7Feature',
    Claude: 'row7Claude',
    Cursor: 'row7Cursor',
    Chatgpt: 'row7Chatgpt',
  },
  8: {
    Us: 'row8Us',
    Feature: 'row8Feature',
    Claude: 'row8Claude',
    Cursor: 'row8Cursor',
    Chatgpt: 'row8Chatgpt',
  },
}

export function HomeComparison() {
  const t = useTranslations('marketing.comparison')
  const overview = useHomeOverview()
  const liveValues = {
    platforms: DOWNLOADS.length,
    models: overviewValue(overview?.models),
    apis: overviewValue(overview?.apis),
    agents: overviewValue(overview?.agents),
  }

  return (
    <section aria-label={t('title')} className="relative mx-auto w-full max-w-6xl space-y-4">
      <div className="text-center">
        <p className="font-edix text-size-badge font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {t('titleEn')}
        </p>
        <h2 className="page-title mt-1 justify-center min-[640px]:text-3xl">{t('title')}</h2>
        <p className="mx-auto mt-2 max-w-3xl text-label leading-relaxed text-muted-foreground min-[768px]:text-body">
          {t('subtitle', liveValues)}
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-size-caption min-[640px]:text-label">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-3 py-3 font-semibold min-[640px]:px-4">
                  <span className="font-edix text-size-badge uppercase tracking-[0.15em] text-muted-foreground">
                    {t('colFeature')}
                  </span>
                </th>
                <th className="bg-foreground px-3 py-3 font-semibold min-[640px]:px-4">
                  <span className="font-edix text-size-badge uppercase tracking-[0.15em] text-background">
                    {t('colUs')}
                  </span>
                </th>
                <th className="px-3 py-3 font-semibold min-[640px]:px-4">
                  <span className="font-edix text-size-badge uppercase tracking-[0.15em] text-muted-foreground">
                    {t('colClaude')}
                  </span>
                </th>
                <th className="px-3 py-3 font-semibold min-[640px]:px-4">
                  <span className="font-edix text-size-badge uppercase tracking-[0.15em] text-muted-foreground">
                    {t('colCursor')}
                  </span>
                </th>
                <th className="px-3 py-3 font-semibold min-[640px]:px-4">
                  <span className="font-edix text-size-badge uppercase tracking-[0.15em] text-muted-foreground">
                    {t('colChatgpt')}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((n) => {
                const rowKey = COMPARISON_ROW_KEY[n]
                const us = t(rowKey?.Us ?? 'rowUnknown', liveValues)
                const feature = t(rowKey?.Feature ?? 'rowUnknown')
                const claude = t(rowKey?.Claude ?? 'rowUnknown')
                const cursor = t(rowKey?.Cursor ?? 'rowUnknown')
                const chatgpt = t(rowKey?.Chatgpt ?? 'rowUnknown')
                return (
                  <tr
                    key={n}
                    className="border-t border-line-divider transition-colors hover:bg-muted/30"
                  >
                    <td className="px-3 py-3 font-medium min-[640px]:px-4">
                      <span className="font-edix mr-1.5 text-size-badge text-muted-foreground/50">
                        {String(n).padStart(2, '0')}
                      </span>
                      {feature}
                    </td>
                    <td className="bg-muted/30 px-3 py-3 font-medium text-foreground min-[640px]:px-4">
                      <div className="flex items-center gap-1.5">
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-foreground"
                          aria-hidden="true"
                        />
                        <span>{us}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground min-[640px]:px-4">
                      <div className="flex items-center gap-1.5">
                        {claude === '无' ? (
                          <X
                            className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{claude}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground min-[640px]:px-4">
                      <div className="flex items-center gap-1.5">
                        {cursor === '无' ? (
                          <X
                            className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{cursor}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground min-[640px]:px-4">
                      <div className="flex items-center gap-1.5">
                        {chatgpt === '无' ? (
                          <X
                            className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{chatgpt}</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
