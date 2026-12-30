// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import {
  ArrowRight,
  Building2,
  Cable,
  CheckCircle2,
  Cpu,
  Gift,
  Info,
  KeyRound,
  Sparkles,
  Tags,
  Zap,
} from 'lucide-react'

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { BrandIcon } from '@/components/ai/brand-icon'
import { formatCny, formatUsd } from '@/lib/display-currency'
import { OFFICIAL_PRICE_STATUS_I18N } from '@/lib/official-price-status'
import { Tooltip } from '@/components/feedback'
import {
  OFFICIAL_SPECIALIZED_UNIT_KEYS,
  formatOfficialSpecializedMultiplier,
  formatOfficialSpecializedPriceText,
} from '@/lib/official-specialized-price'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'

import type { Model } from './types'
import { formatContextLength as formatContext } from './helpers/models-format'
import { RelayMeteredPanel, isMeteredRelay } from './RelayMeteredPrice'

interface Props {
  model: Model | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 用户已配置该 provider 的 API Key 且启用 */
  isConfigured?: boolean
  /** 该 provider 在 LLM 配置中心有预置模板,可一键配置 */
  canConfigure?: boolean
  /** 一键配置回调(弹起 QuickKeyDialog) */
  onConfigure?: (m: Model) => void
}

/**
 * 模型详情对话框:展示模型完整信息 + "立即体验" CTA
 * - 立即体验走 SPA: setModel + openPanel + router.push('/'),无全页刷新
 * - 价格同时展示输入价 / 输出价(若 outputPrice 缺失,按 inputPrice*3 推算并标注"估算")
 * - 已配置:header 显示 ✓ 已配置徽章;底部「立即体验」+「更新 Key」(打开 QuickKeyDialog)
 * - 可配置但未配置:header 显示 ⚠ 可配置;底部「立即体验」+「一键配置 Key」(打开 QuickKeyDialog)
 * - P0-5g 网关:模型已上架网关时显示"网关可用"徽章 + 网关定价(基础价 × 倍率)+「获取 API Key」按钮
 */
