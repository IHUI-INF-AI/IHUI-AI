// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 教育食堂采购记账(2026-09-19 立) — Web 端四 Tab 管理页。
 *
 * - 拍照记账:小票图 base64 直传 → AI 三轮核对(抽取→交叉核对→差异仲裁) → 自动落台账
 * - 采购台账:筛选/分页/详情(含核对全记录+小票图)/编辑(含明细行)/记账/作废/删除
 *   + 手动重核对(ai-verify)与手动仲裁(ai-arbitrate)
 * - 供应商:CRUD + 软删除
 * - 统计:汇总卡片 + 品类/供应商/月度榜单 + CSV 导出(UTF-8 BOM,Excel 友好)
 *
 * 状态机: draft → ai_extracted → ai_verified / ai_conflict → confirmed → voided。
 * API 前缀 /api/edu-canteen,与 apps/api/src/routes/edu-canteen.ts 契约对齐。
 */

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  ScanLine,
  Plus,
  Trash2,
  Search,
  RotateCcw,
  Eye,
  Pencil,
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Scale,
  Truck,
  BarChart3,
  Receipt,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { toast } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { OPT_KEY, PAGE_SIZE, PROC_KEY } from './constants'
import { StatsTab } from './components/stats-tab'
import { AiCaptureTab } from './components/ai-capture-tab'
import { LedgerTab } from './components/ledger-tab'
import { StatusBadge } from './components/status-badge'
import { SupplierTab } from './components/supplier-tab'
import { buildQuery, fmtAmount, fmtTime, selAll, todayStr } from './helpers'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Label,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { ConfirmDialog, Tooltip } from '@/components/feedback'
import { DataTable, type Column } from '@/components/data'

import type {
  ProcurementRow,
  ProcurementItem,
  VerificationFull,
  SupplierOption,
  Paged,
} from './types'

/* ─── API helper ─── */

/* ─── Constants ─── */


const STATUS_OPTIONS: Array<{ value: string; labelKey: string }> = [
  { value: 'all', labelKey: 'statusFilter.all' },
  { value: 'ai_extracted', labelKey: 'status.aiExtracted' },
  { value: 'ai_verified', labelKey: 'status.aiVerified' },
  { value: 'ai_conflict', labelKey: 'status.aiConflict' },
  { value: 'confirmed', labelKey: 'status.confirmed' },
  { value: 'voided', labelKey: 'status.voided' },
]

/** 供应商分类: value 为后端存储/CSV 导出的字面值(不翻译), labelKey 仅用于取显示词。 */

const VERIFY_TYPE_KEYS: Record<string, string> = {
  extract: 'verifyType.extract',
  verify: 'verifyType.verify',
  arbitrate: 'verifyType.arbitrate',
}


const CONFIRM_TITLE_KEYS: Record<'confirm' | 'void' | 'delete', string> = {
  confirm: 'confirm.titleConfirm',
  void: 'confirm.titleVoid',
  delete: 'confirm.titleDelete',
}

const CONFIRM_DESC_KEYS: Record<'void' | 'delete', string> = {
  void: 'confirm.descVoid',
  delete: 'confirm.descDelete',
}

/* ─── Helpers ─── */

/* ═══════════════════════ 页面入口 ═══════════════════════ */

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
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    // 原容器 mx-auto max-w-7xl p-4 md:p-6 由外壳统一为 max-w-6xl px-4 py-5。
    <FeaturePageShell title={t('pageTitle')} description={t('pageDescription')} icon={Receipt} domain="edu">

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

