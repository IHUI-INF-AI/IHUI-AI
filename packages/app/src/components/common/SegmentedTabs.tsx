// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import {
  BUTTON_DISABLED_OPACITY as DISABLED_OPACITY,
  Tappable,
  UnreadCountBadge,
  badgeTextStyle,
} from '@ihui/ui-native'
import { UNREAD_BADGE_STYLE, formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ColorSchemeName } from '../category/types'

/**
 * 分段页签 —— 全仓唯一「页面级切换」控件(与 CategoryMenu 分工:分类菜单管筛选,本组件管切换)。
 *
 * 形态:常驻两格及以上、等宽铺满、恒高 32(control 档)、外层 field 描边 + muted 底,
 * 选中格走 brand.cta + ctaForeground 黑白反转成对;不做收起、不做浮层、不做横滑。
 *
 * 出现的场景是「同一页里的互斥视图切换」(工作区 项目/权限、客服 我的工单/提交工单),
 * 语义与分类筛选不同,所以不并入 CategoryMenu,但视觉与令牌必须与它同一套,避免两副脸。
 *
 * 边界(2026-12-10 第三遍查漏时定,判据落到门 341 的 S9):
 *  - 切「看到什么」——互斥视图切换(页签)、列表/网格的单选筛选 ⇒ 本组件或 CategoryMenu;
 *  - 选「拿什么去执行」——表单字段的取值器(发布类型带副标题的 4 格、导出格式 PDF/Word/PPT、
 *    模型下拉、权限多选)⇒ 不属于上面两族,保留它自己的形态。它们不是页签的变体,
 *    强行等宽铺满会把副标题/长模型名截掉,属于「改造产生坏影响」。
 */
interface SegmentedTabItem {
  /** 选项 id(与业务状态一一对应) */
  id: string
  /** 文案(由调用方传 i18n,不在组件内取词) */
  label: string
  /** 普通计数徽章(中性色;0/未填不画;1–999 原样,>999 显示 999+),用于总数等非未读语义 */
  count?: number
  /** 未读数：走全站唯一未读角标组件 UnreadCountBadge（红底白字，与头像/任务栏同规格） */
  unreadCount?: number
  /**
   * 前置图标(选填)。教育/法务两处页签原本自带 13px 线图标,统一后仍保留语义,
   * 但颜色必须跟着选中态走,所以交给调用方按 active 现画,组件只负责排位(图标 → 文案 → 徽章)。
   */
  renderIcon?: (args: { active: boolean; colorScheme: ColorSchemeName }) => ReactNode
}

interface SegmentedTabsProps {
  /** 选项(至少两项;多于两项时按屏宽均分) */
  items: readonly SegmentedTabItem[]
  /** 当前选中 id */
  value: string
  /** 切换回调 */
  onChange: (id: string) => void
  /** 配色(选填,默认 light) */
  colorScheme?: ColorSchemeName
  /** 只读禁用(选填) */
  disabled?: boolean
  /** 容器外层样式(选填) */
  style?: StyleProp<ViewStyle>
  /** 测试标识(选填) */
  testID?: string
}

/** 页签两侧留白(屏幕左右各 12dp 页面内边距),用于从窗口宽度反推真条可用宽度 */
const TRACK_INSET = rnSpacing['2xl']

/** 页签档位判据(纯函数,供真机/用例直接钉行为):项数多于五格,或每格可用宽度不足 100dp 即落紧凑档 */
export function computeTabDensity(
  itemCount: number,
  windowWidth: number,
): {
  dense: boolean
  perItemWidth: number
} {
  const available = windowWidth - TRACK_INSET
  const perItemWidth =
    available > 0 ? (available - rnSpacing.xs * (itemCount + 1)) / itemCount : Infinity
  return { dense: itemCount > 4 || perItemWidth < 100, perItemWidth }
}

