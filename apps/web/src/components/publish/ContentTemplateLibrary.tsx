// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 内容模板库 — 预设 5 模板 + localStorage 自定义模板。
 * 点击模板 → onApply 回调填入编辑器;保存当前内容为自定义模板。
 *
 * AGENTS.md §4:rounded-md / 无分割线 / 无渐变遮罩
 */

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { FileText, Save, Plus } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'

export interface ContentTemplate {
  readonly id: string
  readonly name: string
  readonly title: string
  readonly content: string
  readonly tags: readonly string[]
  readonly coverHint: string
  readonly preset?: boolean
}

interface ContentTemplateLibraryProps {
  readonly currentContent: string
  readonly currentTitle: string
  readonly onApply: (template: ContentTemplate) => void
}

const CUSTOM_KEY = 'ihui-publish-templates'

const PRESET_TEMPLATE_KEYS = [
  {
    id: 'preset-tech-blog',
    name: 'techBlog',
    titleKey: 'templates.presetData.techBlog.title',
    contentKey: 'templates.presetData.techBlog.content',
    tagsKey: 'templates.presetData.techBlog.tags',
    coverHintKey: 'templates.presetData.techBlog.coverHint',
  },
  {
    id: 'preset-marketing',
    name: 'marketing',
    titleKey: 'templates.presetData.marketing.title',
    contentKey: 'templates.presetData.marketing.content',
    tagsKey: 'templates.presetData.marketing.tags',
    coverHintKey: 'templates.presetData.marketing.coverHint',
  },
  {
    id: 'preset-product-intro',
    name: 'productIntro',
    titleKey: 'templates.presetData.productIntro.title',
    contentKey: 'templates.presetData.productIntro.content',
    tagsKey: 'templates.presetData.productIntro.tags',
    coverHintKey: 'templates.presetData.productIntro.coverHint',
  },
  {
    id: 'preset-news',
    name: 'newsRelease',
    titleKey: 'templates.presetData.newsRelease.title',
    contentKey: 'templates.presetData.newsRelease.content',
    tagsKey: 'templates.presetData.newsRelease.tags',
    coverHintKey: 'templates.presetData.newsRelease.coverHint',
  },
  {
    id: 'preset-tutorial',
    name: 'tutorial',
    titleKey: 'templates.presetData.tutorial.title',
    contentKey: 'templates.presetData.tutorial.content',
    tagsKey: 'templates.presetData.tutorial.tags',
    coverHintKey: 'templates.presetData.tutorial.coverHint',
  },
] as const

function loadCustomTemplates(): ContentTemplate[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(CUSTOM_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as ContentTemplate[]
    return Array.isArray(arr) ? arr.filter((t) => t && typeof t.id === 'string') : []
  } catch {
    return []
  }
}

function saveCustomTemplates(list: ContentTemplate[]): void {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list))
  } catch {
    // 静默
  }
}

export function ContentTemplateLibrary({
  currentContent,
  currentTitle,
  onApply,
}: ContentTemplateLibraryProps) {
  const t = useTranslations('publish')
  const [custom, setCustom] = React.useState<ContentTemplate[]>([])
  const presets = React.useMemo<ContentTemplate[]>(
    () =>
      PRESET_TEMPLATE_KEYS.map((tpl) => ({
        id: tpl.id,
        name: tpl.name,
        title: t.raw(tpl.titleKey) as string,
        content: t.raw(tpl.contentKey) as string,
        tags: (t.raw(tpl.tagsKey) as string).split(','),
        coverHint: t.raw(tpl.coverHintKey) as string,
        preset: true,
      })),
    [t],
  )

  React.useEffect(() => {
    setCustom(loadCustomTemplates())
  }, [])

  function saveCurrent() {
    if (!currentContent.trim()) return
    const tpl: ContentTemplate = {
      id: `custom-${Date.now()}`,
      name: 'custom',
      title: currentTitle || t('templates.untitledTemplate'),
      content: currentContent,
      tags: [],
      coverHint: '',
    }
    const next = [tpl, ...custom].slice(0, 20)
    setCustom(next)
    saveCustomTemplates(next)
  }

  function removeCustom(id: string) {
    const next = custom.filter((t) => t.id !== id)
    setCustom(next)
    saveCustomTemplates(next)
  }

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-center justify-between">
          <span className="text-label font-medium text-muted-foreground">
            {t('templates.title')}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="font-[weight:inherit] px-2 text-label"
            onClick={saveCurrent}
          >
            <Save className="mr-1 h-3 w-3" />
            {t('templates.saveAsTemplate')}
          </Button>
        </div>

        <div className="space-y-1.5">
          <span className="text-size-badge font-medium uppercase text-muted-foreground">
            {t('templates.presetTemplates')}
          </span>
          {presets.map((tpl) => (
            <TemplateRow
              key={tpl.id}
              tpl={tpl}
              labelKey={`templates.${tpl.name}`}
              onApply={() => onApply(tpl)}
              t={t}
            />
          ))}
        </div>

        {custom.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-size-badge font-medium uppercase text-muted-foreground">
              {t('templates.customTemplates')}
            </span>
            {custom.map((tpl) => (
              <TemplateRow
                key={tpl.id}
                tpl={tpl}
                label={tpl.title}
                onApply={() => onApply(tpl)}
                onRemove={() => removeCustom(tpl.id)}
                t={t}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

interface TemplateRowProps {
  readonly tpl: ContentTemplate
  readonly labelKey?: string
  readonly label?: string
  readonly onApply: () => void
  readonly onRemove?: () => void
  readonly t: ReturnType<typeof useTranslations>
}

function TemplateRow({ tpl, labelKey, label, onApply, onRemove, t }: TemplateRowProps) {
  return (
    <div className="group flex items-center gap-2 rounded-md border border-transparent bg-muted/20 px-2 py-1.5 transition-colors hover:border-line-container hover:bg-accent/40">
      <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <Button
        variant="bare"
        size="auto"
        type="button"
        className="font-[weight:inherit] min-w-0 flex-1 truncate text-left text-label hover:text-primary"
        onClick={onApply}
      >
        {labelKey ? t(labelKey as never) : (label ?? tpl.title)}
      </Button>
      <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <Button
          aria-label={t('templates.addAria')}
          type="button"
          variant="ghost"
          size="icon"
          onClick={onApply}
        >
          <Plus className="h-3 w-3" />
        </Button>
        {onRemove && (
          <RowDeleteButton
            aria-label={t('templates.deleteAria')}
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-rose-600"
            onClick={onRemove}
            tone="default"
            iconClassName="h-3 w-3"
          />
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
