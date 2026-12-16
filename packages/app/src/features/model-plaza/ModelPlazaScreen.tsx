// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, Fragment } from 'react'
import { View, Text, FlatList, ScrollView, StyleSheet } from 'react-native'
import { getTokens, tokens as baseTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  ModelPlazaItem,
  ModelPlazaModelType,
  ModelPlazaProvider,
  ModelPlazaScreenProps,
  ModelPlazaTypeFilter,
} from '../../types'
import {
  modelProviderGroupLabelOf,
  modelProviderGroupOf,
  sortModelProviders,
  MODEL_PLAZA_ALL_PROVIDERS,
} from '@ihui/types'

import {
  ELEVATION_STEPS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  FONT_WEIGHTS,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { SearchInput } from '../../components/SearchInput'
import { SectionHeader } from '../../components/SectionHeader'
import { payModeLabel, providerDisplayName } from './provider-mappings'
import { PROVIDER_BRAND_COLORS } from './provider-colors'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import {
  badgeBox,
  badgeTextStyle,
  cardSurface,
  Button,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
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

  // 搜索态由本屏自持:纯 UI 过滤,不新增 props(WEB /models 的搜索框同语义,
  // 输入即筛当前厂商 + 当前类型下的模型名与简介;宿主无需接管)
  const [query, setQuery] = useState('')
  const keyword = query.trim().toLowerCase()

  const currentProvider = providers.find((p) => p.id === providerId) ?? null
  // 「全部厂商」哨兵 id:与 Web /models 默认首屏同口径 —— 先看全部模型,再按需收窄到某一厂商。
  // 哨兵常量来自 @ihui/types(唯一真源),壳与本屏共用同一份,不各自写字面量。
  const isAllProviders = providerId === MODEL_PLAZA_ALL_PROVIDERS
  const listByProvider = isAllProviders ? items : items.filter((m) => m.providerId === providerId)
  const matchedList = keyword
    ? listByProvider.filter(
        (m) => m.name.toLowerCase().includes(keyword) || m.desc.toLowerCase().includes(keyword),
      )
    : listByProvider
  const filteredList =
    typeFilter === 'all' ? matchedList : matchedList.filter((m) => m.type === typeFilter)

  // 类型页签的模型数(与 Web 用途分类 chips 的数字同口径:跟着当前厂商 + 当前搜索词走,
  // 不跟类型本身走,否则选类型后其它类型永远显示 0)
  const typeCounts: Record<ModelPlazaTypeFilter, number> = {
    all: matchedList.length,
    text: matchedList.filter((m) => m.type === 'text').length,
    image: matchedList.filter((m) => m.type === 'image').length,
    av: matchedList.filter((m) => m.type === 'av').length,
  }

  // 厂商胶囊顺序与 Web 模型市场同一口径：按「国内外分组 + 组内次序」排序，
  // 分组表来自 @ihui/types 的 model-providers（唯一真源，Web 与 RN 不再各排一套）
  const orderedProviders = useMemo(
    () =>
      sortModelProviders(providers.map((p) => p.id))
        .map((id) => providers.find((p) => p.id === id))
        .filter((p): p is ModelPlazaProvider => Boolean(p)),
    [providers],
  )

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text>{t('modelPlaza.title')}</Text>
          <Button variant="outline" size="lg" onPress={onPressCompare}>
            <Text style={styles.compareText}>{t('modelPlaza.compareBtn')}</Text>
          </Button>
        </PageShell.Header>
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
          {/* 「全部」胶囊:与 Web /models 的默认首屏同口径,一眼看到市场全量,而不是第一家 */}
          <Tappable
            accessibilityRole="button"
            testID="model-plaza-provider-all"
            style={[styles.providerTab, isAllProviders && styles.providerTabActive]}
            onPress={() => onSelectProvider(MODEL_PLAZA_ALL_PROVIDERS)}
          >
            <Text style={[styles.providerText, isAllProviders && styles.providerTextActive]}>
              {t('modelPlaza.allProviders')}
            </Text>
            {items.length > 0 ? (
              <View style={[styles.providerCount, isAllProviders && styles.providerCountActive]}>
                <Text
                  style={[
                    styles.providerCountText,
                    isAllProviders && styles.providerCountTextActive,
                  ]}
                >
                  {items.length > 99 ? '99+' : items.length}
                </Text>
              </View>
            ) : null}
          </Tappable>
          {orderedProviders.map((p, idx) => {
            const active = providerId === p.id
            const ic = providerIcon(p.id)
            // 分组小标:与 Web 导航的「国际原厂 / 国内厂商 / 推理加速 / 云平台 / 聚合平台 / 本地」同一套文案,
            // 在每一组第一个胶囊前插一条,手机横向滑动即可看到"国内外"归属
            const groupKey = modelProviderGroupOf(p.id)
            const prevGroupKey =
              idx > 0 ? modelProviderGroupOf(orderedProviders[idx - 1]!.id) : null
            const showGroup = groupKey !== prevGroupKey
            return (
              <Fragment key={p.id}>
                {showGroup ? (
                  <View style={styles.providerGroupTag}>
                    <Text style={styles.providerGroupTagText}>
                      {modelProviderGroupLabelOf(p.id)}
                    </Text>
                  </View>
                ) : null}
                <Tappable
                  accessibilityRole="button"
                  testID={`model-plaza-provider-${p.id}`}
                  style={[styles.providerTab, active && styles.providerTabActive]}
                  onPress={() => onSelectProvider(p.id)}
                >
                  <View style={[styles.providerTabIcon, { backgroundColor: ic.bg }]}>
                    <Text style={styles.providerTabIconText}>{ic.letter}</Text>
                  </View>
                  <Text style={[styles.providerText, active && styles.providerTextActive]}>
                    {providerDisplayName(p.id)}
                  </Text>
                  {/* 模型数徽标:对齐 Web 厂商药丸「仅 count>0 才挂数字」(数字是可用信号,0 不是) */}
                  {p.total > 0 ? (
                    <View style={[styles.providerCount, active && styles.providerCountActive]}>
                      <Text
                        style={[styles.providerCountText, active && styles.providerCountTextActive]}
                      >
                        {p.total > 99 ? '99+' : p.total}
                      </Text>
                    </View>
                  ) : null}
                </Tappable>
              </Fragment>
            )
          })}
        </ScrollView>
      </View>

      {/* 搜索:与 Web /models 同一语义(搜模型名/简介),语音入口不启用(本屏无 STT 后端) */}
      <View style={styles.searchWrap}>
        <SearchInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('modelPlaza.searchPlaceholder')}
          accessibilityLabel={t('modelPlaza.searchPlaceholder')}
          colorScheme={colorScheme}
          voiceEnabled={false}
          testID="model-plaza-search"
        />
      </View>

      {isAllProviders || currentProvider ? (
        <View style={styles.providerHeader} testID="model-plaza-summary">
          <SectionHeader
            accent
            colorScheme={colorScheme}
            title={
              isAllProviders
                ? t('modelPlaza.allProviders')
                : providerDisplayName(currentProvider!.id)
            }
            subtitle={
              isAllProviders
                ? t('modelPlaza.allTotal', { count: items.length })
                : t('modelPlaza.providerTotal', { count: currentProvider!.total })
            }
            titleStyle={styles.providerName}
          />
          {!isAllProviders && currentProvider?.desc ? (
            <Text style={styles.providerDesc}>{currentProvider.desc}</Text>
          ) : null}
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* 模型类型切换走全仓唯一分段页签 */}
      <SegmentedTabs
        testID="model-plaza-tab-switch"
        colorScheme={colorScheme}
        value={typeFilter}
        onChange={(id) => onSelectType(id as ModelPlazaTypeFilter)}
        style={styles.typeSwitch}
        items={TYPE_TABS.map((tab) => ({
          id: tab.id,
          label: t(tab.labelKey),
          count: typeCounts[tab.id],
        }))}
      />

      <FlatList<ModelPlazaItem>
        data={filteredList}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.listBody}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          // 骨架屏只在「真的还没有任何数据」时出现。
          // 2026-12-16 真机复现:搜索无结果时若只看 loading 标记,会一直停在 4 条骨架卡上,
          // 用户以为还在加载,实际是"搜不到" —— 有数据打底就一律走空态。
          loading && items.length === 0 ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : error ? (
            <EmptyState title={t('modelPlaza.loadFailed')} colorScheme={colorScheme} />
          ) : keyword ? (
            // 搜索无结果必须与「该类型暂无模型」区分开,否则用户会以为该类型真的没有模型
            <EmptyState
              title={t('modelPlaza.emptySearch', { query: query.trim() })}
              desc={t('modelPlaza.emptySearchHint')}
              actionLabel={t('modelPlaza.clearSearch')}
              onAction={() => setQuery('')}
              colorScheme={colorScheme}
            />
          ) : (
            <EmptyState title={t('modelPlaza.emptyType')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => {
          const tb = typeBadge(item.type, tk)
          const hasPrice = item.inputPrice !== null || item.outputPrice !== null
          return (
            <PressableCard
              testID={`model-plaza-card-${item.id}`}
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
              {/* 「全部厂商」视图里卡片是混排的,必须标出厂商,否则用户不知道这个模型是谁家的 */}
              {isAllProviders ? (
                <View style={styles.cardProviderRow}>
                  <View
                    style={[
                      styles.providerTabIcon,
                      { backgroundColor: providerIcon(item.providerId).bg },
                    ]}
                  >
                    <Text style={styles.providerTabIconText}>
                      {providerIcon(item.providerId).letter}
                    </Text>
                  </View>
                  <Text style={styles.cardProvider} numberOfLines={1}>
                    {providerDisplayName(item.providerId)}
                  </Text>
                </View>
              ) : null}
              {hasPrice ? (
                <View style={styles.pricePanel}>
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
    </PageShell>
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
    container: { flex: 1, backgroundColor: tk.surface.bg },
    compareText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    providerScroll: { maxHeight: 48, backgroundColor: 'transparent' },
    // 横向厂商条:水平留白由页面骨架 gut 承担,内容再补一份会让首颗胶囊比
    // 「选择供应商」标题与下方卡片多缩进 12dp(2026-12-16 真机实测 28dp vs 16dp)。
    providerScrollContent: {
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
    },
    providerSection: {
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['xs-loose'],
    },
    sectionLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    },
    providerTab: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['md-loose'],
      height: rnControlHeight.regular,
      borderRadius: rnRadius['2xl'],
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      // 胶囊面取 card:暗档与 muted 底拉开层级,轮廓不糊
      backgroundColor: tk.surface.card,
      justifyContent: 'center',
      ...shadowSoft,
    },
    providerTabActive: {
      backgroundColor: tk.surface.muted,
      borderColor: tk.brandAccent.deep,
    },
    // 分组小标(国际原厂/国内厂商/…):区内分隔符,不抢胶囊视觉
    providerGroupTag: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingLeft: rnSpacing['xs-loose'],
    },
    providerGroupTagText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.tertiary ?? tk.text.secondary,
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
      lineHeight: rnType.caption.lineHeight,
    },
    providerText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.secondary,
    },
    providerTextActive: { color: tk.brandAccent.deep, fontWeight: FONT_WEIGHTS.semibold },
    // 厂商模型数徽标(几何走 badgeBox 唯一档,16 高不撑破 32 高的胶囊)
    providerCount: {
      ...badgeBox,
      alignSelf: 'center',
      minWidth: 18,
      paddingVertical: 0,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    providerCountActive: { backgroundColor: tk.brand.cta },
    providerCountText: {
      ...badgeTextStyle,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    providerCountTextActive: { color: tk.brand.ctaForeground },
    searchWrap: {
      paddingBottom: rnSpacing['xs-loose'],
    },
    providerHeader: {
      ...cardSurface(tk),
      marginBottom: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg, // 原 10,R1 吸附至 lg(8)
      ...shadowCard,
    },
    providerName: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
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
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    typeSwitch: {
      marginVertical: rnSpacing['sm-loose'],
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    modelCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg, // 原 10,R1 吸附至 lg(8)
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
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    typeBadge: {
      ...badgeBox,
      marginLeft: rnSpacing.sm,
    },
    typeBadgeText: {
      ...badgeTextStyle,
    },
    pricePanel: {
      marginBottom: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      flexWrap: 'wrap',
    },
    priceLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    priceValue: {
      fontSize: rnType.body.size,
      color: tk.brandAccent.deep,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    priceDivider: {
      fontSize: rnType.body.size,
      color: tk.stroke.strong,
      marginHorizontal: rnSpacing['xs-loose'], // spacing-role-exempt: 价格行内分隔符局部间距(非页面级区块)
    },
    priceExtra: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    cardDesc: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
      marginBottom: rnSpacing['xs-loose'],
    },
    cardProviderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      marginBottom: rnSpacing.sm,
    },
    cardProvider: {
      flex: 1,
      minWidth: 0,
      // 混排视图里的厂商署名:弱一级信息,不与模型名抢视觉
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cardTagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
    },
    cardTag: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md, // 原 3,R1 吸附至 xs(2)
      backgroundColor: tk.surface.muted,
    },
    cardTagText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    payMode: {
      marginLeft: 'auto',
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
