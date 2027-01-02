// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Cpu,
  Heart,
  KeyRound,
  RotateCcw,
  Search,
  Sparkles,
  TriangleAlert,
  Trophy,
  Zap,
  Cable,
  Clock,
  History,
} from 'lucide-react'
import type { RelayPeakWindow } from './helpers'
import { formatContextLength as formatContext } from './helpers/models-format'
import { Button, Card, TapTarget } from '@ihui/ui-react'
import { BrandIcon } from '@/components/ai/brand-icon'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { formatCny, formatUsd } from '@/lib/display-currency'
import { formatDateOnly } from '@ihui/shared/utils/date-utils'
import { MODEL_CATEGORY_META, normalizeCategory, type ModelUsageCategory } from '@ihui/shared'
import { OFFICIAL_PRICE_STATUS_I18N } from '@/lib/official-price-status'
import {
  OFFICIAL_SPECIALIZED_UNIT_KEYS,
  formatOfficialSpecializedMultiplier,
  formatOfficialSpecializedPriceText,
} from '@/lib/official-specialized-price'
import {
  RelayMeteredInline,
  RelayMeteredPanel,
  RelayMeteredSummary,
  isMeteredRelay,
} from './RelayMeteredPrice'
import type { Model } from './types'

function ModelUsageBadge({ category }: { category?: ModelUsageCategory }) {
  const t = useTranslations('chat')
  const cat = normalizeCategory(category)
  if (cat === 'chat') return null
  return (
    <span className="rounded-md bg-info-tint px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:text-sky-300">
      {t(MODEL_CATEGORY_META[cat].labelKey)}
    </span>
  )
}

export function FilterChip({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean
  onClick: () => void
  label: string
  icon?: React.ReactNode
}) {
  return (
    <Button
      variant={active ? 'default' : 'outline'}
      size="xs"
      type="button"
      onClick={onClick}
      className="gap-1 text-label font-medium [&>span]:translate-y-[var(--text-vcenter-offset)]"
    >
      {icon}
      <span>{label}</span>
    </Button>
  )
}

// 2026-09-13 性能重构:模型卡片包 memo。父组件因数据分批到达而多次重渲染时,
// 只有 props 真正变化的卡片才重渲染(model/布尔位/handler 全部 useCallback/useMemo 稳定),
// 整列表不再随每批数据全量重渲染。函数声明已提升,此处引用安全。
export const ModelCardGridMemo = React.memo(ModelCardGrid)
export const ModelCardListMemo = React.memo(ModelCardList)

