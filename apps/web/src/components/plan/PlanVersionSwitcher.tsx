// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowLeftRight, History, RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, NativeSelect } from '@ihui/ui-react'
import type { PlanVersionSnapshot } from '@/lib/plan-version-history'

interface PlanVersionSwitcherProps {
  versions: PlanVersionSnapshot[]
  /** null = 正在看最新(实时 plan),数字 = 正在看历史某轮(只读) */
  selectedVersion: number | null
  onSelect: (version: number | null) => void
  /** 跨版本 diff 入口 */
  onOpenDiff: () => void
}

/**
 * Plan 历史版本切换器(D93):按"轮"切换 + 跨版本 diff 入口 + 空态。
 * 文案走 planVersion 命名空间，五语言包统一维护。
 */
export function PlanVersionSwitcher({
  versions,
  selectedVersion,
  onSelect,
  onOpenDiff,
}: PlanVersionSwitcherProps) {
  const t = useTranslations('planVersion')
  const viewingHistory = selectedVersion !== null

  return (
    <div className="space-y-2 rounded-lg border border-stroke-default bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <History className="h-4 w-4 text-muted-foreground" />
          <span className="text-body font-medium">{t('title')}</span>
          {versions.length > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-muted px-1 text-size-badge font-semibold leading-none tabular-nums text-muted-foreground">
              {versions.length}
            </span>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={onOpenDiff}
          disabled={versions.length === 0}
          aria-label={t('openDiffAria')}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          <span>{t('compare')}</span>
        </Button>
      </div>

      {versions.length === 0 ? (
        <div className="rounded-md border border-stroke-default border-dashed py-6 text-center">
          <p className="text-body text-muted-foreground">{t('emptyTitle')}</p>
          <p className="mt-1 text-label text-muted-foreground">{t('emptyHint')}</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            value={selectedVersion === null ? 'latest' : String(selectedVersion)}
            onChange={(e) => {
              const v = e.target.value
              onSelect(v === 'latest' ? null : Number(v))
            }}
            className="h-7 cursor-pointer rounded-md border border-stroke-field bg-background px-2.5 text-label font-medium outline-none"
            aria-label={t('selectVersionAria')}
          >
            <option value="latest">{t('latest')}</option>
            {versions.map((v) => (
              <option key={v.version} value={String(v.version)}>
                {v.label}
              </option>
            ))}
          </NativeSelect>
          {viewingHistory && (
            <>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-label text-amber-700">
                {t('viewingRound', { round: selectedVersion ?? '' })}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onSelect(null)}
                aria-label={t('backToLatest')}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('backToLatest')}</span>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default PlanVersionSwitcher
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
