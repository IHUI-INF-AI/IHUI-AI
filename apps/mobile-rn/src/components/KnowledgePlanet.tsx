// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * KnowledgePlanet 知识星球内容展示组件(mobile-rn 端)
 *
 * 对齐历史项目 KnowledgePlanet/index.vue(官方资讯 / 星球社区双 tab + 资讯卡片):
 * - 标题栏:「知识星球」+「进入星球」入口(popular-courses-more,onEnter)
 * - 双 Tab:官方资讯 / 星球社区(popular-courses-tab,selectedTab 驱动列表切换)
 * - 卡片:封面图(左)+ 内容列(标题 / 作者徽章 / 相对时间 / 摘要)
 * - 卡片社交计数:分类标签 + 浏览 / 评论 / 点赞 / 转发(图标 + 数字,line-box)
 * - 下拉刷新(RefreshControl,refreshing/onRefresh 由父级驱动)
 * - 空态提示
 * - 浅色优雅风,主题 token 入口;圆角守门(AGENTS.md §4,无 rounded-full);无分割线(列表 gap 间距)
 * - 配色仅走 brand 黑 / success 绿 / warning 橙 / danger 红(禁用 purple/indigo)
 */
import { useState } from 'react'
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { tokens, currentRnTheme } from '../theme/active-tokens'
import { MoreLink, scaleText } from '@ihui/rn-app'
import { formatRelativeTime } from '@ihui/shared'
import { Eye, MessageCircle, Share2, ThumbsUp, type LucideIcon } from 'lucide-react-native'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { HOME_CARD_PADDING_PX } from '@ihui/shared/ui/home-layout-spec'
import { useI18n } from '../i18n'

export interface KnowledgePlanetItem {
  id: string
  title: string
  cover?: string
  summary?: string
  author?: string
  createdAt: number
  /** 分类标签(对齐原项目 classification / typeBox-title) */
  category?: string
  /** 浏览数(对齐原项目 NumberOfVisitors) */
  views?: number
  /** 评论数(对齐原项目 message-Box) */
  comments?: number
  /** 点赞数(对齐原项目 Like) */
  likes?: number
  /** 转发数(对齐原项目 NumberOfForwarding) */
  forwards?: number
}

export interface KnowledgePlanetProps {
  items: KnowledgePlanetItem[]
  onItemClick: (id: string) => void
  onRefresh?: () => void
  refreshing?: boolean
  /** 「进入星球」回调(对齐原项目 popular-courses-more) */
  onEnter?: () => void
  /** 「星球社区」Tab 列表(对齐原项目 kList2);缺省时社区 Tab 复用 items */
  communityItems?: KnowledgePlanetItem[]
  /** Tab 切换回调(对齐原项目 handleTabClick) */
  onTabChange?: (index: number) => void
}

const DEFAULT_AUTHOR = 'AI 智汇社'

const LIST_PADDING = rnSpacing.none
const ITEM_GAP = rnSpacing.md
const CARD_PADDING = HOME_CARD_PADDING_PX

const COVER_WIDTH = 100
const COVER_HEIGHT = 80

const TITLE_FONT_SIZE = rnType.strong.size
const SUMMARY_FONT_SIZE = rnType.label.size
const META_FONT_SIZE = rnType.caption.size

const AUTHOR_BADGE_PADDING_H = rnSpacing.sm
const AUTHOR_BADGE_PADDING_V = rnSpacing['2xs']

const CATEGORY_BADGE_PADDING_H = rnSpacing.sm
const CATEGORY_BADGE_PADDING_V = rnSpacing['2xs']

const STAT_ICON_SIZE = 12
const STAT_GAP = rnSpacing.xs
const STAT_TEXT_SIZE = 11

const EMPTY_FONT_SIZE = rnType.body.size

/** 星球 Tab(对齐原项目 popular-courses-tab:官方资讯 / 星球社区) */
const PLANET_TAB_KEYS: ReadonlyArray<string> = [
  'knowledgePlanet.newOfficial',
  'knowledgePlanet.newCommunity',
]

/** 大数字缩略展示(万),保留 1 位小数 */
function formatCount(
  value: number,
  t: (k: string, v?: Record<string, string | number>) => string,
): string {
  if (value >= 10000) {
    const w = value / 10000
    return t('ranking.wanSuffix', { v: w >= 100 ? Math.round(w) : w.toFixed(1) })
  }
  return String(value)
}

interface StatProps {
  icon: LucideIcon
  value?: number
}

