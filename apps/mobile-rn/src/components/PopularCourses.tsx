// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { HOME_PAGE_GUTTER_X_PX } from '@ihui/shared/ui/home-layout-spec'

/**
 * PopularCourses 热门课程列表 (mobile-rn 端)
 *
 * 对齐历史项目 PopularCourses/index.vue(标题 + 查看全部 + 双 tab + 课程列表):
 * - 标题栏:左侧标题/副标题,右侧「更多」入口(popular-courses-more,onMore)
 * - 双 Tab:爆款入门 / 爆款精选(popular-courses-tab,selectedTab 驱动列表切换)
 * - 纵向 2 列网格课程列表,卡片包含:缩略图 + VIP 角标 + 标题 + 讲师行 + 价格行。
 *   vertical 模式用于首页/分类页热门区。
 *
 * 设计规范:
 *   - 容器:页面 10dp 留白由 HomeScreen sectionWrap 统一提供,组件内不再重复留白
 *   - 网格:FlatList numColumns=2,ItemSeparatorComponent 行/列间距 8
 *   - 卡片宽:(屏宽 - 10*2 - 8) / 2,用 useWindowDimensions 自适应
 *   - 缩略图:100% × 100,borderRadius 8,bgColor surface.muted,居中 emoji 📚 32pt
 *   - VIP 角标:absolute top-right,8px 圆角,brand.DEFAULT bg,白字 10/600
 *   - 文字:标题 14/600,讲师/价格行沿用项目浅色优雅风
 *   - 系统字体,无 ttf;颜色全部使用 主题 token 入口(禁用 purple/indigo)
 *   - 禁止硬编码颜色/尺寸,类型零 any
 */
import { tokens, currentRnTheme } from '../theme/active-tokens'
import { MoreLink } from '@ihui/rn-app'
import { useState } from 'react'
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ListRenderItem,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { BookOpen } from 'lucide-react-native'
// 卡宽按应用框架实际宽(430 壳)取而非视口宽(2026-10-15 修溢出):web 预览 #root 被壳约束
// 430,useWindowDimensions 返回整窗 ~586 → 双卡行按 562 算总宽超壳被 #root 裁掉右侧一张;
// 原生无 #root 回退窗口宽行为不变(与 SearchOverlay/ProfileScreen 同轨)。
import { useAppFrameWidth } from './Carousel'
import { useI18n } from '../i18n'

/** 单门课程数据(对齐历史 PopularCourses 关键字段) */
export interface PopularCourse {
  id: string
  title: string
  /** 讲师姓名(将取首字母作为头像占位) */
  instructor: string
  /** 课时数 */
  lessons: number
  /** 价格(元);isFree=true 时该值忽略 */
  price: number
  /** 是否免费课程(免费优先于 price 显示) */
  isFree: boolean
  /** 是否 VIP 课程(决定是否渲染右上角 VIP 角标) */
  isVip: boolean
  /** 学习人数(显示在价格行右侧) */
  studentCount: number
}

export interface PopularCoursesProps {
  courses: PopularCourse[]
  onPress?: (id: string) => void
  title?: string
  subtitle?: string
  /** 「更多」回调(对齐原项目 popular-courses-more);未传入则不渲染入口 */
  onMore?: () => void
  /** 「更多」文案(原项目作「查看全部」,现统一为「更多」) */
  moreText?: string
  /** 「爆款精选」Tab 列表(对齐原项目 CourseList2);缺省时精选 Tab 复用 courses */
  featuredCourses?: PopularCourse[]
  /** Tab 切换回调(对齐原项目 handleTabClick) */
  onTabChange?: (index: number) => void
}

const CONTAINER_PADDING = rnSpacing.none
const PAGE_GUTTER = HOME_PAGE_GUTTER_X_PX
const GRID_GAP = rnSpacing.sm
const THUMB_HEIGHT = 100
const VIP_BADGE_PADDING = rnSpacing.xs
const DEFAULT_BOOK_ICON = BookOpen

/** 双 Tab(对齐原项目 popular-courses-tab:爆款入门 / 爆款精选) */
const COURSE_TAB_KEYS: ReadonlyArray<string> = [
  'popularCourses.tabHotIntro',
  'popularCourses.tabHotPick',
]

/** 取字符串首字符(中英文/表情兼容);空串回退 ? */
function firstChar(text: string): string {
  const trimmed = text.trim()
  if (trimmed.length === 0) return '?'
  return trimmed.slice(0, 1)
}

function keyExtractor(item: PopularCourse): string {
  return item.id
}

interface CourseCardProps {
  item: PopularCourse
  width: number
  onPress?: (id: string) => void
}

function CourseCard({ item, width, onPress }: CourseCardProps): React.JSX.Element {
  const { t } = useI18n()
  const showFree = item.isFree
  const showVip = item.isVip
  const instructorInitial = firstChar(item.instructor).toUpperCase()

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress?.(item.id)}
      style={[styles.card, { width }]}
    >
      {/* 缩略图区 + VIP 角标 */}
      <View style={styles.thumb}>
        <DEFAULT_BOOK_ICON size={32} color={tokens.text.secondary} />
        {showVip ? (
          <View style={styles.vipBadge}>
            <Text style={styles.vipBadgeText}>VIP</Text>
          </View>
        ) : null}
      </View>

      {/* 文字区 */}
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>

        {/* 讲师行:头像 + 讲师名 + 课时数 */}
        <View style={styles.instructorRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{instructorInitial}</Text>
          </View>
          <Text style={styles.instructorName} numberOfLines={1}>
            {item.instructor}
          </Text>
          <Text style={styles.lessonCount} numberOfLines={1}>
            {t('popularCourses.lessonsCount', { n: item.lessons })}
          </Text>
        </View>

        {/* 价格行:价格 + 学习人数 */}
        <View style={styles.priceRow}>
          {showFree ? (
            <Text style={styles.priceFree}>{t('common.free')}</Text>
          ) : (
            <Text style={styles.pricePaid}>¥{item.price}</Text>
          )}
          <Text style={styles.studentCount} numberOfLines={1}>
            {t('popularCourses.enrolled', { n: item.studentCount })}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  )
}

