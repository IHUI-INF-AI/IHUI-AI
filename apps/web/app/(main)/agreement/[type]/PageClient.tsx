// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { formatLocalYmd } from '@ihui/shared/utils/date-utils'

import { useMemo } from 'react'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Calendar, Loader2, Tag } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { htmlToBlocks } from '@ihui/shared/utils/agreement-html'
import {
  agreementFallbackTitle,
  normalizeAgreementType,
  toAgreementContentView,
  type AgreementPayload,
} from '@/lib/rn-pilot/agreement-view-model'

function formatEffectiveDate(value: string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  return formatLocalYmd(d)
}

/**
 * 协议详情页（Web 原生版，2026-12-20 收口）。
 * 正文与元信息全部使用 Web 设计系统组件渲染，保留原有取数、类型归一化与静态兜底口径。
 */
export default function AgreementTypePage() {
  const params = useParams<{ type: string }>()
  const rawType = params.type ?? ''
  const apiType = normalizeAgreementType(rawType)
  const t = useTranslations()

  const { data, isLoading } = useQuery({
    queryKey: ['agreement', apiType],
    queryFn: () =>
      apiOrThrow<AgreementPayload>(`/api/agreements/current?type=${encodeURIComponent(apiType)}`),
    retry: false,
  })

  const agreement = toAgreementContentView(data)
  const fallbackTitle = agreementFallbackTitle(apiType, rawType)
  const title = agreement?.title || fallbackTitle || t('agreement.userAgreement')
  const blocks = useMemo(() => (agreement ? htmlToBlocks(agreement.content) : []), [agreement])

  if (isLoading) {
    return (
      <PageShell backFallbackHref="/" className="mx-auto w-full max-w-4xl">
        <div className="flex items-center justify-center gap-2 py-12 text-body text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          {t('agreement.loading')}
        </div>
      </PageShell>
    )
  }

  if (!agreement) {
    const sections = [
      { title: t('agreementSections.sectionTerms'), body: t('agreementSections.sectionTermsBody') },
      {
        title: t('agreementSections.sectionRights'),
        body: t('agreementSections.sectionRightsBody'),
      },
      {
        title: t('agreementSections.sectionObligations'),
        body: t('agreementSections.sectionObligationsBody'),
      },
    ]
    return (
      <PageShell backFallbackHref="/" className="mx-auto w-full max-w-4xl space-y-5">
        <header className="space-y-2" data-testid="agreement-hero">
          <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
            IHUI AI
          </p>
          <h1 className="text-display font-semibold tracking-tight">{title}</h1>
          <p className="text-body text-muted-foreground">{t('agreement.subtitle')}</p>
        </header>
        <Card>
          <CardContent className="space-y-1 p-4 min-[640px]:p-4">
            <p className="text-body text-muted-foreground">{t('legalDoc.updatedAt')}: 2026-07-19</p>
          </CardContent>
        </Card>
        {sections.map((section) => (
          <Card key={section.title}>
            <CardContent className="space-y-2 p-4 min-[640px]:p-4">
              <h2 className="text-heading font-semibold">{section.title}</h2>
              <p className="whitespace-pre-line text-body leading-relaxed text-foreground/90">
                {section.body}
              </p>
            </CardContent>
          </Card>
        ))}
      </PageShell>
    )
  }

  return (
    <PageShell backFallbackHref="/" className="mx-auto w-full max-w-4xl space-y-5">
      <header className="space-y-2" data-testid="agreement-hero">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">{title}</h1>
        <p className="text-body text-muted-foreground">{t('agreement.subtitle')}</p>
      </header>

      {agreement.version || agreement.effectiveDate ? (
        <Card>
          <CardContent className="flex flex-col gap-2 p-4 min-[640px]:p-4">
            {agreement.version ? (
              <div className="flex items-center gap-2 text-body">
                <Tag className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">{t('agreement.version')}</span>
                <span>{agreement.version}</span>
              </div>
            ) : null}
            {agreement.effectiveDate ? (
              <div className="flex items-center gap-2 text-body">
                <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-muted-foreground">{t('agreement.effectiveDate')}</span>
                <span>{formatEffectiveDate(agreement.effectiveDate)}</span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="space-y-3 p-4 min-[640px]:p-4">
          {blocks.length === 0 ? (
            <p className="whitespace-pre-line text-body leading-relaxed text-foreground/90">
              {agreement.content}
            </p>
          ) : (
            blocks.map((block, index) => {
              if (block.type === 'heading') {
                const HeadingTag = `h${block.level}` as 'h1' | 'h2' | 'h3'
                return (
                  <HeadingTag
                    key={`heading-${index}`}
                    className={
                      block.level === 1
                        ? 'text-heading font-semibold'
                        : block.level === 2
                          ? 'text-title font-semibold'
                          : 'text-body font-semibold'
                    }
                  >
                    {block.text}
                  </HeadingTag>
                )
              }
              if (block.type === 'listItem') {
                return (
                  <div key={`list-${index}`} className="flex gap-2 text-body leading-relaxed">
                    <span className="shrink-0 text-muted-foreground">
                      {block.ordered ? `${block.index}.` : '•'}
                    </span>
                    <p className="flex-1">{block.text}</p>
                  </div>
                )
              }
              return (
                <p
                  key={`paragraph-${index}`}
                  className="text-body leading-relaxed text-foreground/90"
                >
                  {block.text}
                </p>
              )
            })
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