function ModelCardGrid({
  model,
  isFavorite,
  isConfigured,
  canConfigure,
  onCardClick,
  onTry,
  onToggleFavorite,
  onConfigure,
  onRelayKeys,
}: {
  model: Model
  isFavorite: boolean
  isConfigured: boolean
  canConfigure: boolean
  onCardClick: (m: Model) => void
  onTry: (m: Model) => void
  onToggleFavorite: (id: string) => void
  onConfigure: (m: Model) => void
  /** P0-5g 网关「获取 API Key」回调(跳转 developer/relay/keys) */
  onRelayKeys: () => void
}) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')
  const router = useRouter()
  const outputPrice =
    model.outputPrice ?? (typeof model.inputPrice === 'number' ? model.inputPrice * 3 : undefined)
  const vendorLabel = resolveVendorDisplayName(model.provider, tChat)
  const description = model.description ? t(model.description) : t('market.defaultDescription')

  const handleViewRanking = () => {
    router.push(`/news/ai-news?model=${encodeURIComponent(model.id)}`)
  }

  return (
    <TapTarget asChild><Card
      role="button"
      tabIndex={0}
      onClick={() => onCardClick(model)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onCardClick(model)
        }
      }}
      className="group relative flex cursor-pointer flex-col gap-3 p-3 transition-all hover:bg-accent/40 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus ui-lift"
    >
      {/* 收藏星标按钮(右上角) */}
      <FavoriteStar
        isFavorite={isFavorite}
        onClick={(e) => {
          e.stopPropagation()
          onToggleFavorite(model.id)
        }}
        className="absolute right-3 top-3"
      />

      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-cta/10 group-hover:text-primary">
          <BrandIcon vendor={model.provider} size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 section-title-sm leading-tight [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <span className="truncate">
              {model.name.startsWith('model.') ? t(model.name) : model.name}
            </span>
            {model.highlight && (
              <Sparkles
                className="h-3 w-3 shrink-0 text-amber-500"
                aria-label={t('detail.highlight')}
              />
            )}
          </h3>
          <p className="mt-0.5 truncate text-label text-muted-foreground">{vendorLabel}</p>
        </div>
      </div>

      {/* 配置状态徽章(右上角已配置 ✓ / 右上角可配置 ⚠) */}
      <ConfiguredBadge
        isConfigured={isConfigured}
        canConfigure={canConfigure}
        onConfigure={(e) => {
          e.stopPropagation()
          onConfigure(model)
        }}
        variant="absolute"
      />

      <p className="line-clamp-2 min-h-[2.5rem] text-label text-muted-foreground">{description}</p>

      {/* 上下文长度 — 单独一行,无容器包裹 */}
      <div className="flex items-center gap-1 text-label text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Cpu className="h-3 w-3" />
        <span>{t('contextLength')}</span>
        <span className="ml-auto font-medium text-foreground">
          {formatContext(model.contextLength)}
        </span>
      </div>

      {/* 价格 — token 模型展示输入/输出价;媒体/动态成本模型展示单位价,避免 0 被当成免费 */}
      {isMeteredRelay(model) ? (
        <RelayMeteredSummary model={model} />
      ) : model.relayPublic ? null : (
        <div className="rounded-md bg-muted-soft px-2 py-1.5 text-label">
          <div className="flex items-center justify-between [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Zap className="h-3 w-3" />
              {t('market.inputPrice')}
            </span>
            <span className="font-medium text-foreground" suppressHydrationWarning>
              {typeof model.inputPrice !== 'number'
                ? '—'
                : model.inputPrice === 0
                  ? t('free')
                  : formatUsd(model.inputPrice)}
              {typeof model.inputPrice === 'number' && (
                <span className="ml-1 text-muted-foreground">{t('perMillion')}</span>
              )}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <span className="text-muted-foreground">{t('market.outputPrice')}</span>
            <span className="font-medium text-foreground" suppressHydrationWarning>
              {typeof outputPrice !== 'number'
                ? '—'
                : outputPrice === 0
                  ? t('free')
                  : formatUsd(outputPrice)}
              {typeof outputPrice === 'number' && (
                <span className="ml-1 text-muted-foreground">{t('perMillion')}</span>
              )}
            </span>
          </div>
        </div>
      )}

      {/* 网关价格对比(2026-09-16 立):官方价 vs 实付价 + 倍率 + 缓存读写价 */}
      {model.relayPublic && !isMeteredRelay(model) && <RelayPriceCompare model={model} />}

      {/* 上架时间 — 单独一行,无容器包裹(仅当存在 releasedAt) */}
      {model.releasedAt && (
        <div className="flex items-center gap-1 text-label text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <Calendar className="h-3 w-3" />
          <span>{t('market.releasedAt')}</span>
          <span className="ml-auto font-medium text-foreground">
            {formatDateOnly(model.releasedAt)}
          </span>
        </div>
      )}

      {model.features.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {/* P0-5g 网关可用徽章(优先展示,占第一位) */}
          {model.relayPublic && (
            <RelayBadge multiplier={model.relayPriceMultiplier} variant="tag" />
          )}
          {/* 2026-08-29 立:用途分类徽章(聊天类不显示,避免刷屏) */}
          <ModelUsageBadge category={model.category} />
          {model.features.slice(0, model.relayPublic ? 3 : 4).map((f) => (
            <span
              key={f}
              className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge font-medium text-primary"
            >
              {f}
            </span>
          ))}
        </div>
      )}
      {/* P0-5g 网关可用徽章(独立行展示,当无 features 时也要显示) */}
      {model.relayPublic && model.features.length === 0 && (
        <div className="flex flex-wrap gap-1">
          <RelayBadge multiplier={model.relayPriceMultiplier} variant="tag" />
        </div>
      )}

      {/*
        底部动作条(2026-12-15 立,李总定档):原来这里是整行「查看排名」按钮 +
        一行双按钮,两行三块实心按钮在 439px 窄面板里吃掉卡片近三分之一高度。
        现在收成一行小字链接,信息优先、动作仍可达:左边去排行榜,右边配置密钥与立即体验。
        可点层用 TapTarget(无外观可点层唯一出口),不覆盖按钮高度宽度,也不自搓外观。
      */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-label [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Button type="button" variant="ghost" size="auto"
          className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
          onClick={(e) => {
            e.stopPropagation()
            handleViewRanking()
          }}
        >
          <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden />
          <span>{t('market.viewRanking')}</span>
        </Button>
        <div className="flex items-center gap-2.5 [&>span]:translate-y-[var(--text-vcenter-offset)]">
          {canConfigure && !isConfigured ? (
            <Button type="button" variant="ghost" size="auto"
              className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
              onClick={(e) => {
                e.stopPropagation()
                onConfigure(model)
              }}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              <span>{t('market.configureKey')}</span>
            </Button>
          ) : model.relayPublic ? (
            <Button type="button" variant="ghost" size="auto"
              className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
              onClick={(e) => {
                e.stopPropagation()
                onRelayKeys()
              }}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              <span>{t('market.getRelayKey')}</span>
            </Button>
          ) : null}
          <Button type="button" variant="ghost" size="auto"
            className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs font-medium text-primary transition-colors hover:text-primary/80 [&>span]:translate-y-[var(--text-vcenter-offset)]"
            onClick={(e) => {
              e.stopPropagation()
              onTry(model)
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            <span>{t('market.tryNow')}</span>
            <ArrowRight className="h-3 w-3" aria-hidden />
          </Button>
        </div>
      </div>
    </Card></TapTarget>
  )
}

function ModelCardList({
  model,
  isFavorite,
  isConfigured,
  canConfigure,
  onCardClick,
  onTry,
  onToggleFavorite,
  onConfigure,
  onRelayKeys,
}: {
  model: Model
  isFavorite: boolean
  isConfigured: boolean
  canConfigure: boolean
  onCardClick: (m: Model) => void
  onTry: (m: Model) => void
  onToggleFavorite: (id: string) => void
  onConfigure: (m: Model) => void
  /** P0-5g 网关「获取 API Key」回调(跳转 developer/relay/keys) */
  onRelayKeys: () => void
}) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')
  const router = useRouter()
  const vendorLabel = resolveVendorDisplayName(model.provider, tChat)

  const handleViewRanking = () => {
    router.push(`/news/ai-news?model=${encodeURIComponent(model.id)}`)
  }

  return (
    <TapTarget asChild><Card
      role="button"
      tabIndex={0}
      onClick={() => onCardClick(model)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onCardClick(model)
        }
      }}
      className="group flex cursor-pointer flex-wrap items-center gap-3 p-3 transition-all hover:bg-accent/40 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground transition-colors group-hover:bg-cta/10 group-hover:text-primary">
        <BrandIcon vendor={model.provider} size={18} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <span className="truncate section-title-sm">
            {model.name.startsWith('model.') ? t(model.name) : model.name}
          </span>
          {model.highlight && (
            <Sparkles
              className="h-3 w-3 shrink-0 text-amber-500"
              aria-label={t('detail.highlight')}
            />
          )}
          <span className="truncate text-label text-muted-foreground">{vendorLabel}</span>
          {/* 配置状态 inline 徽章 */}
          {isConfigured && (
            <Tooltip content={t('quickKey.configured')}>
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-2.5 w-2.5" />
                {t('quickKey.configured')}
              </span>
            </Tooltip>
          )}
          {/* P0-5g 网关可用 inline 徽章(nowrap:439px 面板里被挤时宁可换行,不竖排四字) */}
          {model.relayPublic && (
            <span className="shrink-0 whitespace-nowrap">
              <RelayBadge multiplier={model.relayPriceMultiplier} variant="tag" />
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-size-caption text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <span className="inline-flex items-center gap-0.5">
            <Cpu className="h-3 w-3" />
            {formatContext(model.contextLength)}
          </span>
          {isMeteredRelay(model) ? (
            <RelayMeteredInline model={model} />
          ) : model.relayPublic ? (
            <span className="inline-flex items-center gap-0.5" suppressHydrationWarning>
              <Zap className="h-3 w-3" />
              {formatCny(
                (model.relayEffectiveInputPricePer1k ?? model.relayInputPricePer1k ?? 0) * 10,
              )}
              {t('perMillion')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5" suppressHydrationWarning>
              <Zap className="h-3 w-3" />
              {typeof model.inputPrice !== 'number'
                ? '—'
                : model.inputPrice === 0
                  ? t('free')
                  : formatUsd(model.inputPrice)}
              {typeof model.inputPrice === 'number' && (
                <span className="text-muted-foreground/70">
                  /{t('perMillion').replace('/', '')}
                </span>
              )}
            </span>
          )}
          {model.releasedAt && (
            <span className="inline-flex items-center gap-0.5">
              <Calendar className="h-3 w-3" />
              {formatDateOnly(model.releasedAt)}
            </span>
          )}
          {model.features.slice(0, 2).map((f) => (
            <span
              key={f}
              className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge font-medium text-primary"
            >
              {f}
            </span>
          ))}
        </div>
      </div>

      <FavoriteStar
        isFavorite={isFavorite}
        onClick={(e) => {
          e.stopPropagation()
          onToggleFavorite(model.id)
        }}
        className="shrink-0"
      />

      {/*
        List 视图动作区(2026-12-15 二修):第一版把四颗描边按钮收成"右侧一列小字",
        但列宽仍有 ~87px,在 439px 面板里模型名被截成「OpenAI Fas…」、「网关可用」
        徽章被压成竖排四字。二修改成**信息区内的第三行**横排小字:动作拿到整行宽度,
        名称/价格/徽章各归其位,一行放不下时自然换行,不再挤压信息。
      */}
      <div className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1 pl-12 text-label">
        <Button type="button" variant="ghost" size="auto"
          className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground"
          onClick={(e) => {
            e.stopPropagation()
            handleViewRanking()
          }}
        >
          <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden />
          <span>{t('market.viewRanking')}</span>
        </Button>
        {canConfigure && !isConfigured && (
          <Button type="button" variant="ghost" size="auto"
            className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation()
              onConfigure(model)
            }}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            <span>{t('market.configureKey')}</span>
          </Button>
        )}
        {model.relayPublic && !canConfigure && (
          <Button type="button" variant="ghost" size="auto"
            className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation()
              onRelayKeys()
            }}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            <span>{t('market.getRelayKey')}</span>
          </Button>
        )}
        <Button type="button" variant="ghost" size="auto"
          className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal inline-flex items-center gap-1 rounded-xs font-medium text-primary transition-colors hover:text-primary/80"
          onClick={(e) => {
            e.stopPropagation()
            onTry(model)
          }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <span>{t('market.tryNow')}</span>
        </Button>
      </div>
    </Card></TapTarget>
  )
}