/** 单个社交计数:图标 + 数字(无值时整体不渲染) */
function Stat({ icon: Icon, value }: StatProps) {
  const { t } = useI18n()
  if (value === undefined) return null
  return (
    <View style={styles.stat}>
      <Icon size={STAT_ICON_SIZE} color={tokens.text.secondary} strokeWidth={1.8} />
      <Text style={[styles.statText, scaleText(styles.statText)]} allowFontScaling={false}>
        {formatCount(value, t)}
      </Text>
    </View>
  )
}

export function KnowledgePlanet({
  items,
  onItemClick,
  onRefresh,
  refreshing = false,
  onEnter,
  communityItems,
  onTabChange,
}: KnowledgePlanetProps) {
  const [selectedTab, setSelectedTab] = useState(0)
  const { t } = useI18n()

  // 资讯 Tab 用 items;社区 Tab 优先 communityItems,缺省复用 items(向后兼容单列表调用方)
  const activeItems = selectedTab === 0 ? items : (communityItems ?? items)

  const handleTabPress = (idx: number) => {
    setSelectedTab(idx)
    onTabChange?.(idx)
  }

  const renderItem = ({ item }: { item: KnowledgePlanetItem }) => {
    const author = item.author ?? DEFAULT_AUTHOR
    const hasSocial =
      item.category !== undefined ||
      item.views !== undefined ||
      item.comments !== undefined ||
      item.likes !== undefined ||
      item.forwards !== undefined
    return (
      // 按压态不得写成函数形态的 style:Pressable 被 cssInterop 注册过,函数声明会被展开成
      // 空对象而整份内联样式静默消失(守门 131 立项那一型)。改为外层裸 Pressable 只承接点击,
      // 卡片的视觉盒落到子 View 的数组形态上,并用撑满档保持原来"整行宽"的卡片外观。
      <Pressable
        onPress={() => onItemClick(item.id)}
        accessibilityRole="button"
        accessibilityLabel={item.title}
      >
        {({ pressed }) => (
          <View style={[styles.cardFace, styles.card, pressed ? styles.cardPressed : null]}>
            <View style={styles.cardTop}>
              {item.cover ? (
                <Image source={{ uri: item.cover }} style={styles.cover} resizeMode="cover" />
              ) : null}
              <View style={[styles.content, item.cover ? styles.contentGap : null]}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                <View style={styles.metaRow}>
                  <View style={styles.authorBadge}>
                    <Text
                      style={[styles.authorText, scaleText(styles.authorText)]}
                      numberOfLines={1}
                      allowFontScaling={false}
                    >
                      {author}
                    </Text>
                  </View>
                  <Text
                    style={[styles.timeText, scaleText(styles.timeText)]}
                    allowFontScaling={false}
                  >
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                </View>
                {item.summary ? (
                  <Text style={styles.summary} numberOfLines={2}>
                    {item.summary}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* 社交计数行(对齐原项目 line-box:分类 + 浏览 | 评论 / 点赞 / 转发) */}
            {hasSocial ? (
              <View style={styles.socialRow}>
                <View style={styles.socialLeft}>
                  {item.category ? (
                    <View style={styles.categoryBadge}>
                      <Text
                        style={[styles.categoryText, scaleText(styles.categoryText)]}
                        numberOfLines={1}
                        allowFontScaling={false}
                      >
                        {item.category}
                      </Text>
                    </View>
                  ) : null}
                  <Stat icon={Eye} value={item.views} />
                </View>
                <View style={styles.socialRight}>
                  <Stat icon={MessageCircle} value={item.comments} />
                  <Stat icon={ThumbsUp} value={item.likes} />
                  <Stat icon={Share2} value={item.forwards} />
                </View>
              </View>
            ) : null}
          </View>
        )}
      </Pressable>
    )
  }

  return (
    <View style={styles.wrapper}>
      {/* 标题栏:知识星球 + 进入星球(对齐原项目 popular-courses-title) */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIcon} />
          <Text style={styles.headerTitle}>{t('webViewPortal.knowledgePlanet')}</Text>
        </View>
        <MoreLink
          label={t('knowledgePlanet.enter')}
          onPress={onEnter}
          colorScheme={currentRnTheme()}
        />
      </View>

      {/* Tab 切换(对齐原项目 popular-courses-tab-box) */}
      <View style={styles.tabBox}>
        {PLANET_TAB_KEYS.map((tabKey, idx) => (
          <Pressable
            key={tabKey}
            style={styles.tabItem}
            onPress={() => handleTabPress(idx)}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedTab === idx }}
            accessibilityLabel={t(tabKey)}
          >
            {/* 同上(守门 131 那一型):按压态落到子 View 的数组形态,外层只留占槽位的布局档 */}
            {({ pressed }) => (
              <View style={pressed ? styles.tabItemPressed : null}>
                <Text
                  style={[
                    styles.tabText,
                    selectedTab === idx ? styles.tabTextActive : styles.tabTextNormal,
                  ]}
                >
                  {t(tabKey)}
                </Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      {/* 资讯 / 社区列表(随 Tab 切换) */}
      <FlatList
        data={activeItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: ITEM_GAP }} />}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tokens.text.secondary}
            />
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>{t('common.emptyContent')}</Text>
          </View>
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  } as ViewStyle,
  // ── 标题栏(对齐原项目 popular-courses-title) ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: LIST_PADDING,
    paddingVertical: rnSpacing['sm-loose'],
  } as ViewStyle,
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  headerIcon: {
    width: 24,
    height: 24,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
    marginRight: rnSpacing.sm,
  } as ViewStyle,
  headerTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  } as TextStyle,
  // ── Tab 切换(对齐原项目 popular-courses-tab-box) ──
  tabBox: {
    flexDirection: 'row',
    paddingHorizontal: LIST_PADDING,
    gap: rnSpacing.lg,
    paddingBottom: rnSpacing.sm,
  } as ViewStyle,
  tabItem: {
    paddingVertical: rnSpacing.xs,
  } as ViewStyle,
  tabItemPressed: {
    opacity: 0.7,
  } as ViewStyle,
  tabText: {
    fontSize: rnType.body.size,
  } as TextStyle,
  tabTextActive: {
    color: tokens.brand.DEFAULT,
    fontWeight: FONT_WEIGHTS.bold,
  } as TextStyle,
  tabTextNormal: {
    color: tokens.text.secondary,
  } as TextStyle,
  listContent: {
    padding: LIST_PADDING,
  } as ViewStyle,
  // 卡片原本挂在 Pressable 自身盒上,而该盒由父容器拉伸得到整行宽;按压态下移到子 View 后,
  // 外层退化为按内容收拢,故在这一层显式撑满父槽位,取的是百分比而非新数值。
  cardFace: {
    width: '100%',
  } as ViewStyle,
  card: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius.lg,
    padding: CARD_PADDING,
  } as ViewStyle,
  cardPressed: {
    backgroundColor: tokens.surface.muted,
  } as ViewStyle,
  cardTop: {
    flexDirection: 'row',
  } as ViewStyle,
  cover: {
    width: COVER_WIDTH,
    height: COVER_HEIGHT,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.border.light,
  } as ImageStyle,
  content: {
    flex: 1,
    justifyContent: 'space-between',
  } as ViewStyle,
  contentGap: {
    marginLeft: rnSpacing.md,
  } as ViewStyle,
  title: {
    fontSize: TITLE_FONT_SIZE,
    lineHeight: TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    marginTop: rnSpacing['xs-loose'],
  } as ViewStyle,
  authorBadge: {
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
    paddingHorizontal: AUTHOR_BADGE_PADDING_H,
    paddingVertical: AUTHOR_BADGE_PADDING_V,
  } as ViewStyle,
  authorText: {
    fontSize: META_FONT_SIZE,
    lineHeight: META_FONT_SIZE + 2,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  timeText: {
    fontSize: META_FONT_SIZE,
    lineHeight: META_FONT_SIZE + 2,
    color: tokens.text.secondary,
  } as TextStyle,
  summary: {
    marginTop: rnSpacing['xs-loose'],
    fontSize: SUMMARY_FONT_SIZE,
    lineHeight: SUMMARY_FONT_SIZE + 6,
    color: tokens.text.secondary,
  } as TextStyle,
  // ── 社交计数行(对齐原项目 line-box) ──
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: CARD_PADDING,
    paddingTop: rnSpacing.sm,
  } as ViewStyle,
  socialLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['sm-loose'],
  } as ViewStyle,
  socialRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.md,
  } as ViewStyle,
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: STAT_GAP,
  } as ViewStyle,
  statText: {
    fontSize: STAT_TEXT_SIZE,
    lineHeight: STAT_TEXT_SIZE + 3,
    color: tokens.text.secondary,
  } as TextStyle,
  categoryBadge: {
    backgroundColor: tokens.warning.DEFAULT,
    borderRadius: rnRadius.md,
    paddingHorizontal: CATEGORY_BADGE_PADDING_H,
    paddingVertical: CATEGORY_BADGE_PADDING_V,
  } as ViewStyle,
  categoryText: {
    fontSize: META_FONT_SIZE,
    lineHeight: META_FONT_SIZE + 2,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rnSpacing['5xl'],
  } as ViewStyle,
  emptyText: {
    fontSize: EMPTY_FONT_SIZE,
    lineHeight: EMPTY_FONT_SIZE + 4,
    color: tokens.text.medium,
  } as TextStyle,
})

export default KnowledgePlanet
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
