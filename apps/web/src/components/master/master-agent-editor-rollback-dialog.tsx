// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 我的智能体 · 回滚确认弹层（2026-12-10 O76 第十三刀）：从 MasterAgentEditor 原样搬出，文案不变。 */
'use client'

import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { AgentEditorModel } from './master-agent-editor-model'
import { MasterButton } from '@/components/master/master-button'
import { Button } from '@ihui/ui-react'

export function AgentEditorRollbackDialog({
  src,
  rollback,
  saving,
}: {
  src: AgentEditorModel
  rollback: () => Promise<void>
  saving: boolean
}) {
  const t = useTranslations('agentEditor')
  const { rollbackTarget, setRollbackTarget } = src
  if (!rollbackTarget) return null
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center px-4">
      <button
        type="button"
        aria-label={t('closeRollbackAria')}
        className="absolute inset-0 bg-black/35"
        onClick={() => setRollbackTarget(null)}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-[420px] rounded-xl border border-stroke-subtle bg-master-surface p-5 shadow-elevation-xl"
      >
        <h4 className="text-size-strong font-semibold text-master-ink">
          {t('rollbackTitle', { version: rollbackTarget.version })}
        </h4>
        <p className="mt-1.5 text-size-label leading-5 text-master-ink-muted">
          {t('rollbackBody')}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="bare"
            type="button"
            onClick={() => setRollbackTarget(null)}
            className="h-auto rounded-md border border-stroke-default px-3 py-1.5 text-size-label text-master-ink-muted"
          >
            {t('cancel')}
          </Button>
          <MasterButton
            tone="inkSolid"
            size="compact"
            onClick={() => void rollback()}
            disabled={saving}
            className="text-size-label"
          >
            {saving && <Loader2 className="h-3 w-3 animate-spin" />}
            {t('confirmRollback')}
          </MasterButton>
        </div>
      </div>
    </div>
  )
}
