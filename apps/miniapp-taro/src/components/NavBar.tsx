// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, t } from '@/i18n'

import { View, Text, Image } from '@tarojs/components'

import type { CSSProperties, ReactNode } from 'react'

import LineIcon from '@/components/LineIcon'

import Taro from '@tarojs/taro'

import type { AppIcon } from '@ihui/types'

import { FONT_WEIGHTS, rnRadiusFor, TARO_RPX_PER_PX } from '@ihui/design-tokens'

import { dockSurface } from '@/constants/bar-surface'

import { useAppTheme } from '@/lib/theme'

import {
  NAVBAR_ACTION_GLYPH_PX,
  NAVBAR_ACTION_LABEL_FONT_PX,
  NAVBAR_ACTION_LABEL_MAX_WIDTH_PX,
  NAVBAR_CENTER_MIN_WIDTH_PX,
  NAVBAR_ROW_HEIGHT_PX,
  NAVBAR_ROW_HEIGHT_SUBTITLE_PX,
  NAVBAR_SIDE_PADDING_PX,
  NAVBAR_SUBTITLE_FONT_PX,
  NAVBAR_SUBTITLE_MARGIN_TOP_PX,
  NAVBAR_TITLE_FONT_PX,
  NAVBAR_TITLE_MAX_WIDTH_PX,
  navbarActionBoxStyle,
} from '@ihui/shared/ui/navbar-spec'

import { TAB_BAR_GAP_TOP_PX } from '@ihui/shared/ui/tab-bar-spec'

import { NavBarCore, type NavBarCoreBoxProps, type NavBarCoreTextProps } from '@ihui/shared/ui'

import { px, toUnit } from '@/utils/rpx'

import BackChevron from '@/components/BackChevron'

import { TAB_BAR_MARGIN_H } from '@/constants/tab-bar-metrics'
import { Button } from '@ihui/ui-native'

/// 档位数字与盒子结构在 @ihui/shared/ui/navbar-spec(与 RN 端同表);本文件只做 rpx 换算 + 挂 Taro 原语。

/// 2026-12-14 整条顶栏改为纯色停靠面(constants/bar-surface.ts,与底部 tabBar 同一枚):
/// 标题/返回键/侧钮不再各自套白色底片,只有「加入社区群」保留独立 CTA 描边。
/// LineIcon 的 size 收 rpx 数值(与 BackChevron 同一口径)
const ACTION_GLYPH_RPX_NUM = NAVBAR_ACTION_GLYPH_PX * TARO_RPX_PER_PX
const ACTION_BOX_STYLE = { ...navbarActionBoxStyle(toUnit) }
const TITLE_FONT = toUnit(NAVBAR_TITLE_FONT_PX)
/// 标题区下限 / 标题截断宽:与 RN 的 center.minWidth、title.maxWidth 同档同值(两端都真取它,
/// 不是把数字搬进声明而另一端仍渲染别的宽度)
const CENTER_STYLE = { minWidth: toUnit(NAVBAR_CENTER_MIN_WIDTH_PX) } as const
/// 标题不再单独套胶囊底片,只保留字号、截断宽与行内居中(与 RN title 同档)。
const TITLE_STYLE = {
  fontSize: TITLE_FONT,
  maxWidth: toUnit(NAVBAR_TITLE_MAX_WIDTH_PX),
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
} as const
/// 首页标题切换的两枚标签也不再各成底片,只保留点击区高度与间距(与 RN titleSwitchChip 同档)。
const TITLE_SWITCH_CHIP_STYLE = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: toUnit(28),
  padding: `0 ${toUnit(8)}`,
  boxSizing: 'border-box',
} as const
/// 副标题档与 RN 端 `subtitle` 同表同值(字号 12 / 上距 2),颜色由调用方的 textColor 决定
const SUBTITLE_STYLE = {
  fontSize: toUnit(NAVBAR_SUBTITLE_FONT_PX),
  marginTop: toUnit(NAVBAR_SUBTITLE_MARGIN_TOP_PX),
} as const
/// 侧按钮文字上限:与 RN 的 actionLabel.maxWidth 同档;配 truncate 才等价 RN 的 numberOfLines={1}
const ACTION_LABEL_STYLE = {
  fontSize: toUnit(NAVBAR_ACTION_LABEL_FONT_PX),
  maxWidth: toUnit(NAVBAR_ACTION_LABEL_MAX_WIDTH_PX),
} as const

