// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 聊天内的生成式应用结果卡：方案/已生成项目 + 打开工作区 + 公开链接。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowUpRight,
  Check,
  Copy,
  Database,
  ExternalLink,
  LayoutGrid,
  Layers3,
  Sparkles,
} from 'lucide-react'
import { Button } from '@ihui/ui-react'

type GenAppPlanPage = {
  title?: string
  path?: string
  kind?: string
  blocks?: string[]
}

type GenAppPlanCollection = {
  key?: string
  name?: string
  fields?: Array<{ key?: string; name?: string; type?: string; required?: boolean }>
}

type GenAppToolResult = {
  ok?: boolean
  tool?: string
  app?: {
    id?: string
    name?: string
    shortCode?: string
    status?: string
    pageCount?: number
    collectionCount?: number
  }
  plan?: {
    summary?: string
    pages?: GenAppPlanPage[]
    collections?: GenAppPlanCollection[]
    appName?: string
  }
  workspacePath?: string
  publicPath?: string
  publishWarning?: string
  message?: string
}

function asResult(value: unknown): GenAppToolResult | null {
  if (!value || typeof value !== 'object') return null
  return value as GenAppToolResult
}

export function GenAppResultCard({ result }: { result: unknown }) {
  const t = useTranslations('genAppResult')
  const data = asResult(result)
  const [copied, setCopied] = React.useState(false)
  // 剪贴板被策略禁用(非 https 环境、无权限、WebView 拦截)时的兜底:
  // 不弹原生 prompt(门 47 禁 alert/confirm/prompt,且在 Electron/WebView 里还会被拦),
  // 改成露出一只只读输入框,用户点一下即全选、自己按 Ctrl+C。
  const [copyFallback, setCopyFallback] = React.useState('')

  if (!data || data.ok === false) return null
  const app = data.app
  const plan = data.plan
  if (!app?.id && !plan?.pages?.length) return null

  const title = app?.name || plan?.appName || t('defaultTitle')
  const pages = plan?.pages ?? []
  const collections = plan?.collections ?? []
  const workspacePath = data.workspacePath || (app?.id ? `/apps/${app.id}` : '')
  const publicPath = data.publicPath || (app?.shortCode ? `/s/${app.shortCode}` : '')

  const copyPublic = async () => {
    if (!publicPath) return
    const absolute = publicPath.startsWith('http')
      ? publicPath
      : `${window.location.origin}${publicPath}`
    try {
      await navigator.clipboard.writeText(absolute)
      setCopied(true)
      setCopyFallback('')
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopyFallback(absolute)
    }
  }

  return (
    <section className="mt-2 overflow-hidden rounded-lg bg-gradient-to-br from-white via-emerald-50/40 to-white shadow-elevation-sm">
      <header className="flex items-start gap-3 border-b px-4 py-3.5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-elevation-sm">
          <Sparkles className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate section-title-sm text-slate-900">{title}</h3>
            <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-badge font-medium text-emerald-700">
              {app?.status === 'published' ? t('published') : t('planBadge')}
            </span>
          </div>
          <p className="font-[weight:inherit] mt-1 line-clamp-2 text-label leading-5 text-slate-500">
            {plan?.summary || data.message || t('defaultSummary')}
          </p>
        </div>
      </header>

      <div className="space-y-3 px-4 py-3.5">
        {pages.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-caption font-medium text-slate-500">
              <Layers3 className="h-3.5 w-3.5 text-emerald-600" />
              {t('pageCount', { count: pages.length })}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {pages.slice(0, 8).map((page, index) => (
                <span
                  key={`${page.path ?? page.title ?? index}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-line-container bg-white px-2 py-1 text-caption text-slate-600"
                >
                  <LayoutGrid className="h-3 w-3 text-slate-400" />
                  {page.title || page.path || t('pageDefault', { index: index + 1 })}
                </span>
              ))}
              {pages.length > 8 && (
                <span className="px-1 py-1 text-caption text-slate-400">+{pages.length - 8}</span>
              )}
            </div>
          </div>
        )}

        {collections.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-caption font-medium text-slate-500">
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              {t('collections')}
            </div>
            <div className="space-y-1.5">
              {collections.map((collection) => (
                <div
                  key={collection.key ?? collection.name}
                  className="flex flex-wrap items-center gap-1.5 rounded-lg bg-white px-2.5 py-2"
                >
                  <span className="text-caption font-medium text-slate-700">
                    {collection.name || collection.key}
                  </span>
                  {(collection.fields ?? []).slice(0, 6).map((field) => (
                    <span
                      key={field.key ?? field.name}
                      className="rounded bg-slate-50 px-1.5 py-0.5 text-badge text-slate-500"
                    >
                      {field.name || field.key}
                      {field.required ? ' *' : ''}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {data.publishWarning && (
          <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-caption leading-5 text-amber-700">
            {t('publishWarning', { warning: data.publishWarning ?? '' })}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {workspacePath && (
            <Link
              href={workspacePath}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-label font-medium text-white shadow-elevation-sm transition hover:bg-emerald-700"
            >
              {t('openWorkspace')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
          {publicPath && (
            <>
              <Link
                href={publicPath}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-container bg-white px-3 py-2 text-label font-medium text-slate-700 transition hover:text-emerald-700"
              >
                {t('openPublic')}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <Button
                variant="bare"
                type="button"
                onClick={() => void copyPublic()}
                className="h-auto inline-flex items-center gap-1.5 rounded-xl border border-line-container bg-white px-3 py-2 text-label font-medium text-slate-500 transition hover:text-emerald-700"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? t('copied') : t('copyLink')}
              </Button>
            </>
          )}
        </div>
        {copyFallback && (
          <input
            readOnly
            aria-label={t('publicLinkAria')}
            value={copyFallback}
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => event.currentTarget.select()}
            className="w-full rounded-md bg-amber-50 px-2.5 py-2 text-caption text-amber-800"
          />
        )}
        {!app?.id && (
          <p className="text-caption text-slate-400">
            {t('previewNote')}
          </p>
        )}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
