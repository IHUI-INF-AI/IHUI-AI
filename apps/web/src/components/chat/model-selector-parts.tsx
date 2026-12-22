// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown, Lock, TriangleAlert } from 'lucide-react'
import { Button, Badge } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { inferPointsMultiplierFromRules } from '@ihui/shared'
import { Tooltip } from '@/components/feedback'
import { type ProviderHealth } from '@/lib/models-api'
import type { BrandIconProps } from '@/components/ai/brand-icon'
import { publicModelLabel } from '@ihui/shared/model-vendor'
import { inferVendor } from '@/components/ai/vendor-infer'
import { VENDOR_LABEL, vendorGroupKey } from '@/components/chat/fallback-models'
import { getExactModelContextCapacity, normalizeContextLength } from '@/lib/model-context-capacity'
import {
  formatContextTokens,
  modelIconVendorOf,
  sortByCategoryOrder,
  type ModelOption,
  type ModelCapabilityKey,
} from '@/components/chat/model-tier-utils'
import {
  formatMediaUnitPrice,
  formatMediaUnitPriceLabel,
} from '@/components/chat/model-price-display'

export function isBlockingReason(reason: string): boolean {
  return reason === 'quota' || reason === 'auth' || reason === 'model_missing'
}

/**
 * 明确不可用的原因分档(2026-11-18 立,治"点了必失败的模型还挂在选择器里")。
 *
 * 起因:CF 免费额度用尽(429 / "used up your daily free allocation")属账户级,
 * 旧口径既不隐藏也不标注 ⇒ 菜单照旧可点,点了必失败。现在后端把运行时失败分档
 * 写进 `health_reason`,这里据此把行标死并禁止选中。
 *
 * 刻意不含 `rate_limit`:限流是暂时的,禁用整行会让用户被一次抖动锁死。
 */
export function unusableReasonOf(opt: ModelOption): 'quota' | 'auth' | 'offline' | null {
  const reason = (opt.healthReason || '').trim()
  if (reason === 'quota') return 'quota'
  if (reason === 'auth') return 'auth'
  if (reason === 'model_missing') return 'offline'
  return null
}

/**
 * 厂商图标的懒加载边界(与 ai-side-panel.helpers.tsx 同口径):
 * 只用 next/dynamic({ ssr: false }) —— 服务端直接给同尺寸占位,不抛挂起 Promise。
 * 2026-12-20 首屏 0ms 显示根治:此前用 React.lazy,面板展开态 SSR 渲染 ModelSelector 时
 * 挂起会把整个 AISidePanel 所在 Suspense 边界推成 hidden 补流段,首屏只能先看到骨架,
 * 必须等客户端 JS 执行 $RC/$RV 才出现真实面板。
 */
const BrandIconLoading = () => (
  <span aria-hidden className="inline-block size-4 shrink-0 rounded bg-muted" />
)

export const BrandIconLazy = dynamic(
  () => import('@/components/ai/brand-icon').then((m) => m.BrandIcon),
  {
    ssr: false,
    loading: BrandIconLoading,
  },
)

export function BrandIconDeferred({ size = 16, className, ...rest }: BrandIconProps) {
  return (
    <React.Suspense
      fallback={
        <span
          aria-hidden
          className={cn('inline-block shrink-0 rounded bg-muted', className)}
          style={{ width: size, height: size }}
        />
      }
    >
      <BrandIconLazy size={size} className={className} {...rest} />
    </React.Suspense>
  )
}

/** 自动模式(value='auto'):后端根据任务类型自动选择最优模型
 * 2026-07-30 用户反馈"智能路由"措辞太复杂,简化为"自动"
 * 2026-07-31 i18n 修复:label/description 走 t('modelAuto')/t('modelAutoDescription'),
 *   此处 label 仅作类型必填占位,渲染处统一用 t() 覆盖 */

export type KnownModelBadgeMeta = Partial<Pick<ModelOption, 'isOfficial' | 'subsidy' | 'locked'>>

