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
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { QuickCommand } from './remote-commands'
import { TapTarget, Button, Textarea, Input } from '@ihui/ui-react'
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
  const [label, setLabel] = React.useState('')
  const [text, setText] = React.useState('')
  const [danger, setDanger] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  if (!open || typeof document === 'undefined') return null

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
    <div className="fixed right-6 top-[180px] z-50 w-[440px] rounded-xl border border-line-container bg-card p-3 shadow-elevation-lg">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-body font-medium text-foreground">常用命令</span>
        <TapTarget
          type="button"
          onClick={onClose}
          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="关闭常用命令面板"
        >
          <X className="h-3.5 w-3.5" />
        </TapTarget>
      </div>
      <p className="mb-2 text-[11px] leading-4 text-muted-foreground">
        把自己常跑的命令收进来(部署、看日志、重启某个服务),跟着账号走,换设备也还在。
      </p>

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
              <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                {c.command}
              </span>
              <IconDeleteButton
                as="tap"
                type="button"
                onClick={() => onRemove(c.id)}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"
                aria-label={`删除命令 ${c.label}`}
                iconClassName={'h-3 w-3'}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-2 rounded-md bg-muted/40 px-2 py-1.5 text-[11px] text-muted-foreground">
          还没有自定义命令,下面填一条就出现。
        </p>
      )}

      <div className="space-y-2">
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="按钮上显示的名字,例如「部署上线」"
          className="font-[weight:inherit] w-full rounded-md border border-line-container bg-background px-2 py-1.5 text-label outline-none focus:border-line-focus h-auto"
        />
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="要执行的命令,只能一行。多步动作请先写成 .bat/.ps1 再在这里调用"
          className="font-[weight:inherit] w-full resize-none rounded-md border border-line-container bg-background px-2 py-1.5 text-label outline-none focus:border-line-focus"
        />
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <input
            type="checkbox"
            checked={danger}
            onChange={(e) => setDanger(e.target.checked)}
            className="h-3.5 w-3.5"
          />
          这是危险动作(重启/关机),点的时候要再确认一次
        </label>
        <Button
          variant="bare"
          type="button"
          onClick={() => void submit()}
          disabled={!canSave}
          className="h-auto flex w-full items-center justify-center gap-1.5 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          保存这条命令
        </Button>
      </div>
    </div>,
    document.body,
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