export function ModelDetailDialog({
  model,
  open,
  onOpenChange,
  isConfigured = false,
  canConfigure = false,
  onConfigure,
}: Props) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')
  const router = useRouter()
  const openPanel = useAiPanelStore((s) => s.openPanel)
  const setModel = useChatStore((s) => s.setModel)

  const handleTry = React.useCallback(() => {
    if (!model) return
    setModel(model.id)
    openPanel()
    onOpenChange(false)
    router.push('/')
  }, [model, setModel, openPanel, router, onOpenChange])

  const handleConfigure = React.useCallback(() => {
    if (!model || !onConfigure) return
    onOpenChange(false)
    onConfigure(model)
  }, [model, onConfigure, onOpenChange])

  /** P0-5g 跳转网关 API Key 管理页 */
  const handleRelayKeys = React.useCallback(() => {
    onOpenChange(false)
    router.push('/developer/relay/keys')
  }, [router, onOpenChange])

  if (!model) return null

  const outputPrice =
    model.outputPrice ?? (typeof model.inputPrice === 'number' ? model.inputPrice * 3 : undefined)
  const isOutputEstimated = outputPrice !== undefined && model.outputPrice === undefined
  const isMetered = isMeteredRelay(model)
  const vendorLabel = resolveVendorDisplayName(model.provider, tChat)
  const description = model.description ? t(model.description) : t('market.defaultDescription')

  // P0-5g 网关定价:与模型卡片 RelayPriceCompare 同源(CNY 分/千 token ×10 = 元/百万),
  // 不再用 inputPrice(USD)×倍率现算 —— 否则同一模型在卡片与弹窗的中转价可能对不上。
  const relayMultiplier = model.relayPriceMultiplier ?? 1
  const toYuanPerMillion = (centsPer1k: number | undefined) =>
    typeof centsPer1k === 'number' ? centsPer1k * 10 : undefined
  const relayInputPrice = toYuanPerMillion(
    model.relayEffectiveInputPricePer1k ??
      model.relayInputPricePer1k ??
      model.relayOfficialInputPricePer1k,
  )
  const relayOutputPrice = toYuanPerMillion(
    model.relayEffectiveOutputPricePer1k ??
      model.relayOutputPricePer1k ??
      model.relayOfficialOutputPricePer1k,
  )
  const officialRateIn = model.relayOfficialInputMultiplier ?? null
  const officialRateOut = model.relayOfficialOutputMultiplier ?? null
  const formatRate = (v: number) => `${v.toFixed(v >= 0.1 ? 2 : 3)}x`
  const specializedQuote = model.relayOfficialSpecializedPrice
  const specializedPriceText = specializedQuote
    ? formatOfficialSpecializedPriceText(
        specializedQuote,
        t(OFFICIAL_SPECIALIZED_UNIT_KEYS[specializedQuote.unit]),
      )
    : null
  const specializedMultiplier = specializedQuote
    ? formatOfficialSpecializedMultiplier(specializedQuote)
    : null
  const rateBadge =
    officialRateIn !== null && officialRateOut !== null
      ? Math.abs(officialRateIn - officialRateOut) < 0.005
        ? formatRate(officialRateIn)
        : `${t('market.inputPrice')} ${formatRate(officialRateIn)} / ${t('market.outputPrice')} ${formatRate(officialRateOut)}`
      : (specializedMultiplier ?? `×${relayMultiplier.toFixed(2)}`)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 p-0">
        <DialogHeader className="gap-2 p-3 pb-3">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
              <BrandIcon vendor={model.provider} size={26} />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-lg leading-tight [&>span]:translate-y-[var(--text-vcenter-offset)]">
                <span>{model.name.startsWith('model.') ? t(model.name) : model.name}</span>
                {model.highlight && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge font-medium text-amber-600 dark:text-amber-400">
                    <Sparkles className="h-2.5 w-2.5" />
                    {t('detail.highlight')}
                  </span>
                )}
                {/* 配置状态徽章(详情) */}
                {isConfigured && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    {t('quickKey.configured')}
                  </span>
                )}
                {/* P0-5g 网关可用徽章 */}
                {model.relayPublic && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-400">
                    <Cable className="h-2.5 w-2.5" />
                    {t('market.relayAvailable')}
                  </span>
                )}
              </DialogTitle>
              <DialogDescription className="flex items-center gap-1 text-label [&>span]:translate-y-[var(--text-vcenter-offset)]">
                <Building2 className="h-3 w-3" />
                <span>{vendorLabel}</span>
                <span className="text-muted-foreground/60">·</span>
                <code className="font-mono text-size-caption text-muted-foreground">
                  {model.id}
                </code>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 px-5 pb-4">
          {/* 未配置提示条(可配置时) */}
          {canConfigure && !isConfigured && (
            <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-size-caption text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
              <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">{t('market.configureKeyHint')}</span>
              {onConfigure && (
                <Button size="auto"
                  variant="bare"
                  type="button"
                  onClick={handleConfigure}
                  className="rounded-md bg-amber-500/20 px-2 py-0.5 text-size-caption font-medium text-amber-800 transition-colors hover:bg-amber-500/30 dark:bg-amber-500/30 dark:text-amber-200"
                >
                  {t('market.configureKey')}
                </Button>
              )}
            </div>
          )}

          {/* P0-5g 网关可用提示条 */}
          {model.relayPublic && (
            <div className="flex items-start gap-2 rounded-md bg-sky-50 px-3 py-2 text-size-caption text-sky-800 dark:bg-sky-950/30 dark:text-sky-300">
              <Cable className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">{t('market.relayAvailableHint')}</span>
              <Button size="auto"
                variant="bare"
                type="button"
                onClick={handleRelayKeys}
                className="rounded-md bg-sky-500/20 px-2 py-0.5 text-size-caption font-medium text-sky-800 transition-colors hover:bg-sky-500/30 dark:bg-sky-500/30 dark:text-sky-200"
              >
                {t('market.getRelayKey')}
              </Button>
            </div>
          )}

          <p className="text-body leading-relaxed text-foreground/90">{description}</p>

          <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-2">
            <DetailStat
              icon={<Cpu className="h-3.5 w-3.5" />}
              label={t('contextLength')}
              value={formatContext(model.contextLength)}
            />
            <DetailStat
              icon={<Zap className="h-3.5 w-3.5" />}
              label={t('market.inputPrice')}
              value={
                isMetered || model.relayPublic
                  ? '—'
                  : typeof model.inputPrice !== 'number'
                    ? '—'
                    : model.inputPrice === 0
                      ? t('free')
                      : `${formatUsd(model.inputPrice)}${t('perMillion')}`
              }
            />
            <DetailStat
              icon={<Gift className="h-3.5 w-3.5" />}
              label={t('market.outputPrice')}
              value={
                isMetered || model.relayPublic
                  ? '—'
                  : typeof outputPrice !== 'number'
                    ? '—'
                    : outputPrice === 0
                      ? t('free')
                      : `${formatUsd(outputPrice)}${isOutputEstimated ? '*' : ''}${t('perMillion')}`
              }
              hint={isOutputEstimated ? t('detail.estimatedHint') : undefined}
            />
          </div>

          {/* 媒体/动态成本模型:按单位或实际成本展示,禁止 0 渲染成“免费” */}
          {model.relayPublic && isMetered && <RelayMeteredPanel model={model} />}

          {/* P0-5g 网关定价区(模型已上架中转即显示,倍率=1 也展示;价格与卡片同源) */}
          {model.relayPublic &&
            !isMetered &&
            (typeof relayInputPrice === 'number' || typeof relayOutputPrice === 'number') && (
              <div className="rounded-md bg-sky-50/60 px-3 py-2.5 dark:bg-sky-950/20">
                <div className="flex items-center gap-1.5 text-size-caption font-medium text-sky-800 dark:text-sky-300 [&>span]:translate-y-[var(--text-vcenter-offset)]">
                  <Cable className="h-3 w-3" />
                  <span>{t('market.relayPricingTitle')}</span>
                  <span className="ml-auto rounded-md bg-sky-200/60 px-1.5 py-0.5 text-size-badge text-sky-800 dark:bg-sky-900 dark:text-sky-300">
                    {rateBadge}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-size-caption">
                  <div>
                    <div className="text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
                      <span>{t('market.relayInputPrice')}</span>
                    </div>
                    <div className="mt-0.5 font-semibold text-foreground">
                      {typeof relayInputPrice !== 'number'
                        ? '—'
                        : relayInputPrice === 0
                          ? t('free')
                          : `${formatCny(relayInputPrice)}${t('perMillion')}`}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
                      <span>{t('market.relayOutputPrice')}</span>
                    </div>
                    <div className="mt-0.5 font-semibold text-foreground">
                      {typeof relayOutputPrice !== 'number'
                        ? '—'
                        : relayOutputPrice === 0
                          ? t('free')
                          : `${formatCny(relayOutputPrice)}${t('perMillion')}`}
                    </div>
                  </div>
                </div>
                {specializedPriceText && (
                  <Tooltip content={t('relay.officialSpecializedRangeHint')}>
                    <div className="mt-2 flex items-start justify-between gap-2 text-size-caption">
                      <span className="text-muted-foreground">
                        {t('relay.officialSpecializedPrice')}
                      </span>
                      <span className="text-right tabular-nums text-muted-foreground">
                        {specializedPriceText}
                      </span>
                    </div>
                  </Tooltip>
                )}
                {!model.relayOfficialPriceVerified &&
                  model.relayOfficialPriceStatus &&
                  model.relayOfficialPriceStatus !== 'verified' && (
                    <p className="mt-2 flex items-start gap-1.5 text-size-caption text-muted-foreground">
                      <Info className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>
                        {t('relay.officialPriceStatus')}：
                        {t(OFFICIAL_PRICE_STATUS_I18N[model.relayOfficialPriceStatus].label)}。
                        {t(OFFICIAL_PRICE_STATUS_I18N[model.relayOfficialPriceStatus].desc)}
                      </span>
                    </p>
                  )}
                {(officialRateIn !== null ||
                  officialRateOut !== null ||
                  specializedQuote !== null) && (
                  <p className="mt-2 flex items-start gap-1.5 text-size-caption text-muted-foreground">
                    <Info className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{t('relay.officialPriceDisclaimer')}</span>
                  </p>
                )}
              </div>
            )}

          {model.features.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-label font-medium text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
                <Tags className="h-3 w-3" />
                <span>{t('detail.capabilities')}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {model.features.map((f) => (
                  <span
                    key={f}
                    className="rounded-md bg-primary/8 px-2 py-1 text-size-caption font-medium text-primary"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 rounded-b-lg bg-muted/40 px-5 py-3">
          <Button variant="tertiary" size="sm" onClick={() => onOpenChange(false)}>
            {t('detail.close')}
          </Button>
          {canConfigure && onConfigure && (
            <Button
              variant={isConfigured ? 'outline' : 'outline'}
              size="sm"
              className="gap-1.5"
              onClick={handleConfigure}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {isConfigured ? t('market.updateKey') : t('market.configureKey')}
            </Button>
          )}
          {/* P0-5g 网关可用时,加「获取 API Key」CTA */}
          {model.relayPublic && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleRelayKeys}>
              <KeyRound className="h-3.5 w-3.5" />
              {t('market.getRelayKey')}
            </Button>
          )}
          <Button size="sm" className="gap-1.5" onClick={handleTry}>
            <Sparkles className="h-3.5 w-3.5" />
            {t('market.tryNow')}
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DetailStat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="rounded-md bg-muted/50 px-2.5 py-2">
      <div className="flex items-center gap-1 text-size-caption text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-1 truncate section-title-sm text-foreground">{value}</div>
      {hint && (
        <div className="mt-0.5 truncate text-size-badge text-muted-foreground/70">{hint}</div>
      )}
    </div>
  )
}

// 上下文长度格式化已收口到 helpers/models-format.ts（2026-12-15）：与卡片同一实现。
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
