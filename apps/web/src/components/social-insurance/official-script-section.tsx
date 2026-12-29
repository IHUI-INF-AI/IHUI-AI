// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { btnGhost } from '../../../app/(main)/admin/hr-lifecycle/ui'
import { describeStep, type useOfficialScript } from './official-script'

interface OfficialScriptSectionProps {
  controller: ReturnType<typeof useOfficialScript>
  busyKey: string | null
  canPreflight: boolean
  preflightHint: string
}

/** 官方代办步骤预览与校准区（个人/单位官方代办面板共用）。 */
export function OfficialScriptSection({
  controller,
  busyKey,
  canPreflight,
  preflightHint,
}: OfficialScriptSectionProps) {
  const t = useTranslations('socialInsuranceScript')
  const {
    scriptFor,
    scriptLabel,
    scriptJobId,
    script,
    scriptLoading,
    confirmed,
    setConfirmed,
    preflightLines,
    preflightAndCalibrate,
    markCalibrated,
    closeScript,
  } = controller
  if (!scriptFor) return null

  return (
    <div className="rounded-md border border-line-container p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-title font-medium">{t('stepTitle', { label: scriptLabel })}</p>
        <div className="flex items-center gap-2">
          {script?.calibrated ? (
            <span className="text-label text-success">
              {t('calibrated', { version: script.version })}
            </span>
          ) : (
            <span className="text-label text-warning">{t('uncalibrated')}</span>
          )}
          <Button variant="bare" size="auto" className={btnGhost} onClick={closeScript}>
            {t('collapse')}
          </Button>
        </div>
      </div>
      {scriptLoading ? (
        <p className="mt-2 text-label text-muted-foreground">{t('readingSteps')}</p>
      ) : null}
      {script ? (
        <>
          {script.note ? (
            <p className="mt-2 text-label text-muted-foreground">{script.note}</p>
          ) : null}
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-label">
            {script.steps.map((step, idx) => (
              <li key={idx}>{describeStep(step, idx, t)}</li>
            ))}
          </ol>
          {!script.calibrated ? (
            <div className="mt-2 space-y-2">
              {canPreflight ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => void preflightAndCalibrate()}
                    disabled={busyKey !== null}
                  >
                    {busyKey === `preflight:${scriptJobId}` ? t('preflighting') : t('preflightBtn')}
                  </Button>
                  <span className="text-label text-muted-foreground">{preflightHint}</span>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-label">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  {t('manualCheck')}
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void markCalibrated()}
                  disabled={!confirmed}
                >
                  {t('markCalibrated')}
                </Button>
              </div>
              {preflightLines.length ? (
                <ol className="list-decimal space-y-0.5 pl-5 text-label text-muted-foreground">
                  {preflightLines.map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
