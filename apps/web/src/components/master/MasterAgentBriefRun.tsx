// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useLocale, useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { durationText, isFailureRun, whenText } from './master-failure-brief'
import { MasterRunErrorNotice } from './master-run-error'
import { BRIEF_STATUS_KEYS, type DefinitionRun } from './master-agent-brief-model'

/** 履历抽屉里的一次运行记录（2026-12-19 从 MasterAgentBriefDrawer 拆出）。 */
export function MasterAgentBriefRun({
  run,
  agentName,
  onReviewFailure,
}: {
  run: DefinitionRun
  agentName: string
  onReviewFailure: (run: DefinitionRun) => void
}) {
  const t = useTranslations('agentBrief')
  const locale = useLocale()
  const meta = BRIEF_STATUS_KEYS[run.status] ?? {
    key: '',
    tone: 'text-master-ink-subtle',
  }
  const duration = durationText(run, t)
  return (
    <li data-testid={`brief-run-${run.id}`} className="rounded-md bg-master-canvas px-2.5 py-2">
      <div className="flex items-center gap-2 text-size-caption">
        <span className={`shrink-0 font-medium ${meta.tone}`}>
          {meta.key ? t(meta.key) : run.status}
        </span>
        <span className="shrink-0 text-master-ink-faint">
          {whenText(run.startedAt ?? run.createdAt, locale)}
        </span>
        {duration ? <span className="shrink-0 text-master-ink-faint">{duration}</span> : null}
        {(run.artifactCount ?? 0) > 0 ? (
          <span className="shrink-0 text-master-ink-faint">
            {t('artifactCount', { count: run.artifactCount ?? 0 })}
          </span>
        ) : null}
      </div>
      <p className="mt-0.5 line-clamp-2 text-size-caption leading-5 text-master-ink-muted">
        {run.goal || t('noGoal')}
      </p>
      <MasterRunErrorNotice message={run.errorMessage} lines={2} className="mt-1" />
      {isFailureRun(run.status) ? (
        <Button variant="ghost" size="auto" padX="1" padY="0.5"
          type="button"
          onClick={() => onReviewFailure(run)}
          aria-label={t('whyFailedAria', { name: agentName })}
          className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal mt-1 inline-flex items-center gap-0.5 rounded-md .5 text-size-caption text-master-gold transition hover:underline"
        >
          {t('whyFailed')}
          <ArrowRight className="h-3 w-3" aria-hidden />
        </Button>
      ) : null}
    </li>
  )
}
