// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClassCompactAuto } from '@/lib/form-styles'
import { OFFICIAL_PRICE_STATUS_ADMIN_I18N } from '@/lib/official-price-status'
import {
  OFFICIAL_PRICE_STATUSES,
  type OfficialPriceStatus,
} from '@ihui/shared/constants/official-price-status'
import type { OfficialSpecializedPrice } from '@ihui/shared/constants/official-specialized-price'
import {
  isVerifiedModelCostSource,
  MODEL_COST_SOURCE_MANUAL_VALUES,
  MODEL_COST_SOURCE_VALUES,
  modelCostSourceDescription,
  modelCostSourceLabel,
  type ModelCostSource,
} from '@ihui/shared/constants/model-cost-source'
import {
  OFFICIAL_SPECIALIZED_UNIT_KEYS,
  formatOfficialSpecializedMultiplier,
  formatOfficialSpecializedPriceText,
} from '@/lib/official-specialized-price'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Coins, Copy, Loader2, Package, Pencil, Power, RefreshCw } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
// 剪贴板唯一出口(web 端实例,内部走 @ihui/shared 工厂)—— 不在页面里另写 navigator.clipboard
import { useClipboard } from '@/hooks/use-clipboard'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import { createDateFormatter } from '@/lib/date-format'
import { PromotionPanel } from './promotion-panel'

const PAGE_SIZE = 20

/** 官方价基准倍率展示:≥0.1 保留两位小数,更小的保留三位,避免 0.06x 被四舍五入成 0.1x。 */
function formatOfficialRate(v: number): string {
  return `${v.toFixed(v >= 0.1 ? 2 : 3)}x`
}

interface RelayModelPromotion {
  id: string
  name: string
  discountLabel: string
}

interface RelayModel {
  id: number
  configId: number
  modelId: string
  displayName: string | null
  enabled: boolean
  inputPricePer1k: string
  outputPricePer1k: string
  contextLength: number | null
  isRelayPublic: boolean
  /** 当前实际生效倍率(旧内部计价值,分/千 token 口径) */
  pointsMultiplier: string
  /** 日常基准倍率(成本×3) */
  basePointsMultiplier?: string
  /** 官方牌价输入价(分/千 token) */
  officialInputPricePer1k?: number
  /** 官方牌价输出价(分/千 token) */
  officialOutputPricePer1k?: number
  /** 生效售价 ÷ 官方牌价(输入) */
  officialInputMultiplier?: number
  /** 生效售价 ÷ 官方牌价(输出) */
  officialOutputMultiplier?: number
  /** 日常售价 ÷ 官方牌价(输入) */
  officialBaseInputMultiplier?: number
  /** 日常售价 ÷ 官方牌价(输出) */
  officialBaseOutputMultiplier?: number
  /** 当前生效的限时活动 */
  promotion?: RelayModelPromotion
  /** 官方牌价状态分型(未核实官方价时给出准确原因) */
  officialPriceStatus?: OfficialPriceStatus
  /** 专用计费模型的官方价口径 */
  officialSpecializedPrice?: OfficialSpecializedPrice
  /** 采购成本（2026-12-27 分账：官方参考/售价倒推/历史未核验不得冒充真实成本） */
  costInputPricePer1k: number | null
  costOutputPricePer1k: number | null
  costUnitPrice: number | null
  costBillingMode: 'per_image' | 'per_video' | 'per_call' | null
  mediaPricingId: string | null
  costSource: ModelCostSource
  costSourceLabel: string
  costSourceDescription: string
  costSourceHint: string | null
  realCost: boolean
  costEvidenceRef: string | null
  costVerifiedAt: string | null
  costNote: string | null
  relayPriceMultiplier: string | null
  relaySortOrder: number | null
  relayDisplayName: string | null
  updatedAt: string
  providerCode: string
  configName: string
  configEnabled: boolean
}
interface ListData {
  list: RelayModel[]
  total: number
  page: number
  pageSize: number
}
interface EditForm {
  pointsMultiplier: string
  relayPriceMultiplier: string
  relaySortOrder: string
  relayDisplayName: string
}
interface CostForm {
  costInputPricePer1k: string
  costOutputPricePer1k: string
  costUnitPrice: string
  costSource: ModelCostSource
  costEvidenceRef: string
  costNote: string
}
const MEDIA_COST_UNIT_LABEL: Record<string, string> = {
  per_image: '分/张',
  per_video: '分/次或分/秒',
  per_call: '分/次',
}