/** 收藏星标按钮:点击切换收藏状态,stopPropagation 防止触发卡片点击 */
function FavoriteStar({
  isFavorite,
  onClick,
  className,
}: {
  isFavorite: boolean
  onClick: (e: React.MouseEvent) => void
  className?: string
}) {
  const t = useTranslations('models')
  return (
    <Button
      size="icon"
      aria-label={
        isFavorite ? t('market.ariaLabel.removeFavorite') : t('market.ariaLabel.addFavorite')
      }
      onClick={onClick}
      className={cn(
        isFavorite ? 'text-rose-500' : 'text-muted-foreground/60 hover:text-rose-500',
        className,
      )}
      variant="icon-muted"
    >
      <Heart className={cn('transition-transform hover:scale-110', isFavorite && 'fill-current')} />
    </Button>
  )
}

/**
 * 配置状态徽章:
 * - 已配置: 绿色 ✓「已配置」
 * - 可配置但未配置: 黄色 ⚠「可配置」(点击 → 一键配置)
 * - 无预置模板: 不渲染
 *
 * variant=absolute: 右上角浮层(grid 视图,绝对定位避开收藏按钮 right-3)
 * variant=inline: 内嵌一行(list 视图或详情对话框 header)
 */
function ConfiguredBadge({
  isConfigured,
  canConfigure,
  onConfigure,
  variant = 'inline',
}: {
  isConfigured: boolean
  canConfigure: boolean
  onConfigure?: (e: React.MouseEvent) => void
  variant?: 'absolute' | 'inline'
}) {
  const t = useTranslations('models')

  if (isConfigured) {
    const baseCls =
      'inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
    return (
      <Tooltip content={t('quickKey.configured')}>
        <span className={cn(baseCls, variant === 'absolute' && 'absolute left-3 top-3 z-10')}>
          <CheckCircle2 className="h-2.5 w-2.5" />
          {t('quickKey.configured')}
        </span>
      </Tooltip>
    )
  }

  if (canConfigure && onConfigure) {
    const baseCls =
      'inline-flex h-5 items-center gap-0.5 rounded bg-amber-50 text-size-badge font-medium text-amber-700 transition-colors hover:bg-amber-100 dark:bg-warning-tint dark:text-amber-400 dark:hover:bg-amber-950/60'
    if (variant === 'absolute') {
      return (
        <Tooltip content={t('market.configureKey')}>
          <Button
            variant="ghost"
            size="xs"
            type="button"
            padX="1.5"
            className={cn(baseCls)}
            onClick={onConfigure}
          >
            <TriangleAlert className="h-2.5 w-2.5" />
            {t('quickKey.notConfigured')}
          </Button>
        </Tooltip>
      )
    }
    return (
      <Tooltip content={t('market.configureKey')}>
        <Button
          variant="ghost"
          size="xs"
          type="button"
          padX="1.5"
          className={baseCls}
          onClick={onConfigure}
        >
          <TriangleAlert className="h-2.5 w-2.5" />
          {t('quickKey.notConfigured')}
        </Button>
      </Tooltip>
    )
  }

  return null
}

