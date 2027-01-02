// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { SpecSection } from '@ihui/shared/spec/index'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'

interface SpecMarkdownProps {
  sections: SpecSection[]
  markdown?: string
}

function headingClass(level: number): string {
  if (level <= 1) return 'text-base font-semibold'
  if (level === 2) return 'text-sm font-semibold'
  return 'text-sm font-medium'
}

/** Spec Markdown 渲染组件:原生 pre/code 渲染,支持 sections 锚点跳转 */
export function SpecMarkdown({ sections, markdown }: SpecMarkdownProps) {
  const t = useTranslations('specUi')
  const [active, setActive] = React.useState<number | null>(null)

  if (sections.length === 0 && !markdown) {
    return <p className="font-[weight:inherit] text-body text-muted-foreground">{t('noSpecContent')}</p>
  }

  return (
    <div className="space-y-4">
      {sections.length > 0 && (
        <nav className="flex flex-wrap gap-1.5">
          {sections.map((s, i) => (
            <Button
              asChild
              key={i}
              variant="ghost"
              size="auto"
              padX="2"
              padY="0.5"
              className={`hover:text-current text-inherit gap-0 justify-start whitespace-normal font-[weight:inherit] text-label shadow-none transition-colors hover:bg-accent ${
                active === i ? 'bg-accent text-foreground' : 'text-muted-foreground'
              }`}
            >
              <a href={`#spec-section-${i}`} onClick={() => setActive(i)}>
                {s.title}
              </a>
            </Button>
          ))}
        </nav>
      )}

      {sections.length > 0 ? (
        sections.map((section, i) => (
          <section key={i} id={`spec-section-${i}`} className="scroll-mt-20 space-y-1.5">
            <h3 className={`${headingClass(section.level)} text-foreground`}>{section.title}</h3>
            <pre className="font-[weight:inherit] overflow-x-auto rounded-md bg-muted p-3 text-label leading-relaxed whitespace-pre-wrap break-words text-foreground">
              <code>{section.content}</code>
            </pre>
          </section>
        ))
      ) : (
        <pre className="font-[weight:inherit] overflow-x-auto rounded-md bg-muted p-3 text-label leading-relaxed whitespace-pre-wrap break-words text-foreground">
          <code>{markdown}</code>
        </pre>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