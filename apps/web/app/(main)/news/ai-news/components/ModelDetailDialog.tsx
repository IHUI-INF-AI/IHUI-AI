// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { TrendingUp, TrendingDown, Minus, Zap, Copy } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import { Tooltip } from '@/components/feedback'
import { Button, CloseButton } from '@ihui/ui-react'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { CapabilityRadar } from './CapabilityRadar'
import { getVendorPlatform, encodePrefill } from './vendor-platforms'
import { parseNumeric, highlight, CAPABILITY_THRESHOLDS } from './text-utils'

interface Props {
  entry: LeaderboardEntry
  open: boolean
  onClose: () => void
  /** 搜索关键词(可选):从 Leaderboard 搜索后打开弹窗时传入,高亮模型名/厂商名 */
  searchQuery?: string
}

/** 从模型数据自动提取能力标签(阈值引用 CAPABILITY_THRESHOLDS 配置常量) */
function extractCapabilityTags(entry: LeaderboardEntry): Array<{ key: string; label: string }> {
  const tags: Array<{ key: string; label: string }> = []
  const ctx = parseNumeric(entry.contextWindow)
  if (ctx !== null && ctx >= CAPABILITY_THRESHOLDS.longContext)
    tags.push({ key: 'tagLongContext', label: 'tagLongContext' })
  const out = parseNumeric(entry.maxOutput)
  if (out !== null && out >= CAPABILITY_THRESHOLDS.largeOutput)
    tags.push({ key: 'tagLargeOutput', label: 'tagLargeOutput' })
  const inPrice = parseNumeric(entry.inputPrice)
  if (inPrice !== null && inPrice < CAPABILITY_THRESHOLDS.lowCost)
    tags.push({ key: 'tagLowCost', label: 'tagLowCost' })
  if (entry.winRate !== null && entry.winRate > CAPABILITY_THRESHOLDS.highWinRate)
    tags.push({ key: 'tagHighWinRate', label: 'tagHighWinRate' })
  if (entry.arenaScore !== null && entry.arenaScore > CAPABILITY_THRESHOLDS.topTier)
    tags.push({ key: 'tagTopTier', label: 'tagTopTier' })
  if (entry.category === 'multimodal') tags.push({ key: 'tagMultimodal', label: 'tagMultimodal' })
  return tags
}

/** 层栈 id(见 @/lib/overlay-stack):本弹窗的 Esc 只在栈顶时被消费 */
const MODEL_DETAIL_OVERLAY_ID = 'ai-news-model-detail-dialog'

