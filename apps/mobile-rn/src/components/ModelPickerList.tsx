// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ModelPickerList 模型选择器列表(mobile-rn 端,2026-08-29 立,2026-12-23 与 Web 收口)
 *
 * 分组/过滤/排序唯一真相源是 `@ihui/shared/chat/model-picker`:
 * - 与 Web 一样按用途做一级分类(对话推理 / 视觉理解 / 图像生成 / 视频生成 …),
 *   不再把 chat+vision 合成「对话模型」这一组;
 * - 分组头带真实条数、可点击收起/展开(与 Web `data-vendor-collapsed` 同交互);
 * - 默认只展示可选模型(legacy / 中间件 / 无生成通道媒体档不出现);
 * - 顶部提供与 Web 同口径的「自定义配置模型」入口与「自动」选项(可选)。
 */
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { MODEL_CATEGORY_META } from '@ihui/shared'
import {
  groupByCategory,
  groupModelPickerOptionsByPlatform,
  platformPickerCollapseKey,
  splitByTier,
} from '@ihui/shared/chat/model-picker'
import type { ModelPickerPromotion } from '@ihui/shared/chat/model-picker'
import type { ModelTier, ModelUsageCategory } from '@ihui/types'
import { currentRnTheme, tokens } from '../theme/active-tokens'
import { Check, Settings, Sparkles } from 'lucide-react-native'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { OptionChip, Tappable } from '@ihui/ui-native'
import { EmptyState } from '@ihui/rn-app'
import ModelList, { type ModelListItem, type ModelListGroup } from './ModelList'
import { useI18n } from '../i18n'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  getRnHue,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'

// 调用方需要用它自己组装条目(category / modelTier 是 ModelListItem 的字段),此处转出
export type { ModelListItem }

export interface ModelPickerListProps {
  /** 当前归属档下的模型条目(缺失 category/modelTier 时按 latest+chat 兜底) */
  items: ModelListItem[]
  selectedIds: string[]
  onSelectChange?: (ids: string[]) => void
  /** 选中某个模型时回传完整条目(用于同步 channel/poolScope 等字段) */
  onSelectItem?: (item: ModelListItem) => void
  /**
   * 底色档:整屏页内嵌(page,铺 surface.bg)还是弹层/卡片内嵌(card,铺 surface.card)。
   */
  surfaceTone?: 'page' | 'card'
  /** 顶部展示「自动」选项 */
  onSelectAuto?: () => void
  autoSelected?: boolean
  autoDisabled?: boolean
  /** 顶部展示「自定义配置模型」入口 */
  onManageModels?: () => void
  /** 列表上方附加内容(如来源档切换、上下文滑杆) */
  topContent?: ReactNode
  /** 管理员视图：分类内部再按接入平台分组（对齐 Web 管理员平台小标题） */
  showPlatformGroups?: boolean
  style?: StyleProp<ViewStyle>
  onContentSizeChange?: (width: number, height: number) => void
}

type SortableItem = ModelListItem & {
  value: string
  label: string
  tier: ModelTier | undefined
}

/** 模型来源档切换（文案与提示行和 Web ModelSelector 完全同源：个人 / 平台运维） */
export function ModelScopeSwitch({
  value,
  onChange,
  personalAvailable,
}: {
  value: 'personal' | 'ops'
  onChange: (scope: 'personal' | 'ops') => void
  personalAvailable: boolean
}): React.ReactElement {
  const { t } = useI18n()
  return (
    <View style={styles.scopeWrap}>
      <View
        style={styles.scopeSwitch}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('chat.modelScopeLabel')}
      >
        {(
          [
            ['personal', t('chat.modelScopePersonal'), !personalAvailable],
            ['ops', t('chat.modelScopePlatformOps'), false],
          ] as const
        ).map(([scope, label, disabled]) => {
          const active = scope === value
          return (
            <OptionChip
              key={scope}
              role="radio"
              selected={active}
              disabled={disabled}
              onPress={() => {
                if (!disabled && !active) onChange(scope)
              }}
              accessibilityLabel={label}
              label={label}
              variant="soft"
              bordered={false}
              palette={{
                activeBg: tokens.surface.card,
                activeText: tokens.text.primary,
                activeWeight: FONT_WEIGHTS.semibold,
                inactiveBg: 'transparent',
                inactiveText: tokens.text.secondary,
                inactiveWeight: FONT_WEIGHTS.medium,
              }}
              style={styles.scopeOptionChip}
            />
          )
        })}
      </View>
      <Text style={styles.scopeHint}>
        {value === 'personal' ? t('chat.modelScopePersonalHint') : t('chat.modelScopeOpsHint')}
      </Text>
    </View>
  )
}

