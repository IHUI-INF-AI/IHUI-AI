// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { financeWorkflowTargetTab } from '@ihui/shared/utils/company-ai-workflow'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  BookOpen,
  FileCheck2,
  BarChart3,
  ReceiptText,
  Layers,
  Landmark,
  Percent,
  ListChecks,
  Sparkles,
} from 'lucide-react'

import { FeaturePageShell } from '@/components/layout'
import { ErrorState } from '@/components/common/ErrorState'
import {
  api,
  rowsOf,
  FIN_RESOURCE,
  fetchAllFinClients,
  type FinClient,
  type FinLedger,
} from './types'
import { SelectableChip } from '@ihui/ui-react'

/** 财务账套各标签页仅在选中时加载:首屏默认只拉客户标签,其余账套/凭证/报表/税务分包按需加载。 */
const ClientsTab = dynamic(() => import('./tabs').then((m) => m.ClientsTab), {
  loading: () => null,
})
const VouchersTab = dynamic(() => import('./tabs').then((m) => m.VouchersTab), {
  loading: () => null,
})
const ReportsTab = dynamic(() => import('./tabs').then((m) => m.ReportsTab), {
  loading: () => null,
})
const TaxTab = dynamic(() => import('./tabs').then((m) => m.TaxTab), { loading: () => null })
const LedgerTab = dynamic(() => import('./ledger-tab').then((m) => m.LedgerTab), {
  loading: () => null,
})
const DocsTab = dynamic(() => import('./docs-tab').then((m) => m.DocsTab), { loading: () => null })
const TaxProfileTab = dynamic(() => import('./tax-profile-tab').then((m) => m.TaxProfileTab), {
  loading: () => null,
})
const FilingBoard = dynamic(() => import('./filing-board').then((m) => m.FilingBoard), {
  loading: () => null,
})
const FilingPrepBoard = dynamic(
  () => import('./filing-prep-board').then((m) => m.FilingPrepBoard),
  { loading: () => null },
)
const FilingHistory = dynamic(() => import('./filing-history').then((m) => m.FilingHistory), {
  loading: () => null,
})
const FilingReturnReview = dynamic(
  () => import('./filing-review').then((m) => m.FilingReturnReview),
  { loading: () => null },
)
const VoucherOpsTab = dynamic(() => import('./voucher-ops').then((m) => m.VoucherOpsTab), {
  loading: () => null,
})
const ClientOps = dynamic(() => import('./client-ops').then((m) => m.ClientOps), {
  loading: () => null,
})
const PeriodStatusCard = dynamic(() => import('./period-status').then((m) => m.PeriodStatusCard), {
  loading: () => null,
})
const StatementBulkCard = dynamic(
  () => import('./statement-bulk').then((m) => m.StatementBulkCard),
  { loading: () => null },
)
const LedgerOpsCard = dynamic(() => import('./ledger-ops').then((m) => m.LedgerOpsCard), {
  loading: () => null,
})
const GapTab = dynamic(() => import('./gap-tab').then((m) => m.GapTab), { loading: () => null })
const AiWorkflowTab = dynamic(() => import('./ai-workflow-tab').then((m) => m.AiWorkflowTab), {
  loading: () => null,
})

/**
 * 财务账套(2026-11-23 立):客户 → 账套 → 凭证/复核 → 报表/结账 → 税务申报。
 *
 * 之前的状况:后端 60+ 端点已齐,但 web 端一个入口都没有 —— 客户上线、凭证复核、
 * 月度结账、申报日历全靠手工调 API。本页把"会计每月真正要做的一条线"按顺序排开。
 */

type TabKey =
  'ai' | 'clients' | 'ledger' | 'vouchers' | 'docs' | 'reports' | 'taxprofile' | 'tax' | 'gap'

