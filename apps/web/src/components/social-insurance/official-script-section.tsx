// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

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
        <p className="text-title font-medium">「{scriptLabel}」步骤</p>
        <div className="flex items-center gap-2">
          {script?.calibrated ? (
            <span className="text-label text-success">已校准（第 {script.version} 版）</span>
          ) : (
            <span className="text-label text-warning">未校准</span>
          )}
          <button className={btnGhost} onClick={closeScript}>
            收起
          </button>
        </div>
      </div>
      {scriptLoading ? (
        <p className="mt-2 text-label text-muted-foreground">正在读取步骤…</p>
      ) : null}
      {script ? (
        <>
          {script.note ? (
            <p className="mt-2 text-label text-muted-foreground">{script.note}</p>
          ) : null}
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-label">
            {script.steps.map((step, idx) => (
              <li key={idx}>{describeStep(step, idx)}</li>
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
                    {busyKey === `preflight:${scriptJobId}`
                      ? '正在官方页面预检…'
                      : '预检并校准（停在提交前，不发送申请）'}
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
                  或：我已在官方页面按这份步骤完整走通并核对
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void markCalibrated()}
                  disabled={!confirmed}
                >
                  标记为已校准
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