export default function PopularCourses({
  courses,
  onPress,
  title,
  subtitle,
  onMore,
  moreText: moreTextProp,
  featuredCourses,
  onTabChange,
}: PopularCoursesProps): React.JSX.Element {
  const { t } = useI18n()
  const screenWidth = useAppFrameWidth()
  const cardWidth = (screenWidth - PAGE_GUTTER * 2 - GRID_GAP) / 2
  const hasHeader = Boolean(title) || Boolean(subtitle) || Boolean(onMore)

  const [selectedTab, setSelectedTab] = useState(0)
  // 入门 Tab 用 courses;精选 Tab 优先 featuredCourses,缺省复用 courses(向后兼容单列表调用方)
  const activeCourses = selectedTab === 0 ? courses : (featuredCourses ?? courses)

  const handleTabPress = (idx: number) => {
    setSelectedTab(idx)
    onTabChange?.(idx)
  }

  const renderItem: ListRenderItem<PopularCourse> = ({ item }) => (
    <CourseCard item={item} width={cardWidth} onPress={onPress} />
  )

  return (
    <View style={styles.container}>
      {hasHeader ? (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {title ? <Text style={styles.headerTitle}>{title}</Text> : null}
            {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
          </View>
          {onMore ? (
            <MoreLink
              label={moreTextProp ?? t('common.more')}
              onPress={onMore}
              colorScheme={currentRnTheme()}
              style={styles.moreBtn}
            />
          ) : null}
        </View>
      ) : null}

      {/* 双 Tab(对齐原项目 popular-courses-tab-box) */}
      <View style={styles.tabBox}>
        {COURSE_TAB_KEYS.map((tabKey, idx) => (
          // 按压态不得写成「函数形态 style」挂在 Pressable 上:Pressable 注册过 cssInterop,
          // interop 对非数组声明执行「展开函数」得到空对象 ⇒ 整份内联 style 静默消失(守门 131
          // 那一型)。外框拿 padding 槽位,面层撑满内容盒并只拿 pressed。
          <Pressable
            key={tabKey}
            style={styles.tabItem}
            onPress={() => handleTabPress(idx)}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedTab === idx }}
            accessibilityLabel={t(tabKey)}
          >
            {({ pressed }) => (
              <View style={[styles.tabFace, pressed ? styles.tabItemPressed : null]}>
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

      <FlatList
        data={activeCourses}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={styles.columnWrapper}
        ItemSeparatorComponent={Separator}
        scrollEnabled={false}
      />
    </View>
  )
}

function Separator(): React.JSX.Element {
  return <View style={styles.separator} />
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: tokens.surface.bg,
  } as ViewStyle,
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: CONTAINER_PADDING,
    paddingTop: rnSpacing.sm,
    paddingBottom: rnSpacing.xs,
  } as ViewStyle,
  headerLeft: {
    flex: 1,
  } as ViewStyle,
  headerTitle: {
    fontSize: rnType.subtitle.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  headerSubtitle: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    marginTop: rnSpacing.xs,
  } as TextStyle,
  moreBtn: {
    marginLeft: rnSpacing.sm,
  } as ViewStyle,
  tabBox: {
    flexDirection: 'row',
    paddingHorizontal: CONTAINER_PADDING,
    gap: rnSpacing.lg,
    paddingTop: rnSpacing.xs,
    paddingBottom: rnSpacing.sm,
  } as ViewStyle,
  tabItem: {
    paddingVertical: rnSpacing.xs,
  } as ViewStyle,
  // 面层:撑满外框内容盒(外框的 paddingVertical 逐字未动),只承载按压态。
  tabFace: {
    width: '100%',
    height: '100%',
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
  columnWrapper: {
    paddingHorizontal: CONTAINER_PADDING,
    gap: GRID_GAP,
  },
  separator: {
    height: GRID_GAP,
  },
  card: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius.lg,
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: THUMB_HEIGHT,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vipBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: VIP_BADGE_PADDING * 2,
    paddingVertical: VIP_BADGE_PADDING,
    backgroundColor: tokens.brand.cta,
    borderRadius: rnRadius.md,
  },
  vipBadgeText: {
    fontSize: rnType.badge.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
  info: {
    paddingTop: rnSpacing.sm,
    paddingHorizontal: rnSpacing.none,
  },
  title: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    marginTop: rnSpacing.xs,
  },
  avatar: {
    width: 16,
    height: 16,
    borderRadius: rnRadius.xl,
    backgroundColor: tokens.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: rnType.badge.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  },
  instructorName: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  lessonCount: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: rnSpacing.sm,
  },
  pricePaid: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.success.deepText,
  },
  priceFree: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.secondary,
  },
  studentCount: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
