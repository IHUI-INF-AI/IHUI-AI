// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { X } from 'lucide-react'

import { Button } from '@ihui/ui-react'

interface WebComposerReference {
  id: string
  label: string
  uploadState?: string
}

/**
 * 总管输入卡头部槽（2026-12-19 拆分自 web-master-composer）：
 * 已选附件条（上传中 / 失败重试 / 移除）+ 「+」弹出的菜单（添加附件 / 新对话 / 清空输入）。
 */
export function WebMasterComposerHeader({
  references,
  menuOpen,
  hasValue,
  onRetryReference,
  onRemoveReference,
  onPickAttachment,
  onNewSession,
  onClearDraft,
}: {
  references: WebComposerReference[]
  menuOpen: boolean
  hasValue: boolean
  onRetryReference: (id: string) => void
  onRemoveReference: (id: string) => void
  onPickAttachment: () => void
  onNewSession?: () => void
  onClearDraft: () => void
}) {
  const t = useTranslations('masterChat')
  return (
    <div className="relative">
      {references.length > 0 ? (
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          {references.map((item) => (
            <div
              key={item.id}
              className="flex max-w-full items-center gap-1 rounded-lg border border-line-container bg-card px-2 py-1 text-label"
            >
              <span className="max-w-52 truncate text-foreground">{item.label}</span>
              {item.uploadState === 'uploading' ? (
                <span className="shrink-0 text-muted-foreground">{t('uploadInProgress')}</span>
              ) : item.uploadState === 'error' || item.uploadState === 'terminal' ? (
                <Button
                  variant="ghost"
                  size="2xs"
                  className="shrink-0 text-destructive"
                  onClick={() => onRetryReference(item.id)}
                >
                  {t('uploadFailedRetry')}
                </Button>
              ) : null}
              <Button
                variant="icon-muted"
                size="icon-3xs"
                aria-label={t('removeRefAria', { name: item.label })}
                onClick={() => onRemoveReference(item.id)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {menuOpen ? (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-popover mb-1 flex min-w-40 flex-col gap-0.5 rounded-md border border-line-container bg-popover p-1 shadow-elevation-md"
        >
          <Button
            variant="ghost"
            size="2xs"
            className="justify-start"
            role="menuitem"
            onClick={onPickAttachment}
          >
            {t('composerAddAttachment')}
          </Button>
          {onNewSession ? (
            <Button
              variant="ghost"
              size="2xs"
              className="justify-start"
              role="menuitem"
              onClick={onNewSession}
            >
              {t('newChat')}
            </Button>
          ) : null}
          {hasValue || references.length > 0 ? (
            <Button
              variant="ghost"
              size="2xs"
              className="justify-start"
              role="menuitem"
              onClick={onClearDraft}
            >
              {t('clearDraft')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}