/** 厂商筛选下一款模型都没有时的专属空态(2026-12-16 立):不再误导成"筛选没选对" */
export function ProviderEmptyState({ onViewAll }: { onViewAll: () => void }) {
  const t = useTranslations('models')
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted-soft py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <TriangleAlert className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="text-body font-medium text-foreground">{t('market.providerEmptyTitle')}</p>
        <p className="max-w-md text-label text-muted-foreground">{t('market.providerEmptyHint')}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onViewAll}>
        <ArrowRight className="h-3.5 w-3.5" />
        {t('market.viewAllModels')}
      </Button>
    </div>
  )
}

/** 被「只看最新最强」全部折叠时的空态:给出真实原因与一键切换出口(2026-12-16 立) */
export function TierHiddenEmptyState({
  count,
  onShowAll,
}: {
  count: number
  onShowAll: () => void
}) {
  const t = useTranslations('models')
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted-soft py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <History className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="text-body font-medium text-foreground">
          {t('market.hiddenByLatestOnlyTitle')}
        </p>
        <p className="max-w-md text-label text-muted-foreground">
          {t('market.hiddenByLatestOnlyHint', { count })}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onShowAll}>
        <History className="h-3.5 w-3.5" />
        {t('market.includeHistory', { count })}
      </Button>
    </div>
  )
}