export default function FinAccountingPage() {
  const t = useTranslations('finAccounting')
  const [tab, setTab] = React.useState<TabKey>('ai')
  const [tabFocus, setTabFocus] = React.useState<{
    clientId?: string | null
    ledgerId?: string | null
    period?: string | null
  } | null>(null)

  // 支持从「我的公司」今日待办直达具体财务页签，并自动带入当前客户、账套与账期；参数不认识时保持默认 AI 流程页。
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const target = financeWorkflowTargetTab(params.get('tab'))
    if (!target) return
    const clientId = params.get('client')?.trim() || null
    const ledgerId = params.get('ledger')?.trim() || null
    const period = params.get('period')?.trim() || null
    if (clientId || ledgerId || period) setTabFocus({ clientId, ledgerId, period })
    setTab(target)
  }, [])

  const handleWorkflowNavigate = (
    next: TabKey,
    context?: { clientId?: string | null; ledgerId?: string | null; period?: string | null },
  ) => {
    setTabFocus({
      clientId: context?.clientId ?? null,
      ledgerId: context?.ledgerId ?? null,
      period: context?.period ?? null,
    })
    setTab(next)
  }

  const clientsQ = useQuery({
    queryKey: ['fin', 'clients'],
    queryFn: () => fetchAllFinClients(),
  })
  const ledgersQ = useQuery({
    queryKey: ['fin', 'ledgers'],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers?limit=50`),
  })
  const clients = rowsOf<FinClient>(clientsQ.data)
  const ledgers = rowsOf<FinLedger>(ledgersQ.data)

  const tabs: Array<{
    key: TabKey
    label: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    { key: 'ai', label: 'AI 流程', icon: Sparkles },
    { key: 'clients', label: t('tabClients'), icon: BookOpen },
    { key: 'ledger', label: t('tabLedger'), icon: Layers },
    { key: 'vouchers', label: t('tabVouchers'), icon: FileCheck2 },
    { key: 'docs', label: t('tabDocs'), icon: Landmark },
    { key: 'reports', label: t('tabReports'), icon: BarChart3 },
    { key: 'taxprofile', label: t('tabTaxProfiles'), icon: Percent },
    { key: 'tax', label: t('tabTax'), icon: ReceiptText },
    { key: 'gap', label: '账簿/年结', icon: ListChecks },
  ]

  const loadError = clientsQ.error ?? ledgersQ.error

  if (loadError) {
    return (
      <FeaturePageShell title={t('title')} description={t('desc')}>
        <ErrorState
          message="账套数据加载失败"
          hint={toUserFriendlyMessage(loadError)}
          onRetry={() => {
            void clientsQ.refetch()
            void ledgersQ.refetch()
          }}
        />
      </FeaturePageShell>
    )
  }

  return (
    <FeaturePageShell title={t('title')} description={t('desc')}>
      {/* 平台共用、数据各自独立(2026-12-17):页面只要求已登录;数据归属由后端 finGuard 按登录身份过滤,不再挂 finance:ledger:view 权限点 */}
      <>
        <div className="mb-3 flex flex-wrap gap-1">
          {tabs.map(({ key, label, icon: Icon }) => (
            <SelectableChip
              key={key}
              variant="muted"
              size="sm"
              selected={tab === key}
              className="px-2.5 py-1.5 text-label"
              onClick={() => {
                setTabFocus(null)
                setTab(key)
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </SelectableChip>
          ))}
        </div>

        {tab === 'ai' && (
          <AiWorkflowTab clients={clients} ledgers={ledgers} onNavigate={handleWorkflowNavigate} />
        )}
        {tab === 'clients' && (
          <div className="space-y-3">
            <ClientsTab />
            <ClientOps clients={clients} ledgers={ledgers} />
          </div>
        )}
        {tab === 'ledger' && (
          <div className="space-y-3">
            <LedgerTab ledgers={ledgers} initialLedgerId={tabFocus?.ledgerId ?? undefined} />
            <LedgerOpsCard ledgers={ledgers} initialLedgerId={tabFocus?.ledgerId ?? undefined} />
            <PeriodStatusCard ledgers={ledgers} initialLedgerId={tabFocus?.ledgerId ?? undefined} />
          </div>
        )}
        {tab === 'vouchers' && (
          <div className="space-y-3">
            <VouchersTab ledgers={ledgers} initialLedgerId={tabFocus?.ledgerId ?? undefined} />
            <VoucherOpsTab ledgers={ledgers} initialLedgerId={tabFocus?.ledgerId ?? undefined} />
          </div>
        )}
        {tab === 'docs' && (
          <div className="space-y-3">
            <DocsTab ledgers={ledgers} initialLedgerId={tabFocus?.ledgerId ?? undefined} />
            <StatementBulkCard
              ledgers={ledgers}
              initialLedgerId={tabFocus?.ledgerId ?? undefined}
              initialPeriod={tabFocus?.period ?? undefined}
            />
          </div>
        )}
        {tab === 'reports' && (
          <ReportsTab
            ledgers={ledgers}
            initialLedgerId={tabFocus?.ledgerId ?? undefined}
            initialPeriod={tabFocus?.period ?? undefined}
          />
        )}
        {tab === 'taxprofile' && (
          <div className="space-y-3">
            <TaxProfileTab
              clients={clients}
              ledgers={ledgers}
              initialClientId={tabFocus?.clientId ?? undefined}
            />
            <FilingPrepBoard clients={clients} initialClientId={tabFocus?.clientId ?? undefined} />
            <FilingBoard clients={clients} initialClientId={tabFocus?.clientId ?? undefined} />
            <FilingHistory clients={clients} initialClientId={tabFocus?.clientId ?? undefined} />
          </div>
        )}
        {tab === 'tax' && (
          <div className="space-y-3">
            <TaxTab clients={clients} initialClientId={tabFocus?.clientId ?? undefined} />
            <FilingReturnReview
              clients={clients}
              initialClientId={tabFocus?.clientId ?? undefined}
            />
          </div>
        )}
        {tab === 'gap' && <GapTab ledgers={ledgers} />}
      </>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
