// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 模式面板:影响分析标签页(2026-07-23 超越创新)
import { Loader2, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SpecPanelApi } from './useSpecPanel'
import { RISK_BADGE, RISK_LABEL } from './constants'
import { Button, Textarea } from '@ihui/ui-react'

export function SpecImpactTab({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Button
          size="xs"
          type="button"
          onClick={p.handleAnalyzeImpact}
          disabled={p.impactLoading}
          className={cn(
            'shrink-0 gap-1 whitespace-nowrap shadow-none [&_svg]:size-3',
            'bg-cta text-cta-foreground hover:bg-cta/90',
            p.impactLoading && 'cursor-not-allowed opacity-60',
          )}
        >
          {p.impactLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <AlertTriangle className="h-3 w-3" />
          )}
          <span>{p.impactLoading ? t('impactAnalyzing') : t('impactAnalyze')}</span>
        </Button>
      </div>
      <Textarea
        value={p.impactInput}
        onChange={(e) => p.setImpactInput(e.target.value)}
        placeholder={t('proposedChangePlaceholder')}
        rows={5}
        className="w-full rounded-md border border-stroke-default bg-background p-2 text-label text-foreground placeholder:text-muted-foreground focus:border-stroke-focus focus:outline-none"
      />
      {p.impactResult && (
        <div className="max-h-[45vh] space-y-2 overflow-auto rounded-md bg-background p-2">
          <div className="flex items-center gap-2">
            <span className="text-label text-muted-foreground">{t('riskScoreLabel')}</span>
            <span
              className={cn(
                'rounded px-2 py-0.5 text-label font-bold',
                RISK_BADGE[p.impactResult.riskLevel],
              )}
            >
              {t(RISK_LABEL[p.impactResult.riskLevel] ?? p.impactResult.riskLevel)}
            </span>
            {p.impactResult.llmAnalysis?.summary && (
              <span className="text-label text-muted-foreground">
                {p.impactResult.llmAnalysis.summary}
              </span>
            )}
          </div>
          {p.impactResult.llmAnalysis?.riskReason && (
            <p className="text-label text-muted-foreground">
              {p.impactResult.llmAnalysis.riskReason}
            </p>
          )}
          <div>
            <p className="text-label font-medium text-foreground">
              {t('affectedFiles', { count: p.impactResult.affectedFiles.length })}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.impactResult.affectedFiles.slice(0, 20).map((f, i) => (
                <span
                  key={i}
                  className="rounded bg-muted/60 px-1.5 py-0.5 text-size-badge text-muted-foreground"
                >
                  {f}
                </span>
              ))}
              {p.impactResult.affectedFiles.length > 20 && (
                <span className="text-size-badge text-muted-foreground">
                  +{p.impactResult.affectedFiles.length - 20}
                </span>
              )}
            </div>
          </div>
          <div>
            <p className="text-label font-medium text-foreground">
              {t('affectedTests', { count: p.impactResult.affectedTests.length })}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.impactResult.affectedTests.slice(0, 10).map((f, i) => (
                <span
                  key={i}
                  className="rounded bg-muted/60 px-1.5 py-0.5 text-size-badge text-muted-foreground"
                >
                  {f}
                </span>
              ))}
              {p.impactResult.affectedTests.length > 10 && (
                <span className="text-size-badge text-muted-foreground">
                  +{p.impactResult.affectedTests.length - 10}
                </span>
              )}
            </div>
          </div>
          <div>
            <p className="text-label font-medium text-foreground">
              {t('downstreamSpecs', { count: p.impactResult.downstreamSpecs.length })}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.impactResult.downstreamSpecs.map((f, i) => (
                <span
                  key={i}
                  className="rounded bg-muted/60 px-1.5 py-0.5 text-size-badge text-muted-foreground"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
          {p.impactResult.recommendations.length > 0 && (
            <div>
              <p className="text-label font-medium text-foreground">{t('recommendations')}</p>
              <ul className="mt-1 space-y-0.5">
                {p.impactResult.recommendations.map((r, i) => (
                  <li key={i} className="text-label text-muted-foreground">
                    <span className="text-foreground">•</span> {r}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.impactResult.llmAnalysis?.error && (
            <p className="text-size-badge text-amber-600 dark:text-amber-400">
              {t('impactLlmUnavailable', { error: p.impactResult.llmAnalysis.error })}
            </p>
          )}
        </div>
      )}
      {!p.impactResult && !p.impactLoading && (
        <p className="text-label text-muted-foreground p-2">
          {t('impactEmptyHint')}
        </p>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