export function EmptyState({ onReset }: { onReset: () => void }) {
  const t = useTranslations('models')
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted-soft py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Search className="h-5 w-5" />
      </div>
      <p className="text-body text-muted-foreground">{t('market.empty')}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" size="sm" onClick={onReset}>
          <RotateCcw className="h-3.5 w-3.5" />
          {t('market.resetFilters')}
        </Button>
        {/* 筛选无结果不再只有"重置"一条路:让 AI 按用途反推候选模型(§0b) */}
        <AiAssistButton ctx={{ channel: 'search', errorCode: 'models.market_empty' }} />
      </div>
    </div>
  )
}

/**
 * 网关可用徽章(P0-5g,2026-07-29 立)。
 *
 * 模型已上架到网关(isRelayPublic=true)时展示,提示用户可:
 * - 用平台 API Key 通过 OpenAI 兼容 /v1/chat/completions 端点调用此模型
 * - 在 developer/relay/keys 创建/管理 API Key
 *
 * variant:
 * - 'badge': 仅徽章(用在 grid 卡片 features 区 / list 卡片 inline)
 * - 'tag': 小尺寸 tag(用在 grid 卡片 features 内)
 */
function RelayBadge({
  multiplier,
  variant = 'badge',
}: {
  multiplier?: number
  variant?: 'badge' | 'tag'
}) {
  const t = useTranslations('models')
  const hasMultiplier =
    typeof multiplier === 'number' && multiplier > 0 && Math.abs(multiplier - 1) > 0.001
  const tooltipText = hasMultiplier
    ? t('market.relayBadgeTooltipMultiplier', { multiplier: multiplier!.toFixed(2) })
    : t('market.relayBadgeTooltip')

  if (variant === 'tag') {
    return (
      <Tooltip content={tooltipText}>
        <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-400">
          <Cable className="h-2.5 w-2.5" />
          {t('market.relayAvailable')}
        </span>
      </Tooltip>
    )
  }
  return (
    <Tooltip content={tooltipText}>
      <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-400">
        <Cable className="h-2.5 w-2.5" />
        {t('market.relayAvailable')}
      </span>
    </Tooltip>
  )
}

