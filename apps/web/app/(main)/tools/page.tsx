// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 工具中心（Web 原生版，2026-12-20 收口）。
 *
 * 工具清单唯一真相源是 `GET /api/tools`（与移动端同一接口），页面不再手写一份
 * 静态工具表，避免 Web 只有 3 个入口、移动端却能看到后台新增或种子里的其余工具。
 * 页面、分类区块与卡片全部使用 Web 端设计系统渲染。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight, Wrench, Zap } from 'lucide-react'

import { ListPager, PageShell } from '@/components/common'
import {
  TapTarget, Button, Card } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

type ToolCategory = 'ai' | 'efficiency'

interface ToolRow {
  id: string
  name: string
  description: string
  url: string
  category: ToolCategory
}

interface ToolListPayload {
  list?: Array<{
    id?: unknown
    name?: unknown
    description?: unknown
    url?: unknown
    category?: unknown
  }>
  total?: number
  page?: number
  pageSize?: number
}

const PAGE_SIZE = 24

const KNOWN_CATEGORIES = new Set<ToolCategory>(['ai', 'efficiency'])

const CATEGORIES: {
  key: ToolCategory
  labelKey: 'categoryAi' | 'categoryEfficiency'
  Icon: typeof Zap
}[] = [
  { key: 'ai', labelKey: 'categoryAi', Icon: Zap },
  { key: 'efficiency', labelKey: 'categoryEfficiency', Icon: Wrench },
]

/** 接口行 → 页面行：缺 id/name 或分类不在两档内的脏数据直接丢弃（与移动端同口径）。 */
function mapToolRows(payload: ToolListPayload | undefined): ToolRow[] {
  const list = Array.isArray(payload?.list) ? payload.list : []
  const rows: ToolRow[] = []
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') continue
    const category = item.category as ToolCategory | undefined
    if (!category || !KNOWN_CATEGORIES.has(category)) continue
    rows.push({
      id: item.id,
      name: item.name,
      description: typeof item.description === 'string' ? item.description : '',
      url: typeof item.url === 'string' ? item.url : '',
      category,
    })
  }
  return rows
}

export default function ToolsPage() {
  const t = useTranslations()
  const tdt = useTranslations('dataTable')
  const router = useRouter()
  const [tools, setTools] = React.useState<ToolRow[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<ToolListPayload>(`/api/tools?page=${page}&pageSize=${PAGE_SIZE}`)
      if (!res.success) {
        setError(true)
        setTools([])
        return
      }
      const list = mapToolRows(res.data)
      setTools(list)
      setTotal(Number(res.data.total ?? list.length))
    } catch {
      setError(true)
      setTools([])
    } finally {
      setLoading(false)
    }
  }, [page])

  React.useEffect(() => {
    void load()
  }, [load])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  React.useEffect(() => {
    if (!loading && !error && page > totalPages) setPage(totalPages)
  }, [error, loading, page, totalPages])

  const openTool = (tool: ToolRow) => {
    if (!tool.url) return
    if (tool.url.startsWith('/')) router.push(tool.url)
    else window.open(tool.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <PageShell back={false} className="mx-auto w-full max-w-5xl space-y-7">
      <div className="space-y-1">
        <h1 className="text-display font-semibold tracking-tight">{t('toolsPage.title')}</h1>
        <p className="text-body text-muted-foreground">{t('toolsPage.subtitle')}</p>
      </div>

      {loading ? (
        <p className="rounded-lg bg-muted px-4 py-10 text-center text-body text-muted-foreground">
          {t('common.loading')}
        </p>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-lg bg-muted px-4 py-8 text-center"
        >
          <p className="text-body text-muted-foreground">{t('toolsPage.fetchFailed')}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : (
        <>
          {CATEGORIES.map(({ key, labelKey, Icon }) => {
            const items = tools.filter((item) => item.category === key)
            return (
              <section key={key} data-testid={`tools-section-${key}`} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-heading font-semibold">{t(`toolsPage.${labelKey}`)}</h2>
                </div>

                {items.length === 0 ? (
                  <p className="rounded-lg bg-muted px-4 py-6 text-center text-body text-muted-foreground">
                    {t('toolsPage.empty')}
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((tool) => (
                      <TapTarget asChild><Card
                        key={tool.id}
                        role="button"
                        tabIndex={0}
                        data-testid={`tool-card-${tool.id}`}
                        aria-label={tool.name}
                        className="flex cursor-pointer flex-row items-center gap-3 p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-focus"
                        onClick={() => openTool(tool)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            openTool(tool)
                          }
                        }}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 space-y-0.5">
                          <span className="block truncate text-body font-medium">{tool.name}</span>
                          <span className="line-clamp-2 block text-label text-muted-foreground">
                            {tool.description}
                          </span>
                        </span>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </Card></TapTarget>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
          {totalPages > 1 && (
            <ListPager
              summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
              page={page}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
              prevLabel={tdt('prevPageAriaLabel')}
              nextLabel={tdt('nextPageAriaLabel')}
            />
          )}
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
