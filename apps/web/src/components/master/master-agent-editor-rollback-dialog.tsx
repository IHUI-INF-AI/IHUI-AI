// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 我的智能体 · 回滚确认弹层（2026-12-10 O76 第十三刀）：从 MasterAgentEditor 原样搬出，文案不变。 */
'use client'

import { useCallback, useRef } from 'react'
import { useTranslations } from 'next-intl'

import type { AgentEditorModel } from './master-agent-editor-model'
import { MasterButton } from '@/components/master/master-button'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { Loading, Button } from '@ihui/ui-react'

const ROLLBACK_OVERLAY_ID = 'agent-editor-rollback'

export function AgentEditorRollbackDialog({
  src,
  rollback,
  saving,
}: {
  src: AgentEditorModel
  rollback: () => Promise<void>
  saving: boolean
}) {
  if (!src.rollbackTarget) return null
  return <AgentEditorRollbackDialogBody src={src} rollback={rollback} saving={saving} />
}

function AgentEditorRollbackDialogBody({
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
  const panelRef = useRef<HTMLDivElement>(null)
  // 嵌套确认自己进栈：Esc 只退确认框，不把整个编辑器一起关掉；Tab 圈在确认框内，
  // 关闭后焦点回到「回到这版」按钮；回滚进行中按 Esc 不打断。
  const close = useCallback(() => {
    if (!saving) setRollbackTarget(null)
  }, [saving, setRollbackTarget])
  useMasterOverlayTrap(ROLLBACK_OVERLAY_ID, panelRef, close)

  if (!rollbackTarget) return null
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center px-4">
      <Button
        variant="bare"
        size="auto"
        type="button"
        aria-label={t('closeRollbackAria')}
        className="absolute inset-0 rounded-none bg-black/35"
        onClick={close}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-editor-rollback-title"
        className="relative w-full max-w-[420px] rounded-xl border border-line-divider bg-master-surface p-5 shadow-elevation-xl"
      >
        <h4
          id="agent-editor-rollback-title"
          className="text-size-strong font-semibold text-master-ink"
        >
          {t('rollbackTitle', { version: rollbackTarget.version })}
        </h4>
        <p className="mt-1.5 text-size-label leading-5 text-master-ink-muted">
          {t('rollbackBody')}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button size="auto"
            variant="bare"
            type="button"
            onClick={() => setRollbackTarget(null)}
            className="rounded-md border border-line-container px-3 py-1.5 text-size-label text-master-ink-muted"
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
            {saving && <Loading iconOnly size="md" className="h-3 w-3" />}
            {t('confirmRollback')}
          </MasterButton>
        </div>
      </div>
    </div>
  )
}