export default function ModelPickerList({
  items,
  selectedIds,
  onSelectChange,
  onSelectItem,
  surfaceTone = 'page',
  onSelectAuto,
  autoSelected = false,
  autoDisabled = false,
  onManageModels,
  topContent,
  showPlatformGroups = false,
  style,
  onContentSizeChange,
}: ModelPickerListProps): React.ReactElement {
  const { t, locale } = useI18n()
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())

  /** 与 Web 同口径:当前列表里生效的限时活动按 id 去重,单活动显示名称/折扣/结束时间 */
  const activePromotions = useMemo<ModelPickerPromotion[]>(() => {
    const map = new Map<string, ModelPickerPromotion>()
    for (const item of items) {
      if (item.promotion) map.set(item.promotion.id, item.promotion)
    }
    return Array.from(map.values())
  }, [items])
  const singlePromotion = activePromotions.length === 1 ? activePromotions[0] : null
  const singlePromotionEndsAt = useMemo(() => {
    if (!singlePromotion) return null
    const end = new Date(singlePromotion.endsAt)
    if (Number.isNaN(end.getTime())) return null
    try {
      return new Intl.DateTimeFormat(locale, {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(end)
    } catch {
      return null
    }
  }, [locale, singlePromotion])
  const promoBanner =
    activePromotions.length > 0 ? (
      <View style={styles.promoBanner} testID="model-promo-banner">
        <Text style={styles.promoBannerText} numberOfLines={1}>
          {singlePromotion
            ? `${singlePromotion.name} · ${singlePromotion.discountLabel}`
            : t('chat.modelPromoCount', { count: activePromotions.length })}
        </Text>
        {singlePromotionEndsAt ? (
          <Text style={styles.promoBannerEnd} numberOfLines={1}>
            {`${singlePromotionEndsAt} ${t('chat.modelPromoEndsAt')}`}
          </Text>
        ) : null}
      </View>
    ) : null

  const toggleCollapseKey = useCallback((key: string): void => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const toggleCategory = (category: ModelUsageCategory): void => {
    toggleCollapseKey(category)
  }

  const groups = useMemo<ModelListGroup[]>(() => {
    const sortable: SortableItem[] = items.map((item) => ({
      ...item,
      value: item.id,
      label: item.name,
      tier: item.modelTier,
    }))
    const { primary } = splitByTier(sortable)
    return groupByCategory(primary).map(([category, models]) => {
      const isCollapsed = collapsed.has(category)
      const title = t(`chat.${MODEL_CATEGORY_META[category].labelKey}`)
      // 管理员在用途分类内部再按平台分组，与 Web `renderAdminPlatformGroup` 同结构；
      // 平台小标题同样可点击收起/展开(键带 platform: 前缀,与一级分类折叠态隔离)。
      let listModels: SortableItem[] = models
      if (showPlatformGroups) {
        const platformGroups = groupModelPickerOptionsByPlatform(models)
        if (platformGroups.length > 0) {
          listModels = platformGroups.flatMap((group) => {
            const collapseKey = platformPickerCollapseKey(group.label)
            const platformCollapsed = collapsed.has(collapseKey)
            const platformHeader = {
              vendor: group.vendor,
              label: group.label,
              count: group.items.length,
              collapsed: platformCollapsed,
              onToggle: () => toggleCollapseKey(collapseKey),
            }
            if (platformCollapsed) {
              const first = group.items[0]
              return first ? [{ ...first, platformHeader, platformCollapsedOnly: true }] : []
            }
            return group.items.map((item, index) => ({
              ...item,
              platformHeader: index === 0 ? platformHeader : undefined,
            }))
          })
        }
      }
      return {
        key: category,
        title,
        collapsed: isCollapsed,
        count: models.length,
        onToggle: () => toggleCategory(category),
        models: isCollapsed ? [] : listModels,
      }
    })
  }, [items, collapsed, showPlatformGroups, t])

  /** 会话可能保存裸模型名或路由别名,而列表项 id 是聚合后的首选路由 id:按 matchIds 还原当前选中行 */
  const effectiveSelectedIds = useMemo<string[]>(() => {
    if (selectedIds.length === 0) return selectedIds
    const wanted = new Set(selectedIds)
    const matched = items
      .filter(
        (item) => wanted.has(item.id) || Boolean(item.matchIds?.some((alias) => wanted.has(alias))),
      )
      .map((item) => item.id)
    return matched.length > 0 ? matched : selectedIds
  }, [items, selectedIds])

  const handleSelectChange = (ids: string[]): void => {
    onSelectChange?.(ids)
    const id = ids[0]
    if (id && onSelectItem) {
      const found = items.find((item) => item.id === id)
      if (found) onSelectItem(found)
    }
  }

  const topRows =
    onManageModels || onSelectAuto || autoDisabled ? (
      <>
        {onManageModels ? (
          <Tappable
            style={styles.entryRow}
            onPress={onManageModels}
            accessibilityRole="button"
            accessibilityLabel={t('chat.manageModels')}
          >
            <View style={styles.entryIcon}>
              <Settings size={ICON_SIZES.md} color={tokens.text.primary} />
            </View>
            <Text style={styles.entryText} numberOfLines={1}>
              {t('chat.manageModels')}
            </Text>
          </Tappable>
        ) : null}
        {onSelectAuto ? (
          <Tappable
            style={[styles.entryRow, autoDisabled ? styles.entryRowDisabled : null]}
            disabled={autoDisabled}
            onPress={() => {
              if (!autoDisabled) onSelectAuto()
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: autoSelected, disabled: autoDisabled }}
            accessibilityLabel={t('chat.modelAuto')}
          >
            <View style={styles.entryIcon}>
              <Sparkles
                size={ICON_SIZES.md}
                color={autoDisabled ? tokens.text.secondary : tokens.text.primary}
              />
            </View>
            <Text style={styles.entryText} numberOfLines={1}>
              {t('chat.modelAuto')}
            </Text>
            {autoSelected ? <Check size={ICON_SIZES.md} color={tokens.text.primary} /> : null}
          </Tappable>
        ) : null}
      </>
    ) : null

  return (
    <View style={[styles.root, surfaceTone === 'card' ? styles.rootCard : null, style]}>
      {promoBanner}
      {topContent}
      {topRows}
      {groups.length === 0 ? (
        <EmptyState
          bare
          testID="model-picker-empty"
          title={t('chat.modelCatalogEmpty')}
          colorScheme={currentRnTheme()}
          bareSize="body"
          bareTone="secondary"
          barePadding="xl"
        />
      ) : (
        <ModelList
          style={styles.list}
          variant="picker"
          groups={groups}
          selectionMode="single"
          selectedIds={effectiveSelectedIds}
          onSelectChange={handleSelectChange}
          onContentSizeChange={onContentSizeChange}
        />
      )}
    </View>
  )
}

// 主题切换在 mobile-rn 会重载 JS,这里按当前生效明暗档直接取实色档即可(无需逐组件重算)。
const rnHue = getRnHue(currentRnTheme())

const styles = StyleSheet.create({
  root: {
    flexGrow: 1,
    flexShrink: 1,
    backgroundColor: tokens.surface.bg,
  },
  /** 弹层/卡片内嵌档:与宿主同底,不再露出页底色那块灰 */
  rootCard: {
    backgroundColor: tokens.surface.card,
  },
  list: {
    flexGrow: 1,
    flexShrink: 1,
  },
  scopeWrap: {
    marginBottom: rnSpacing['sm-loose'],
  },
  scopeSwitch: {
    flexDirection: 'row',
    marginHorizontal: rnSpacing.sm,
    padding: rnSpacing['2xs'],
    gap: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
  },
  scopeHint: {
    marginTop: rnSpacing['xs-loose'],
    paddingHorizontal: rnSpacing['sm-loose'],
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.secondary,
  },
  scopeOptionChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 0,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.card,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
  },
  entryRowDisabled: {
    opacity: 0.4,
  },
  entryIcon: {
    width: rnSpacing['2xl'],
    height: rnSpacing['2xl'],
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryBody: {
    flex: 1,
  },
  entryText: {
    flex: 1,
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    marginHorizontal: rnSpacing.sm,
    marginBottom: rnSpacing.sm,
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.card,
    backgroundColor: rnHue.orange.tint,
  },
  promoBannerText: {
    flexShrink: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: rnHue.orange.fg,
  },
  promoBannerEnd: {
    flexShrink: 0,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: rnHue.orange.fg,
    opacity: 0.8,
    fontVariant: ['tabular-nums'],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
