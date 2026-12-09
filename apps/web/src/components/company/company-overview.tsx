// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, Building2, Sparkles } from 'lucide-react'

import { Button } from '@ihui/ui-react'

import {
  CHIP,
  HERO_GLOW,
  HERO_ICON_GLYPH,
  HERO_ICON_TILE,
  HERO_SURFACE,
  ICON_BRICK,
  ICON_GLYPH,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  SECTION_COUNT,
  SECTION_DOT,
  SECTION_TITLE,
} from '@/components/layout/workspace-tokens'
import {
  COMPANY_DEPARTMENTS,
  COMPANY_PUBLIC_ASSETS,
  COMPANY_REGISTERED_PAGES,
  COMPANY_ROUTE_TOTAL,
  COMPANY_TOTAL_CAPABILITIES,
} from '@/data/company/departments'
import { COMPANY_ADMIN_PAGE_TOTAL, COMPANY_USER_PAGE_TOTAL, companyDeptRouteCount } from '@/data/company/route-catalog'

import { CompanyAiButton } from './company-ai-button'
import { useCompanyAccess } from './company-access'

const COMPANY_PROMPT = `请以我的公司 OPC 的总管身份，盘点 ${COMPANY_DEPARTMENTS.length} 个部门的现状：每个部门最强的能力、最该补的缺口，并按优先级给出本周要推进的 3 件事。第一件请直接开始执行，需要我确认的地方再问我。`

