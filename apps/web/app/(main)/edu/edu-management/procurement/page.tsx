// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

/**
 * 教育食堂采购记账（2026-09-19 立）— Web 端四 Tab 管理页。
 *
 * 页面只保留外壳与页签路由，四块业务各自独立：
 * - 拍照记账：小票图直传 → AI 三轮核对 → 自动落台账
 * - 采购台账：筛选/分页/详情/编辑/记账/作废/删除 + 手动重核对与仲裁
 * - 供应商：CRUD + 软删除
 * - 统计：汇总、榜单与导出
 *
 * 状态机：draft → ai_extracted → ai_verified / ai_conflict → confirmed → voided。
 * API 前缀 /api/edu-canteen，与 apps/api/src/routes/edu-canteen.ts 契约对齐。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ScanLine, Receipt, Truck, BarChart3 } from 'lucide-react'

import { FeaturePageShell } from '@/components/layout'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'
import { AiCaptureTab } from './components/ai-capture-tab'
import { LedgerTab } from './components/ledger-tab'
import { SupplierTab } from './components/supplier-tab'
import { StatsTab } from './components/stats-tab'

export default function CanteenProcurementPage() {
  const t = useTranslations('eduProcurement')
  const [tab, setTab] = React.useState('ai')
  const [focusId, setFocusId] = React.useState<string | null>(null)

  /** AI 录入完成 → 跳台账并自动打开该单详情。 */
  const goLedger = (id: string) => {
    setFocusId(id)
    setTab('ledger')
  }

  return (
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('pageDescription')}
      icon={Receipt}
      domain="edu"
    >
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="ai">
            <ScanLine className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.capture')}</span>
          </TabsTrigger>
          <TabsTrigger value="ledger">
            <Receipt className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.ledger')}</span>
          </TabsTrigger>
          <TabsTrigger value="supplier">
            <Truck className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.supplier')}</span>
          </TabsTrigger>
          <TabsTrigger value="stats">
            <BarChart3 className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.stats')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ai" className="mt-4">
          <AiCaptureTab onGoLedger={goLedger} />
        </TabsContent>
        <TabsContent value="ledger" className="mt-4">
          <LedgerTab focusId={focusId} />
        </TabsContent>
        <TabsContent value="supplier" className="mt-4">
          <SupplierTab />
        </TabsContent>
        <TabsContent value="stats" className="mt-4">
          <StatsTab />
        </TabsContent>
      </Tabs>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
