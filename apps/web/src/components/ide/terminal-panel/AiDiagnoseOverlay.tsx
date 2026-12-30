// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import type { TerminalDiagnoseResponse } from '@ihui/types'
import { Stethoscope, RefreshCw, X } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { Button } from '@ihui/ui-react'

interface AiDiagnoseOverlayProps {
  loading: boolean
  error: string | null
  result: TerminalDiagnoseResponse | null
  onClose: () => void
  onAutoFix: () => void
}

/** AI 诊断浮层(2026-07-23 立,失败自动弹出,仅活跃 pane) */
const AutoFixIcon = semanticIconComponent('aiMagic')

export function AiDiagnoseOverlay({
  loading,
  error,
  result,
  onClose,
  onAutoFix,
}: AiDiagnoseOverlayProps) {
  const t = useTranslations('ide')
  return (
    <div className="absolute right-2 top-10 z-20 w-[min(24rem,calc(100%-1rem))] overflow-hidden ui-popover rounded-md border border-line-container-strong bg-popover shadow-elevation-md">
      <div className="flex items-center justify-between bg-muted/40 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <Stethoscope className="h-3 w-3 text-muted-foreground" />
          <span className="text-size-badge uppercase tracking-wide text-muted-foreground">
            {t('terminalPanel.aiDiagnoseTitle')}
          </span>
        </div>
        <Tooltip content={t('terminalPanel.close')}>
          <Button
            variant="bare"
            size="icon-xs"
            type="button"
            className="flex text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={onClose}
            aria-label={t('terminalPanel.close')}
          >
            <X className="h-3 w-3" />
          </Button>
        </Tooltip>
      </div>
      <div className="max-h-72 overflow-y-auto px-2.5 py-2 text-label">
        {error ? (
          <div className="text-center text-destructive">
            {error}
            <div className="mt-1 text-size-badge text-muted-foreground">
              {t('terminalPanel.aiServiceUnavailable')}
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <RefreshCw className="h-3 w-3 animate-spin" />
            <span>{t('terminalPanel.diagnosing')}</span>
          </div>
        ) : result ? (
          <div className="flex flex-col gap-1.5">
            <div>
              <span className="font-medium text-foreground">
                {t('terminalPanel.diagnosisLabel')}
              </span>
              <span className="text-muted-foreground"> {result.diagnosis}</span>
            </div>
            <div>
              <span className="font-medium text-foreground">
                {t('terminalPanel.rootCauseLabel')}
              </span>
              <span className="text-muted-foreground"> {result.rootCause}</span>
            </div>
            <div>
              <span className="font-medium text-foreground">
                {t('terminalPanel.suggestedFixLabel')}
              </span>
              <span className="text-muted-foreground"> {result.suggestedFix}</span>
            </div>
            {result.fixCommand && (
              <div className="mt-1 flex items-center gap-2 rounded bg-muted/50 p-1.5">
                <code className="flex-1 truncate font-mono text-size-caption text-foreground">
                  {result.fixCommand}
                </code>
                <Tooltip content={t('terminalPanel.autoFixTitle')}>
                  <Button size="auto"
                    variant="bare"
                    type="button"
                    className="flex shrink-0 items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-size-badge text-accent-foreground transition-colors hover:bg-accent/80"
                    onClick={onAutoFix}
                  >
                    <AutoFixIcon className="h-2.5 w-2.5" />
                    <span>{t('terminalPanel.autoFix')}</span>
                  </Button>
                </Tooltip>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center text-muted-foreground">{t('terminalPanel.noDiagnosis')}</div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
