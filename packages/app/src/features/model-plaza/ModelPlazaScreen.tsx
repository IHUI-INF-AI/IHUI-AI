// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native'
import { getTokens, tokens as baseTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  ModelPlazaItem,
  ModelPlazaModelType,
  ModelPlazaProvider,
  ModelPlazaScreenProps,
  ModelPlazaTypeFilter,
} from '../../types'

import {
  ELEVATION_STEPS,
  rnRadius,
  rnCssLight,
  rnSpacing,
  rnType,
  rnControlHeight,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { payModeLabel, providerDisplayName } from './provider-mappings'
import { PROVIDER_BRAND_COLORS } from './provider-colors'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** 模型广场共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { ModelPlazaItem, ModelPlazaProvider, ModelPlazaScreenProps }

/** 类型筛选 tab 列表(label 通过 i18n 注入,共享层不持有翻译) */
const TYPE_TABS: { id: ModelPlazaTypeFilter; labelKey: string }[] = [
  { id: 'all', labelKey: 'modelPlaza.typeAll' },
  { id: 'text', labelKey: 'modelPlaza.typeText' },
  { id: 'image', labelKey: 'modelPlaza.typeImage' },
  { id: 'av', labelKey: 'modelPlaza.typeAv' },
]

/**
 * 厂商图标映射(首字母色块占位,对齐 Uniapp provider-tab 36×36rpx 厂商图标)。
 * lucide-react-native 未在 packages/app 引入(共享包不引入新依赖),
 * 改用「首字母 + 厂商品牌色背景圆」作为视觉占位。
 * 缺省回退: provider.id 首字母大写 + 中性灰背景。
 */
/**
 * 厂商图标首字母映射。
 * 品牌底色不在此写字面量:唯一来源是 provider-colors.ts 的 PROVIDER_BRAND_COLORS
 * (外部品牌资产、不随主题变换,该文件在此前是无人 import 的死代码)。
 * 这里只保留"厂商 id → 首字母"的展示映射,bg 在 providerIcon() 里按 id 现取单一源。
 */
const PROVIDER_LETTERS: Record<string, string> = {
  openai: 'O',
  anthropic: 'A',
  google: 'G',
  cloudflare: 'C',
  stepfun: 'S',
  nvidia: 'N',
}

function providerIcon(providerId: string): { letter: string; bg: string } {
  const brandColors = PROVIDER_BRAND_COLORS as Record<string, string>
  return {
    letter: PROVIDER_LETTERS[providerId] ?? (providerId.charAt(0).toUpperCase() || '?'),
    bg: brandColors[providerId] ?? baseTokens.gray['400'],
  }
}

/**
 * 类型徽章配色(图像粉 / 音视频绿 / 文本蓝,语义区分非主色)。
 * 色值不在这里写字面量:唯一来源是 tokens.css 的 --color-model-type-*,
 * 经 scripts/sync-rn-tokens.mjs 派生进 rn-tokens.ts 的 modelType 命名空间,再由主题袋取用
 * (小程序端同一批 token 走 var(--color-model-type-*),两端同源 —— AGENTS §4 跨端同步铁律)。
 */
function typeBadge(
  type: ModelPlazaModelType,
  tk: AppThemeTokens,
): {
  text: string
  color: string
  bg: string
  labelKey: string
} {
  if (type === 'image') {
    return {
      text: '',
      color: tk.modelType.image,
      bg: tk.modelType.imageBg,
      labelKey: 'modelPlaza.typeImage',
    }
  }
  if (type === 'av') {
    return {
      text: '',
      color: tk.modelType.av,
      bg: tk.modelType.avBg,
      labelKey: 'modelPlaza.typeAv',
    }
  }
  return {
    text: '',
    color: tk.modelType.text,
    bg: tk.modelType.textBg,
    labelKey: 'modelPlaza.typeText',
  }
}

export function ModelPlazaScreen({
  t,
  items,
  providers,
  providerId,
  typeFilter,
  loading,
  refreshing,
  error,
  onSelectProvider,
  onSelectType,
  onRefresh,
  onPressCompare,
  onPressItem,
  onBack,
  colorScheme = 'light',
}: ModelPlazaScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const currentProvider = providers.find((p) => p.id === providerId) ?? null
  const listByProvider = items.filter((m) => m.providerId === providerId)
  const filteredList =
    typeFilter === 'all' ? listByProvider : listByProvider.filter((m) => m.type === typeFilter)

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.headerTitle}>{t('modelPlaza.title')}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.compareBtn}
            onPress={onPressCompare}
            activeOpacity={0.85}
          >
            <Text style={styles.compareText}>{t('modelPlaza.compareBtn')}</Text>
          </TouchableOpacity>
        </GlassHeader>
      }
    >
      <View style={styles.providerSection}>
        <Text style={styles.sectionLabel}>{t('modelPlaza.selectProviderLabel')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.providerScroll}
          contentContainerStyle={styles.providerScrollContent}
        >
          {providers.map((p) => {
            const active = providerId === p.id
            const ic = providerIcon(p.id)
            return (
              <TouchableOpacity
                accessibilityRole="button"
                key={p.id}
                style={[styles.providerTab, active && styles.providerTabActive]}
                onPress={() => onSelectProvider(p.id)}
                activeOpacity={0.8}
              >
                <View style={[styles.providerTabIcon, { backgroundColor: ic.bg }]}>
                  <Text style={styles.providerTabIconText}>{ic.letter}</Text>
                </View>
                <Text style={[styles.providerText, active && styles.providerTextActive]}>
                  {providerDisplayName(p.id)}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      </View>

      {currentProvider ? (
        <View style={styles.providerHeader}>
          <Text style={styles.providerName}>{providerDisplayName(currentProvider.id)}</Text>
          <Text style={styles.providerMeta}>
            {t('modelPlaza.providerTotal', { count: currentProvider.total })}
          </Text>
          {currentProvider.desc ? (
            <Text style={styles.providerDesc}>{currentProvider.desc}</Text>
          ) : null}
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.typeTabs}>
        {TYPE_TABS.map((tab) => {
          const active = typeFilter === tab.id
          return (
            <TouchableOpacity
              accessibilityRole="button"
              key={tab.id}
              style={[styles.typeTab, active && styles.typeTabActive]}
              onPress={() => onSelectType(tab.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.typeTabText, active && styles.typeTabTextActive]}>
                {t(tab.labelKey)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <FlatList<ModelPlazaItem>
        data={filteredList}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.listBody}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : error ? (
            <EmptyState title={t('modelPlaza.loadFailed')} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('modelPlaza.emptyType')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => {
          const tb = typeBadge(item.type, tk)
          const hasPrice = item.inputPrice !== null || item.outputPrice !== null
          return (
            <PressableCard
              style={styles.modelCard}
              onPress={() => onPressItem(item)}
              colorScheme={colorScheme}
            >
              <View style={styles.cardTop}>
                <Text style={styles.modelName} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={[styles.typeBadge, { backgroundColor: tb.bg }]}>
                  <Text style={[styles.typeBadgeText, { color: tb.color }]}>{t(tb.labelKey)}</Text>
                </View>
              </View>
              {hasPrice ? (
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{t('modelPlaza.input')}</Text>
                  <Text style={styles.priceValue}>
                    {item.inputPrice !== null
                      ? t('modelPlaza.priceUnit', { price: item.inputPrice })
                      : '-'}
                  </Text>
                  {item.outputPrice !== null ? (
                    <>
                      <Text style={styles.priceDivider}>|</Text>
                      <Text style={styles.priceLabel}>{t('modelPlaza.output')}</Text>
                      <Text style={styles.priceValue}>
                        {t('modelPlaza.priceUnit', { price: item.outputPrice })}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.priceExtra}>{t('modelPlaza.perCall')}</Text>
                  )}
                </View>
              ) : null}
              {item.desc ? (
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {item.desc}
                </Text>
              ) : null}
              <View style={styles.cardTagRow}>
                {item.tags.map((tag) => (
                  <View key={tag} style={styles.cardTag}>
                    <Text style={styles.cardTagText}>{tag}</Text>
                  </View>
                ))}
                {item.payMode ? (
                  <Text style={styles.payMode}>{payModeLabel(item.payMode)}</Text>
                ) : null}
              </View>
            </PressableCard>
          )
        }}
      />
    </GlassScreen>
  )
}

/** 胶囊 tab 阴影(唯一源 md 档) */
const shadowSoft = {
  ...ELEVATION_STEPS.md,
}

/** 卡片 / 厂商头部阴影(唯一源 md 档) */
const shadowCard = {
  ...ELEVATION_STEPS.md,
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.muted },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.sm,
    },
    headerTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    compareBtn: {
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.brandAccent.deep,
      alignItems: 'center',
      justifyContent: 'center',
    },
    compareText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    providerScroll: { maxHeight: 48, backgroundColor: 'transparent' },
    providerScrollContent: {
      paddingHorizontal: rnSpacing.md,
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
    },
    providerSection: {
      backgroundColor: tk.surface.muted,
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['xs-loose'],
    },
    sectionLabel: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
      marginHorizontal: rnSpacing.md,
    },
    providerTab: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['md-loose'],
      height: rnControlHeight.regular,
      borderRadius: rnRadius['2xl'],
      borderWidth: 0,
      // 胶囊面取 card:暗档与 muted 底拉开层级,轮廓不糊
      backgroundColor: tk.surface.card,
      justifyContent: 'center',
      ...shadowSoft,
    },
    providerTabActive: {
      backgroundColor: rnCssLight.black8,
    },
    providerTabIcon: {
      width: 18,
      height: 18,
      borderRadius: '50%',
      alignItems: 'center',
      justifyContent: 'center',
    },
    providerTabIconText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.surface.light,
      lineHeight: 13,
    },
    providerText: { fontSize: rnType.title.size, color: tk.text.secondary },
    providerTextActive: { color: tk.brand.DEFAULT, fontWeight: FONT_WEIGHTS.semibold },
    providerHeader: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.lg, // 原 10,R1 吸附至 lg(8)
      ...shadowCard,
    },
    providerName: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    providerMeta: { marginTop: rnSpacing.xs, fontSize: rnType.body.size, color: tk.text.medium },
    providerDesc: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.body.lineHeight,
    },
    errorBar: {
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      backgroundColor: tk.surface.card,
    },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText },
    typeTabs: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      backgroundColor: tk.surface.muted,
    },
    typeTab: {
      paddingHorizontal: rnSpacing['md-loose'],
      height: rnControlHeight.regular,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.card,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadowSoft,
    },
    typeTabActive: { backgroundColor: rnCssLight.black8 },
    typeTabText: { fontSize: rnType.title.size, color: tk.text.secondary },
    typeTabTextActive: { color: tk.brand.DEFAULT, fontWeight: FONT_WEIGHTS.semibold },
    listBody: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing['3xl'],
    },
    separator: { height: 12 },
    modelCard: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg, // 原 10,R1 吸附至 lg(8)
      backgroundColor: tk.surface.card,
      ...shadowCard,
    },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: rnSpacing.sm,
    },
    modelName: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    typeBadge: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: 3,
      borderRadius: rnRadius.md,
      marginLeft: rnSpacing.sm,
    },
    typeBadgeText: { fontSize: rnType.label.size, fontWeight: FONT_WEIGHTS.semibold },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      marginBottom: rnSpacing['xs-loose'],
      flexWrap: 'wrap',
    },
    priceLabel: { fontSize: rnType.body.size, color: tk.text.medium },
    priceValue: {
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    priceDivider: {
      fontSize: rnType.body.size,
      color: tk.border.medium,
      marginHorizontal: rnSpacing['xs-loose'],
    },
    priceExtra: { fontSize: rnType.label.size, color: tk.text.medium },
    cardDesc: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
      marginBottom: rnSpacing['xs-loose'],
    },
    cardTagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
    },
    cardTag: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: 3,
      borderRadius: rnRadius.md, // 原 3,R1 吸附至 xs(2)
      backgroundColor: tk.surface.muted,
    },
    cardTagText: { fontSize: rnType.label.size, color: tk.text.secondary },
    payMode: { marginLeft: 'auto', fontSize: rnType.label.size, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
