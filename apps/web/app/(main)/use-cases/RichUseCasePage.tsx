// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { AlertTriangle, ArrowRight, Sparkles, Wrench } from 'lucide-react'

import { jsonLdHtml } from '@/lib/seo/json-ld'
import { PageShell } from '@/components/common'

export interface RichUseCaseMetric {
  value: string
  label: string
}

export interface RichUseCaseCapability {
  title: string
  desc: string
}

export interface RichUseCaseCase {
  title: string
  desc: string
}

export interface RichUseCaseTool {
  name: string
  purpose: string
}

export interface RichUseCaseContact {
  icon: LucideIcon
  label: string
}

export interface RichUseCasePageProps {
  jsonLd: unknown
  /** 是否显示返回按钮，本地化页面默认不显示 */
  backButton?: boolean
  icon: LucideIcon
  heroBadge: string
  title: string
  subtitle: string
  metrics: readonly RichUseCaseMetric[]
  /** 以下文案/列表来自 @ihui/shared 的 RichUseCaseConfig，字段本就可选：
   *  组件侧统一兜底，「有内容才渲染整段」，避免出现只有标题的空区块 */
  problemTitle?: string
  problems?: readonly string[]
  capabilitiesTitle?: string
  capabilities?: readonly RichUseCaseCapability[]
  casesTitle?: string
  cases?: readonly RichUseCaseCase[]
  toolchainTitle?: string
  toolchainDescription?: string
  toolchain?: readonly RichUseCaseTool[]
  ctaTitle?: string
  ctaDescription?: string
  ctaPrimaryLabel?: string
  ctaSecondaryLabel?: string
  contacts?: readonly RichUseCaseContact[]
}

/**
 * 增强型用例落地页共用骨架：Hero、痛点、能力、客户案例、技术栈、CTA 与联系入口。
 * 页面只保留 SEO 元数据、JSON-LD 与业务文案，版式与响应式断点统一在此维护。
 */
export function RichUseCasePage({
  jsonLd,
  backButton = true,
  icon: Icon,
  heroBadge,
  title,
  subtitle,
  metrics,
  problemTitle = '这些环节最耗时',
  problems = [],
  capabilitiesTitle,
  capabilities = [],
  casesTitle = '客户落地案例',
  cases = [],
  toolchainTitle = '技术栈与工具链',
  toolchainDescription = '',
  toolchain = [],
  ctaTitle = '用 IHUI AI 把这条路走通',
  ctaDescription = '',
  ctaPrimaryLabel = '免费注册',
  ctaSecondaryLabel = '查看其他用例',
  contacts = [],
}: RichUseCasePageProps) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <PageShell as="main" back={backButton} className="mx-auto w-full max-w-6xl">
        <section className="space-y-5 text-center">
          <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
            <Icon className="h-3.5 w-3.5 text-primary" />
            {heroBadge}
          </div>
          <h1 className="text-4xl font-bold tracking-tight min-[768px]:text-5xl">{title}</h1>
          <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
            {subtitle}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 pt-2">
            {metrics.map((m) => (
              <div key={m.label} className="text-center">
                <div className="text-display font-bold text-primary min-[768px]:text-3xl">
                  {m.value}
                </div>
                <div className="mt-1 text-label text-muted-foreground min-[768px]:text-body">
                  {m.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {problems.length > 0 && (
          <section className="mt-16 rounded-lg border border-stroke-default bg-card p-3">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 text-destructive" />
              <h2 className="page-heading">{problemTitle}</h2>
            </div>
            <ul className="mt-6 space-y-3">
              {problems.map((p, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 text-body leading-relaxed text-muted-foreground min-[768px]:text-base"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
                  {p}
                </li>
              ))}
            </ul>
          </section>
        )}

        {capabilities.length > 0 && (
          <section className="mt-16">
            <h2 className="text-center page-heading">
              {capabilitiesTitle ?? `${capabilities.length} 大核心能力`}
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {capabilities.map((c, i) => (
                <div
                  key={c.title}
                  className="rounded-lg border border-stroke-default bg-card p-3 shadow-elevation-sm"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cta/10 section-title-sm text-primary">
                    {i + 1}
                  </div>
                  <h3 className="mt-4 section-title">{c.title}</h3>
                  <p className="mt-2 text-body leading-relaxed text-muted-foreground">{c.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {cases.length > 0 && (
          <section className="mt-16 rounded-2xl border border-stroke-default bg-cta/5 p-3">
            <h2 className="text-center page-heading">{casesTitle}</h2>
            <div className="mt-8 grid grid-cols-1 gap-6 min-[768px]:grid-cols-3">
              {cases.map((cs, i) => (
                <div key={i} className="rounded-lg border border-stroke-default bg-card p-3">
                  <h3 className="text-base font-semibold">{cs.title}</h3>
                  <p className="mt-2 text-body leading-relaxed text-muted-foreground">{cs.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {toolchain.length > 0 && (
          <section className="mt-16">
            <div className="flex items-center justify-center gap-3">
              <Wrench className="h-6 w-6 text-primary" />
              <h2 className="text-center page-heading">{toolchainTitle}</h2>
            </div>
            {toolchainDescription && (
              <p className="mx-auto mt-3 max-w-3xl text-center text-body text-muted-foreground min-[768px]:text-base">
                {toolchainDescription}
              </p>
            )}
            <div className="mt-8 grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-4">
              {toolchain.map((t, i) => (
                <div key={i} className="rounded-lg border border-stroke-default bg-card p-3">
                  <h3 className="section-title-sm">{t.name}</h3>
                  <p className="mt-2 text-label leading-relaxed text-muted-foreground">
                    {t.purpose}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mt-16 rounded-lg border border-stroke-default bg-card p-3 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-primary" />
          <h2 className="mt-4 page-heading">{ctaTitle}</h2>
          <p className="mx-auto mt-2 max-w-xl text-body text-muted-foreground min-[768px]:text-base">
            {ctaDescription}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/sso/register"
              className="inline-flex h-11 items-center justify-center rounded-md bg-cta px-8 text-body font-medium text-cta-foreground hover:bg-cta/90"
            >
              {ctaPrimaryLabel}
            </Link>
            <Link
              href="/use-cases"
              className="inline-flex h-11 items-center justify-center rounded-md border border-stroke-field bg-background px-8 text-body font-medium hover:bg-accent"
            >
              {ctaSecondaryLabel} <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-label text-muted-foreground">
            {contacts.map((c) => {
              const ContactIcon = c.icon
              return (
                <span key={c.label} className="flex items-center gap-1.5">
                  <ContactIcon className="h-3.5 w-3.5" /> {c.label}
                </span>
              )
            })}
          </div>
        </section>
      </PageShell>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
