// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 常用命令管理浮层(2026-12-09 从 RemoteConsole 拆出)。
 *
 * 拆出的理由有两个:主文件过了 800 行守门;输入框三态(label/text/danger)与提交动作
 * 本来就自成一体,搬出来以后「保存失败后输入不清空、成功后清空」这条细节只在一处存在。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { workspacePortalHost } from '@/lib/workspace-fixed-layer'
import type { QuickCommand } from './remote-commands'
import { Button, Textarea, Input } from '@ihui/ui-react'
import { IconDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  open: boolean
  commands: QuickCommand[]
  onClose: () => void
  onRemove: (id: string) => void
  onSave: (input: {
    label: string
    command: string
    danger: boolean
  }) => Promise<QuickCommand | null>
}

export function RemoteCommandsPanel({ open, commands, onClose, onRemove, onSave }: Props) {
  const t = useTranslations('remote')
  const [label, setLabel] = React.useState('')
  const [text, setText] = React.useState('')
  const [danger, setDanger] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  // 常用命令面板属于工作区浮层:portal 进工作区卡片(封闭画框),right/top 相对卡片算、层级只在卡内比较。
  const host = workspacePortalHost()
  if (!open || !host) return null

  const submit = async () => {
    setSaving(true)
    const saved = await onSave({ label, command: text, danger })
    setSaving(false)
    if (saved) {
      setLabel('')
      setText('')
      setDanger(false)
    }
  }

  const canSave = label.trim().length > 0 && text.trim().length > 0 && !saving

  return createPortal(
    <div className="fixed right-6 top-[180px] z-overlay w-[440px] max-w-[calc(100%-3rem)] rounded-xl border border-line-container bg-card p-3 shadow-elevation-lg">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-body font-medium text-foreground">{t('commonCommands')}</span>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={onClose}
          className="flex items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={t('closeCommandsAria')}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      <p className="mb-2 text-size-caption leading-4 text-muted-foreground">{t('commandsDesc')}</p>

      {commands.length > 0 ? (
        <div className="mb-2 max-h-36 space-y-1 overflow-y-auto">
          {commands.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-md bg-muted/40 px-2 py-1">
              <span
                className={cn(
                  'font-[weight:inherit] shrink-0 text-label',
                  c.danger ? 'text-destructive' : 'text-foreground',
                )}
              >
                {c.label}
              </span>
              <span className="min-w-0 flex-1 truncate text-size-caption text-muted-foreground">
                {c.command}
              </span>
              <IconDeleteButton
                as="tap"
                type="button"
                onClick={() => onRemove(c.id)}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"
                aria-label={t('deleteCommandAria', { label: c.label })}
                iconClassName={'h-3 w-3'}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-2 rounded-md bg-muted/40 px-2 py-1.5 text-size-caption text-muted-foreground">
          {t('noCustomCommands')}
        </p>
      )}

      <div className="space-y-2">
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t('commandNamePlaceholder')}
          className="font-[weight:inherit] w-full rounded-md border border-line-container bg-background px-2 py-1.5 text-label outline-none focus:border-line-focus h-auto"
        />
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder={t('commandTextPlaceholder')}
          className="font-[weight:inherit] w-full resize-none rounded-md border border-line-container bg-background px-2 py-1.5 text-label outline-none focus:border-line-focus"
        />
        <label className="flex items-center gap-2 text-size-caption text-muted-foreground">
          <input
            type="checkbox"
            checked={danger}
            onChange={(e) => setDanger(e.target.checked)}
            className="h-3.5 w-3.5"
          />
          {t('dangerConfirmLabel')}
        </label>
        <Button
          variant="bare"
          type="button"
          onClick={() => void submit()}
          disabled={!canSave}
          className="h-auto flex w-full items-center justify-center gap-1.5 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {t('saveCommand')}
        </Button>
      </div>
    </div>,
    host,
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
