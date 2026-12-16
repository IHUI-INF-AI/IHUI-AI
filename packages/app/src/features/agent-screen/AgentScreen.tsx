// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AgentScreenProps, AgentScreenItem } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { CategoryMenu } from '../../components/category/CategoryMenu'
import type { CategoryItem } from '../../components/category/types'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'
import { assertRequiredPort } from '../../host/ports'
import { detectAgentCategory } from '@ihui/shared/social/agent-filter'
import { Bot } from 'lucide-react-native'

import { badgeBox, cardSurface, AppImage, Refreshable } from '@ihui/ui-native'
/** Agent 列表共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { AgentScreenProps, AgentScreenItem }

function getInitial(name: string): string {
  return name?.trim().charAt(0)?.toUpperCase() || '?'
}

/** 本地分类键(小程序智能体列表页那排分类 chip 的同一套口径,默认落在「推荐」= 不过滤) */
type AgentCategoryKey = 'recommend' | 'office' | 'writing' | 'coding' | 'education' | 'life'

/** chip 展示顺序(「推荐」恒在首位,选它即还原完整列表) */
const AGENT_CATEGORY_KEYS: readonly AgentCategoryKey[] = [
  'recommend',
  'office',
  'writing',
  'coding',
  'education',
  'life',
]

/**
 * chip 标签与分类关键词**都走词包**(不再端内写死中文):关键词要跟着语言走,它匹配的是
 * 当前语言下智能体的名称/描述;切语言后同一批智能体才会被归到同一类。
 * 键名用全小写点分形态 —— 转壳判据按「共享屏 `t()` 实际消费的键」取正文作用域
 * (`scripts/plan-hand-mirror-conversion.mjs` 的 `screenConsumedKeys`),只认这种形状。
 */
const AGENT_CATEGORY_LABEL_KEYS = {
  recommend: 'agents.categories.recommend',
  office: 'agents.categories.office',
  writing: 'agents.categories.writing',
  coding: 'agents.categories.coding',
  education: 'agents.categories.education',
  life: 'agents.categories.life',
} as const satisfies Record<AgentCategoryKey, string>

const AGENT_CATEGORY_KEYWORD_KEYS = {
  office: 'agents.keywords.office',
  writing: 'agents.keywords.writing',
  coding: 'agents.keywords.coding',
  education: 'agents.keywords.education',
  life: 'agents.keywords.life',
} as const satisfies Record<Exclude<AgentCategoryKey, 'recommend'>, string>

/** 词包里的关键词表以逗号分隔(半角/全角/顿号都认),统一小写后再匹配 */
function keywordsOf(raw: string): string[] {
  return String(raw ?? '')
    .split(/[,，、]/)
    .map((kw) => kw.trim().toLowerCase())
    .filter(Boolean)
}

/**
 * 分类识别:规则唯一真相源 = `@ihui/shared/social/agent-filter` 的 `detectAgentCategory`。
 * 本文件此前另写了一份(与小程序的关键词表不同、兜底值也不同),已删。
 * 保留这个薄封装只为让调用点读起来仍是"按表识别",不在此承载任何判据。
 */
function detectCategory(
  item: AgentScreenItem,
  table: ReadonlyArray<{ id: AgentCategoryKey; keywords: string[] }>,
): AgentCategoryKey | null {
  const keywords: Record<string, readonly string[]> = {}
  for (const row of table) keywords[row.id] = row.keywords
  const hit = detectAgentCategory(
    item.name,
    item.description,
    keywords as Parameters<typeof detectAgentCategory>[2],
  )
  // 契约的兜底是 'other'(不在本屏 chip 表里)⇒ 本屏视为「未归类」,返回 null。
  // 这样调用点的 `detectCategory(...) === category` 判等语义保持不变,chip 表也不必凭空多一枚。
  return hit === 'other' ? null : hit
}

/** chip 回传的是 string,这里收窄回联合类型(只认表里那几枚,表外一律回「推荐」) */
function toCategoryKey(id: string): AgentCategoryKey {
  return AGENT_CATEGORY_KEYS.find((key) => key === id) ?? 'recommend'
}

