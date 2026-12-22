// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { AlertCircle, ArrowLeft, Loader2, RotateCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ihui/ui-react'
import { fetchCompressionStats } from '@/lib/context-api'
import { CompressionStatsTable } from '@/components/context/CompressionStatsTable'
import { ContextCompactionSection } from '@/components/context-compaction/ContextCompactionSection'
import { AiAssistButton } from '@/components/ai/ai-assist'

export default function ContextCompressionPage() {
  // 2026-10-15 登录态门(与 knowledge-base 同型):未就绪/未登录不发注定 401 的查询
  const t = useTranslations('contextHub')
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const statsQ = useQuery({
    queryKey: ['context', 'compression-stats'],
    enabled: allow,
    queryFn: () => fetchCompressionStats(),
  })

  const stats = statsQ.data

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/context"
            className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" />
            {t('backToOverview')}
          </Link>
          <h1 className="mt-1 text-heading font-bold tracking-tight">{t('compressTitle')}</h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('compressSubtitle')}</p>
        </div>
        <Button
          variant="bare"
          type="button"
          onClick={() => void statsQ.refetch()}
          className="h-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <RotateCw className="h-3 w-3" />
          {t('refresh')}
        </Button>
      </div>

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : statsQ.isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : statsQ.error ? (
        <div className="flex items-start gap-3 rounded-md bg-destructive/5 p-3 text-body text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {t('loadFailed')}: {toUserFriendlyMessage(statsQ.error)}
          </span>
        </div>
      ) : !stats ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
          <p>{t('noData')}</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'context.compression_empty' }} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-3">
            <StatCard
              label={t('totalCompressions')}
              value={stats.totalCompressions.toLocaleString()}
              tone="default"
            />
            <StatCard
              label={t('avgRatio')}
              value={`${(stats.avgCompressionRatio * 100).toFixed(1)}%`}
              tone="emerald"
            />
            <StatCard
              label={t('avgQuality')}
              value={`${(stats.avgQualityScore * 100).toFixed(0)}%`}
              tone="amber"
            />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-body">
                {t('recentCompressions', { count: stats.recent.length })}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <CompressionStatsTable stats={stats} />
            </CardContent>
          </Card>
        </>
      )}

      {allow && <ContextCompactionSection />}
    </div>
  )
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'default' | 'emerald' | 'amber'
}) {
  const toneCls =
    tone === 'emerald'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'amber'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-foreground'
  return (
    <div className="rounded-lg bg-card p-3">
      <p className="text-label text-muted-foreground">{label}</p>
      <p className={`mt-1 section-title tabular-nums ${toneCls}`}>{value}</p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