export const KNOWN_MODEL_META: Record<string, KnownModelBadgeMeta> = {
  // === Step 系(plan 套餐主力)===
  'stepfun/step-2.1-flash': { isOfficial: true },
  'stepfun/step-3.7-flash': { isOfficial: true },
  'stepfun/step-3.5-flash': { isOfficial: true },
  'stepfun/step-3.5-flash-2603': { isOfficial: true },
  'stepfun/step-image-edit-2': { isOfficial: true },
  'stepfun/stepaudio-2.5-tts': { isOfficial: true },
  'stepfun/stepaudio-2.5-chat': { isOfficial: true },
  'stepfun/stepaudio-2.5-asr': { isOfficial: true },
  'stepfun/stepaudio-2.5-realtime': { isOfficial: true },
  // === DeepSeek 系 ===
  'deepseek/deepseek-v4-flash': { isOfficial: true },
  // === Kimi / Moonshot 系 ===
  'moonshot/kimi-k3': { locked: true },
  // === GLM / 智谱系 ===
  'zhipu/glm-5.2': { subsidy: true },
  'zhipu/glm-4.7-flash': { isOfficial: true },
  // === OpenAI / Anthropic / Google ===
  'openai/gpt-4o-mini': { isOfficial: true },
  'openai/gpt-5': { locked: true },
  'openai/o1-preview': { locked: true },
  'anthropic/claude-3-opus': { locked: true },
  'gemini/gemini-2.5-flash': { isOfficial: true },
  'gemini/gemini-2.0-flash': { isOfficial: true },
  // === 免费 zero_cost(仅徽章,倍率由后端 0x 下发)===
  '@cf/zai-org/glm-4.7-flash': { isOfficial: true },
}

/**
 * 规范化模型 id:小写 + 去首尾空白 + 去号池后缀 ` [provider]`,
 * 并只剥离两类明确列举的版本后缀:日期 `-YYYYMMDD` 与 `-latest`。
 * 刻意不做任意子串包含,避免 `openai/gpt-5.4` 误命中 `openai/gpt-5` 的锁定标记。
 */
export function normalizeKnownModelId(raw: string): string {
  let id = (raw || '').trim().toLowerCase()
  // 号池后缀形如 `model-id [provider 备注]`
  id = id.replace(/\s+\[[^\]]*\]$/, '')
  // 只剥离末尾明确列举的版本后缀:日期戳 `-YYYYMMDD` 与 `-latest`
  id = id.replace(/-(latest|\d{8})$/, '')
  return id
}

/** 已知模型表 → 规范化键索引(查表一次性构建,避免每次遍历子串匹配)。 */
export const KNOWN_META_BY_NORMALIZED: ReadonlyMap<string, KnownModelBadgeMeta> = new Map(
  Object.entries(KNOWN_MODEL_META).map(([key, meta]) => [normalizeKnownModelId(key), meta]),
)

/**
 * 已知模型查询(规范化精确匹配);只返回徽章标记,不返回价格。
 * 匹配口径:规范化后逐字相等;不再回退到任意方向的子串包含。
 */
export function lookupKnownMeta(modelId: string): KnownModelBadgeMeta {
  const key = normalizeKnownModelId(modelId)
  if (!key) return {}
  return KNOWN_META_BY_NORMALIZED.get(key) ?? {}
}

/**
 * 号池模型 → 展示倍率(2026-11-23 根治「展示倍率与真实扣分两套」)。
 *
 * 唯一来源是后端下发的 `pointsMultiplier`(DB `points_multiplier`,后台可编辑);
 * 已知模型表只提供徽章/锁定标记,不再覆盖价格。字段缺失时才按 model id 兜底推断,
 * 兜底规则与 api / ai-service 同读共享规则源 `inferPointsMultiplierFromRules`。
 * 任何路径都不再回落 0,只有真正 zero_cost 的模型(ollama/llama/pollinations/...)才免费。
 */
export function resolvePoolPointsMeta(m: {
  id: string
  provider: string
  pointsMultiplier?: number
}): Pick<ModelOption, 'pointsMultiplier' | 'locked'> {
  const qualifiedId = m.id.includes('/') ? m.id : `${m.provider}/${m.id}`
  const known = lookupKnownMeta(qualifiedId)
  const tier =
    typeof m.pointsMultiplier === 'number'
      ? m.pointsMultiplier
      : inferPointsMultiplierFromRules(qualifiedId)
  return {
    pointsMultiplier: tier,
    locked: tier > 30 || known.locked === true,
  }
}

