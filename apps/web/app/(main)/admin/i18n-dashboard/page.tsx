// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Globe, AlertCircle, Clock, Loader2, ArrowRight } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { CHART_BLUE } from '@ihui/design-tokens'
import { RingChart } from './RingChart'
import { EMPTY, LOCALE_COLORS, fmtTime } from './helpers'
import type { I18nOverview } from './types'
import { PageShell } from '@/components/common'

export default function I18nDashboardPage() {
  const { data, isLoading, error } = useQuery<I18nOverview>({
    queryKey: ['i18n', 'overview'],
    queryFn: async () => {
      const r = await fetchApi<I18nOverview>('/api/admin/i18n-dashboard')
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    staleTime: 60_000,
  })

  const d = data ?? EMPTY
  // 零守卫:EMPTY/接口失败时 languages 为 [],0/0=NaN 会上屏 ⇒ 如实给 '—'(同仓 crew/learn 等看板口径)
  const avgCompletion =
    d.languages.length > 0
      ? Math.round(d.languages.reduce((s, l) => s + l.completion, 0) / d.languages.length)
      : null
  const avgCompletionText = avgCompletion === null ? '—' : `${avgCompletion}%`

  return (
    <PageShell adminSurface className="mx-auto w-full max-w-6xl space-y-4">
      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-body text-destructive">
          i18n 数据加载失败:{(error as Error).message}
        </div>
      )}
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Globe className="h-6 w-6 text-primary" />
          <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            国际化数据看板
          </h1>
        </div>
        <p className="text-label text-muted-foreground">
          5 种语言翻译进度概览 · 平均完成度 {avgCompletionText}
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">语言数量</CardTitle>
            <Globe className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-display font-bold">{d.languages.length}</div>
            <p className="text-label text-muted-foreground">支持的语言种类</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">
              缺失 Key 总数
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-display font-bold text-amber-600">{d.totalMissing}</div>
            <p className="text-label text-muted-foreground">待翻译 Key 总量</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">
              平均完成度
            </CardTitle>
            <Clock className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-display font-bold text-emerald-600">{avgCompletionText}</div>
            <p className="text-label text-muted-foreground">所有语言平均</p>
          </CardContent>
        </Card>
      </section>

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中...
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {d.languages.map((lang) => (
            <Card key={lang.locale}>
              <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
                <RingChart
                  value={lang.completion}
                  color={LOCALE_COLORS[lang.locale] ?? CHART_BLUE}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{lang.name}</span>
                    <span className="text-label text-muted-foreground">{lang.locale}</span>
                  </div>
                  <div className="flex items-center gap-3 text-label text-muted-foreground">
                    <span>已翻译 {lang.translated}</span>
                    <span>缺失 {lang.missing}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                    <div
                      className="h-full rounded-md"
                      style={{
                        width: `${lang.completion}%`,
                        background: LOCALE_COLORS[lang.locale] ?? CHART_BLUE,
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">最近更新</h2>
          <Link
            href="/admin/i18n-dashboard/missing"
            className="inline-flex items-center gap-1 text-body text-primary transition-colors hover:opacity-80"
          >
            查看缺失列表
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <Card>
          <CardContent className="space-y-2 p-0">
            {d.recentUpdates.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30"
              >
                <span
                  className="shrink-0 rounded px-1.5 py-0.5 text-label font-medium"
                  style={{
                    background: `${LOCALE_COLORS[u.locale] ?? CHART_BLUE}20`,
                    color: LOCALE_COLORS[u.locale] ?? CHART_BLUE,
                  }}
                >
                  {u.locale}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-body">{u.key}</span>
                <span className="shrink-0 text-label text-muted-foreground">{u.namespace}</span>
                <span className="shrink-0 text-label text-muted-foreground">
                  {fmtTime(u.updatedAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