/// 数组式槽位的单项按钮:与 RN `NavBarActionButton` 同一语义(字符/图片 URL/组件引用三种载体)。
/// 图片与组件走 ACTION_BOX_STYLE 的既有盒子档,不另立尺寸。
function isImageUrl(icon: string): boolean {
  return icon.startsWith('http') || icon.startsWith('/') || icon.startsWith('file:')
}

function NavBarActionButton({ action }: { action: NavBarAction }) {
  const tt = useTt()
  const IconComp = typeof action.icon === 'function' ? (action.icon as AppIcon) : null
  return (
    <Button
      variant="bare"
      ariaRole="button"
      ariaLabel={action.a11yLabel ?? action.label ?? tt('common.actions', '操作')}
      style={ACTION_BOX_STYLE}
      onClick={action.onPress}
      hoverClass="opacity-60"
    >
      {IconComp ? (
        <IconComp size={NAVBAR_ACTION_GLYPH_PX} color="var(--color-muted-foreground)" />
      ) : isImageUrl(action.icon as string) ? (
        <Image
          src={action.icon as string}
          mode="aspectFit"
          style={{ width: ACTION_GLYPH_RPX_NUM, height: ACTION_GLYPH_RPX_NUM }}
        />
      ) : (
        <Text style={{ color: 'var(--color-muted-foreground)', fontSize: ACTION_GLYPH_RPX_NUM }}>
          {action.icon as string}
        </Text>
      )}
      {action.label ? (
        <Text
          className="truncate"
          style={{ color: 'var(--color-muted-foreground)', ...ACTION_LABEL_STYLE }}
        >
          {action.label}
        </Text>
      ) : null}
    </Button>
  )
}

/// 骨架唯一源在 @ihui/shared/ui/navbar-core;本端只注入 Taro 原语与 rpx 样式/类名/内容槽。
/// 状态栏实测、行高、绝对定位、hoverClass 与无障碍属性仍全部住在本文件,核心不重取数。
function CoreBox({ style, className, children }: NavBarCoreBoxProps<CSSProperties, string>) {
  return (
    <View style={style} className={className}>
      {children}
    </View>
  )
}

function CoreText({ style, className, children }: NavBarCoreTextProps<CSSProperties, string>) {
  return (
    <Text style={style} className={className}>
      {children}
    </Text>
  )
}

const NAVBAR_PLATFORM = { Box: CoreBox, Text: CoreText }

interface NavBarNotification {
  text: string
  onClose?: () => void
}

/// 对齐 RN 端 `NavBarAction`(apps/mobile-rn/src/components/NavBar.tsx)。
/// 门 285 存量收敛(B3 块):原本 mini 端用离散 prop(rightText/onRightClick/onMenuClick...)
/// 表达右侧行为,现补数组式 actions 接口以对齐 RN 的 leftActions/rightActions。
interface NavBarAction {
  /** emoji 字符 / 图片 URL(http:// / / 开头)/ lucide 图标组件引用(统一图标) */
  icon: AppIcon | string
  label?: string
  /** 无障碍朗读标签(纯图标按钮无可见 label 时用它保留语义) */
  a11yLabel?: string
  onPress: () => void
}

/**
 * NavBar 顶部导航栏
 *
 * 两种模式:
 * - 默认(兼容旧调用):fixed 顶部 + 左返回按钮 + 居中标题 + 右可选文字
 * - variant="ai-home"(首页专用):sticky 顶部 + 左菜单按钮 + 标题居中(对齐原项目 navigation-bars/index.vue:背景 #E9F0FD + 标题色 #171717 + 字号 30rpx)+ 右"加入社区群"按钮
 *
 * 其他页面走左右留边的悬浮停靠条(与底部按钮栏同一套 token,见 constants/bar-surface.ts):
 * 玻璃只铺在导航行,左右留边与底栏同线;状态栏占位区为不透明页面底。标题/返回键/侧按钮直接坐
 * 在玻璃上;仅当调用方显式传 bgColor 时才覆盖承载容器底色(特殊沉浸页用,常规页面不要再传)。
 */
