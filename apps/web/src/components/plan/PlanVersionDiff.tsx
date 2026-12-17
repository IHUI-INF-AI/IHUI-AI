// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, NativeSelect } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { PlanVersionSnapshot } from '@/lib/plan-version-history'
import { diffPlanVersions } from '@/lib/plan-version-history'
import type { PlanStepChangeKind } from '@/lib/plan-version-history'

interface PlanVersionDiffProps {
  versions: PlanVersionSnapshot[]
  /** 实时 plan 的即时快照(对比目标"最新"用,不落盘) */
  liveSnapshot: PlanVersionSnapshot | null
  initialFrom: number | null
  initialTo: number | null
  onClose: () => void
}

const KIND_CLS: Record<PlanStepChangeKind, string> = {
  added: 'bg-emerald-50 text-emerald-700 border-stroke-success',
  removed: 'bg-rose-50 text-rose-700 border-stroke-danger',
  modified: 'bg-amber-50 text-amber-700 border-stroke-warning',
  unchanged: 'bg-slate-50 text-slate-500 border-stroke-strong',
}

/**
 * Plan 跨版本 diff 面板(D93):from/to 双选 + 差异明细。
 * 文案走 planVersion 命名空间，五语言包统一维护。
 */
export function PlanVersionDiff({
  versions,
  liveSnapshot,
  initialFrom,
  initialTo,
  onClose,
}: PlanVersionDiffProps) {
  const t = useTranslations('planVersion')
  const [fromVersion, setFromVersion] = React.useState<number | null>(initialFrom)
  const [toVersion, setToVersion] = React.useState<number | null>(initialTo)
  const labelOf = (
    version: number | null,
  ): string => {
    if (version === null) return liveSnapshot?.label ?? t('latest')
    const found = versions.find((v) => v.version === version)
    return found?.label ?? t('roundLabel', { round: version })
  }
  const kindLabel: Record<PlanStepChangeKind, string> = {
    added: t('kindAdded'),
    removed: t('kindRemoved'),
    modified: t('kindModified'),
    unchanged: t('kindUnchanged'),
  }

  const fromSnap =
    fromVersion === null ? liveSnapshot : (versions.find((v) => v.version === fromVersion) ?? null)
  const toSnap =
    toVersion === null ? liveSnapshot : (versions.find((v) => v.version === toVersion) ?? null)

  const diff = fromSnap !== null && toSnap !== null ? diffPlanVersions(fromSnap, toSnap) : null
  const sameVersion = fromVersion === toVersion && fromSnap !== null

  const renderOption = (value: number | null, label: string): React.ReactNode => (
    <option
      key={value === null ? 'live' : `v${value}`}
      value={value === null ? 'live' : String(value)}
    >
      {label}
    </option>
  )

  return (
    <div className="space-y-3 rounded-lg border border-stroke-default bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-body font-medium">{t('compareTitle')}</span>
        <Button size="sm" variant="ghost" onClick={onClose} aria-label={t('closeAria')}>
          <X className="h-3.5 w-3.5" />
          <span>{t('close')}</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          value={fromVersion === null ? 'live' : String(fromVersion)}
          onChange={(e) => {
            const v = e.target.value
            setFromVersion(v === 'live' ? null : Number(v))
          }}
          className="h-7 cursor-pointer rounded-md border border-stroke-field bg-background px-2.5 text-label font-medium outline-none"
          aria-label={t('sourceVersionAria')}
        >
          {versions.map((v) => renderOption(v.version, v.label))}
          {renderOption(null, liveSnapshot?.label ?? t('latest'))}
        </NativeSelect>
        <span className="text-label text-muted-foreground">{t('vsLabel')}</span>
        <NativeSelect
          value={toVersion === null ? 'live' : String(toVersion)}
          onChange={(e) => {
            const v = e.target.value
            setToVersion(v === 'live' ? null : Number(v))
          }}
          className="h-7 cursor-pointer rounded-md border border-stroke-field bg-background px-2.5 text-label font-medium outline-none"
          aria-label={t('targetVersionAria')}
        >
          {versions.map((v) => renderOption(v.version, v.label))}
          {renderOption(null, liveSnapshot?.label ?? t('latest'))}
        </NativeSelect>
      </div>

      {diff === null ? (
        <p className="text-body text-muted-foreground">{t('selectTwoVersions')}</p>
      ) : sameVersion ? (
        <p className="text-body text-muted-foreground">
          {t('identical', { version: labelOf(fromVersion) })}
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2 text-label">
            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-700">
              {t('added', { count: diff.summary.added })}
            </span>
            <span className="rounded-md bg-rose-100 px-2 py-0.5 text-rose-700">
              {t('removed', { count: diff.summary.removed })}
            </span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-700">
              {t('modified', { count: diff.summary.modified })}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-500">
              {t('unchanged', { count: diff.summary.unchanged })}
            </span>
          </div>
          {(diff.goalChanged || diff.scopeChanged) && (
            <p className="text-label text-muted-foreground">
              {[
                diff.goalChanged ? t('goalChanged') : null,
                diff.scopeChanged ? t('scopeChanged') : null,
              ]
                .filter((s): s is string => s !== null)
                .join(' · ')}
            </p>
          )}
          {diff.changes.length === 0 ? (
            <p className="text-body text-muted-foreground">{t('stepsIdentical')}</p>
          ) : (
            diff.changes.map((change) => {
              return (
                <div
                  key={`${change.kind}-${change.stepId}`}
                  className={cn('rounded-md border-l-2 p-2.5', KIND_CLS[change.kind])}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-body font-medium">{change.title}</span>
                    <span className="shrink-0 text-label opacity-80">
                      {kindLabel[change.kind]}
                    </span>
                  </div>
                  <p className="mt-0.5 text-label opacity-80">{change.detail}</p>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

export default PlanVersionDiff
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
