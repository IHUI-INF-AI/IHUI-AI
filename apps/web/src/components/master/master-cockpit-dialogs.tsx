// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-static-element-interactions -- 总管弹层沿用「点遮罩关闭」写法，Esc 与右上关闭按钮均已补（Esc 在 Cockpit 统一挂），骨架沿用存量，不改交互范式 */

/**
 * 总管驾驶舱的两个轻弹层（2026-12-10 O76 第三十六刀），从 MasterCockpit 原样抽出：
 * 「总管记忆」与「沟通偏好」。
 *
 * 为什么单独一层：两者都是"点一下弹、点遮罩/Esc 关"的同款模态，样式也同源；
 * 留在驾驶舱里会把三栏骨架挤到 250 行之外，且这两个弹层跟栏位布局毫无关系。
 */
import { useRef } from 'react'
import { useTranslations } from 'next-intl'
import { LogIn, X } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { MasterMemoryPanel } from './MasterMemoryPanel'
import { MasterPersonaSettings, type MasterPersonaValue } from './MasterPersonaSettings'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

const SHELL = 'fixed inset-0 z-modal flex items-center justify-center bg-black/25 p-4'
const PANEL = 'w-full rounded-xl bg-master-canvas p-3 shadow-elevation-lg'
const HEAD = 'mb-1 flex items-center justify-between'
const TITLE = 'text-sm font-medium text-master-ink'
const CLOSE = 'text-master-ink-muted hover:bg-master-soft'

interface MasterMemoryDialogProps {
  open: boolean
  onClose: () => void
}

/** 总管记忆：记了什么、什么时候记的，允许在这条弹层里直接改。 */
export function MasterMemoryDialog({ open, onClose }: MasterMemoryDialogProps) {
  if (!open) return null
  return <MasterMemoryDialogBody onClose={onClose} />
}

function MasterMemoryDialogBody({ onClose }: { onClose: () => void }) {
  const t = useTranslations('masterCockpit')
  const panelRef = useRef<HTMLDivElement>(null)
  // 打开时焦点进入弹层、Tab 不逃出、Esc 只退本层，关闭后焦点还给触发按钮。
  useMasterOverlayTrap('master-memory-dialog', panelRef, onClose)
  return (
    <div className={SHELL} role="dialog" aria-modal="true" aria-label={t('memoryTitle')}>
      <div ref={panelRef} className={`${PANEL} max-w-[460px]`}>
        <div className={HEAD}>
          <span className={TITLE}>{t('memoryTitle')}</span>
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={onClose}
            aria-label={t('closeMemoryAria')}
            className={CLOSE}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <MasterMemoryPanel />
      </div>
    </div>
  )
}

interface MasterPersonaDialogProps {
  open: boolean
  onClose: () => void
  persona: MasterPersonaValue
  onSave: (patch: MasterPersonaValue) => Promise<MasterPersonaValue>
  guest?: boolean
}

/** 沟通偏好：只改表达方式（长短/主动程度/称呼），固定人格与审批纪律不动。 */
export function MasterPersonaDialog({
  open,
  onClose,
  persona,
  onSave,
  guest = false,
}: MasterPersonaDialogProps) {
  if (!open) return null
  return (
    <MasterPersonaDialogBody onClose={onClose} persona={persona} onSave={onSave} guest={guest} />
  )
}

function MasterPersonaDialogBody({
  onClose,
  persona,
  onSave,
  guest,
}: Omit<MasterPersonaDialogProps, 'open'>) {
  const t = useTranslations('masterCockpit')
  const panelRef = useRef<HTMLDivElement>(null)
  // 打开时焦点进入弹层、Tab 不逃出、Esc 只退本层，关闭后焦点还给触发按钮。
  useMasterOverlayTrap('master-persona-dialog', panelRef, onClose)
  return (
    <div
      className={SHELL}
      role="dialog"
      aria-modal="true"
      aria-label={t('personaDialogAria')}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className={`${PANEL} max-w-[420px]`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={HEAD}>
          <span className={TITLE}>{t('personaTitle')}</span>
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={onClose}
            aria-label={t('closePersonaAria')}
            className={CLOSE}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <p className="mb-2 px-1 text-size-caption text-master-ink-subtle">{t('personaDesc')}</p>
        {guest ? (
          <div className="rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">
              {t('personaGuestDesc')}
            </p>
            <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2 gap-1">
              <LogIn className="h-3 w-3" aria-hidden />
              {t('personaGuestAction')}
            </Button>
          </div>
        ) : (
          <MasterPersonaSettings value={persona} onSave={onSave} defaultOpen />
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