/** 模型详情弹窗:评分 + 核心参数 + 能力雷达图 + 官方 Key + 一键导入 */
export function ModelDetailDialog({ entry, open, onClose, searchQuery = '' }: Props) {
  const router = useRouter()
  const t = useTranslations('aiNews.detailDialog')
  const modelT = useTranslations('aiNews.modelPage')

  React.useEffect(() => {
    if (!open) return
    // 层栈:本弹窗打开即入栈为栈顶;Esc 只由栈顶消费(多层同时打开时不再一起关)
    pushOverlay(MODEL_DETAIL_OVERLAY_ID)
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isTopOverlay(MODEL_DETAIL_OVERLAY_ID)) return
        onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => {
      popOverlay(MODEL_DETAIL_OVERLAY_ID)
      window.removeEventListener('keydown', handler)
    }
  }, [open, onClose])

  const capabilityTags = React.useMemo(() => extractCapabilityTags(entry), [entry])

  if (!open) return null

  const rankDelta = entry.rankDelta
  const caps = entry.capabilities
  const platform = getVendorPlatform(entry.vendor)

  const paramRows = [
    {
      label: t('arenaScore'),
      value: entry.arenaScore
        ? `${entry.arenaScore}${entry.scoreCi ? ` ±${entry.scoreCi}` : ''}`
        : null,
    },
    { label: t('rank'), value: entry.arenaRank ? `#${entry.arenaRank}` : null },
    {
      label: t('rankDelta'),
      value:
        rankDelta !== null
          ? rankDelta > 0
            ? `↑${rankDelta}`
            : rankDelta < 0
              ? `↓${Math.abs(rankDelta)}`
              : t('stable')
          : null,
    },
    { label: t('winRate'), value: entry.winRate ? `${entry.winRate.toFixed(1)}%` : null },
    { label: t('voteCount'), value: entry.voteCount ? entry.voteCount.toLocaleString() : null },
    { label: t('contextWindow'), value: entry.contextWindow },
    { label: t('maxOutput'), value: entry.maxOutput },
    { label: t('inputPrice'), value: entry.inputPrice },
    { label: t('outputPrice'), value: entry.outputPrice },
    { label: t('releaseDate'), value: entry.releaseDate },
    { label: t('license'), value: entry.license },
  ].filter((r) => r.value)

  function handleQuickImport() {
    if (!platform) return
    const payload = encodePrefill({
      providerCode: platform.providerCode,
      name: `${entry.vendor} ${entry.modelName}`,
      baseUrlOverride: platform.defaultBaseUrl,
      apiFormat: platform.apiFormat,
      modelName: entry.modelName,
      vendor: entry.vendor,
    })
    router.push(`/settings/llm?prefill=${payload}`)
  }

  async function handleCopyBaseUrl() {
    if (!platform?.defaultBaseUrl) return
    const ok = await copyTextToClipboard(platform.defaultBaseUrl)
    if (ok) toast.success(t('baseUrlCopied'))
    else toast.error(t('copyFailed'))
  }

  async function handleCopyAndImport() {
    if (!platform?.defaultBaseUrl) return
    const ok = await copyTextToClipboard(platform.defaultBaseUrl)
    if (!ok) {
      toast.error(t('copyFailed'))
      return
    }
    const payload = encodePrefill({
      providerCode: platform.providerCode,
      name: `${entry.vendor} ${entry.modelName}`,
      baseUrlOverride: platform.defaultBaseUrl,
      apiFormat: platform.apiFormat,
      modelName: entry.modelName,
      vendor: entry.vendor,
    })
    toast.success(t('copyAndImport'), { description: platform.defaultBaseUrl })
    window.open(`/settings/llm?prefill=${payload}`, '_blank')
  }

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮(X)提供等价交互
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-3"
      onClick={onClose}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态内容区阻止冒泡,键盘用户通过关闭按钮(X)提供等价交互 */}
      <div
        className="max-h-full w-full max-w-2xl overflow-y-auto ui-card rounded-lg border border-line-container bg-card shadow-elevation-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-start gap-3 bg-muted/30 px-5 py-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold leading-tight">
                {highlight(entry.modelName, searchQuery)}
              </h3>
              {rankDelta !== null && rankDelta > 0 ? (
                <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-size-badge font-medium text-emerald-600">
                  <TrendingUp className="h-2.5 w-2.5" />
                  {rankDelta}
                </span>
              ) : rankDelta !== null && rankDelta < 0 ? (
                <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/10 px-1.5 py-0.5 text-size-badge font-medium text-rose-600">
                  <TrendingDown className="h-2.5 w-2.5" />
                  {Math.abs(rankDelta)}
                </span>
              ) : rankDelta === 0 ? (
                <span className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
                  <Minus className="h-2.5 w-2.5" />
                  {t('stable')}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <span>{highlight(entry.vendor, searchQuery)}</span>
              <span>·</span>
              <span>{entry.arenaRank ? `#${entry.arenaRank}` : '-'}</span>
              {entry.arenaScore ? (
                <>
                  <span>·</span>
                  <span className="font-medium text-foreground">
                    {entry.arenaScore}
                    {entry.scoreCi ? ` ±${entry.scoreCi}` : ''}
                  </span>
                </>
              ) : null}
            </div>
            {capabilityTags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {capabilityTags.map((tag) => (
                  <span
                    key={tag.key}
                    className="rounded-md bg-cta/10 px-1.5 py-0.5 text-size-badge font-medium text-primary"
                  >
                    {t(tag.label)}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <Link
            href={`/news/models/${encodeURIComponent(entry.modelId || entry.id)}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
          >
            <span>{modelT('detailLink')}</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
          <CloseButton aria-label={t('close')} onClick={onClose} />
        </div>

        {/* 内容 */}
        <div className="grid grid-cols-1 gap-4 px-5 py-4 min-[768px]:grid-cols-2">
          {/* 左:核心参数 */}
          <div className="space-y-2">
            <h4 className="text-label font-semibold text-muted-foreground">{t('coreParams')}</h4>
            <div className="space-y-1.5">
              {paramRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 text-label">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-medium tabular-nums">{row.value}</span>
                </div>
              ))}
            </div>
            {entry.highlight ? (
              <div className="mt-3 rounded-md bg-cta/5 px-3 py-2">
                <p className="text-size-badge font-medium text-muted-foreground">
                  {t('highlight')}
                </p>
                <p className="mt-0.5 text-label leading-relaxed">{entry.highlight}</p>
              </div>
            ) : null}
          </div>

          {/* 右:能力雷达图 */}
          <div className="space-y-2">
            <h4 className="text-label font-semibold text-muted-foreground">
              {t('capabilityRadar')}
            </h4>
            {caps ? (
              <CapabilityRadar capabilities={caps} size={320} />
            ) : (
              <div className="flex h-40 items-center justify-center text-label text-muted-foreground">
                {t('noCapabilityData')}
              </div>
            )}
          </div>
        </div>

        {/* 官方资源 + 一键导入 */}
        {platform ? (
          <div className="mx-5 mb-5 rounded-lg bg-muted/20 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <h4 className="text-label font-semibold text-muted-foreground">
                  {t('officialResources')}
                </h4>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label">
                  {platform.officialKeyUrl ? (
                    <a
                      href={platform.officialKeyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary transition-colors hover:text-primary/80"
                    >
                      <span>{t('getApiKey')}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {platform.docsUrl ? (
                    <a
                      href={platform.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span>{t('officialDocs')}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {platform.defaultBaseUrl ? (
                    <>
                      <Tooltip content={platform.defaultBaseUrl}>
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={handleCopyBaseUrl}
                          className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <span>{t('copyBaseUrl')}</span>
                          <Copy className="h-3 w-3" />
                        </Button>
                      </Tooltip>
                      <Tooltip content={platform.defaultBaseUrl}>
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          onClick={handleCopyAndImport}
                          className="inline-flex items-center gap-1 font-medium text-primary transition-colors hover:text-primary/80"
                        >
                          <span>{t('copyAndImport')}</span>
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </Tooltip>
                    </>
                  ) : null}
                </div>
                {platform.note ? (
                  <p className="text-size-badge leading-relaxed text-muted-foreground">
                    {platform.note}
                  </p>
                ) : null}
              </div>
              {platform.defaultBaseUrl ? (
                <Button
                  type="button"
                  onClick={handleQuickImport}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
                >
                  <Zap className="h-3 w-3" />
                  <span>{t('quickImport')}</span>
                </Button>
              ) : (
                <span className="shrink-0 rounded-md bg-muted px-3 py-1.5 text-size-badge text-muted-foreground">
                  {t('noQuickImport')}
                </span>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