/** Provider 健康状态 → 圆点徽章(装饰点豁免 rounded-full)。
 *  2026-11-22 根治:计数一律取"本组真实模型数",不再用上游 /models 的条数 ——
 *  WorkBuddy 之类反代的上游 /models 返 0,组头会被读成"0 个模型可用",与实际 39 行自相矛盾。 */
export function ProviderHealthDot({ health, count }: { health: ProviderHealth; count: number }) {
  const t = useTranslations('chat')
  const tip = t('providerHealthTip', { latency: health.latency_ms, count })
  return (
    <Tooltip content={tip} side="top">
      <span
        aria-label={tip}
        className={cn(
          'inline-block h-1.5 w-1.5 shrink-0 cursor-default rounded-full',
          health.status === 'ok' && 'bg-green-500',
          health.status === 'invalid_key' && 'bg-red-500',
          health.status === 'unreachable' && 'bg-muted-foreground/40',
        )}
      />
    </Tooltip>
  )
}

/** 积分倍数显示格式化(2026-12-21:后端已按展示刻度下发，前端继续直显不再换算)
 *  - value === 0 → i18n "modelFree"
 *  - 整数 → "1x" / "3x" / "30x"
 *  - 小数 → "1.50x" / "0.50x"(最多两位)
 *  - 极小非零值(<0.01)→ 保留最多四位小数，避免被四舍五入成 "0.00x" 看着像免费 */
