// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  FileText,
  Image,
  Mic,
  Video,
  Factory,
  GraduationCap,
  Stethoscope,
  Building2,
  Headphones,
  Settings,
  Lightbulb,
  Briefcase,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Card, CardContent } from '@ihui/ui-react'

interface ToolItem {
  icon: React.ComponentType<{ className?: string }>
  labelKey: string
}

const CATEGORIES: { titleKey: string; items: ToolItem[] }[] = [
  {
    titleKey: 'general',
    items: [
      { icon: FileText, labelKey: 'textGeneration' },
      { icon: Image, labelKey: 'imageGeneration' },
      { icon: Mic, labelKey: 'voiceProcessing' },
      { icon: Video, labelKey: 'videoGeneration' },
    ],
  },
  {
    titleKey: 'industry',
    items: [
      { icon: Factory, labelKey: 'manufacturing' },
      { icon: GraduationCap, labelKey: 'education' },
      { icon: Stethoscope, labelKey: 'healthcare' },
      { icon: Building2, labelKey: 'government' },
    ],
  },
  {
    titleKey: 'function',
    items: [
      { icon: Headphones, labelKey: 'marketingService' },
      { icon: Settings, labelKey: 'productionManufacturing' },
      { icon: Lightbulb, labelKey: 'rdInnovation' },
      { icon: Briefcase, labelKey: 'officeCollaboration' },
    ],
  },
]

const PARTNERS = [
  '火山引擎',
  '阿里云',
  '腾讯云',
  '九章智算云',
  '致远互联',
  'OpenAI',
  '百度智能云',
  '华为云',
]

/**
 * 工具分类 i18n key 静态映射表:categories.${titleKey} — 用于消除 `t(\`categories.${var}\`)` 动态拼接
 */
const CATEGORY_KEY: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.titleKey, `categories.${c.titleKey}`]),
)

/** i18n 静态映射表 — 用于消除 `t(\`items.${var}\`)` 动态拼接 */
const ITEM_KEY: Record<string, string> = Object.fromEntries(
  CATEGORIES.flatMap((c) => c.items.map((i) => [i.labelKey, `items.${i.labelKey}`])),
)

export function ToolsSection() {
  const t = useTranslations('enterpriseTools')

  return (
    <section className="space-y-4">
      <div className="text-label font-medium uppercase tracking-wider text-muted-foreground">
        {t('sectionLabel')}
      </div>
      <div className="space-y-2">
        <h2 className="text-heading font-bold tracking-tight">{t('title')}</h2>
        <p className="text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-3">
        {CATEGORIES.map((cat) => (
          <Card key={cat.titleKey}>
            <CardContent className="min-[640px]:p-3 space-y-3 p-3">
              <h3 className="section-title-sm tracking-tight">
                {t(CATEGORY_KEY[cat.titleKey] ?? 'categories.unknown')}
              </h3>
              <div className="grid grid-cols-1 gap-2 min-[768px]:grid-cols-2">
                {cat.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.labelKey}
                      className="flex items-center gap-2 rounded-md border border-stroke-default bg-muted/30 px-2.5 py-2 text-body transition-colors hover:bg-accent"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span>{t(ITEM_KEY[item.labelKey] ?? 'items.unknown')}</span>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 p-3">
          <h3 className="mb-3 section-title-sm tracking-tight">{t('partnersTitle')}</h3>
          <div className="flex flex-wrap gap-2">
            {PARTNERS.map((name) => (
              <div
                key={name}
                className="flex items-center gap-2 rounded-md border border-stroke-default bg-muted/30 px-3 py-1.5 text-body transition-colors hover:bg-accent"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-label font-bold text-primary">
                  {name[0]}
                </span>
                <span>{name}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
