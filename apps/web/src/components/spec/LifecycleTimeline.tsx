// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { SPEC_LIFECYCLE_STAGES, type SpecLifecycleStage } from '@ihui/shared/spec/index'
import { useTranslations } from 'next-intl'
import { formatDateTimeFields } from '@/lib/format'

interface LifecycleTimelineProps {
  proposedAt?: string
  approvedAt?: string
  implementingAt?: string
  verifiedAt?: string
}

const STAGE_LABEL_KEYS = {
  proposed: 'stageProposed',
  approved: 'stageApproved',
  implementing: 'stageImplementing',
  verified: 'stageVerified',
} as const

const STAGE_DESC_KEYS = {
  proposed: 'stageProposedDesc',
  approved: 'stageApprovedDesc',
  implementing: 'stageImplementingDesc',
  verified: 'stageVerifiedDesc',
} as const

const stageOrder: SpecLifecycleStage[] = ['proposed', 'approved', 'implementing', 'verified']

/** 生命周期时间轴:四阶段 proposed → approved → implementing → verified */
export function LifecycleTimeline({
  proposedAt,
  approvedAt,
  implementingAt,
  verifiedAt,
}: LifecycleTimelineProps) {
  const t = useTranslations('specUi')
  const ts: Record<SpecLifecycleStage, string | undefined> = {
    proposed: proposedAt,
    approved: approvedAt,
    implementing: implementingAt,
    verified: verifiedAt,
  }

  // 当前阶段 = 最后一个有时间戳的阶段
  let currentStage: SpecLifecycleStage = 'proposed'
  for (const stage of stageOrder) {
    if (ts[stage]) currentStage = stage
  }
  const currentIndex = stageOrder.indexOf(currentStage)

  return (
    <ol className="space-y-1">
      {SPEC_LIFECYCLE_STAGES.map((meta, i) => {
        const stamp = ts[meta.value]
        const completed = i <= currentIndex
        const isCurrent = i === currentIndex
        return (
          <li key={meta.value} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-md text-label font-medium ${
                  completed ? meta.color : 'bg-muted text-muted-foreground'
                }`}
              >
                {i + 1}
              </span>
              {i < SPEC_LIFECYCLE_STAGES.length - 1 && (
                <span
                  className={`mt-1 flex-1  ${i < currentIndex ? 'border-line-container-strong' : 'border-line-container'}`}
                  style={{ minHeight: '0.75rem' }}
                />
              )}
            </div>
            <div className="flex-1 min-w-0 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-body font-medium text-foreground">
                  {t(STAGE_LABEL_KEYS[meta.value])}
                </span>
                {isCurrent && (
                  <span
                    className={`font-[weight:inherit] rounded-md px-1.5 py-0.5 text-label ${meta.color}`}
                  >
                    {t('current')}
                  </span>
                )}
              </div>
              <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground">
                {t(STAGE_DESC_KEYS[meta.value])}
              </p>
              {stamp && (
                <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground/70">
                  {formatDateTimeFields(
                    stamp,
                    {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                    { empty: '' },
                  )}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