export function formatMultiplier(value: number): string {
  if (value === 0) return 'free' // i18n key,渲染处走 t()
  if (value > 0 && value < 0.01) {
    return value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

/**
 * 单个模型行(默认区与历史模型区共用,2026-08-29 抽出)。
 * 左侧:厂商图标 + 名称 + 未验证/未配置/分类/能力徽章(均可选)
 * 右侧:会员/正式版/补贴 徽章 + 锁 + 积分倍数
 * 2026-11-11:未验证(未探测通过)的行整体降权,但 hover/focus 时恢复可读性。
 * 2026-12-14:去掉常驻但透明的选中勾占位(白占 16px + 间距),
 * 改为选中行浅底,模型图标左侧不再空一块。
 * 2026-12-15:整行放大(名称 18px、图标 24px、徽章 12px/24px、详情钮 36px)。
 * 2026-12-22:随弹层统一放大的 18/16/14 字号层级(顶部当前模型名 18px、行内主信息 16px、
 * 次级信息 14px,图标 22px、详情钮 32px);活动价与划线日常价上下两行右对齐,
 * 给模型名让出宽度。
 * 徽章几何不再在本文件手写:统一走 @ihui/ui-react 的 <Badge size="md">,
 * 固定 24px 高 + leading-none + 顶部光学补偿,中文墨迹才真正居中。
 */
/**
 * 模型行徽章唯一出口(2026-12-15 立)。
 * 几何全部交给 @ihui/ui-react 的 <Badge size="md">:
 * 固定 24px 高 + leading-none + 顶部光学补偿;这里只补颜色与不占边框。
 * 禁止在调用点再写 py-0.5 / leading-tight / px-* 这套手搓几何。
 */
export function ModelRowBadge({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Badge>, 'size' | 'variant'>) {
  return (
    <Badge
      size="md"
      variant="outline"
      className={cn('shrink-0 border-transparent', className)}
      {...props}
    />
  )
}

export function ModelOptionRow({
  opt,
  active,
  warning,
  platformIconFallback = false,
  onSelect,
}: {
  opt: ModelOption
  active: boolean
  warning: boolean
  /** 仅管理员平台视图:模型品牌认不出时,允许回落到平台图标;普通用户回落统一纯图标。 */
  platformIconFallback?: boolean
  onSelect: () => void
}) {
  const t = useTranslations('chat')
  const unusable = unusableReasonOf(opt)
  const iconVendor = modelIconVendorOf(opt, platformIconFallback)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const unusableLabel =
    unusable === 'quota'
      ? t('modelQuotaExhausted')
      : unusable === 'auth'
        ? t('modelAuthFailed')
        : unusable === 'offline'
          ? t('modelOffline')
          : ''
  return (
    <DropdownMenu.Item
      onSelect={unusable ? undefined : onSelect}
      disabled={unusable !== null}
      className={cn(
        'flex cursor-pointer select-none flex-col items-stretch gap-0 rounded-lg px-2.5 py-1.5 text-title outline-none',
        'focus:bg-accent focus:text-accent-foreground',
        active && 'bg-accent/50',
        // 已判死的行:降权 + 不再随 hover 提亮(它本来就不该被点)
        unusable && 'cursor-not-allowed opacity-40 hover:opacity-40',
      )}
    >
      <div className="flex w-full min-w-0 items-center gap-2.5">
        <BrandIconDeferred
          vendor={iconVendor}
          iconUrl={opt.iconUrl}
          size={22}
          className="shrink-0 text-muted-foreground"
        />
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className="min-w-0 flex-1 truncate text-title font-medium"
            title={publicModelLabel(opt.label)}
          >
            {publicModelLabel(opt.label)}
          </span>
          {active && (
            <ModelRowBadge className="bg-primary/10 text-primary">
              {t('modelSelected')}
            </ModelRowBadge>
          )}
          {/* 不可用原因徽章(2026-11-18 立):额度已尽/密钥失效/已下线 —— 开口说清
              为什么点不了,而不是点完才吃 429。2026-11-18 晚些取消"未验证"这一档:
              无证据的行由服务端直接不返回,页面不再摆"没探测过"的模型。 */}
          {unusable && (
            <ModelRowBadge
              data-model-unusable={unusable}
              className="bg-destructive/10 text-destructive"
            >
              {unusableLabel}
            </ModelRowBadge>
          )}
          {/* 智汇AI 官方模型徽章 */}
          {opt.vendor === 'ihui_relay' && (
            <ModelRowBadge className="bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              {t('modelOfficialBadge')}
            </ModelRowBadge>
          )}
          {/* 智汇 Auto-Model 专属卖点徽章:服务端随机低档池,标称倍率全场最低,省钱入口(2026-08-31 立) */}
          {opt.id?.toLowerCase() === 'ihui/auto-model' && (
            <ModelRowBadge className="bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              {t('modelSmartSaveBadge')}
            </ModelRowBadge>
          )}
          {/* 未配置时的琥珀 ⚠ 徽章(2026-08-06 调整位置:从右移到名称旁,腾出右侧给倍数) */}
          {warning && (
            <TriangleAlert
              className="h-4 w-4 shrink-0 text-amber-500"
              aria-label={t('modelNotConfigured')}
            />
          )}
        </div>
        {/* 右侧:正式版/补贴 徽章 + 锁 + 倍数(2026-08-06 立,2026-11-23 摘除会员折扣徽章) */}
        <ModelTierTags opt={opt} />
        {/* 2026-12-14 立:名称独占一行,流式/工具/上下文等细节收进详情按钮,
            避免每行都挂一条灰色说明;点按钮才展开全部能力与价格。 */}
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className={cn(
            'shrink-0 text-muted-foreground hover:bg-transparent hover:text-foreground',
            detailsOpen && 'text-foreground',
          )}
          aria-label={detailsOpen ? t('modelDetailHide') : t('modelDetailShow')}
          aria-expanded={detailsOpen}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDetailsOpen((open) => !open)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              setDetailsOpen((open) => !open)
            }
          }}
        >
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', detailsOpen && 'rotate-180')}
            aria-hidden
          />
        </Button>
      </div>
      {detailsOpen && <ModelDetailPanel opt={opt} showScope={platformIconFallback} />}
    </DropdownMenu.Item>
  )
}

/**
 * 模型详情里的能力徽章(2026-12-14 立)。
 *
 * 只摆模型真正具备的能力,不再用 ✓/✗/? 符号:支持的直接显示,
 * 不支持或未测到的不占位置,避免详情区一排小字加符号显得杂乱。
 */