export function CompanyOverview() {
  const t = useTranslations('nav')
  const access = useCompanyAccess()

  return (
    <div className="space-y-6 px-4 py-6 min-[768px]:px-6 min-[768px]:py-8">
      <section className={`${HERO_SURFACE} p-6 min-[768px]:p-8`}>
        <div className={HERO_GLOW} aria-hidden />
        <div className="relative">
          <span className={CHIP}>
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
            <span>OPC · 一人公司</span>
          </span>
          <h1 className={`${PAGE_TITLE} mt-3`}>我的公司</h1>
          <p className={`${PAGE_DESCRIPTION} max-w-2xl`}>
            {COMPANY_DEPARTMENTS.length} 个部门，一套 AI 班子。你定方向，部门去执行；重复入口已在导航层归并为主入口，
            {COMPANY_ROUTE_TOTAL} 个页面一个都没删。
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <Link href="#departments">
                <span>部门大厅</span>
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/company/capabilities">能力库</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/company/capabilities?tab=pages">全部页面</Link>
            </Button>
            <CompanyAiButton prompt={COMPANY_PROMPT} label="让 AI 接手公司" />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 min-[1024px]:grid-cols-4">
        {[
          { label: '部门', value: COMPANY_DEPARTMENTS.length, suffix: '个' },
          { label: '能力', value: COMPANY_TOTAL_CAPABILITIES, suffix: '项' },
          { label: '用户页面', value: COMPANY_USER_PAGE_TOTAL, suffix: '个' },
          { label: '后台页面', value: COMPANY_ADMIN_PAGE_TOTAL, suffix: '个' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-stroke-default bg-card p-4 shadow-elevation-sm"
          >
            <p className="text-label text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-heading font-bold tabular-nums text-foreground">
              {item.value}
              <span className="ml-1 text-label font-normal text-muted-foreground">
                {item.suffix}
              </span>
            </p>
          </div>
        ))}
      </section>

      <p className="text-label text-muted-foreground">
        能力库已登记 {COMPANY_REGISTERED_PAGES} 个关键入口；{COMPANY_USER_PAGE_TOTAL}{' '}
        个用户页面已在能力库「全部页面」逐项可搜，长尾页面不再靠记 URL。
      </p>

      <section className="flex flex-wrap items-center gap-2 rounded-xl border border-stroke-subtle bg-muted/40 px-4 py-3">
        <span className="text-label font-semibold text-foreground">指挥链</span>
        <span className="inline-flex items-center gap-1.5 text-label text-muted-foreground">
          <Building2 className="h-3.5 w-3.5" aria-hidden />
          你（董事长）
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        <span className="text-label text-muted-foreground">AI 总管</span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        <span className="text-label text-muted-foreground">
          {COMPANY_DEPARTMENTS.length} 个部门
        </span>
        <span className="text-label text-muted-foreground">
          · 一个目标从总经办下发，部门各自执行并回传结果
        </span>
      </section>

      <section id="departments" className="scroll-mt-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className={SECTION_DOT} aria-hidden />
              <h2 className={SECTION_TITLE}>部门大厅</h2>
              <span className={SECTION_COUNT}>{COMPANY_DEPARTMENTS.length}</span>
            </div>
            <p className="mt-1 text-label text-muted-foreground">
              每个部门只保留一个主入口，内部能力按业务分组；点进去能看到该部门全部保留页面。
            </p>
          </div>
          <Link
            href="/company/capabilities"
            className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
          >
            <span>按能力检索</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {COMPANY_DEPARTMENTS.map((dept) => {
            const visibleCaps = dept.sections
              .flatMap((section) => section.capabilities)
              .filter((cap) => access.can(cap)).length
            const Icon = dept.icon
            return (
              <Link
                key={dept.id}
                href={`/company/departments/${dept.id}`}
                className="group flex h-full flex-col rounded-2xl border border-stroke-default bg-card p-5 shadow-elevation-sm transition-colors hover:border-stroke-strong"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`${ICON_BRICK} border border-stroke-subtle bg-primary/10 text-primary`}
                  >
                    <Icon className={ICON_GLYPH} />
                  </span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-label font-medium tracking-wide text-muted-foreground">
                    {dept.codename}
                  </span>
                </div>
                <h3 className="mt-4 text-heading font-bold text-foreground">{dept.name}</h3>
                <p className="mt-0.5 text-label text-muted-foreground">{dept.lead}</p>
                <p className="mt-2 line-clamp-2 text-label leading-relaxed text-muted-foreground">
                  {dept.summary}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-label">
                  <span className="text-muted-foreground">
                    {visibleCaps} 项能力 · {companyDeptRouteCount(dept.id)} 个页面
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden
                  />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className={SECTION_DOT} aria-hidden />
          <h2 className={SECTION_TITLE}>公司公共资产</h2>
          <span className={SECTION_COUNT}>{COMPANY_PUBLIC_ASSETS.length}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {COMPANY_PUBLIC_ASSETS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-1.5 rounded-md border border-stroke-subtle bg-card px-3 py-2 text-label text-foreground shadow-elevation-sm transition-colors hover:border-stroke-default"
            >
              <span>{t(item.labelKey)}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-stroke-subtle bg-muted/40 p-5">
        <div className="flex items-start gap-4">
          <span className={`${HERO_ICON_TILE} hidden sm:flex`}>
            <Building2 className={HERO_ICON_GLYPH} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-label font-semibold text-foreground">整合，不删页</h2>
            <p className="mt-1 text-label leading-relaxed text-muted-foreground">
              技能与工具、经营看板、教育三套后台、内容社区、对话工作台、设置账户、智能体调试、会员积分、应用广场、多平台发布等重复入口，已在导航层归并为一个主入口
              + 内页 / 角色视图 / 运维台；原页面全部保留，可从能力卡展开或沿原 URL 进入。
              <span className="text-foreground"> 0 删除、0 404、能力 100% 保留。</span>
            </p>
            <p className="mt-2 text-label text-muted-foreground">
              共 {COMPANY_TOTAL_CAPABILITIES} 项能力，覆盖 {COMPANY_DEPARTMENTS.length}{' '}
              个部门；能力卡可展开该能力已登记的保留页面，全部 {COMPANY_USER_PAGE_TOTAL}{' '}
              个用户页面还可在能力库「全部页面」按部门逐项查，未登记的页面不再靠记忆 URL。
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
