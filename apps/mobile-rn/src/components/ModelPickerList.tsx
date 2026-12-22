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
import { useMemo, useState, type ReactNode } from 'react'
import { MODEL_CATEGORY_META } from '@ihui/shared'
import { groupByCategory, splitByTier } from '@ihui/shared/chat/model-picker'
import type { ModelTier, ModelUsageCategory } from '@ihui/types'
import { tokens } from '../theme/active-tokens'
import { Settings, Sparkles } from 'lucide-react-native'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Checkbox, Tappable } from '@ihui/ui-native'
import ModelList, { type ModelListItem, type ModelListGroup } from './ModelList'
import { useI18n } from '../i18n'
import { FONT_WEIGHTS, ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'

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
  style?: StyleProp<ViewStyle>
  onContentSizeChange?: (width: number, height: number) => void
}

type SortableItem = ModelListItem & {
  value: string
  label: string
  tier: ModelTier | undefined
}

/** 模型来源档切换(与 Web 同文案:我的号池 / 智汇AI) */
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
    <View style={styles.scopeSwitch}>
      {(
        [
          ['personal', t('chat.modelScopePersonal'), !personalAvailable],
          ['ops', t('chat.modelScopePlatformOps'), false],
        ] as const
      ).map(([scope, label, disabled]) => {
        const active = scope === value
        return (
          <Tappable
            key={scope}
            style={[
              styles.scopeOption,
              active ? styles.scopeOptionActive : null,
              disabled ? styles.scopeOptionDisabled : null,
            ]}
            disabled={disabled}
            onPress={() => {
              if (!disabled && !active) onChange(scope)
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled }}
            accessibilityLabel={label}
          >
            <Text style={[styles.scopeOptionText, active ? styles.scopeOptionTextActive : null]}>
              {label}
            </Text>
          </Tappable>
        )
      })}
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
  style,
  onContentSizeChange,
}: ModelPickerListProps): React.ReactElement {
  const { t } = useI18n()
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())

  const toggleCategory = (category: ModelUsageCategory): void => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(category)) next.delete(category)
      else next.add(category)
      return next
    })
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
      return {
        key: category,
        title,
        collapsed: isCollapsed,
        count: models.length,
        onToggle: () => toggleCategory(category),
        models: isCollapsed ? [] : models,
      }
    })
  }, [items, collapsed, t])

  const handleSelectChange = (ids: string[]): void => {
    onSelectChange?.(ids)
    const id = ids[0]
    if (id && onSelectItem) {
      const found = items.find((item) => item.id === id)
      if (found) onSelectItem(found)
    }
  }

  const topRows =
    onManageModels || onSelectAuto ? (
      <>
        {onManageModels ? (
          <Tappable
            style={styles.entryRow}
            onPress={onManageModels}
            accessibilityRole="button"
            accessibilityLabel={t('chat.manageModels')}
          >
            <View style={styles.entryIcon}>
              <Settings size={ICON_SIZES.lg} color={tokens.text.secondary} />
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
              <Sparkles size={ICON_SIZES.lg} color={tokens.text.secondary} />
            </View>
            <View style={styles.entryBody}>
              <Text style={styles.entryText} numberOfLines={1}>
                {t('chat.modelAuto')}
              </Text>
              <Text style={styles.entrySubtitle} numberOfLines={1}>
                {t('chat.modelAutoDescription')}
              </Text>
            </View>
            {autoSelected ? <Checkbox checked /> : null}
          </Tappable>
        ) : null}
      </>
    ) : null

  return (
    <View style={[styles.root, surfaceTone === 'card' ? styles.rootCard : null, style]}>
      {topContent}
      <ModelList
        style={styles.list}
        header={topRows}
        groups={groups}
        selectionMode="single"
        selectedIds={selectedIds}
        onSelectChange={handleSelectChange}
        onContentSizeChange={onContentSizeChange}
      />
    </View>
  )
}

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
  scopeSwitch: {
    flexDirection: 'row',
    marginHorizontal: rnSpacing.lg,
    marginBottom: rnSpacing.sm,
    padding: 2,
    gap: 2,
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
  },
  scopeOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.card,
  },
  scopeOptionActive: {
    backgroundColor: tokens.surface.card,
  },
  scopeOptionDisabled: {
    opacity: 0.4,
  },
  scopeOptionText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.secondary,
  },
  scopeOptionTextActive: {
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.md,
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.md,
  },
  entryRowDisabled: {
    opacity: 0.4,
  },
  entryIcon: {
    width: 40,
    height: 44,
    borderRadius: rnRadiusFor.card,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryBody: {
    flex: 1,
  },
  entryText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  entrySubtitle: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
