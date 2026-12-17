// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全部功能目录屏（App 原生）：把「有原生屏但没入口」的功能一次性挂到可见列表。
 *
 * 数据源 `@ihui/shared/data/function-catalog`；单测把「全仓无入口的死屏集合」与本屏列出的路由集合
 * 逐条比对，新出现的死屏或目录里写错的路由名都会让单测红。
 * 点条目由端壳 `onOpen(route)` 导航，本屏不自己依赖导航容器。
 */
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ChevronRight, Search } from 'lucide-react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { cardSurfaceRaised, Input, Tappable } from '@ihui/ui-native'
import {
  FUNCTION_CATALOG,
  FUNCTION_CATALOG_GROUPS,
  type FunctionCatalogGroupId,
  type FunctionCatalogItem,
} from '@ihui/shared/data/function-catalog'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

export interface FunctionCatalogScreenProps {
  t: TFunction
  colorScheme?: AppThemeMode
  onBack: () => void
  /** 打开某条原生屏路由 */
  onOpen: (route: string) => void
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.medium,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.field,
      backgroundColor: tk.surface.inputBg,
    },
    searchInput: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      padding: 0,
    },
    scroll: {
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    scroller: { flex: 1 },
    groupTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.tertiary,
      marginBottom: rnSpacing['2xs'],
    },
    card: {
      ...cardSurfaceRaised(tk),
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    rowLabel: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    empty: {
      paddingVertical: rnSpacing.lg,
      textAlign: 'center',
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
  })
}

export function FunctionCatalogScreen({
  t,
  colorScheme = 'light',
  onBack,
  onOpen,
}: FunctionCatalogScreenProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tk), [tk])
  const [keyword, setKeyword] = useState('')

  const groups = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    const hit = (item: FunctionCatalogItem) =>
      !q ||
      t(item.labelKey).toLowerCase().includes(q) ||
      item.keywords.toLowerCase().includes(q) ||
      item.route.toLowerCase().includes(q)
    const byGroup = new Map<FunctionCatalogGroupId, FunctionCatalogItem[]>()
    for (const item of FUNCTION_CATALOG) {
      if (!hit(item)) continue
      const list = byGroup.get(item.group) ?? []
      list.push(item)
      byGroup.set(item.group, list)
    }
    return FUNCTION_CATALOG_GROUPS.map((group) => ({
      group,
      items: byGroup.get(group.id) ?? [],
    })).filter((entry) => entry.items.length > 0)
  }, [keyword, t])

  return (
    <PageShell
      title={t('functionCatalog.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('functionCatalog.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="function-catalog-hero"
      />
      <View style={styles.searchBox}>
        <Search size={ICON_SIZES.md} color={tk.text.tertiary} />
        <Input
          plain
          value={keyword}
          onChangeText={setKeyword}
          placeholder={t('functionCatalog.searchPlaceholder')}
          placeholderTextColor={tk.text.tertiary}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <ScrollView
        style={styles.scroller}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {groups.length === 0 ? (
          <EmptyState dense title={t('functionCatalog.empty')} colorScheme={colorScheme} />
        ) : (
          groups.map(({ group, items }) => (
            <View key={group.id}>
              <Text style={styles.groupTitle}>{t(group.labelKey)}</Text>
              <View style={styles.card}>
                {items.map((item) => (
                  <Tappable
                    key={item.route}
                    onPress={() => onOpen(item.route)}
                    accessibilityLabel={t(item.labelKey)}
                    style={styles.row}
                  >
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {t(item.labelKey)}
                    </Text>
                    <ChevronRight size={ICON_SIZES.md} color={tk.text.tertiary} />
                  </Tappable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
