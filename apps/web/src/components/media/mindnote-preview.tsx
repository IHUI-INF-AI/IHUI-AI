// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loading } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { flattenMindNoteOutline, parseMindNote, type MindNoteDoc } from './mindnote-model'

interface MindNotePreviewProps {
  readonly src: string
  readonly className?: string
}

/** .imind 思维笔记只读预览：按大纲层级缩进展示节点文案。 */
export function MindNotePreview({ src, className }: MindNotePreviewProps) {
  const t = useTranslations('docs.projectFiles')
  const [doc, setDoc] = React.useState<MindNoteDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setDoc(null)
    setError(null)
    void (async () => {
      try {
        const response = await fetch(src, { credentials: 'include' })
        if (!response.ok) {
          if (!cancelled) setError('load')
          return
        }
        const text = await response.text()
        let parsed: ReturnType<typeof parseMindNote>
        try {
          parsed = parseMindNote(text)
        } catch {
          if (!cancelled) setError('invalid')
          return
        }
        if (!cancelled) setDoc(parsed)
      } catch {
        if (!cancelled) setError('load')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [src])

  if (error) {
    return (
      <div
        data-testid="mindnote-preview-error"
        className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line-container p-8 text-center text-body text-muted-foreground"
      >
        <p>{error === 'invalid' ? t('mindnoteInvalidFile') : t('mindnoteLoadFailed')}</p>
      </div>
    )
  }

  if (!doc) {
    return (
      <div
        data-testid="mindnote-preview-loading"
        className="flex items-center justify-center gap-2 rounded-lg border border-line-container p-8 text-body text-muted-foreground"
      >
        <Loading iconOnly size="md" className="h-4 w-4" />
        {t('loading')}
      </div>
    )
  }

  const items = flattenMindNoteOutline(doc)
  return (
    <div
      data-testid="mindnote-preview"
      className={`flex flex-col gap-1 rounded-lg border border-line-container bg-background p-4 ${className ?? ''}`}
    >
      {items.map(({ node, depth, hasChildren }) => (
        <div
          key={node.id}
          className="flex items-center gap-1 text-body text-foreground"
          style={{ paddingLeft: 4 + depth * 18 }}
        >
          <span className="flex w-4 shrink-0 items-center justify-center text-muted-foreground">
            {depth === 0 ? (
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rotate-45 bg-muted-foreground"
              />
            ) : hasChildren ? (
              <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-muted-foreground" />
            )}
          </span>
          <span>{node.text || t('mindnoteEmptyNode')}</span>
        </div>
      ))}
    </div>
  )
}