export function AgentScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  onRetry,
  colorScheme = 'light',
  nestedInScrollView = false,
  onNavigate,
  contentBottomPadding = 0,
}: AgentScreenProps) {
  assertRequiredPort('onNavigate', onNavigate)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 分类 chip 选中态(上移自小程序智能体列表页:点选只做**本地过滤**,不重新请求)。
   *  与宿主自己的「赛道 / 主分类」弹层不是同一件事:那一层是服务端分类参数(改请求),
   *  这一排是端内按关键词推断的展示分类(纯本地),两者互不覆盖,不要合并成一个状态。 */
  const [category, setCategory] = useState<AgentCategoryKey>('recommend')
  const categoryChips = useMemo<CategoryItem[]>(
    () => AGENT_CATEGORY_KEYS.map((id) => ({ id, label: t(AGENT_CATEGORY_LABEL_KEYS[id]) })),
    [t],
  )
  const categoryKeywords = useMemo(() => {
    const rows: Array<{ id: AgentCategoryKey; keywords: string[] }> = []
    for (const id of AGENT_CATEGORY_KEYS) {
      if (id === 'recommend') continue
      rows.push({ id, keywords: keywordsOf(t(AGENT_CATEGORY_KEYWORD_KEYS[id])) })
    }
    return rows
  }, [t])
  const visibleItems = useMemo(
    () =>
      category === 'recommend'
        ? items
        : items.filter((item) => detectCategory(item, categoryKeywords) === category),
    [items, category, categoryKeywords],
  )
  const categoryBar = (
    <CategoryMenu
      items={categoryChips}
      selectedId={category}
      onSelect={(id) => setCategory(toCategoryKey(id))}
      colorScheme={colorScheme}

      style={styles.categoryBar}
      testID="agent-category-bar"
    />
  )

  if (loading && items.length === 0) {
    return (
      <View style={[styles.container, { paddingBottom: contentBottomPadding }]}>
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </View>
    )
  }
  if (error && items.length === 0) {
    return (
      <View style={[styles.container, { paddingBottom: contentBottomPadding }]}>
        {/* 错误态仍保留返回入口(原错误分支的返回钮语义不变);
            但被宿主嵌进 tab 首页时本层不是独立一级页面,顶部已有页头,再画一颗
            「<」就成了 v140 里那颗孤立箭头 —— 嵌套模式不渲染。 */}
        {nestedInScrollView ? null : (
          <BackChevron
            onPress={onBack}
            label={t('common.back')}
            colorScheme={colorScheme}
            style={styles.backBtn}
          />
        )}
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  /** 单张 Agent 卡片(nestedInScrollView 与 FlatList renderItem 共用,样式一致) */
  const renderCard = (item: AgentScreenItem, index?: number) => (
    <PressableCard
      key={item.id ?? `idx-${index ?? 0}`}
      onPress={() => onPressItem(item.id)}
      colorScheme={colorScheme}
      style={styles.card}
    >
      {item.avatar ? (
        <AppImage source={{ uri: item.avatar }} style={styles.avatar} resizeMode="cover" />
      ) : (
        <View style={styles.avatarFallback}>
          <Text style={styles.avatarText}>{getInitial(item.name)}</Text>
        </View>
      )}
      <View style={styles.cardMain}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
          {item.isVipExclusive ? (
            <View style={styles.vipBadge}>
              <Text style={styles.vipText}>VIP</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.desc} numberOfLines={2}>
          {item.description}
        </Text>
        {/* 词条 `agentScreen.useCount` / `rating` 的值是**纯标签**(「使用次数」「评分」),
         *  没有 {count}/{score} 占位符 —— 传参进去也只回标签本身,数字永远不显示
         *  (2026-11-26 实拍:market 卡片 meta 只剩「使用次数」四个字,使用量凭空消失)。
         *  词条本身不在此处改:packages/i18n/messages/* 此刻有他人未提交的改动在飞。
         *  此处改为 **标签 + 数值** 形态,与小程序 `pkg-ai/ai/agent.tsx` 既有的
         *  `{t('agentScreen.useCount')} {agent.uses}` 逐字同形 —— 三端一致,数字不再丢。 */}
        {item.useCount !== undefined || item.rating !== undefined ? (
          <Text style={styles.meta}>
            {item.useCount !== undefined ? `${t('agentScreen.useCount')} ${item.useCount}` : ''}
            {item.useCount !== undefined && item.rating !== undefined ? ' · ' : ''}
            {item.rating !== undefined
              ? `${t('agentScreen.rating')} ${item.rating.toFixed(1)}`
              : ''}
          </Text>
        ) : null}
      </View>
    </PressableCard>
  )

  // 嵌套模式:宿主外层已是 ScrollView,FlatList 再嵌套会触发
  // "VirtualizedLists should never be nested inside plain ScrollViews" 硬错误,
  // 改普通 View + map(带 key)平铺;数量级为单分类智能体列表,无虚拟化需求
  if (nestedInScrollView) {
    return (
      <View style={styles.container}>
        {categoryBar}
        <View style={styles.nestedList}>
          {visibleItems.map((item, index) => renderCard(item, index))}
          {visibleItems.length === 0 ? (
            <EmptyState
              icon={<Bot size={ICON_SIZES['2xl']} color={getTokens(colorScheme).text.medium} />}
              title={t('common.empty')}
              colorScheme={colorScheme}
            />
          ) : null}
        </View>
      </View>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('agentScreen.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('agentScreen.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="agent-screen-hero"
      />
      {categoryBar}
      <FlatList
        data={visibleItems}
        keyExtractor={(item, index) => item.id ?? `idx-${index}`}
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />}
        ListEmptyComponent={
          <EmptyState
            icon={<Bot size={ICON_SIZES['2xl']} color={getTokens(colorScheme).text.medium} />}
            title={t('common.empty')}
            colorScheme={colorScheme}
          />
        }
        renderItem={({ item }) => renderCard(item)}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    // nestedInScrollView 模式:对齐 FlatList 模式的 contentContainerStyle
    // (padding:rnSpacing.lg/paddingBottom: rnSpacingFor.pageBottom)+ ItemSeparator 高度 12(用 gap 实现)
    // 水平留白由宿主页面(viewport/sectionWrap)统一承担,本层归零避免 16+16 叠成 32
    nestedList: {
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.lg,
      paddingHorizontal: 0,
      paddingBottom: rnSpacing['3xl'],
    },
    /** 分类 chip 条:左右留白由 CategoryMenu 统一内边距 token 承担,这里只管纵向 */
    categoryBar: { paddingTop: rnSpacing.sm, paddingBottom: rnSpacing.xs },
    backBtn: { paddingHorizontal: rnSpacingFor.pagePadX, paddingTop: rnSpacing.md },
    title: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      // 2026-12-09 排版二修(李总实拍「三行挤在卡中」):右列改顶部对齐,
      // 横向 16 / 纵向 14;描述紧贴标题、meta 隔开,形成上紧下松的三段节奏。
      // 原先 alignItems:'center' 会把 48 图标与三行文字整列压到卡片中线,
      // 卡片再高文字也永远挤在中间那一坨。
      alignItems: 'flex-start',
      paddingVertical: rnSpacing['md-loose'],
      paddingHorizontal: rnSpacing.lg,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.muted,
    },
    avatarFallback: {
      width: 48,
      height: 48,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    cardMain: { flex: 1, marginLeft: rnSpacing['md-loose'] },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    name: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    vipBadge: {
      ...badgeBox,
      backgroundColor: tk.warning.DEFAULT,
    },
    vipText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.warning.onAmber,
    },
    desc: {
      // 2026-12-09:标题与描述成组(marginTop 8→4),标题单行后描述紧跟其下,
      // 视觉上读作"名称+一句说明"一个块,而不是三行等距散排。
      marginTop: rnSpacing.xs,
      // 2026-11-28:body.size(14)配 bodySm.lineHeight(18)是档位表外的混搭,行距偏挤 → 整档 body(14/20)
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.body.lineHeight,
    },
    // 2026-12-09:meta 与描述之间多留一档(8→10),三段节奏为 名称/描述紧、meta 松。
    meta: {
      marginTop: rnSpacing['sm-loose'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
