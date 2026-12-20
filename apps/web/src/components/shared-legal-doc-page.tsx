// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'

import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { cn } from '@/lib/utils'

export interface LegalChapterSpec {
  titleKey: string
  bodyKey: string
}

export interface LegalGroupSpec {
  titleKey: string
  introKey?: string
  tagKeys: string[]
  danger?: boolean
}

export interface SharedLegalDocPageProps {
  ns: string
  chapters?: LegalChapterSpec[]
  groups?: LegalGroupSpec[]
  introKey?: string
  titleKey?: string
  updatedKey?: string
}

/** 法律文档页（Web 原生版，2026-12-20 收口）。 */
export function SharedLegalDocPage({
  ns,
  chapters = [],
  groups,
  introKey,
  titleKey = 'title',
  updatedKey = 'lastUpdated',
}: SharedLegalDocPageProps) {
  const tn = useTranslations(ns)

  const sections = useMemo(
    () => chapters.map((chapter) => ({ title: tn(chapter.titleKey), body: tn(chapter.bodyKey) })),
    [chapters, tn],
  )

  const tagGroups = useMemo(() => {
    if (!groups) return undefined
    return groups.map((group) => ({
      title: tn(group.titleKey),
      intro: group.introKey ? tn(group.introKey) : undefined,
      tags: group.tagKeys.map((key) => tn(key)),
      danger: group.danger,
    }))
  }, [groups, tn])

  return (
    <PageShell className="mx-auto w-full max-w-3xl space-y-5">
      <header className="space-y-2">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">{tn(titleKey)}</h1>
        <p className="text-label text-muted-foreground">{tn(updatedKey)}</p>
      </header>

      {introKey ? (
        <p className="text-body leading-relaxed text-foreground/90">{tn(introKey)}</p>
      ) : null}

      {sections.length > 0 ? (
        <div className="space-y-4">
          {sections.map((section) => (
            <Card key={section.title}>
              <CardContent className="space-y-2 p-4 min-[640px]:p-5">
                <h2 className="text-title font-semibold">{section.title}</h2>
                <p className="whitespace-pre-wrap text-body leading-relaxed text-foreground/90">
                  {section.body}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tagGroups && tagGroups.length > 0 ? (
        <div className="space-y-4">
          {tagGroups.map((group) => (
            <Card key={group.title}>
              <CardContent className="space-y-3 p-4 min-[640px]:p-5">
                <h2 className="text-title font-semibold">{group.title}</h2>
                {group.intro ? (
                  <p className="text-body leading-relaxed text-muted-foreground">{group.intro}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {group.tags.map((tag) => (
                    <span
                      key={tag}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-label',
                        group.danger
                          ? 'bg-destructive/10 text-destructive'
                          : 'bg-muted text-foreground',
                      )}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
    </PageShell>
  )
}