export function ModelCapsBadges({ opt }: { opt: ModelOption }) {
  const t = useTranslations('chat')
  const verified = opt.capsVerified
  const items: Array<{ key: string; label: string }> = []
  if (verified?.stream === true) items.push({ key: 'stream', label: t('capStream') })
  if (verified?.tools === true) items.push({ key: 'tools', label: t('capTools') })
  // 上下文:上游/全库明确上报的最高值优先;接口没给时才用官方精确表兜底。
  // 32000 是历史抓取占位值,normalizeContextLength 会把它收敛成 undefined;
  // 未知就不显示,宁可少一行也不给假数字。
  const contextLength =
    normalizeContextLength(opt.contextLength) ?? getExactModelContextCapacity(opt.value)
  if (contextLength && contextLength > 0) {
    items.push({
      key: 'context',
      label: `${t('capContext')} ${formatContextTokens(contextLength)}`,
    })
  }
  if (items.length === 0) {
    return <span className="text-body text-muted-foreground">{t('modelDetailEmpty')}</span>
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <ModelRowBadge
          key={item.key}
          className="bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
        >
          {item.label}
        </ModelRowBadge>
      ))}
    </div>
  )
}

/** 模型详情面板:点名称右侧的箭头展开,把能力、上下文、价格、接入档一次看全。 */
export function ModelDetailPanel({ opt, showScope }: { opt: ModelOption; showScope: boolean }) {
  const t = useTranslations('chat')
  const routeCount = opt.routeCount ?? opt.routes?.length ?? 1
  const scopeLabel =
    showScope && opt.channel === 'pool'
      ? opt.poolScope === 'personal'
        ? t('modelPoolPersonal')
        : t('modelPoolOps')
      : null
  return (
    <div
      // pl-8 = 图标 22px + 行内间距 10px,展开后的能力徽章与模型名左对齐。
      className="mt-2 space-y-2 pl-8 pr-1"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <ModelCapsBadges opt={opt} />
      {showScope && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body text-muted-foreground/70">
          {scopeLabel ? <span>{scopeLabel}</span> : null}
          {routeCount > 1 ? <span>{t('modelRouteCount', { count: routeCount })}</span> : null}
          <span className="min-w-0 truncate">ID: {opt.value}</span>
        </div>
      )}
      {opt.healthError ? (
        <div className="break-words text-body text-destructive">{opt.healthError}</div>
      ) : null}
    </div>
  )
}

/** 历史模型区能力过滤 chips(2026-09-19 D23 立):与搜索框组合使用,多项 AND */
export const CAP_FILTER_ITEMS: Array<{ key: ModelCapabilityKey; labelKey: string }> = [
  { key: 'vision', labelKey: 'modelCapVision' },
  { key: 'reasoning', labelKey: 'modelCapReasoning' },
  { key: 'tools', labelKey: 'modelCapTools' },
  { key: 'fim', labelKey: 'modelCapFim' },
]

/** 厂商分组:label = 归并后的展示键,vendor = 组内首个原始 code(图标/健康点按它取) */
export interface VendorGroup {
  label: string
  vendor: string
  items: ModelOption[]
}

/** 按厂商分组模型
 *  2026-11-18 立:分组键改用 vendorGroupKey —— 同一品牌的不同接入 code
 *  (账号池的 workbuddy 与平台目录的 workbuddy_relay)必须合成一组,否则用户会看到
 *  两个同名分组,其中一个还带着内部 `_relay` 串。
 *  2026-11-21 立(用户定档「保持平台一级、组内按用途排序」):组内条目按用途顺序排
 *  (对话 → 视觉 → 语音 → 图像…),同类再按代次/名称 —— 排序口径直接复用
 *  `groupByCategory`,不再另写一份。 */
