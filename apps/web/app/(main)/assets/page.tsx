// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { Brain, Download, FolderOpen, Image as ImageIcon, KeyRound, ListChecks, Wallet } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  availableZhihuiCents,
  getArtifacts,
  getBalance,
  listKnowledgeBases,
  type PublishAccount,
} from '@ihui/api-client'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'

import { AuthGatePrompt } from '@/components/common'
import { CategoryTabBar } from '@/components/layout/CategoryTabBar'
import { WorkspaceFrame } from '@/components/layout/workspace-frame'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { fetchApi } from '@/lib/api'
import { buildAssetCards, type AssetCardId, type AssetSnapshot } from '@/lib/asset-summary'
import { fetchMemory } from '@/lib/memory-api'

/** 三个资产子视图仅在切到对应标签时渲染:按需分包,资产总览首屏不再下载模拟盘/真钱账户/积分视图。 */
const ZhihuiValuePage = dynamic(() => import('@/features/assets/views/zhihui-value'), {
  loading: () => null,
})
const FiatAccountView = dynamic(() => import('@/features/assets/views/fiat-account'), {
  loading: () => null,
})
const PaperTradingView = dynamic(() => import('@/features/assets/views/paper-trading'), {
  loading: () => null,
})

const ICONS: Record<AssetCardId, React.ComponentType<{ className?: string }>> = {
  accounts: KeyRound,
  publish: ListChecks,
  artifacts: ImageIcon,
  knowledge: FolderOpen,
  memory: Brain,
  earnings: Wallet,
}

type AccountsPayload =
  PublishAccount[] | { items?: PublishAccount[]; list?: PublishAccount[]; total?: number }

type StatsPayload = {
  tasks?: { draft?: number; scheduled?: number; running?: number; failed?: number }
}

function accountList(data: AccountsPayload | undefined): PublishAccount[] {
  if (!data) return []
  if (Array.isArray(data)) return data
  return data.items ?? data.list ?? []
}

type AssetTab = 'overview' | 'zhihui-value' | 'fiat' | 'paper-trading'
const ASSET_TABS: readonly AssetTab[] = ['overview', 'zhihui-value', 'fiat', 'paper-trading']

