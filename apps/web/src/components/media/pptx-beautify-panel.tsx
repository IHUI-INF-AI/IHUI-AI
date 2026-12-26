// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Palette, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import {
  PPTX_BEAUTIFY_THEMES,
  PPTX_SLIDE_TEMPLATES,
  type PptxBeautifyScope,
  type PptxBeautifyThemeId,
  type PptxSlideTemplateId,
} from './pptx-beautify'

interface PptxBeautifyPanelProps {
  slideCount: number
  activeNumber: number
  onBeautify: (themeId: PptxBeautifyThemeId, scope: PptxBeautifyScope) => void
  onInsertTemplate: (templateId: PptxSlideTemplateId, themeId: PptxBeautifyThemeId) => void
  onClose: () => void
}

export function PptxBeautifyPanel({
  slideCount,
  activeNumber,
  onBeautify,
  onInsertTemplate,
  onClose,
}: PptxBeautifyPanelProps) {
  const t = useTranslations('pptxEdit')
  const [themeId, setThemeId] = React.useState<PptxBeautifyThemeId>('business')
  const [scope, setScope] = React.useState<PptxBeautifyScope>('current')
  const theme = PPTX_BEAUTIFY_THEMES.find((item) => item.id === themeId) ?? PPTX_BEAUTIFY_THEMES[0]!

  return (
    <section
      className="rounded-lg border border-line-divider bg-background p-3"
      data-testid="pptx-beautify-panel"
      aria-label={t('beautifyTitle')}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-body font-medium text-foreground">
            <Palette className="h-4 w-4 shrink-0" />
            {t('beautifyTitle')}
          </div>
          <p className="mt-1 text-size-badge text-muted-foreground">{t('beautifyHint')}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-2xs"
          onClick={onClose}
          aria-label={t('beautifyClose')}
          data-testid="pptx-beautify-close"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="text-label font-medium text-foreground">{t('beautifyThemeLabel')}</div>
      <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PPTX_BEAUTIFY_THEMES.map((item) => {
          const active = item.id === themeId
          return (
            <Button
              variant="bare"
              key={item.id}
              type="button"
              onClick={() => setThemeId(item.id)}
              aria-pressed={active}
              data-testid={`pptx-beautify-theme-${item.id}`}
              className={
                active
                  ? 'block h-auto w-full rounded-md border border-line-selected bg-primary/5 p-2 text-left ring-1 ring-primary'
                  : 'block h-auto w-full rounded-md border border-line-divider bg-transparent p-2 text-left hover:bg-muted/40'
              }
            >
              <span
                className="flex h-9 items-end gap-1 overflow-hidden rounded p-1.5"
                style={{ backgroundColor: item.background }}
                aria-hidden
              >
                <span
                  className="h-1 w-7 rounded-full"
                  style={{ backgroundColor: item.primary }}
                />
                <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: item.text }} />
              </span>
              <span className="mt-1.5 block truncate text-label text-foreground">
                {t(item.labelKey)}
              </span>
            </Button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 text-label text-muted-foreground">
          <span>{t('beautifyScopeLabel')}</span>
          <Button
            variant={scope === 'current' ? 'default' : 'outline'}
            size="xs"
            onClick={() => setScope('current')}
            aria-pressed={scope === 'current'}
            data-testid="pptx-beautify-scope-current"
          >
            {t('beautifyScopeCurrent', { number: activeNumber })}
          </Button>
          <Button
            variant={scope === 'all' ? 'default' : 'outline'}
            size="xs"
            onClick={() => setScope('all')}
            aria-pressed={scope === 'all'}
            data-testid="pptx-beautify-scope-all"
          >
            {t('beautifyScopeAll', { count: slideCount })}
          </Button>
        </div>
        <Button
          variant="default"
          size="xs"
          onClick={() => onBeautify(themeId, scope)}
          className="ml-auto gap-1"
          data-testid="pptx-beautify-apply"
        >
          <Palette className="h-3.5 w-3.5" />
          {t('beautifyApply')}
        </Button>
      </div>

      <div className="mt-4 border-t border-line-divider pt-3">
        <div className="text-label font-medium text-foreground">{t('templateTitle')}</div>
        <p className="mt-0.5 text-size-badge text-muted-foreground">{t('templateHint')}</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PPTX_SLIDE_TEMPLATES.map((template) => (
            <Button
              variant="bare"
              key={template.id}
              type="button"
              onClick={() => onInsertTemplate(template.id, themeId)}
              data-testid={`pptx-template-${template.id}`}
              className="group block h-auto w-full rounded-md border border-line-divider bg-transparent p-2 text-left hover:border-line-selected hover:bg-muted/30"
            >
              <span
                className="flex h-14 flex-col justify-center gap-1 overflow-hidden rounded border border-line-divider px-2"
                style={{ backgroundColor: theme.background }}
                aria-hidden
              >
                <span
                  className="h-1 w-6 rounded-full"
                  style={{ backgroundColor: theme.primary }}
                />
                <span
                  className="truncate text-[10px] font-semibold leading-none"
                  style={{ color: theme.primary }}
                >
                  {template.title}
                </span>
                <span className="truncate text-[8px] leading-none" style={{ color: theme.text }}>
                  {template.body.split('\n')[0]}
                </span>
              </span>
              <span className="mt-1.5 flex items-center justify-between text-label text-foreground">
                {t(template.labelKey)}
                <Plus className="h-3 w-3 text-muted-foreground group-hover:text-foreground" />
              </span>
            </Button>
          ))}
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
