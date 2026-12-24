// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Coins, ExternalLink, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { libraryRequest } from './agent-library-types'
import type { RelayImportBalanceResult, RelayImportProviderView } from './relay-import-types'

function formatBalanceValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function formatBalanceResult(result: RelayImportBalanceResult): string {
  const matches = result.matches
  if (matches?.length && (matches.length > 1 || matches.some((m) => m.label || m.kind))) {
    return matches
      .map((m) => `${m.label ? `${m.label}：` : ''}${formatBalanceValue(m.value)}`)
      .join(' · ')
  }
  return formatBalanceValue(result.value)
}

/** 已由导入链接添加的 provider 列表：展示本地图标、官网与实时余额查询（2026-12-21，第 167 批）。 */
export function RelayImportProviders() {
  const [balances, setBalances] = React.useState<Record<string, RelayImportBalanceResult>>({})
  const [busy, setBusy] = React.useState<string | null>(null)
  const q = useQuery({
    queryKey: ['admin', 'relay', 'import', 'providers'],
    queryFn: () =>
      libraryRequest<{ providers: RelayImportProviderView[] }>('/api/admin/relay/import/providers'),
    staleTime: 30000,
  })
  const items = q.data?.providers ?? []

  const queryBalance = React.useCallback(async (code: string) => {
    setBusy(code)
    try {
      const result = await libraryRequest<RelayImportBalanceResult>(
        '/api/admin/relay/import/balance',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code }),
        },
      )
      setBalances((prev) => ({ ...prev, [code]: result }))
    } catch (err) {
      setBalances((prev) => ({
        ...prev,
        [code]: {
          code,
          ok: false,
          status: 0,
          error: err instanceof Error ? err.message : '查询余额失败',
        },
      }))
    } finally {
      setBusy(null)
    }
  }, [])

  return (
    <section
      className="space-y-2 border-t border-line-divider pt-3"
      data-testid="relay-import-providers"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-medium">
            已导入的 Provider
            <span className="ml-2 text-label font-normal text-muted-foreground">
              平台独占：Web 管理端
            </span>
          </h3>
          <p className="text-label text-muted-foreground">
            展示导入链接带来的图标与官网；余额按链接登记的同主机地址，用 Key 池里的有效 Key
            实时查询一次。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          刷新列表
        </Button>
      </div>

      {q.isLoading ? (
        <p className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          读取已导入 provider…
        </p>
      ) : q.error ? (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {q.error instanceof Error ? q.error.message : '读取导入 provider 失败'}
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">还没有通过导入链接添加的 provider。</p>
      ) : (
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          {items.map((p) => {
            const balance = balances[p.code]
            return (
              <div key={p.configId} className="flex items-start gap-2 rounded-lg bg-muted/40 p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-background text-label font-medium">
                  {p.iconDataUrl ? (
                    <img
                      src={p.iconDataUrl}
                      alt={`${p.name} 图标`}
                      className="h-9 w-9 object-contain"
                    />
                  ) : (
                    p.name.slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body font-medium">{p.name}</span>
                    <span className="text-label text-muted-foreground">{p.code}</span>
                  </div>
                  <p className="truncate text-label text-muted-foreground">{p.baseUrl}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {p.website ? (
                      <a
                        href={p.website}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                      >
                        官网
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : null}
                    {p.keysUrl ? (
                      <a
                        href={p.keysUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                      >
                        获取 Key
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!p.balanceConfigured || busy === p.code}
                      onClick={() => void queryBalance(p.code)}
                    >
                      {busy === p.code ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Coins className="h-4 w-4" aria-hidden />
                      )}
                      查询余额
                    </Button>
                    {!p.balanceConfigured ? (
                      <span className="text-label text-muted-foreground">链接未登记余额地址</span>
                    ) : null}
                  </div>
                  {balance ? (
                    <p
                      className={
                        balance.ok ? 'text-label text-foreground' : 'text-label text-destructive'
                      }
                    >
                      {balance.ok
                        ? `余额：${formatBalanceResult(balance)}`
                        : balance.error || '查询余额失败'}
                    </p>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
