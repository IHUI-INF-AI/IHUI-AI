// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Sparkles,
  Check,
  ArrowRight,
  MessageSquare,
  Code,
  FileText,
  Database,
  Brain,
  Users,
  Zap,
  Shield,
} from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { USE_CASES, USE_CASE_INDEX, type UseCase } from '@ihui/shared/data/use-cases'

// UseCasePage 等页面从这里取类型，避免再去 shared 深处 import
export type { UseCase }

/**
 * 图标名 -> lucide 图标（数据已下沉 @ihui/shared，共享层只存 iconName 字符串）。
 * App 端有同构映射（packages/app/src/features/use-cases/use-case-icons.ts）。
 */
const UC_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Check,
  MessageSquare,
  Code,
  FileText,
  Database,
  Brain,
  Users,
  Zap,
  Shield,
}

export function UseCaseContent({ useCaseId }: { useCaseId: UseCase['id'] }): React.JSX.Element {
  const uc = USE_CASES[useCaseId]
  const Icon = UC_ICONS[uc.iconName] ?? Sparkles

  return (
    <PageShell as="main" className="mx-auto w-full max-w-6xl">
      {/* Hero */}
      <section className="space-y-5 text-center">
        <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
          <Icon className="h-3.5 w-3.5 text-primary" />
          {uc.heroBadge}
        </div>
        <h1 className="text-4xl font-bold tracking-tight min-[768px]:text-5xl">
          {USE_CASE_INDEX.find((i) => i.id === uc.id)?.title}
        </h1>
        <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
          基于 IHUI AI 全栈 AI 操作系统搭建,Apache 2.0 开源,支持私有化。
        </p>
        <div className="flex flex-wrap items-center justify-center gap-6 pt-2">
          {uc.metrics.map((m) => (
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

      {/* 痛点 */}
      <section className="mt-16 rounded-lg border border-stroke-default bg-card p-3">
        <h2 className="page-heading">{uc.problemTitle}</h2>
        <ul className="mt-6 space-y-3">
          {uc.problems.map((p, i) => (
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

      {/* 解决方案 */}
      <section className="mt-16">
        <h2 className="text-center page-heading">{uc.solutionTitle}</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {uc.solutionPoints.map((sp, i) => (
            <div
              key={i}
              className="rounded-lg border border-stroke-default bg-card p-3 shadow-elevation-sm"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cta/10 section-title-sm text-primary">
                {i + 1}
              </div>
              <h3 className="mt-4 section-title">{sp.title}</h3>
              <p className="mt-2 text-body leading-relaxed text-muted-foreground">{sp.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 工作流程 */}
      <section className="mt-16">
        <h2 className="text-center page-heading">4 步落地</h2>
        <div className="mt-8 grid grid-cols-1 gap-4 min-[768px]:grid-cols-4">
          {uc.howItWorks.map((hw) => (
            <div key={hw.step} className="rounded-lg border border-stroke-default bg-card p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cta text-base font-semibold text-cta-foreground">
                {hw.step}
              </div>
              <h3 className="mt-4 text-base font-semibold">{hw.title}</h3>
              <p className="mt-2 text-body leading-relaxed text-muted-foreground">{hw.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 核心收益 */}
      <section className="mt-16 rounded-2xl border border-stroke-default bg-cta/5 p-3">
        <h2 className="text-center page-heading">核心收益</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
          {uc.benefits.map((b, i) => {
            const BIcon = UC_ICONS[b.iconName] ?? Zap
            return (
              <div key={i} className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-cta/10">
                  <BIcon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mt-3 text-base font-semibold">{b.title}</h3>
                <p className="page-subtitle">{b.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="mt-16 rounded-lg border border-stroke-default bg-card p-3 text-center">
        <Sparkles className="mx-auto h-10 w-10 text-primary" />
        <h2 className="mt-4 page-heading">开始你的 AI 用例</h2>
        <p className="mx-auto mt-2 max-w-xl text-body text-muted-foreground min-[768px]:text-base">
          注册即得 1000 积分,从用例模板一键 fork,5 分钟体验。
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link href="/sso/register">免费注册</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/use-cases">
              查看其他用例 <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