export default function AdminRelayModelsPage() {
  const locale = useLocale()
  const tChat = useTranslations('chat')
  const t = useTranslations('admin.relayModels')
  const tModels = useTranslations('models')
  const qc = useQueryClient()
  const { copy } = useClipboard()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState<'all' | 'public' | 'private'>('all')
  const [provider, setProvider] = React.useState('')
  const [officialPriceStatus, setOfficialPriceStatus] = React.useState<'all' | OfficialPriceStatus>(
    'all',
  )
  const [costSourceFilter, setCostSourceFilter] = React.useState<'all' | ModelCostSource>('all')
  const [editTarget, setEditTarget] = React.useState<RelayModel | null>(null)
  const [costTarget, setCostTarget] = React.useState<RelayModel | null>(null)
  const [form, setForm] = React.useState<EditForm>({
    pointsMultiplier: '1.00',
    relayPriceMultiplier: '1.0000',
    relaySortOrder: '0',
    relayDisplayName: '',
  })
  const [costForm, setCostForm] = React.useState<CostForm>({
    costInputPricePer1k: '',
    costOutputPricePer1k: '',
    costUnitPrice: '',
    costSource: 'unverified',
    costEvidenceRef: '',
    costNote: '',
  })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
      status,
    })
    if (search) p.set('search', search)
    if (provider) p.set('provider', provider)
    if (officialPriceStatus !== 'all') p.set('officialPriceStatus', officialPriceStatus)
    if (costSourceFilter !== 'all') p.set('costSource', costSourceFilter)
    return p.toString()
  }, [page, search, status, provider, officialPriceStatus, costSourceFilter])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'models', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/models?${qs}`)
      return unwrapApiResult(r)
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const editSpecialQuote = editTarget?.officialSpecializedPrice
  const editSpecialText = editSpecialQuote
    ? formatOfficialSpecializedPriceText(
        editSpecialQuote,
        tModels(OFFICIAL_SPECIALIZED_UNIT_KEYS[editSpecialQuote.unit]),
      )
    : ''
  const editSpecialMultiplier = editSpecialQuote
    ? formatOfficialSpecializedMultiplier(editSpecialQuote)
    : null

  const columns: Column<RelayModel>[] = [
    {
      key: 'model',
      title: t('colModel'),
      render: (m) => (
        <div>
          <div className="font-medium">{m.relayDisplayName || m.displayName || m.modelId}</div>
          <div className="flex items-center gap-1">
            <span className="truncate text-label text-muted-foreground">{m.modelId}</span>
            <Tooltip content={t('copyModelName')}>
              <span className="inline-flex">
                <Button size="icon-2xs" variant="ghost" onClick={() => void copyModelId(m.modelId)}>
                  <Copy className="h-4 w-4" />
                  <span className="sr-only">{t('copyModelName')}</span>
                </Button>
              </span>
            </Tooltip>
          </div>
        </div>
      ),
    },
    {
      key: 'vendor',
      title: t('colVendor'),
      render: (m) => (
        <span className="text-label">{resolveVendorDisplayName(m.providerCode, tChat)}</span>
      ),
    },
    {
      key: 'context',
      title: t('colContext'),
      align: 'right',
      render: (m) => (
        <span className="tabular-nums">
          {m.contextLength ? (m.contextLength / 1000).toFixed(0) + 'K' : '-'}
        </span>
      ),
    },
    {
      key: 'multiplier',
      title: t('colMultiplier'),
      align: 'right',
      render: (m) => <span className="tabular-nums">{m.relayPriceMultiplier ?? '1.0000'}</span>,
    },
    {
      key: 'points',
      title: t('colPoints'),
      align: 'right',
      render: (m) => {
        const effIn = m.officialInputMultiplier
        const effOut = m.officialOutputMultiplier
        if (effIn === undefined || effOut === undefined) {
          const disabledTip = !m.enabled
            ? '该模型已停用，不生成官方价倍率'
            : !m.configEnabled
              ? '所属渠道配置已停用，不生成官方价倍率'
              : !m.officialPriceStatus || m.officialPriceStatus === 'verified'
                ? '该渠道未配置有效分项售价，暂不显示倍率'
                : ''
          const status = m.officialPriceStatus
          if (status && status !== 'verified') {
            const i18n = OFFICIAL_PRICE_STATUS_ADMIN_I18N[status]
            const specialQuote = m.officialSpecializedPrice
            const specialText = specialQuote
              ? formatOfficialSpecializedPriceText(
                  specialQuote,
                  tModels(OFFICIAL_SPECIALIZED_UNIT_KEYS[specialQuote.unit]),
                )
              : ''
            const specialMultiplier = specialQuote
              ? formatOfficialSpecializedMultiplier(specialQuote)
              : null
            const specialTip = specialText
              ? `${tModels('relay.officialSpecializedPrice')} ${specialText}${
                  specialMultiplier
                    ? `；${tModels('relay.officialSpecializedMultiplier')} ${specialMultiplier}`
                    : ''
                }`
              : ''
            return (
              <Tooltip content={[t(i18n.desc), specialTip, disabledTip].filter(Boolean).join('；')}>
                <span className="inline-flex flex-col items-end gap-0.5">
                  <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {t(i18n.label)}
                  </span>
                  {specialText && (
                    <span className="text-size-badge tabular-nums text-muted-foreground">
                      {specialText}
                    </span>
                  )}
                </span>
              </Tooltip>
            )
          }
          return (
            <Tooltip content={disabledTip || '该渠道未配置有效分项售价，暂不显示倍率'}>
              <span className="tabular-nums text-muted-foreground">—</span>
            </Tooltip>
          )
        }
        const baseIn = m.officialBaseInputMultiplier
        const baseOut = m.officialBaseOutputMultiplier
        const hasPromo =
          Boolean(m.promotion) &&
          baseIn !== undefined &&
          baseOut !== undefined &&
          (Math.abs(baseIn - effIn) > 0.0005 || Math.abs(baseOut - effOut) > 0.0005)
        const same = Math.abs(effIn - effOut) < 0.005
        const text = same
          ? formatOfficialRate(effIn)
          : `${formatOfficialRate(effIn)} / ${formatOfficialRate(effOut)}`
        const baseText =
          baseIn !== undefined && baseOut !== undefined
            ? Math.abs(baseIn - baseOut) < 0.005
              ? formatOfficialRate(baseIn)
              : `${formatOfficialRate(baseIn)} / ${formatOfficialRate(baseOut)}`
            : ''
        const officialTip =
          m.officialInputPricePer1k !== undefined && m.officialOutputPricePer1k !== undefined
            ? `官方价：输入 ¥${(m.officialInputPricePer1k * 10).toFixed(2)}/百万，输出 ¥${(m.officialOutputPricePer1k * 10).toFixed(2)}/百万；官方价 = 1x`
            : undefined
        return (
          <div
            className="flex flex-col items-end leading-tight"
            data-tooltip={m.promotion?.name ?? officialTip}
          >
            <span
              className={`tabular-nums ${hasPromo ? 'font-medium text-orange-600 dark:text-orange-400' : ''}`}
            >
              {text}
            </span>
            {hasPromo ? (
              <span className="text-size-badge tabular-nums text-muted-foreground line-through">
                {t('daily')}
                {baseText}
              </span>
            ) : null}
            {hasPromo && m.promotion ? (
              <span className="text-size-badge text-orange-600/80 dark:text-orange-400/80">
                {m.promotion.discountLabel}
              </span>
            ) : null}
          </div>
        )
      },
    },
    {
      key: 'costSource',
      title: t('costSourceCol'),
      render: (m) => {
        const source = m.costSource ?? 'missing'
        const label = m.costSourceLabel ?? modelCostSourceLabel(source)
        const description = m.costSourceDescription ?? modelCostSourceDescription(source)
        const isMedia = Boolean(m.costBillingMode)
        const costText = isMedia
          ? m.costUnitPrice !== null
            ? `¥${(m.costUnitPrice / 100).toFixed(2)}/${MEDIA_COST_UNIT_LABEL[m.costBillingMode ?? ''] ?? '单位'}`
            : t('costUnset')
          : m.costInputPricePer1k !== null || m.costOutputPricePer1k !== null
            ? `入 ¥${((m.costInputPricePer1k ?? 0) * 10).toFixed(2)} · 出 ¥${((m.costOutputPricePer1k ?? 0) * 10).toFixed(2)} /百万`
            : t('costUnset')
        return (
          <Tooltip
            content={[
              description,
              m.costSourceHint,
              m.costEvidenceRef ? `凭证：${m.costEvidenceRef}` : null,
            ]
              .filter(Boolean)
              .join('；')}
          >
            <div className="flex flex-col items-start gap-0.5">
              <span
                className={`inline-flex rounded-md px-1.5 py-0.5 text-size-badge ${
                  m.realCost
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : source === 'unverified' || source === 'missing'
                      ? 'bg-warning/10 text-warning-text'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {label}
              </span>
              <span className="text-size-badge tabular-nums text-muted-foreground">{costText}</span>
              {m.costSourceHint ? (
                <span className="max-w-[180px] truncate text-size-badge text-warning-text">
                  {m.costSourceHint}
                </span>
              ) : null}
            </div>
          </Tooltip>
        )
      },
    },
    {
      key: 'sortOrder',
      title: t('colSort'),
      align: 'right',
      render: (m) => <span className="tabular-nums">{m.relaySortOrder ?? 0}</span>,
    },
    {
      key: 'isPublic',
      title: t('colStatus'),
      render: (m) => (
        <Tooltip content={!m.configEnabled ? '所属渠道配置已停用，前台不可用' : ''}>
          <StatusPill
            className={`rounded-md px-2 py-0.5 text-label ${
              !m.enabled || !m.configEnabled
                ? 'bg-muted text-muted-foreground'
                : m.isRelayPublic
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-muted text-muted-foreground'
            }`}
          >
            {!m.enabled || !m.configEnabled
              ? t('statusDisabled')
              : m.isRelayPublic
                ? t('statusPublic')
                : t('statusPrivate')}
          </StatusPill>
        </Tooltip>
      ),
    },
    {
      key: 'updatedAt',
      title: t('colUpdatedAt'),
      render: (m) => (
        <span className="text-label text-muted-foreground">
          {fmt.format(new Date(m.updatedAt))}
        </span>
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      align: 'right',
      render: (m) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('editCostTooltip')}>
            <Button size="icon-sm" variant="ghost" onClick={() => openCost(m)}>
              <Coins className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('editTooltip')}>
            <Button size="icon-sm" variant="ghost" onClick={() => openEdit(m)}>
              <Pencil className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={m.isRelayPublic ? t('unpublish') : t('publish')}>
            <span className="inline-flex">
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={toggleMutation.isPending}
                onClick={() => toggleMutation.mutate(m.id)}
              >
                <Power className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]
  const fmt = createDateFormatter(locale, 'shortDateTime')

  const toggleMutation = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetchApi<{ id: number; isRelayPublic: boolean }>(
        `/api/admin/relay/models/${id}/toggle`,
        { method: 'POST' },
      )
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      toast.success(d.isRelayPublic ? t('toPublished') : t('toUnpublished'))
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'models'] })
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'stats'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('toggleFailed')),
  })

  const updateMutation = useMutation({
    mutationFn: async (vars: { id: number; body: Record<string, unknown> }) => {
      const r = await fetchApi(`/api/admin/relay/models/${vars.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vars.body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('updated'))
      setEditTarget(null)
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'models'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('updateFailed')),
  })

  const costMutation = useMutation({
    mutationFn: async (vars: { id: number; body: Record<string, unknown> }) => {
      const r = await fetchApi(`/api/admin/relay/models/${vars.id}/cost`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vars.body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('costSaved'))
      setCostTarget(null)
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'models'] })
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'stats'] })
      qc.invalidateQueries({ queryKey: ['admin', 'ai-pricing', 'live'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('costSaveFailed')),
  })

  const syncCostMutation = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<{ verified: number; skipped: number; errors: string[] }>(
        '/api/admin/relay/models/sync-provider-cost',
        { method: 'POST' },
      )
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      toast.success(t('costSyncDone', { verified: d.verified, skipped: d.skipped }))
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'models'] })
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'stats'] })
      qc.invalidateQueries({ queryKey: ['admin', 'ai-pricing', 'live'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('costSyncFailed')),
  })

  /**
   * 复制模型名(2026-10-29 立)。形态对齐同目录 account-pool 页的 copyUid:
   * 成功/失败都出声,不静默;但剪贴板本体走共享出口 `@/hooks/use-clipboard`
   * (内部是 @ihui/shared 的 createUseClipboard 工厂),不在页面里再抄一份
   * navigator.clipboard —— AGENTS.md §0.6 单一真相源。
   */
  const copyModelId = async (modelId: string) => {
    const ok = await copy(modelId)
    if (ok) toast.success(t('copiedModelName'))
    else toast.error(t('copyFailed'))
  }

  const openEdit = (m: RelayModel) => {
    setEditTarget(m)
    setForm({
      // 编辑日常基准价(成本×3),不把活动价写回数据库
      pointsMultiplier: m.basePointsMultiplier ?? m.pointsMultiplier ?? '1.00',
      relayPriceMultiplier: m.relayPriceMultiplier ?? '1.0000',
      relaySortOrder: String(m.relaySortOrder ?? 0),
      relayDisplayName: m.relayDisplayName ?? '',
    })
  }

  const openCost = (m: RelayModel) => {
    setCostTarget(m)
    const manualSource = (MODEL_COST_SOURCE_MANUAL_VALUES as readonly string[]).includes(
      m.costSource,
    )
      ? (m.costSource as ModelCostSource)
      : 'unverified'
    setCostForm({
      costInputPricePer1k: m.costInputPricePer1k === null ? '' : String(m.costInputPricePer1k),
      costOutputPricePer1k: m.costOutputPricePer1k === null ? '' : String(m.costOutputPricePer1k),
      costUnitPrice: m.costUnitPrice === null ? '' : String(m.costUnitPrice),
      costSource: manualSource,
      costEvidenceRef: m.costEvidenceRef ?? '',
      costNote: m.costNote ?? '',
    })
  }

  const submitCost = (e: React.FormEvent) => {
    e.preventDefault()
    if (!costTarget) return
    const source = costForm.costSource
    const verified = isVerifiedModelCostSource(source)
    const evidence = costForm.costEvidenceRef.trim()
    if (verified && !evidence) {
      toast.error(t('costEvidenceRequired'))
      return
    }
    const body: Record<string, unknown> = {
      costSource: source,
      costEvidenceRef: evidence || null,
      costNote: costForm.costNote.trim() || null,
    }
    if (costTarget.costBillingMode) {
      const unit = Number(costForm.costUnitPrice)
      if (!Number.isFinite(unit) || unit <= 0) {
        toast.error(t('costInvalidMediaInput'))
        return
      }
      body.costUnitPrice = unit
      body.mediaPricingId = costTarget.mediaPricingId
    } else {
      const input = Number(costForm.costInputPricePer1k)
      const output = Number(costForm.costOutputPricePer1k)
      const valid =
        Number.isFinite(input) &&
        Number.isFinite(output) &&
        input >= 0 &&
        output >= 0 &&
        (input > 0 || output > 0)
      if (!valid || (verified && (input <= 0 || output <= 0))) {
        toast.error(t('costInvalidInput'))
        return
      }
      body.costInputPricePer1k = input
      body.costOutputPricePer1k = output
    }
    costMutation.mutate({ id: costTarget.id, body })
  }

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    updateMutation.mutate({
      id: editTarget.id,
      body: {
        pointsMultiplier: Number(form.pointsMultiplier),
        relayPriceMultiplier: form.relayPriceMultiplier,
        relaySortOrder: Number(form.relaySortOrder) || 0,
        relayDisplayName: form.relayDisplayName || null,
      },
    })
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Package}
        titleClassName="flex items-center gap-2"
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <PromotionPanel />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="max-w-xs flex-1"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | 'public' | 'private')
          }}
        >
          <SelectTrigger className={selectClassCompactAuto} aria-label={t('statusAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('statusAll')}</SelectItem>
            <SelectItem value="public">{t('statusPublic')}</SelectItem>
            <SelectItem value="private">{t('statusPrivate')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={officialPriceStatus}
          onValueChange={(v) => {
            setPage(1)
            setOfficialPriceStatus(v as 'all' | OfficialPriceStatus)
          }}
        >
          <SelectTrigger
            className={`${selectClassCompactAuto} min-w-36`}
            aria-label={t('officialPriceStatus')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('officialPriceStatusAll')}</SelectItem>
            {OFFICIAL_PRICE_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(OFFICIAL_PRICE_STATUS_ADMIN_I18N[s].label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={costSourceFilter}
          onValueChange={(v) => {
            setPage(1)
            setCostSourceFilter(v as 'all' | ModelCostSource)
          }}
        >
          <SelectTrigger
            className={`${selectClassCompactAuto} min-w-36`}
            aria-label={t('costSourceFilterAria')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('costSourceAll')}</SelectItem>
            {MODEL_COST_SOURCE_VALUES.map((s) => (
              <SelectItem key={s} value={s}>
                {modelCostSourceLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={provider}
          onChange={(e) => {
            setPage(1)
            setProvider(e.target.value)
          }}
          placeholder={t('providerPlaceholder')}
          className="h-8 w-36 text-label"
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={syncCostMutation.isPending}
          onClick={() => syncCostMutation.mutate()}
        >
          {syncCostMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {syncCostMutation.isPending ? t('syncingProviderCost') : t('syncProviderCost')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(m) => m.id}
        loading={isLoading}
        loadingRows={8}
        emptyState={<span className="text-muted-foreground">{t('empty')}</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      {/* 编辑弹窗：行内「编辑」按钮点了必须真能改，不能只设了 editTarget 却没人渲染 */}
      <Dialog open={editTarget !== null} onOpenChange={(v) => !v && setEditTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t('editTitle')}
              {editTarget ? ` · ${editTarget.modelId}` : ''}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={submitEdit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="model-display-name">{t('displayName')}</Label>
              <Input
                id="model-display-name"
                value={form.relayDisplayName}
                onChange={(e) => setForm((f) => ({ ...f, relayDisplayName: e.target.value }))}
                placeholder={t('displayNamePlaceholder')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="model-points">{t('pointsLabel')}</Label>
                <Input
                  id="model-points"
                  type="number"
                  step="0.0001"
                  min={0}
                  value={form.pointsMultiplier}
                  onChange={(e) => setForm((f) => ({ ...f, pointsMultiplier: e.target.value }))}
                />
                <p className="text-label text-muted-foreground">{t('pointsHint')}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="model-price">{t('priceLabel')}</Label>
                <Input
                  id="model-price"
                  type="number"
                  step="0.0001"
                  min={0}
                  value={form.relayPriceMultiplier}
                  onChange={(e) => setForm((f) => ({ ...f, relayPriceMultiplier: e.target.value }))}
                />
              </div>
            </div>
            {editTarget?.officialInputMultiplier !== undefined &&
            editTarget.officialOutputMultiplier !== undefined ? (
              <p
                className="text-label text-muted-foreground"
                data-testid="relay-official-rate-hint"
              >
                官方价基准倍率：输入 {formatOfficialRate(editTarget.officialInputMultiplier)} / 输出{' '}
                {formatOfficialRate(editTarget.officialOutputMultiplier)}（官方价 = 1x
                {editTarget.officialInputPricePer1k !== undefined &&
                editTarget.officialOutputPricePer1k !== undefined
                  ? `；官方牌价输入 ¥${(editTarget.officialInputPricePer1k * 10).toFixed(2)}、输出 ¥${(editTarget.officialOutputPricePer1k * 10).toFixed(2)} 每百万 token`
                  : ''}
                ）
              </p>
            ) : null}
            {editTarget?.officialPriceStatus && editTarget.officialPriceStatus !== 'verified' ? (
              <p
                className="text-label text-muted-foreground"
                data-testid="relay-official-status-hint"
              >
                {t('officialPriceStatus')}：
                {t(OFFICIAL_PRICE_STATUS_ADMIN_I18N[editTarget.officialPriceStatus].label)}。
                {t(OFFICIAL_PRICE_STATUS_ADMIN_I18N[editTarget.officialPriceStatus].desc)}
              </p>
            ) : null}
            {editSpecialText ? (
              <Tooltip content={tModels('relay.officialSpecializedRangeHint')}>
                <p
                  className="text-label text-muted-foreground"
                  data-testid="relay-official-specialized-hint"
                >
                  {tModels('relay.officialSpecializedPrice')}：{editSpecialText}
                  {editSpecialMultiplier
                    ? `；${tModels('relay.officialSpecializedMultiplier')} ${editSpecialMultiplier}`
                    : ''}
                </p>
              </Tooltip>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="model-sort">{t('sortLabel')}</Label>
              <Input
                id="model-sort"
                type="number"
                value={form.relaySortOrder}
                onChange={(e) => setForm((f) => ({ ...f, relaySortOrder: e.target.value }))}
              />
            </div>
            <DialogFooter className="pt-1">
              <Button
                type="button"
                variant="tertiary"
                size="sm"
                onClick={() => setEditTarget(null)}
              >
                {t('cancel')}
              </Button>
              <Button type="submit" size="sm" disabled={updateMutation.isPending}>
                {updateMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={costTarget !== null} onOpenChange={(v) => !v && setCostTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {t('costDialogTitle')}
              {costTarget ? ` · ${costTarget.modelId}` : ''}
            </DialogTitle>
          </DialogHeader>
          {costTarget ? (
            <form onSubmit={submitCost} className="space-y-3">
              <div className="rounded-md bg-muted/30 px-2.5 py-1.5 text-size-badge leading-relaxed text-muted-foreground">
                {t('costCurrentLabel')}：
                <span
                  className={
                    costTarget.realCost
                      ? 'font-medium text-success-text'
                      : 'font-medium text-warning-text'
                  }
                >
                  {costTarget.costSourceLabel}
                </span>
                {' · '}
                {costTarget.costSourceDescription}
                {costTarget.costSourceHint ? ` · ${costTarget.costSourceHint}` : ''}
              </div>
              {costTarget.costBillingMode ? (
                <div className="space-y-1.5">
                  <Label htmlFor="cost-unit">
                    {t('costUnitLabel', {
                      unit:
                        MEDIA_COST_UNIT_LABEL[costTarget.costBillingMode] ?? t('costUnitDefault'),
                    })}
                  </Label>
                  <Input
                    id="cost-unit"
                    type="number"
                    step="0.000001"
                    min={0}
                    value={costForm.costUnitPrice}
                    onChange={(e) => setCostForm((f) => ({ ...f, costUnitPrice: e.target.value }))}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="cost-input">{t('costInputLabel')}</Label>
                    <Input
                      id="cost-input"
                      type="number"
                      step="0.000001"
                      min={0}
                      value={costForm.costInputPricePer1k}
                      onChange={(e) =>
                        setCostForm((f) => ({ ...f, costInputPricePer1k: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cost-output">{t('costOutputLabel')}</Label>
                    <Input
                      id="cost-output"
                      type="number"
                      step="0.000001"
                      min={0}
                      value={costForm.costOutputPricePer1k}
                      onChange={(e) =>
                        setCostForm((f) => ({ ...f, costOutputPricePer1k: e.target.value }))
                      }
                    />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="cost-source">{t('costSourceFieldLabel')}</Label>
                <Select
                  value={costForm.costSource}
                  onValueChange={(v) =>
                    setCostForm((f) => ({ ...f, costSource: v as ModelCostSource }))
                  }
                >
                  <SelectTrigger id="cost-source" className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODEL_COST_SOURCE_MANUAL_VALUES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {modelCostSourceLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-label text-muted-foreground">
                  {modelCostSourceDescription(costForm.costSource)}
                </p>
                {isVerifiedModelCostSource(costForm.costSource) ? (
                  <p className="text-label text-warning-text">{t('costVerifiedHint')}</p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cost-evidence">{t('costEvidenceLabel')}</Label>
                <Input
                  id="cost-evidence"
                  value={costForm.costEvidenceRef}
                  maxLength={500}
                  onChange={(e) => setCostForm((f) => ({ ...f, costEvidenceRef: e.target.value }))}
                  placeholder={t('costEvidencePlaceholder')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cost-note">{t('costNoteLabel')}</Label>
                <Input
                  id="cost-note"
                  value={costForm.costNote}
                  maxLength={1000}
                  onChange={(e) => setCostForm((f) => ({ ...f, costNote: e.target.value }))}
                />
              </div>
              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  variant="tertiary"
                  size="sm"
                  onClick={() => setCostTarget(null)}
                >
                  {t('cancel')}
                </Button>
                <Button type="submit" size="sm" disabled={costMutation.isPending}>
                  {costMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('costSave')}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
