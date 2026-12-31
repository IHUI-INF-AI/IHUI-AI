// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ArrowRight, RotateCw } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { fetchSources, fetchVisualization, updateSources } from '@/lib/context-api'
import { SourceList } from '@/components/context/SourceList'
import { TokenPieChart } from '@/components/context/TokenPieChart'
import type { ContextSource, ContextType } from '@ihui/shared/context/index'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { GatewayContextBreakdownPanel } from '@/components/context/gateway-context-breakdown-panel'

const SUB_PAGE_DEFS = [
  { href: '/context/mentions', titleKey: 'subMentionsTitle', descKey: 'subMentionsDesc' },
  { href: '/context/visualization', titleKey: 'subVizTitle', descKey: 'subVizDesc' },
  { href: '/context/compression', titleKey: 'subCompressTitle', descKey: 'subCompressDesc' },
] as const

export default function ContextOverviewPage() {
  // 2026-10-15 登录态门(与 knowledge-base 同型):未就绪/未登录不发注定 401 的查询
  const tGate = useTranslations('chatHistory')
  // 2026-12-11 全页五语言化(原先英文态整页中文)
  const t = useTranslations('contextHub')
  const { allow } = useAuthGate()
  const qc = useQueryClient()
  const sourcesQ = useQuery({
    queryKey: ['context', 'sources'],
    enabled: allow,
    queryFn: fetchSources,
  })
  const vizQ = useQuery({
    queryKey: ['context', 'visualization', 'overview'],
    enabled: allow,
    queryFn: () => fetchVisualization().catch(() => null),
  })

  const [sources, setSources] = React.useState<ContextSource[]>([])
  React.useEffect(() => {
    // 后端返回 { sources, defaultBudget },取 sources 数组(此前类型声明为数组导致页面一直空态)
    if (sourcesQ.data?.sources) setSources(sourcesQ.data.sources)
  }, [sourcesQ.data])

  // 持久化开关/预算(乐观更新 + PUT,失败回滚并提示)
  const persistMut = useMutation({
    mutationFn: (
      updates: Array<{ type: ContextType; enabled?: boolean; budgetPercent?: number }>,
    ) => updateSources(updates),
    onError: (e: Error) => {
      toast.error(t('saveFailed'), { description: toUserFriendlyMessage(e) })
      void qc.invalidateQueries({ queryKey: ['context', 'sources'] })
    },
  })

  const handleToggle = React.useCallback(
    (type: ContextType, enabled: boolean) => {
      setSources((prev) => prev.map((s) => (s.type === type ? { ...s, enabled } : s)))
      persistMut.mutate([{ type, enabled }])
    },
    [persistMut],
  )

  const handleBudget = React.useCallback(
    (type: ContextType, percent: number) => {
      setSources((prev) =>
        prev.map((s) => (s.type === type ? { ...s, budgetPercent: percent } : s)),
      )
      persistMut.mutate([{ type, budgetPercent: percent }])
    },
    [persistMut],
  )

  const isLoading = sourcesQ.isLoading || vizQ.isLoading
  const dist = vizQ.data?.current

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-heading font-bold tracking-tight">{t('overviewTitle')}</h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('overviewSubtitle')}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            void sourcesQ.refetch()
            void vizQ.refetch()
          }}
        >
          <RotateCw className="h-3.5 w-3.5" />
          {t('refresh')}
        </Button>
      </div>

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      ) : sourcesQ.error || vizQ.error ? (
        <div className="flex items-center gap-3 rounded-md bg-destructive-soft p-3 text-body text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {t('loadFailed')}:{(sourcesQ.error ?? vizQ.error)?.message ?? t('unknownError')}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-body">{t('tokenDistTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {dist ? (
                <TokenPieChart distribution={dist} />
              ) : (
                <div className="flex flex-col items-center gap-2 py-10 text-center text-body text-muted-foreground">
                  <span>{t('tokenEmpty')}</span>
                  <AiAssistButton ctx={{ channel: 'list', errorCode: 'context.session_empty' }} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-body">{t('sourcesTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {sources.length > 0 ? (
                <SourceList
                  sources={sources}
                  onToggle={handleToggle}
                  onBudgetChange={handleBudget}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 py-10 text-center text-body text-muted-foreground">
                  <span>{t('sourcesEmpty')}</span>
                  <AiAssistButton ctx={{ channel: 'list', errorCode: 'context.sources_empty' }} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {allow ? (
        <GatewayContextBreakdownPanel
          apiBase="/api/developer/relay/context-breakdown"
          queryKey={['developer', 'relay', 'context-breakdown']}
          enabled={allow}
        />
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-body">{t('subPagesTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 pt-0 min-[640px]:grid-cols-3">
          {SUB_PAGE_DEFS.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="group flex flex-col gap-1 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-accent"
            >
              <div className="flex items-center justify-between">
                <p className="text-body font-medium">{t(p.titleKey)}</p>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
              <p className="text-label text-muted-foreground">{t(p.descKey)}</p>
            </Link>
          ))}
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