export default function AssetsPage() {
  const tn = useTranslations('nav')
  const t = useTranslations('assetsPage')
  const { ready, allow } = useAuthGate()
  const [tab, setTab] = React.useState<AssetTab>('overview')
  const [snapshot, setSnapshot] = React.useState<AssetSnapshot>({})
  const [loading, setLoading] = React.useState(false)

  const tabs = React.useMemo(
    () =>
      [
        { key: 'overview', label: tn('assets') },
        { key: 'zhihui-value', label: t('tabZhihuiValue') },
        { key: 'fiat', label: t('tabFiat') },
        { key: 'paper-trading', label: t('tabPaperTrading') },
      ] as const satisfies ReadonlyArray<{
        key: AssetTab
        label: string
      }>,
    [tn, t],
  )

  const selectTab = React.useCallback((next: AssetTab) => {
    setTab(next)
    const url = new URL(window.location.href)
    if (next === 'overview') url.searchParams.delete('tab')
    else url.searchParams.set('tab', next)
    window.history.replaceState(null, '', url.toString())
  }, [])

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const raw = params.get('tab')
    if (raw && (ASSET_TABS as readonly string[]).includes(raw)) setTab(raw as AssetTab)
  }, [])

  React.useEffect(() => {
    if (!allow) return
    let cancelled = false
    setLoading(true)

    void Promise.allSettled([
      fetchApi<AccountsPayload>('/api/publish/accounts/me'),
      fetchApi<StatsPayload>('/api/publish/stats?days=30'),
      getArtifacts({ page: 1, pageSize: 1 }),
      listKnowledgeBases({ page: 1, pageSize: 1 }),
      fetchMemory(),
      getBalance(),
    ]).then(([accountsRes, statsRes, artifactsRes, knowledgeRes, memoryRes, walletRes]) => {
      if (cancelled) return
      const next: AssetSnapshot = {}

      if (accountsRes.status === 'fulfilled') {
        const r = accountsRes.value
        if (r.success) {
          const list = accountList(r.data)
          next.accounts = {
            total: list.length,
            active: list.filter((a) => a.status === 'active' || a.status === 'healthy').length,
          }
        } else {
          next.accounts = null
        }
      }

      if (statsRes.status === 'fulfilled' && statsRes.value.success && statsRes.value.data?.tasks) {
        const t = statsRes.value.data.tasks
        next.publish = {
          draft: t.draft ?? 0,
          scheduled: t.scheduled ?? 0,
          running: t.running ?? 0,
          failed: t.failed ?? 0,
        }
      } else if (statsRes.status === 'fulfilled') {
        next.publish = null
      }

      if (artifactsRes.status === 'fulfilled') {
        next.artifacts = artifactsRes.value.success ? artifactsRes.value.data.total : null
      }
      if (knowledgeRes.status === 'fulfilled') {
        next.knowledge = knowledgeRes.value.success ? knowledgeRes.value.data.total : null
      }
      if (memoryRes.status === 'fulfilled') next.memory = memoryRes.value.total
      if (walletRes.status === 'fulfilled') {
        next.earnings = walletRes.value.success
          ? {
              balance: availableZhihuiCents(walletRes.value.data),
              frozen: walletRes.value.data.frozenCents ?? 0,
            }
          : null
      }

      setSnapshot(next)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [allow])

  const cards = React.useMemo(() => buildAssetCards(snapshot, t), [snapshot, t])

  const exportSummary = React.useCallback(() => {
    const payload = {
      generatedAt: new Date().toISOString(),
      cards: cards.map(({ id, title, value, hint, tone }) => ({ id, title, value, hint, tone })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ihui-assets-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    window.URL.revokeObjectURL(url)
  }, [cards])

  if (!ready) {
    return (
      <div className="text-muted-foreground mx-auto flex w-full max-w-3xl items-center justify-center gap-2 px-4 py-16 text-body">
        <Loading iconOnly size="md" className="h-5 w-5" />
        {t('checkingAuth')}
      </div>
    )
  }

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <AuthGatePrompt message={t('authPrompt')} />
      </div>
    )
  }

  if (tab === 'paper-trading') {
    return (
      <WorkspaceFrame className="p-1.5">
        <PaperTradingView />
      </WorkspaceFrame>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      {tab === 'overview' ? (
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-display font-semibold tracking-tight">{t('metaTitle')}</h1>
            <p className="font-[weight:inherit] text-muted-foreground mt-1 text-body">
              {t('subtitle')}
              {loading ? ` ${t('refreshing')}` : null}
            </p>
          </div>
          <Button
            variant="outline"
            type="button"
            onClick={exportSummary}
            className="font-[weight:inherit] border-line-container text-muted-foreground hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-body"
          >
            <Download className="h-4 w-4" />
            {t('exportList')}
          </Button>
        </header>
      ) : null}

      <CategoryTabBar
        className="mb-6"
        ariaLabel={tn('assets')}
        scrollActiveIntoView={false}
        items={[
          ...tabs.map((item) => ({
            key: item.key,
            label: item.label,
            active: tab === item.key,
            onClick: () => selectTab(item.key),
          })),
          { key: 'recharge', href: '/purchase?tab=topup', label: tn('rechargeNav'), active: false },
          { key: 'bank-cards', href: '/assets/bank-cards', label: tn('bankCards'), active: false },
        ]}
      />

      {tab === 'overview' ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const Icon = ICONS[card.id]
              return (
                <Link key={card.id} href={card.href} className="group">
                  <Card className="hover:border-line-container h-full transition-colors">
                    <CardContent className="p-5 min-[640px]:p-5">
                      <div className="text-muted-foreground flex items-center justify-between">
                        <span className="font-[weight:inherit] inline-flex items-center gap-2 text-body">
                          <Icon className="h-4 w-4" />
                          {card.title}
                        </span>
                        <ArrowUpRight className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                      <div
                        className={
                          card.tone === 'unknown'
                            ? 'text-muted-foreground mt-3 text-3xl font-semibold tabular-nums'
                            : 'mt-3 text-3xl font-semibold tabular-nums'
                        }
                      >
                        {card.value}
                      </div>
                      <div className="font-[weight:inherit] text-muted-foreground mt-1.5 text-label">
                        {card.hint}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>

          <p className="font-[weight:inherit] text-muted-foreground mt-6 text-label">
            {t('footnote')}
          </p>
        </>
      ) : tab === 'zhihui-value' ? (
        <ZhihuiValuePage />
      ) : (
        <FiatAccountView />
      )}
    </div>
  )
}
