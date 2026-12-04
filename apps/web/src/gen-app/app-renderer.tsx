// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 结构化 AppSpec 页面渲染器：多页面寻址、主题作用域、标准区块注册表。

'use client'

import * as React from 'react'
import { ArrowLeft, CircleAlert, Compass, LayoutGrid } from 'lucide-react'

import type { GenAppBlock } from '@ihui/shared/gen-app'
import type { GenAppApiCollection, GenAppDetail, GenAppMode } from './types'
import { GenAppRenderProvider } from './render-context'
import { CustomSandboxBlock } from './custom-sandbox'
import {
  BlockFallback,
  ButtonBlock,
  CardGridBlock,
  ChartBlock,
  DividerBlock,
  EmptyAppState,
  FormBlock,
  HeroBlock,
  ImageBlock,
  NavBlock,
  PageNav,
  RecordDetailBlock,
  RecordListBlock,
  RichTextBlock,
  StatBlock,
  TableBlock,
  TextBlock,
  VideoBlock,
} from './blocks'
import { findPage, normalizePath, parseAppSpec, themeStyle } from './spec'

function renderBlock(block: GenAppBlock, index: number): React.ReactNode {
  if (block.hidden) return null
  switch (block.type) {
    case 'hero':
      return <HeroBlock block={block} />
    case 'text':
      return <TextBlock block={block} />
    case 'rich_text':
    case 'markdown':
      return <RichTextBlock block={block} />
    case 'image':
      return <ImageBlock block={block} />
    case 'video':
      return <VideoBlock block={block} />
    case 'card_grid':
      return <CardGridBlock block={block} />
    case 'divider':
      return <DividerBlock />
    case 'nav':
    case 'tabs':
      return <NavBlock block={block} />
    case 'form':
      return <FormBlock block={block} />
    case 'record_list':
      return <RecordListBlock block={block} />
    case 'record_detail':
      return <RecordDetailBlock block={block} />
    case 'table':
      return <TableBlock block={block} />
    case 'chart':
      return <ChartBlock block={block} />
    case 'stat':
      return <StatBlock block={block} />
    case 'button':
      return <ButtonBlock block={block} />
    case 'modal':
      return <TextBlock block={block} />
    case 'custom_html':
    case 'custom_react':
      return <CustomSandboxBlock block={block} />
    default:
      return <BlockFallback type={String((block as { type?: string }).type ?? index)} />
  }
}

export function AppRenderer({
  app,
  mode,
  role,
  collections,
  pagePath,
}: {
  app: GenAppDetail
  mode: GenAppMode
  role: 'owner' | 'data_manager' | 'visitor'
  collections: GenAppApiCollection[]
  pagePath: string
}) {
  const parsed = React.useMemo(() => parseAppSpec(app.spec), [app.spec])
  if (!parsed.spec) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="font-[weight:inherit] rounded-2xl border border-rose-200 bg-rose-50 p-5 text-body text-rose-700">
          <div className="flex items-center gap-2 font-semibold">
            <CircleAlert className="h-4 w-4" />
            AppSpec 校验失败
          </div>
          <p className="mt-2 whitespace-pre-wrap leading-6">{parsed.error}</p>
        </div>
      </div>
    )
  }
  const spec = parsed.spec
  const page = findPage(spec, pagePath)
  const base = mode === 'edit' ? `/apps/${app.id}` : `/s/${app.shortCode}`
  const hasHero = page?.blocks.some((block) => block.type === 'hero' && !block.hidden)

  if (!page) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 p-10 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--gen-primary-soft)] text-[var(--gen-primary)]">
          <Compass className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-heading font-semibold text-slate-900">页面不存在</h1>
          <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
            地址 `/ {pagePath}` 没有匹配到这个应用的页面。
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {spec.pages.map((item) => (
            <a
              key={item.id}
              href={item.path ? `${base}/${normalizePath(item.path)}` : base}
              className="font-[weight:inherit] rounded-full border border-[var(--gen-border)] bg-white px-3 py-1.5 text-body text-slate-600 hover:bg-[var(--gen-primary-soft)]"
            >
              {item.title}
            </a>
          ))}
        </div>
      </div>
    )
  }

  return (
    <GenAppRenderProvider app={app} mode={mode} role={role} collections={collections}>
      <div
        className="min-h-full bg-[radial-gradient(circle_at_top_left,var(--gen-primary-soft),transparent_42%)]"
        style={themeStyle(spec)}
      >
        {spec.pages.length > 1 && (
          <div className="sticky top-0 z-20 border-b border-[var(--gen-border)] bg-white/85 backdrop-blur">
            <PageNav pages={spec.pages} currentPath={page.path} base={base} />
          </div>
        )}
        <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
          {!hasHero && (
            <header className="px-1 py-3">
              <div className="flex items-center gap-2 text-label font-medium text-[var(--gen-primary)]">
                <LayoutGrid className="h-3.5 w-3.5" />
                {spec.name}
              </div>
              <h1 className="mt-2 text-display font-bold tracking-tight text-slate-900 sm:text-3xl">
                {page.title}
              </h1>
              {spec.description && (
                <p className="font-[weight:inherit] mt-2 max-w-3xl text-body leading-6 text-slate-500">
                  {spec.description}
                </p>
              )}
            </header>
          )}
          {page.blocks.length === 0 ? (
            <EmptyAppState message="这个页面还没有配置区块" />
          ) : (
            page.blocks.map((block, index) => (
              <React.Fragment key={block.id || `${page.id}-${index}`}>
                {renderBlock(block, index)}
              </React.Fragment>
            ))
          )}
          <footer className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 border-t border-[var(--gen-border)] py-5 text-label text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <LayoutGrid className="h-3.5 w-3.5" />
              {spec.name} · 由 IHUI AI 生成
            </span>
            <span>
              {mode === 'edit' ? '编辑预览' : '公开页'} · v{app.publishedVersion || app.version}
            </span>
          </footer>
        </div>
      </div>
    </GenAppRenderProvider>
  )
}

export function AppNotFound({ message = '应用不存在或还没有发布' }: { message?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <CircleAlert className="h-7 w-7" />
      </div>
      <div>
        <h1 className="text-heading font-semibold text-slate-900">打不开这个应用</h1>
        <p className="font-[weight:inherit] mt-1 max-w-md text-body text-slate-500">{message}</p>
      </div>
      <a
        href="/app-square"
        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-body font-medium text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        去应用广场
      </a>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
