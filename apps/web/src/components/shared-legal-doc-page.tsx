// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { LegalDocScreen, type LegalDocTagGroup } from '@ihui/rn-app/pilot'
import type { LegalDocSection, TFunction } from '@ihui/types'
import { useTheme } from '@/hooks/use-theme'

/**
 * Web 端法律文档页的共享承载器。
 *
 * 立因(2026-12-06):`LegalDocScreen` 早在 Wave1(2026-10-26)就为 Web 扩了
 * subtitle / intro / groups / headerless 四个承载位,但 web 四个法律页一直各写一份
 * Tailwind Card 排版 —— 共享能力造好了没装车,同一份条款在三端各有一套行距与卡片。
 *
 * 本组件只做三件事:① 注入 next-intl 词表(共享屏要 TFunction);② 注入当前主题;
 * ③ 给桌面一个可读宽度并声明 `scrollable={false}`(桌面文档参与页面级滚动,
 * 内层 ScrollView 在 auto 高度父容器里会塌成 0 高)。
 *
 * 页面只声明"这一页有几章、每章的 key 前缀是什么",不再重复排版与取词逻辑。
 */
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
  /** next-intl 命名空间,如 `legal.terms` */
  ns: string
  chapters?: LegalChapterSpec[]
  groups?: LegalGroupSpec[]
  introKey?: string
  titleKey?: string
  updatedKey?: string
}

export function SharedLegalDocPage({
  ns,
  chapters = [],
  groups,
  introKey,
  titleKey = 'title',
  updatedKey = 'lastUpdated',
}: SharedLegalDocPageProps) {
  // 共享屏签名要的是全局 TFunction;next-intl 的 t 在 headerless + updatedAtText 档下
  // 实际不会被调用,但仍要满足类型位。
  const t = useTranslations() as unknown as TFunction
  const tn = useTranslations(ns)
  const { resolvedTheme } = useTheme()

  const sections = useMemo<LegalDocSection[]>(
    () => chapters.map((chapter) => ({ title: tn(chapter.titleKey), body: tn(chapter.bodyKey) })),
    [chapters, tn],
  )

  const tagGroups = useMemo<LegalDocTagGroup[] | undefined>(() => {
    if (!groups) return undefined
    return groups.map((group) => ({
      title: tn(group.titleKey),
      intro: group.introKey ? tn(group.introKey) : undefined,
      tags: group.tagKeys.map((key) => tn(key)),
      danger: group.danger,
    }))
  }, [groups, tn])

  return (
    <div className="mx-auto w-full max-w-3xl">
      <LegalDocScreen
        t={t}
        title={tn(titleKey)}
        subtitle=""
        updatedAt=""
        updatedAtText={tn(updatedKey)}
        intro={introKey ? tn(introKey) : undefined}
        sections={sections}
        groups={tagGroups}
        onBack={() => {}}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        headerless
        scrollable={false}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