interface NavBarProps {
  title?: string
  /** 副标题(与 RN 端同语义:标题下方第二行,单行截断) */
  subtitle?: string
  /** 粘性顶栏(与 RN 端 sticky 同语义;仅影响定位,不影响配色/槽位) */
  sticky?: boolean
  /** 左侧额外按钮(菜单/drawer),渲染在 back 之后(对齐 RN 端 leftActions) */
  leftActions?: ReadonlyArray<NavBarAction>
  /** 右侧多按钮(搜索/设置/分类等)(对齐 RN 端 rightActions) */
  rightActions?: ReadonlyArray<NavBarAction>
  /** 兼容旧 API:单个 rightAction ReactNode(对齐 RN 端 rightAction) */
  rightAction?: ReactNode
  showBack?: boolean
  bgColor?: string
  textColor?: string
  onBack?: () => void
  rightText?: string
  onRightClick?: () => void
  notification?: NavBarNotification
  /** 首页专用模式:sticky + menu + join 按钮 */
  variant?: 'default' | 'ai-home'
  /** ai-home 模式:左菜单按钮点击 */
  onMenuClick?: () => void
  /** ai-home 模式:右"加入社区群"按钮点击 */
  onJoinClick?: () => void
  /** ai-home 模式:菜单按钮文字(默认 ☰) */
  menuIcon?: string
  /** ai-home 模式:右侧按钮文字(默认"加入社区群") */
  joinText?: string
  /** ai-home 模式:showFenLei 分类按钮(对齐原项目 navigationBars) */
  showFenLei?: boolean
  /** ai-home 模式:分类按钮点击(对齐原项目 @nav-click) */
  onFenLeiClick?: () => void
  /** ai-home 模式:showSearch 搜索按钮(对齐原项目 isShowSearch) */
  showSearch?: boolean
  /** ai-home 模式:搜索按钮点击(对齐原项目 @clicksearch) */
  onSearchClick?: () => void
  /** showFeedback 反馈按钮(对齐原项目 @feedback-click) */
  showFeedback?: boolean
  /** 反馈按钮点击(对齐原项目 @feedback-click) */
  onFeedbackClick?: () => void
  /** @pack 返回首页回调(对齐原项目 @pack,区别于 onBack 的 navigateBack 行为) */
  onPack?: () => void
  /** ai-home 模式:标题切换当前索引(0=每日资讯,1=排行榜) */
  activeTitleIndex?: number
  /** ai-home 模式:标题切换回调(接收索引) */
  onActiveNav?: (index: number) => void
}

/// 平台机制差异(waiver):状态栏占位与行高在小程序端由微信胶囊实测推导
/// (menuButton.top / menuButton.height + 8),RN 端走 SafeAreaView + navbar-spec 行高档;
/// 通道各端保留,可共享的几何档(字号、内边距、标题上下限、侧按钮盒子)已全部收进 navbar-spec。
/// 返回命中块 36 **不在本文件取数** —— 它由 `<BackChevron>` 经 `backChevronBoxStyle`(唯一源
/// `GEOMETRY_PX.tapBox`)自持,本组件只负责把它放进一个行高的 flex 容器里居中;此前本文件用 36 做
/// `(navBarHeight - 36) / 2` 的算术 = 同一尺寸的第二个名字(守门 128 的 SL 正是这样报出来的)。
const menuButton = Taro.getMenuButtonBoundingClientRect?.() || { top: 26, height: 32 }

