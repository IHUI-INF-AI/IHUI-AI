// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { fetchMentions, fetchSymbols, fetchTableSchema } from '@/lib/context-api'
import { MentionSearch } from '@/components/context/MentionSearch'
import { SymbolSearchResult } from '@/components/context/SymbolSearchResult'
import { cn } from '@/lib/utils'
import type { ContextType, Mention, SymbolResult, TableSchema } from '@ihui/shared/context/index'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { ErrorState } from '@/components/common/ErrorState'

export default function ContextMentionsPage() {
  // 2026-10-15 登录态门(与 context/page.tsx 同型):/api/context/* 后端 JWT 鉴权,
  // 未就绪/未登录不发注定 401 的查询
  const { allow } = useAuthGate()
  const t = useTranslations('contextHub')
  const [activeType, setActiveType] = React.useState<ContextType>('file')
  const [query, setQuery] = React.useState('')
  const [selected, setSelected] = React.useState<Mention | null>(null)

  const debouncedQ = useDebounced(query, 300)

  const mentionsQ = useQuery({
    queryKey: ['context', 'mentions', activeType, debouncedQ],
    queryFn: () => fetchMentions(debouncedQ, activeType, 30),
    enabled: allow && activeType !== 'symbol' && (debouncedQ.length > 0 || activeType !== 'file'),
  })

  const symbolsQ = useQuery({
    queryKey: ['context', 'symbols', debouncedQ],
    queryFn: () => fetchSymbols(debouncedQ, 30),
    enabled: allow && activeType === 'symbol' && debouncedQ.length > 0,
  })

  const schemaQ = useQuery({
    queryKey: ['context', 'schema', selected?.id],
    queryFn: () => fetchTableSchema(selected!.label),
    enabled: allow && activeType === 'database' && !!selected?.label,
  })

  const symbolDetail: SymbolResult | null = React.useMemo(() => {
    if (activeType !== 'symbol' || !selected) return null
    return symbolsQ.data?.symbols.find((s) => s.id === selected.id) ?? null
  }, [activeType, selected, symbolsQ.data])

  const results = mentionsQ.data?.mentions ?? []
  const symbols = symbolsQ.data?.symbols ?? []
  const total = activeType === 'symbol' ? symbols.length : (mentionsQ.data?.total ?? 0)
  const isLoading = mentionsQ.isLoading || symbolsQ.isLoading

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <div>
        <Link
          href="/context"
          className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          {t('backToOverview')}
        </Link>
        <h1 className="mt-1 text-heading font-bold tracking-tight">{t('mentionsTitle')}</h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('mentionsSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-body">{t('searchCard')}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <MentionSearch
              activeType={activeType}
              onTypeChange={(t) => {
                setActiveType(t)
                setSelected(null)
              }}
              query={query}
              onQueryChange={setQuery}
              results={activeType === 'symbol' ? [] : results}
              isLoading={isLoading}
              error={
                activeType !== 'symbol' && mentionsQ.error
                  ? (mentionsQ.error as Error).message
                  : null
              }
              onRetry={() => void mentionsQ.refetch()}
              total={total}
              onSelect={setSelected}
              selectedId={selected?.id}
            />
            {activeType === 'symbol' && (
              <div className="mt-3 max-h-[420px] space-y-1.5 overflow-y-auto">
                {symbolsQ.error ? (
                  <ErrorState
                    dense
                    message="符号搜索失败"
                    hint={(symbolsQ.error as Error).message}
                    onRetry={() => void symbolsQ.refetch()}
                  />
                ) : symbols.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center text-body text-muted-foreground">
                    <span>
                      {isLoading
                        ? t('searching')
                        : debouncedQ.length === 0
                          ? t('symbolHint')
                          : t('noResult')}
                    </span>
                    {!isLoading && debouncedQ.length > 0 ? (
                      <AiAssistButton
                        ctx={{
                          channel: 'search',
                          errorCode: 'context.mentions_empty',
                          errorText: debouncedQ,
                        }}
                      />
                    ) : null}
                  </div>
                ) : (
                  symbols.map((s) => (
                    <SymbolSearchResult
                      key={s.id}
                      symbol={s}
                      selected={selected?.id === s.id}
                      onSelect={(sym) =>
                        setSelected({
                          id: sym.id,
                          type: 'symbol',
                          label: sym.name,
                          detail: sym.filePath,
                          insertText: sym.name,
                        })
                      }
                    />
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-body">{t('detailCard')}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {!selected ? (
              <div className="py-8 text-center text-body text-muted-foreground">
                {t('detailHint')}
              </div>
            ) : (
              <DetailPanel
                mention={selected}
                schema={schemaQ.data}
                isLoadingSchema={schemaQ.isLoading}
                schemaError={schemaQ.error ? (schemaQ.error as Error).message : null}
                onRetrySchema={() => void schemaQ.refetch()}
                symbol={symbolDetail}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function DetailPanel({
  mention,
  schema,
  isLoadingSchema,
  schemaError,
  onRetrySchema,
  symbol,
}: {
  mention: Mention
  schema?: TableSchema
  isLoadingSchema: boolean
  schemaError: string | null
  onRetrySchema: () => void
  symbol: SymbolResult | null
}) {
  const t = useTranslations('contextHub')
  return (
    <div className="space-y-3">
      <div>
        <span
          className={cn(
            'inline-block rounded-md px-1.5 py-0.5 text-size-badge font-medium',
            'bg-muted text-muted-foreground',
          )}
        >
          {mention.type}
        </span>
        <p className="mt-1.5 text-body font-medium">{mention.label}</p>
        {mention.detail && (
          <p className="mt-0.5 text-label text-muted-foreground break-all">{mention.detail}</p>
        )}
      </div>

      <div>
        <p className="text-label font-medium text-muted-foreground">insertText</p>
        <code className="mt-1 block w-full rounded-md bg-muted px-2 py-1.5 text-label break-all">
          {mention.insertText}
        </code>
      </div>

      {symbol && (
        <div className="rounded-md p-2.5 text-label">
          <p className="font-medium">{symbol.name}</p>
          <p className="mt-0.5 text-muted-foreground">
            {symbol.filePath}:{symbol.line}
          </p>
          {symbol.detail && <p className="mt-1 text-muted-foreground">{symbol.detail}</p>}
        </div>
      )}

      {mention.type === 'database' &&
        (isLoadingSchema ? (
          <div className="flex items-center gap-2 text-label text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            {t('loadingSchema')}
          </div>
        ) : schemaError ? (
          <ErrorState
            dense
            message={t('schemaFailed')}
            hint={schemaError}
            onRetry={onRetrySchema}
          />
        ) : schema ? (
          <div>
            <p className="text-label font-medium text-muted-foreground">
              {t('schemaCols', { count: schema.columns.length })}
            </p>
            <div className="mt-1 max-h-[280px] overflow-y-auto rounded-md">
              <div className="overflow-x-auto">
                <table className="w-full text-label">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-2 py-1 text-left font-medium">{t('colName')}</th>
                      <th className="px-2 py-1 text-left font-medium">{t('colType')}</th>
                      <th className="px-2 py-1 text-center font-medium">{t('colNullable')}</th>
                      <th className="px-2 py-1 text-center font-medium">{t('colPrimary')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schema.columns.map((c) => (
                      <tr key={c.name} className="">
                        <td className="px-2 py-1 font-mono">{c.name}</td>
                        <td className="px-2 py-1 text-muted-foreground">{c.type}</td>
                        <td className="px-2 py-1 text-center">{c.nullable ? '✓' : '—'}</td>
                        <td className="px-2 py-1 text-center">{c.primaryKey ? '✓' : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-label text-muted-foreground">{t('schemaFailed')}</p>
        ))}
    </div>
  )
}

function useDebounced<T>(value: T, delay = 300): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