export function SegmentedTabs({
  items,
  value,
  onChange,
  colorScheme = 'light',
  disabled = false,
  style,
  testID,
}: SegmentedTabsProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 档位判据按「每格实际可用宽度」而不是只看项数(2026-12-10 真机实测):
  // 竖屏(320 密度、720px 宽 = 360dp 窗口)下四格中文页签每格只分到约 79dp,减去内边距与图标后只够两个汉字,标准档的 4 字标签被压成「服务…」;
  // 横屏(1640px 宽 = 820dp)同样四格却绰绰有余。窗口宽度用 useWindowDimensions 现读(旋转即时更新,
  // 不依赖 onLayout 的首帧 0 宽度),窄了落紧凑档:收窄内边距、降一档字号、让图标让位给文字
  // (文字可读性优先),始终只有「标准/紧凑」两档,不做第三形态。
  const { width: windowWidth } = useWindowDimensions()
  const { dense } = computeTabDensity(items.length, windowWidth)

  return (
    <View style={[styles.track, disabled && styles.trackDisabled, style]} testID={testID}>
      {items.map((item) => {
        const active = item.id === value
        return (
          <Tappable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(item.id)}
            // 按压态由 Tappable 自持:style 必须是数组——函数形态会被 css-interop 清空整份样式
            style={[
              styles.segment,
              dense ? styles.segmentDense : null,
              active ? styles.segmentActive : null,
            ]}
            pressedStyle={active ? styles.segmentActivePressed : styles.segmentPressed}
            testID={testID ? `${testID}-${item.id}` : undefined}
          >
            <View style={styles.segmentInner}>
              {!dense && item.renderIcon ? item.renderIcon({ active, colorScheme }) : null}
              <Text
                numberOfLines={1}
                // 2026-12-16 真机:6 格收藏页签在 360dp 屏每格只分到 ~51dp,紧凑档的「AI作品」被
                // 截成「AI…」。紧凑档开启自动缩字适配(最多缩到 80%),宁可字小一点也不能丢字。
                adjustsFontSizeToFit={dense}
                minimumFontScale={dense ? 0.8 : 1}
                style={[
                  styles.segmentText,
                  dense ? styles.segmentTextDense : null,
                  active ? styles.segmentTextActive : null,
                ]}
              >
                {item.label}
              </Text>
              {item.unreadCount && item.unreadCount > 0 ? (
                <UnreadCountBadge count={item.unreadCount} />
              ) : item.count && item.count > 0 ? (
                <View style={[styles.countBadge, active ? styles.countBadgeActive : null]}>
                  <Text
                    style={[styles.countBadgeText, active ? styles.countBadgeTextActive : null]}
                  >
                    {formatUnreadBadgeText(item.count)}
                  </Text>
                </View>
              ) : null}
            </View>
          </Tappable>
        )
      })}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 外观基准 = web 那根 tab 条(容器 muted 半透 + 细描边 + 选中胶囊实底)。
    // 选中态与分类菜单的选中 chip 同一套语言(成对 brand.cta + ctaForeground),两族控件在同一屏
    // 出现时"选中"永远只有一种画法,区别只在分类菜单多一层收起/浮层。
    track: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: rnSpacing.xs,
      padding: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      // 轨道是「控件内槽」不是卡片:取 surface.muted 一块实底,与全站小件同一档。
      // 2026-12-14 实机:原写法亮档 withAlpha(muted,0.3)、暗档 6% 白,在卡片上是一层说不出
      // 是什么的膜,和旁边卡片/输入框对不上;且半透明叠色违反「一层边界」。
      // 2026-12-17 去描边:实底已与卡面分层,不再叠一条 hairline 描边。
      backgroundColor: tk.surface.muted,
    },
    trackDisabled: { opacity: DISABLED_OPACITY },
    segment: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
    },
    segmentDense: { paddingHorizontal: rnSpacing.xs },
    // 选中格与分类菜单的选中 chip 同一套「黑白反转」语言:亮=黑底白字、暗=白底黑字。    // 取 surface.bg 做底在暗色下只有 #242424,和容器几乎同色(实测胶囊填充 35/24 分不开),
    // 所以这里成对取 brand.cta + ctaForeground,两端都不靠猜。
    segmentActive: { backgroundColor: tk.brand.cta },
    segmentActivePressed: { backgroundColor: tk.brand.cta, opacity: 0.6 },
    segmentPressed: { backgroundColor: tk.surface.card },
    segmentText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    segmentTextActive: { color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold },
    segmentTextDense: { fontSize: rnType.bodySm.size },
    // 普通计数徽章几何/字阶读未读角标规格；底色仍用页签中性/反色两态(不抢主红)，未读数另走 UnreadCountBadge。
    segmentInner: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    countBadge: {
      minWidth: UNREAD_BADGE_STYLE.minWidth,
      height: UNREAD_BADGE_STYLE.height,
      paddingHorizontal: UNREAD_BADGE_STYLE.paddingX,
      borderRadius: UNREAD_BADGE_STYLE.radius,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    countBadgeText: {
      ...badgeTextStyle,
      fontSize: UNREAD_BADGE_STYLE.fontSize,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: UNREAD_BADGE_STYLE.fontWeight,
      color: tk.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    // 选中格是实底墨档徽章必须反差,否则深底浅灰数字读不出来
    countBadgeActive: { backgroundColor: tk.brand.ctaForeground },
    countBadgeTextActive: { color: tk.brand.cta },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