export default function NavBar({
  title = '',
  subtitle,
  sticky = false,
  leftActions,
  rightActions,
  rightAction,
  showBack = true,
  bgColor,
  textColor = 'var(--color-foreground)',
  onBack,
  rightText,
  onRightClick,
  notification,
  variant = 'default',
  onMenuClick,
  onJoinClick,
  menuIcon,
  joinText = t('NavBar.z1'),
  showFenLei,
  onFenLeiClick,
  showSearch,
  onSearchClick,
  showFeedback,
  onFeedbackClick,
  onPack,
  activeTitleIndex = 0,
  onActiveNav,
}: NavBarProps) {
  const tt = useTt()
  const { resolved } = useAppTheme()
  const barSurface = dockSurface(resolved)
  /// 2026-11-24 顶栏与 RN `NavChrome` 全量同形:外框只做定位,不铺色;玻璃面只铺导航行,
  /// 左右留边取底栏同一枚(TAB_BAR_MARGIN_H = RN marginHorizontal),顶部留 6px 呼吸
  /// (TAB_BAR_GAP_TOP_PX = RN marginTop),行高取共享 spec 的 44 档(与 RN NAVBAR_ROW_HEIGHT_PX 同值)。
  /// 状态栏占位区单独铺页面底色,滚动时挡住从 y=0 起渲染的内容。
  const dockRowStyle = {
    ...barSurface,
    marginLeft: px(TAB_BAR_MARGIN_H),
    marginRight: px(TAB_BAR_MARGIN_H),
    marginTop: px(TAB_BAR_GAP_TOP_PX),
  }
  const chromeStyle =
    variant === 'ai-home'
      ? { backgroundColor: 'transparent' }
      : { backgroundColor: bgColor ?? 'var(--color-background)' }
  const statusBarHeight = menuButton.top
  const navBarHeight = menuButton.height + 8
  // 有副标题时行高取 spec 的 56 档(与 RN 端 ROW_HEIGHT_SUBTITLE 同值);
  // ai-home 无副标题时取 spec 的 44 档,与 RN 完全同高;其余页面仍走胶囊实测高。
  const rowHeight =
    variant === 'ai-home'
      ? subtitle
        ? NAVBAR_ROW_HEIGHT_SUBTITLE_PX
        : NAVBAR_ROW_HEIGHT_PX
      : subtitle
        ? NAVBAR_ROW_HEIGHT_SUBTITLE_PX
        : navBarHeight

  const handleBack = () => {
    if (onBack) {
      onBack()
    } else {
      Taro.navigateBack({ delta: 1 }).catch(() => {
        // 无历史可退时回首页 tab。/pages/index/index 不是 tabBar 页(它只是入口页),
        // 原写法 switchTab 打它必然失败 ⇒ 返回键在 tab 页上点了没反应
        Taro.switchTab({ url: '/pages/community/index' })
      })
    }
  }

  /// 行盒锚点:绝对悬浮的返回键 / 侧按钮以 core 的"状态栏以下这一行"为容器,由 flex 完成垂直居中;
  /// 容器由 core 统一摆放,本端只给 top:0 + 行高。此前这里做的是 `(navBarHeight - 盒子档) / 2` 的算术
  /// —— 那要求本文件知道箭头方块与按钮盒多大,而两个尺寸的单一源在 backChevronBoxStyle /
  /// navbarActionBoxStyle 里(两条腿各自的返回键与侧按钮都经同一份盒子出口取数)。
  /// ⚠️ 但**不要把它读成"渲染位置逐档等价"** —— 模拟器 A/B(2026-09-27,票③验收)量出来的是:
  /// 375 逻辑宽下两版同一档,而**更宽的屏上旧版恒偏下 (实际盒高 − 36)/2**:返回盒 72rpx 在 390/402
  /// 宽上实渲 37.44/38.59px,旧算术按声明档 36 居中 ⇒ 偏下 0.72/1.30px;右钮 64rpx 同理偏 0.64/1.16px。
  /// 也就是说旧写法在 375 之外**本来就没居中**(把 rpx 当 px 用了),flex 才是对的。
  const rowBoxStyle = { top: 0, height: px(rowHeight) } as const

  if (variant === 'ai-home') {
    // ===== ai-home 模式:对齐原项目 navigation-bars/index.vue(粘性 + 标题居中 + 左菜单 + 右加入按钮)=====
    // 骨架(容器 → 状态栏占位 → 行[左/中/右] → 通知条)唯一源 = @ihui/shared/ui/navbar-core;
    // 本端把状态栏占位/左侧按钮/标题切换/右侧按钮/通知条作为槽注入,样式与类名仍住本文件。
    // 标题截断宽与 RN 端同档(spec `NAVBAR_TITLE_MAX_WIDTH_PX` = 150,即原写法 rpx(300) 的同一数值)。
    return (
      <NavBarCore
        platform={NAVBAR_PLATFORM}
        containerClassName="sticky top-none left-none right-none z-[1001] flex flex-col"
        containerStyle={chromeStyle}
        leading={
          <View
            style={{
              height: px(statusBarHeight),
              backgroundColor: variant === 'ai-home' ? 'var(--color-background)' : undefined,
            }}
          />
        }
        rowClassName="relative flex items-center"
        rowStyle={{
          height: px(rowHeight),
          ...dockRowStyle,
        }}
        leftClassName="flex items-center gap-[8rpx]"
        leftStyle={{
          // 侧槽绝对定位,不再参与中槽的流式分配 —— 与 RN 端同一几何口径
          position: 'absolute',
          left: toUnit(NAVBAR_SIDE_PADDING_PX),
          top: 0,
          bottom: 0,
        }}
        left={
          <>
            {/* 返回首页按钮 + 菜单按钮(对齐原项目 navigation-bars: @pack + @menu-click) */}
            {onPack ? <BackChevron onTap={onPack} color={textColor} /> : null}
            {leftActions?.map((action, index) => (
              <NavBarActionButton key={index} action={action} />
            ))}
            <View style={ACTION_BOX_STYLE} onClick={onMenuClick} hoverClass="opacity-60">
              {menuIcon ? (
                <Text
                  style={{
                    color: 'var(--color-muted-foreground)',
                    fontSize: toUnit(NAVBAR_ACTION_LABEL_FONT_PX),
                  }}
                >
                  {menuIcon}
                </Text>
              ) : (
                <LineIcon
                  name="menu"
                  size={ACTION_GLYPH_RPX_NUM}
                  color="var(--color-muted-foreground)"
                />
              )}
            </View>
          </>
        }
        centerClassName={
          onActiveNav
            ? 'flex items-center justify-center gap-[40rpx]'
            : subtitle
              ? 'flex flex-col items-center justify-center'
              : 'flex items-center justify-center'
        }
        centerStyle={{
          ...CENTER_STYLE,
          // 标题层独立居中:覆盖整行,左右槽多宽都不影响屏幕几何中心
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          // weapp 没有 RN 的 box-none:整行覆盖层必须自身不命中,否则会盖住左侧菜单/返回钮
          pointerEvents: 'none',
        }}
        center={
          onActiveNav ? (
            <>
              {/* 中间:标题切换(每日资讯/排行榜) */}
              <View
                style={{ pointerEvents: 'auto', ...TITLE_SWITCH_CHIP_STYLE }}
                onClick={() => onActiveNav(0)}
                hoverClass="opacity-60"
              >
                <Text
                  style={{
                    color:
                      activeTitleIndex === 0
                        ? 'var(--color-primary)'
                        : 'var(--color-muted-foreground)',
                    fontSize: TITLE_FONT,
                    fontWeight:
                      activeTitleIndex === 0 ? FONT_WEIGHTS.semibold : FONT_WEIGHTS.regular,
                  }}
                >
                  {tt('NavBar.text1', '每日资讯')}
                </Text>
              </View>
              <View
                style={{ pointerEvents: 'auto', ...TITLE_SWITCH_CHIP_STYLE }}
                onClick={() => onActiveNav(1)}
                hoverClass="opacity-60"
              >
                <Text
                  style={{
                    color:
                      activeTitleIndex === 1
                        ? 'var(--color-primary)'
                        : 'var(--color-muted-foreground)',
                    fontSize: TITLE_FONT,
                    fontWeight:
                      activeTitleIndex === 1 ? FONT_WEIGHTS.semibold : FONT_WEIGHTS.regular,
                  }}
                >
                  {tt('ranking.title', '排行榜')}
                </Text>
              </View>
            </>
          ) : undefined
        }
        title={title}
        titleClassName="font-bold truncate"
        titleStyle={{ color: textColor, ...TITLE_STYLE }}
        subtitle={subtitle}
        subtitleStyle={{ color: textColor, ...SUBTITLE_STYLE }}
        rightClassName="flex flex-shrink-0 items-center gap-[8rpx]"
        rightStyle={{
          // 与左槽同一条几何口径:绝对贴右,不挤占标题层
          position: 'absolute',
          right: toUnit(NAVBAR_SIDE_PADDING_PX),
          top: 0,
          bottom: 0,
        }}
        right={
          <>
            {/* 右侧:反馈按钮 / 分类按钮 / 搜索按钮 / 加入社区群按钮(对齐原项目 navigationBars) */}
            {rightActions?.map((action, index) => (
              <NavBarActionButton key={index} action={action} />
            ))}
            {rightAction}
            {showFeedback ? (
              <Button
                variant="bare"
                ariaRole="button"
                ariaLabel={tt('setting.feedback', '意见反馈')}
                style={ACTION_BOX_STYLE}
                onClick={onFeedbackClick}
                hoverClass="opacity-60"
              >
                <LineIcon
                  name="message-circle"
                  size={ACTION_GLYPH_RPX_NUM}
                  color="var(--color-muted-foreground)"
                />
              </Button>
            ) : null}
            {showFenLei ? (
              <Button
                variant="bare"
                ariaRole="button"
                ariaLabel={tt('a11y.menu', '菜单')}
                style={ACTION_BOX_STYLE}
                onClick={onFenLeiClick}
                hoverClass="opacity-60"
              >
                <LineIcon
                  name="menu"
                  size={ACTION_GLYPH_RPX_NUM}
                  color="var(--color-muted-foreground)"
                />
              </Button>
            ) : null}
            {showSearch ? (
              <Button
                variant="bare"
                ariaRole="button"
                ariaLabel={tt('common.search', '搜索')}
                style={ACTION_BOX_STYLE}
                onClick={onSearchClick}
                hoverClass="opacity-60"
              >
                <LineIcon
                  name="search"
                  size={ACTION_GLYPH_RPX_NUM}
                  color="var(--color-muted-foreground)"
                />
              </Button>
            ) : null}
            {onJoinClick ? (
              <Button
                variant="bare"
                className="flex flex-shrink-0 items-center justify-center"
                style={{
                  // 侧按钮盒档(最小宽 + 定高)与同行图标钮、RN 的 actionBtn 同一份 spec 盒子;
                  // 原端内自写 height: rpx(48)=24px 是本文件里第二枚按钮盒档,收口到 spec 的 32。
                  ...ACTION_BOX_STYLE,
                  padding: '0 16rpx',
                  border: '2rpx solid var(--color-line-selected)',
                  borderRadius: rnRadiusFor.control,
                  background: 'var(--color-card)',
                }}
                onClick={onJoinClick}
                hoverClass="opacity-60"
                ariaRole="button"
                ariaLabel={joinText}
              >
                <LineIcon
                  name="user-plus"
                  size={ACTION_GLYPH_RPX_NUM}
                  color="var(--color-primary)"
                />
              </Button>
            ) : null}
          </>
        }
        trailing={
          notification ? (
            <View
              className="flex items-center justify-between px-[32rpx] py-[16rpx]"
              style={{ backgroundColor: 'var(--color-notification-bg)' }}
            >
              <Text
                className="flex-1 truncate text-label"
                style={{ color: 'var(--color-notification-text)' }}
              >
                {notification.text}
              </Text>
              {/* 关闭键载体 = 矢量(O81 票:原为字符 × 冒充图标);
                  尺寸沿用该元素原数值档 32rpx,色档沿用 var(--color-notification-text) 不变 */}
              <LineIcon
                ariaRole="button"
                ariaLabel={tt('a11y.close', '关闭')}
                name="x"
                size={32}
                color="var(--color-notification-text)"
                className="ml-[16rpx]"
                onClick={notification.onClose}
              />
            </View>
          ) : null
        }
      />
    )
  }

  // ===== 默认模式:fixed 顶部 + 返回按钮(兼容 distribution 等旧调用)=====
  // 状态栏占位走 core 的 leading 槽,行内左/中/右三槽承载返回键/标题/右文字;
  // 2026-11-24 悬浮条化:容器由横向 flex 改 flex-col —— 此前 leading 与 row 在横排下
  // 各自垂直居中,导航行实际从 statusBarHeight/2 起(陷进状态栏);同时 row 去掉 w-full,
  // 让左右 margin 生效而不溢出。绝对定位与命中块仍住本文件。
  return (
    <NavBarCore
      platform={NAVBAR_PLATFORM}
      containerClassName={
        sticky
          ? 'sticky top-none left-none right-none z-[1001] flex flex-col'
          : 'fixed top-none left-none right-none z-50 flex flex-col'
      }
      containerStyle={{
        ...chromeStyle,
        height: px(statusBarHeight + rowHeight),
      }}
      leading={<View style={{ height: px(statusBarHeight) }} />}
      rowClassName="relative flex items-center justify-center"
      rowStyle={{ height: px(rowHeight), ...dockRowStyle }}
      leftClassName="absolute left-sm flex items-center gap-[8rpx]"
      leftStyle={{
        ...rowBoxStyle,
        // 中槽标题层铺满整行,侧钮必须压在它之上才点得到
        zIndex: 2,
      }}
      left={
        <>
          {showBack ? <BackChevron onTap={handleBack} color={textColor} /> : null}
          {leftActions?.map((action, index) => (
            <NavBarActionButton key={index} action={action} />
          ))}
        </>
      }
      centerClassName={
        subtitle
          ? 'flex w-full flex-col items-center justify-center'
          : 'flex w-full items-center justify-center'
      }
      title={title}
      titleClassName="font-medium truncate max-w-[60%]"
      titleStyle={{ color: textColor, ...TITLE_STYLE }}
      subtitle={subtitle}
      subtitleStyle={{ color: textColor, ...SUBTITLE_STYLE }}
      rightClassName="absolute right-md flex items-center gap-[8rpx]"
      rightStyle={{
        ...rowBoxStyle,
        // 与左槽同一命中口径:侧钮压在中槽之上
        zIndex: 2,
      }}
      right={
        <>
          {rightActions?.map((action, index) => (
            <NavBarActionButton key={index} action={action} />
          ))}
          {rightAction}
          {rightText ? (
            /* 侧按钮盒子 = navbarActionBoxStyle(最小宽 28 + 定高 32 + 行内居中),与 RN 的 actionBtn
               同一条出口、同一份尺寸;端内只加自己的水平留白 px-2。 */
            <View
              className="px-sm"
              style={ACTION_BOX_STYLE}
              onClick={onRightClick}
              hoverClass="opacity-60"
            >
              {/* 侧按钮文字宽度上限与 RN 的 actionLabel 同一档(spec 60);truncate = RN 的 numberOfLines={1} */}
              <Text className="truncate" style={{ color: textColor, ...ACTION_LABEL_STYLE }}>
                {rightText}
              </Text>
            </View>
          ) : null}
        </>
      }
      trailing={
        notification ? (
          <View
            className="absolute left-none right-none flex items-center justify-between px-[32rpx] py-[16rpx]"
            style={{
              top: px(statusBarHeight + rowHeight),
              backgroundColor: 'var(--color-notification-bg)',
            }}
          >
            <Text
              className="flex-1 truncate text-label"
              style={{ color: 'var(--color-notification-text)' }}
            >
              {notification.text}
            </Text>
            {/* 关闭键载体 = 矢量(与上方 ai-home 同一处 × 同批收口);尺寸/色档同口径 */}
            <LineIcon
              ariaRole="button"
              ariaLabel={tt('a11y.close', '关闭')}
              name="x"
              size={32}
              color="var(--color-notification-text)"
              className="ml-[16rpx]"
              onClick={notification.onClose}
            />
          </View>
        ) : null
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