/** 分/千 token → 元/百万 token(换算 = 分/千 × 1000 ÷ 100 = ×10);展示时按实时汇率折算 */
function toYuanPerMillion(centsPer1k: number): number {
  const yuan = (Number(centsPer1k) || 0) * 10
  return Number.isFinite(yuan) ? yuan : 0
}

/**
 * 网关价格对比块(2026-09-16 立)。
 *
 * 对齐同类网关的价格透明度:把"官方参考价 vs 网关实付价"并排展示,
 * 并给出定价倍率(含分时高峰)、缓存读/写价与订阅专享标记。
 * 价格统一换算为「¥/百万 token」,与卡片上方既有价格行口径一致。
 * 仅在模型已上架网关(relayPublic)时渲染。
 */
function formatOfficialRate(value: number): string {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(n >= 0.1 ? 2 : 3)}x`
}

function RelayPriceCompare({ model }: { model: Model }) {
  const t = useTranslations('models')
  // 媒体/动态成本模型没有 token 单价,不能走“标准价/实付价”这一套 token 展示。
  if (isMeteredRelay(model)) return <RelayMeteredPanel model={model} />
  const officialIn = model.relayOfficialInputPricePer1k ?? 0
  const paidIn = model.relayEffectiveInputPricePer1k ?? model.relayInputPricePer1k ?? 0
  const paidOut = model.relayEffectiveOutputPricePer1k ?? model.relayOutputPricePer1k ?? 0
  const cacheRead = model.relayCacheReadPricePer1k ?? 0
  const cacheWrite = model.relayCacheWritePricePer1k ?? 0
  const peak = model.relayPeakMultiplier ?? 1
  const plans = model.relaySubscriptionPlans ?? []
  const isPeak = peak > 1.001
  const isOffPeak = peak < 0.999
  const cheaper = officialIn > 0 && paidIn > 0 && paidIn < officialIn
  const officialMultiplierIn = model.relayOfficialInputMultiplier ?? null
  const officialMultiplierOut = model.relayOfficialOutputMultiplier ?? null
  const hasOfficialRate = officialMultiplierIn !== null && officialMultiplierOut !== null
  const sameOfficialRate =
    hasOfficialRate && Math.abs((officialMultiplierIn ?? 0) - (officialMultiplierOut ?? 0)) < 0.005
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
  const hasSpecializedRate = !hasOfficialRate && specializedMultiplier !== null

  return (
    <div className="space-y-1 rounded-md bg-info-tint px-2 py-1.5 text-label">
      {officialIn > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">
            {model.relayOfficialPriceVerified
              ? t('relay.officialPrice')
              : t('relay.referencePrice')}
          </span>
          <span className="tabular-nums text-muted-foreground" suppressHydrationWarning>
            {formatCny(toYuanPerMillion(officialIn))}
            <span className="ml-0.5">{t('perMillion')}</span>
          </span>
        </div>
      )}
      {specializedPriceText && (
        <Tooltip content={t('relay.officialSpecializedRangeHint')}>
          <div className="flex items-start justify-between gap-2 text-size-caption">
            <span className="shrink-0 text-muted-foreground">
              {t('relay.officialSpecializedPrice')}
            </span>
            <span
              className="text-right tabular-nums text-muted-foreground"
              suppressHydrationWarning
            >
              {specializedPriceText}
            </span>
          </div>
        </Tooltip>
      )}
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{t('relay.paidPrice')}</span>
        <span
          className={cn(
            'inline-flex items-center gap-1 font-medium tabular-nums',
            cheaper ? 'text-emerald-600' : 'text-foreground',
          )}
          suppressHydrationWarning
        >
          {formatCny(toYuanPerMillion(paidIn))}
          <span className="font-normal text-muted-foreground">{t('perMillion')}</span>
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{t('market.outputPrice')}</span>
        <span className="tabular-nums" suppressHydrationWarning>
          {formatCny(toYuanPerMillion(paidOut))}
          <span className="ml-0.5 text-muted-foreground">{t('perMillion')}</span>
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {hasOfficialRate
            ? t('relay.officialMultiplier')
            : hasSpecializedRate
              ? t('relay.officialSpecializedMultiplier')
              : t('relay.multiplier')}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          {hasOfficialRate ? (
            <span suppressHydrationWarning>
              {sameOfficialRate
                ? formatOfficialRate(officialMultiplierIn ?? 0)
                : `${t('market.inputPrice')} ${formatOfficialRate(officialMultiplierIn ?? 0)} / ${t('market.outputPrice')} ${formatOfficialRate(officialMultiplierOut ?? 0)}`}
            </span>
          ) : hasSpecializedRate ? (
            <span suppressHydrationWarning>{specializedMultiplier}</span>
          ) : (
            <span>×{(model.relayPriceMultiplier ?? 1).toFixed(2)}</span>
          )}
          {isPeak && (
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-size-badge font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-400">
              {t('relay.peak')} ×{peak.toFixed(2)}
            </span>
          )}
          {isOffPeak && (
            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              {t('relay.offPeak')} ×{peak.toFixed(2)}
            </span>
          )}
        </span>
      </div>
      {!model.relayOfficialPriceVerified &&
        model.relayOfficialPriceStatus &&
        model.relayOfficialPriceStatus !== 'verified' && (
          <div className="flex items-start justify-between gap-2 text-size-caption">
            <span className="shrink-0 text-muted-foreground">{t('relay.officialPriceStatus')}</span>
            <Tooltip content={t(OFFICIAL_PRICE_STATUS_I18N[model.relayOfficialPriceStatus].desc)}>
              <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-right font-medium text-muted-foreground">
                {t(OFFICIAL_PRICE_STATUS_I18N[model.relayOfficialPriceStatus].label)}
              </span>
            </Tooltip>
          </div>
        )}
      {officialIn > 0 || specializedPriceText ? (
        <Tooltip content={t('relay.officialPriceDisclaimer')}>
          <div className="text-size-caption leading-relaxed text-muted-foreground">
            {t('relay.officialPriceDisclaimer')}
          </div>
        </Tooltip>
      ) : null}
      {(cacheRead > 0 || cacheWrite > 0) && (
        <div className="flex items-center justify-between text-size-caption text-muted-foreground">
          <span>
            {t('relay.cacheRead')} / {t('relay.cacheWrite')}
          </span>
          <span className="tabular-nums" suppressHydrationWarning>
            {formatCny(toYuanPerMillion(cacheRead))} / {formatCny(toYuanPerMillion(cacheWrite))}
          </span>
        </div>
      )}
      {plans.length > 0 && (
        <div className="flex items-center justify-between text-size-caption">
          <span className="text-muted-foreground">{t('relay.subscriptionOnly')}</span>
          <span className="truncate pl-2 text-sky-700 dark:text-sky-400">{plans.join(' · ')}</span>
        </div>
      )}
    </div>
  )
}

/** 压缩连续星期为区间显示(如 [1,2,3,4,5] → "周一-周五");按语言取星期名,空 = 每天文本 */
function peakDaysLabel(days: number[], weekdayNames: string[], allDaysText: string): string {
  if (!days.length) return allDaysText
  const sorted = [...days].sort((a, b) => a - b)
  const parts: string[] = []
  let start = sorted[0]!
  let prev = start
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i]
    if (cur !== prev + 1) {
      parts.push(
        start === prev
          ? (weekdayNames[start] ?? String(start))
          : `${weekdayNames[start] ?? start}-${weekdayNames[prev] ?? prev}`,
      )
      start = cur!
    }
    prev = cur!
  }
  return parts.join('/')
}

/**
 * 分时(高峰/低谷)定价规则条(2026-09-16 立)。
 * 紧凑展示启用中的规则:规则名 / 适用范围 / 星期 / 时段 / 倍率。
 * 数据源 /api/relay/models/public 的 peakWindows;接口失败降级空数组,整条隐藏。
 */
export function RelayPeakWindowsBar({ windows }: { windows: RelayPeakWindow[] }) {
  const t = useTranslations('models')
  const weekdayNames = t('relay.timeRuleWeekdayNames').split(',')
  const minuteLabel = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return (
    <div className="rounded-md bg-info-tint px-3 py-2">
      <p className="flex items-center gap-1.5 text-label font-medium text-sky-700 dark:text-sky-400 [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Clock className="h-3 w-3" aria-hidden />
        <span>{t('relay.timeRules')}</span>
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-size-caption text-muted-foreground">
        {windows.map((w) => (
          <span key={w.ruleName} className="inline-flex flex-wrap items-center gap-1">
            <span className="font-medium text-foreground">{w.ruleName}</span>
            <span>{w.modelId ?? t('relay.timeRuleAllModels')}</span>
            <span>{peakDaysLabel(w.daysOfWeek, weekdayNames, t('relay.timeRuleAllDays'))}</span>
            <span className="tabular-nums">
              {minuteLabel(w.startMinute)}–{minuteLabel(w.endMinute === 1440 ? 1439 : w.endMinute)}
            </span>
            <span className="font-medium tabular-nums text-foreground">
              ×{w.multiplier.toFixed(2)}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

// 上下文长度格式化已收口到 helpers/models-format.ts（2026-12-15）：
// 一张卡片 + 详情弹窗共用同一实现，缺失值统一显示「—」而不是 undefined。
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