export function groupByVendor(options: ModelOption[]): VendorGroup[] {
  const map = new Map<string, VendorGroup>()
  for (const opt of options) {
    const vendor = opt.vendor ?? inferVendor(opt.value) ?? 'other'
    const label = vendorGroupKey(vendor)
    const group = map.get(label)
    if (group) group.items.push(opt)
    else map.set(label, { label, vendor, items: [opt] })
  }
  const order = Object.keys(VENDOR_LABEL)
  return Array.from(map.values())
    .map((group) => ({ ...group, items: sortByCategoryOrder(group.items) }))
    .sort((a, b) => {
      const ia = order.indexOf(a.vendor)
      const ib = order.indexOf(b.vendor)
      if (ia === -1 && ib === -1) return a.label.localeCompare(b.label)
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
}

/** 模型行右侧:倍数 + 徽章 + 锁(2026-08-06 立,workbuddy 风格)
 *  顺序:[official tag] [subsidy tag] [lock?] [multiplier] */
export function ModelTierTags({ opt }: { opt: ModelOption }) {
  const t = useTranslations('chat')
  const value = opt.pointsMultiplier
  const mediaUnitPrice = formatMediaUnitPrice(opt.perUnitPrice, opt.billingMode, opt.videoUnit)
  const mediaUnitPriceLabel = formatMediaUnitPriceLabel(
    opt.perUnitPrice,
    opt.billingMode,
    opt.videoUnit,
  )
  const promo = opt.promotion
  const mediaBasePrice = formatMediaUnitPrice(opt.basePerUnitPrice, opt.billingMode, opt.videoUnit)
  const hasMediaPromo =
    Boolean(promo) &&
    Boolean(mediaBasePrice) &&
    opt.basePerUnitPrice !== undefined &&
    opt.perUnitPrice !== undefined &&
    opt.basePerUnitPrice !== opt.perUnitPrice
  const hasMultiplierPromo =
    Boolean(promo) &&
    typeof opt.basePointsMultiplier === 'number' &&
    typeof value === 'number' &&
    opt.basePointsMultiplier !== value
  const promoTitle = promo ? `${promo.name}（${promo.discountLabel}）` : undefined
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {/* 正式版(灰色徽章) */}
      {opt.isOfficial && !opt.subsidy && (
        <ModelRowBadge
          className="bg-muted text-muted-foreground"
          aria-label={t('modelTagOfficial')}
        >
          {t('modelTagOfficial')}
        </ModelRowBadge>
      )}
      {/* 专属补贴(橙红徽章) */}
      {opt.subsidy && (
        <ModelRowBadge
          className="bg-orange-500/15 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400"
          aria-label={t('modelTagSubsidy')}
        >
          {t('modelTagSubsidy')}
        </ModelRowBadge>
      )}
      {/* 锁定(锁图标) */}
      {opt.locked && (
        <Lock
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-label={t('modelLockedHint')}
        />
      )}
      {/* 价格(右对齐灰色文本):按单位计费的媒体模型显示紧凑单位价 43.2/张、/秒、/次,
          完整“智汇值”口径放在悬停提示里;其余模型显示倍率 */}
      {mediaUnitPrice ? (
        <span
          className="flex shrink-0 flex-col items-end gap-0.5"
          title={promoTitle ?? mediaUnitPriceLabel ?? undefined}
          aria-label={mediaUnitPriceLabel ?? undefined}
        >
          <span
            className={cn(
              'text-title tabular-nums',
              hasMediaPromo ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            {mediaUnitPrice}
          </span>
          {hasMediaPromo && mediaBasePrice ? (
            <span className="text-strong font-normal tabular-nums text-muted-foreground line-through">
              {mediaBasePrice}
            </span>
          ) : null}
        </span>
      ) : value !== undefined ? (
        <span className="flex shrink-0 flex-col items-end gap-0.5" title={promoTitle ?? undefined}>
          <span
            className={cn(
              'text-title tabular-nums',
              value === 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : hasMultiplierPromo
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground',
            )}
          >
            {value === 0 ? t('modelFree') : `${formatMultiplier(value)}x`}
          </span>
          {hasMultiplierPromo && opt.basePointsMultiplier !== undefined ? (
            <span className="text-strong font-normal tabular-nums text-muted-foreground line-through">
              {formatMultiplier(opt.basePointsMultiplier)}x
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  )
}
