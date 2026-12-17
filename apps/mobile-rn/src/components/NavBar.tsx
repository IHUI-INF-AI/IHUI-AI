// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * NavBar 顶部导航栏(mobile-rn 端)
 *
 * 对齐历史 Uniapp navigation-bars 组件(4 变体:index/indexa/indexb/indexc):
 * - 左侧:back 按钮(可选)+ leftActions(菜单/drawer/分类等,多按钮)
 * - 中间:title + 可选 subtitle(独立绝对居中层,不被左右槽挤压)
 * - 右侧:rightActions(搜索/设置/分类等,多按钮)+ rightAction(兼容旧 ReactNode)
 * - sticky 支持(对齐 Uniapp viscosity,position:sticky + top:0 + zIndex)
 * - 不自绘背景、不画底边线:整条玻璃面由 `NavChrome` 画,本组件只排行内内容;
 *   背景/描边/圆角/阴影与底部 TabBar 同源(theme/bar-surface.ts)
 * - 状态栏:顶距由 App.tsx 的 SafeAreaView 单点注入,本组件不再自加(否则双份)
 */
import { type ComponentType, type ReactNode } from 'react'
import {
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { AppImage, Button, Tappable } from '@ihui/ui-native'
import { currentRnTheme, tokens } from '../theme/active-tokens'
import { ICON_SIZES, FONT_WEIGHTS, rnCssColor } from '@ihui/design-tokens'
import { Menu, MessageCircle, Search, X } from 'lucide-react-native'
import type { AppIcon } from '@ihui/types'
import { BackChevron } from '@ihui/rn-app'
import {
  NAVBAR_ACTION_GLYPH_PX,
  NAVBAR_ACTION_LABEL_FONT_PX,
  NAVBAR_ACTION_LABEL_MAX_WIDTH_PX,
  NAVBAR_CENTER_MIN_WIDTH_PX,
  NAVBAR_ROW_HEIGHT_PX,
  NAVBAR_ROW_HEIGHT_SUBTITLE_PX,
  NAVBAR_SIDE_PADDING_PX,
  NAVBAR_SIDE_PLACEHOLDER_PX,
  NAVBAR_SUBTITLE_FONT_PX,
  NAVBAR_SUBTITLE_MARGIN_TOP_PX,
  NAVBAR_TITLE_FONT_PX,
  NAVBAR_TITLE_MAX_WIDTH_PX,
  navbarActionBoxStyle,
} from '@ihui/shared/ui/navbar-spec'
import { NavBarCore, type NavBarCoreBoxProps, type NavBarCoreTextProps } from '@ihui/shared/ui'
import { useI18n } from '../i18n'
import { rnSpacing } from '@ihui/design-tokens'
import { UpdateReadyMini } from './UpdateReadyMini'
export interface NavBarAction {
  /** emoji 字符 / 图片 URL(http:// / / 开头)/ lucide 图标组件引用(统一图标) */
  icon: AppIcon | string
  label?: string
  /** 无障碍朗读标签(纯图标按钮无可见 label 时用它保留语义,2026-10-15 抽屉钮去文字化) */
  a11yLabel?: string
  onPress: () => void
}

export interface NavBarNotification {
  text: string
  onClose?: () => void
}

export interface NavBarProps {
  title?: string
  subtitle?: string
  onBack?: () => void
  /** 左侧额外按钮(菜单/drawer),渲染在 back 之后 */
  leftActions?: ReadonlyArray<NavBarAction>
  /** 右侧多按钮(搜索/设置/分类等) */
  rightActions?: ReadonlyArray<NavBarAction>
  /** 兼容旧 API:单个 rightAction ReactNode */
  rightAction?: ReactNode
  /** sticky 支持(对齐 Uniapp viscosity) */
  sticky?: boolean
  // ===== B 组收口:与小程序端同名同义的离散槽位(2026-11-04)=====
  /** 是否展示返回键(默认 true;仅 default 变体消费) */
  showBack?: boolean
  /** 顶栏底色覆盖(不传则保持"不自绘背景"的既有版面) */
  bgColor?: string
  /** 标题/副标题/右文字墨迹覆盖(不传则走主题档) */
  textColor?: string
  /** 右侧文字按钮(与小程序端 rightText 同槽) */
  rightText?: string
  onRightClick?: () => void
  /** 行下通知条(与小程序端同一结构) */
  notification?: NavBarNotification
  /** 'ai-home' = 粘性 + 左菜单 + 标题切换 + 右功能钮 + 通知条 */
  variant?: 'default' | 'ai-home'
  onMenuClick?: () => void
  onJoinClick?: () => void
  /** 菜单按钮文字/图片覆盖(不传用 Menu 矢量图标) */
  menuIcon?: string
  joinText?: string
  showFenLei?: boolean
  onFenLeiClick?: () => void
  showSearch?: boolean
  onSearchClick?: () => void
  showFeedback?: boolean
  onFeedbackClick?: () => void
  /** 返回首页按钮(ai-home 左槽,与返回上一页区分) */
  onPack?: () => void
  /** ai-home 模式:标题切换当前索引(0=每日资讯,1=排行榜) */
  activeTitleIndex?: number
  /** ai-home 模式:标题切换回调(接收索引) */
  onActiveNav?: (index: number) => void
}

/// 行高/侧占位/按钮盒/字号不在本文件取数 —— 唯一源是 @ihui/shared/ui/navbar-spec(与小程序端同档);
/// RN 单位是 dp,与逻辑 px 1:1,故换算取恒等。hitSlop 是 RN 独有命中扩张通道(waiver,数值对齐)。
/// 返回键本体走共享 `<BackChevron>`(与小程序端 NavBar 同一个核心),本文件不再自绘箭头与方块。
const ACTION_HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 4 } as const

/**
 * 标题/侧钮文字在大字号下的可用宽度。
 *
 * 150 / 60 是 1× 字号下的跨端截断档;系统字号 200% 时文字实际排版宽度翻倍,
 * 仍按 1× 档截断就会出省略号 —— 这是可访问性缺陷,不是跨端几何档。
 * 这里只把「可用多少屏宽」按视口算出来(标题至多 240,侧钮文字至多 140),
 * 1× 字号下实际文字远小于该上限,渲染不变;2× / 浏览器放大时按屏宽让位,
 * 不再制造 `…`。侧槽仍是绝对定位,标题区左右各留 72 的安全边。
 */
const TITLE_MAX_WIDTH_FLOOR_PX = NAVBAR_TITLE_MAX_WIDTH_PX
const ACTION_LABEL_MAX_WIDTH_FLOOR_PX = NAVBAR_ACTION_LABEL_MAX_WIDTH_PX

/**
 * 标题可用宽:默认 62% 屏宽;右槽有带文字的动作时收到 42%。
 *
 * 2026-12-16 真机(排名详情页):标题「用户3765218182」+ 右槽「历史榜单」(图标+4 字)
 * 撞在一起 —— 62% 宽的中槽压到了绝对定位的右槽上,文字和按钮叠印。
 * 中槽是绝对居中的,唯一能让位的地方就是这行宽度;右槽带文字时按 42% 收窄,
 * 3 个汉字以上的标题会自然出省略号,而不是骑到按钮上。只带图标时不变。
 */
function titleMaxWidthFor(viewportWidth: number, hasLabeledRightAction = false): number {
  const ratio = hasLabeledRightAction ? 0.42 : 0.62
  return Math.max(TITLE_MAX_WIDTH_FLOOR_PX, Math.min(240, Math.round(viewportWidth * ratio)))
}
function actionLabelMaxWidthFor(viewportWidth: number): number {
  return Math.max(ACTION_LABEL_MAX_WIDTH_FLOOR_PX, Math.min(140, Math.round(viewportWidth * 0.35)))
}

/// 骨架唯一源在 @ihui/shared/ui/navbar-core;本端只注入 RN 原语与样式/内容槽。
/// 行高、左右槽、标题/副标题字号与主题色仍全部住在本文件,核心不重取数。
function CoreBox({ style, children }: NavBarCoreBoxProps<StyleProp<ViewStyle>, string>) {
  return <View style={style}>{children}</View>
}

function CoreText({
  style,
  numberOfLines,
  children,
}: NavBarCoreTextProps<StyleProp<TextStyle>, string>) {
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {children}
    </Text>
  )
}

const NAVBAR_PLATFORM = { Box: CoreBox, Text: CoreText }

/**
 * RN 类型 position 不含 'sticky'(StyleSheetTypes.d.ts 仅声明 'absolute'|'relative'|'static'),
 * 但 RN 0.71+ 运行时原生层支持 position:'sticky'(主要在 ScrollView 上下文生效)。
 * 用 as unknown as ViewStyle 绕过类型检查;运行时 RN 原生层处理 'sticky'。
 */
const STICKY_STYLE = { position: 'sticky', top: 0, zIndex: 1001 } as unknown as ViewStyle

function isImageUrl(icon: string): boolean {
  return icon.startsWith('http') || icon.startsWith('/') || icon.startsWith('file:')
}

export function NavBar({
  title,
  subtitle,
  onBack,
  leftActions,
  rightActions,
  rightAction,
  sticky = false,
  showBack = true,
  bgColor,
  textColor,
  rightText,
  onRightClick,
  notification,
  variant = 'default',
  onMenuClick,
  onJoinClick,
  menuIcon,
  joinText,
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
  const { t } = useI18n()
  const { width: viewportWidth, fontScale } = useWindowDimensions()
  // 右槽带文字(动作带 label / rightText)时中槽让位,避免标题与按钮叠印(见 titleMaxWidthFor 注释)
  const hasLabeledRightAction =
    rightText !== undefined || (rightActions ?? []).some((action) => Boolean(action.label))
  const titleMaxWidth = titleMaxWidthFor(viewportWidth, hasLabeledRightAction)
  const actionLabelMaxWidth = actionLabelMaxWidthFor(viewportWidth)
  const largeText = fontScale >= 1.5
  // 2× 字号下右侧多个带文字按钮会把中槽挤穿:只保留图标,语义交给 a11yLabel。
  const hideActionLabels = largeText && (rightActions?.length ?? 0) >= 2
  // 6 字以上标题在 2× 下居中会与右槽重叠:改为靠左起排,给右槽让出确定宽度。
  const startAlignTitle = largeText && (title?.length ?? 0) >= 6
  const aiHome = variant === 'ai-home'
  const showTitleSwitch = aiHome && onActiveNav !== undefined
  const contentHeight = subtitle ? NAVBAR_ROW_HEIGHT_SUBTITLE_PX : NAVBAR_ROW_HEIGHT_PX
  const ink = textColor ?? tokens.text.primary
  const subInk = textColor ?? tokens.text.secondary
  const showBackButton = !aiHome && showBack !== false && onBack !== undefined
  const menuButton = aiHome || onMenuClick !== undefined || menuIcon !== undefined
  const hasLeftContent =
    showBackButton || onPack !== undefined || menuButton || (leftActions?.length ?? 0) > 0
  const hasRightContent =
    (rightActions?.length ?? 0) > 0 ||
    rightAction !== undefined ||
    rightText !== undefined ||
    showFeedback === true ||
    showFenLei === true ||
    showSearch === true ||
    onJoinClick !== undefined

  const notificationNode = notification ? (
    <View
      style={[
        styles.notification,
        { backgroundColor: rnCssColor(currentRnTheme(), 'notificationBg') },
      ]}
    >
      <Text
        style={[
          styles.notificationText,
          { color: rnCssColor(currentRnTheme(), 'notificationText') },
        ]}
        numberOfLines={1}
      >
        {notification.text}
      </Text>
      <Tappable
        onPress={notification.onClose}
        hitSlop={ACTION_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
        style={styles.notificationClose}
      >
        <X size={ICON_SIZES.md} color={rnCssColor(currentRnTheme(), 'notificationText')} />
      </Tappable>
    </View>
  ) : null

  /* 中间:title + subtitle(独立绝对居中层)。
     2026-09-23 修复 P1:两侧功能图标过多压缩标题空间,"智汇AI" 4 字在 18px 下被截断为"智汇..."。
     2026-11-23 真居中:标题层不再参与左右槽的 flex 分配 —— 早先 flex:1 时标题中点在
     「左槽之后、右槽之前」的剩余空间里,偏移量 =(左槽宽 − 右槽宽)/2(首页实测左偏 42dp)。
     下限与截断上限都不再写在本文件:唯一源是 navbar-spec 的
     NAVBAR_CENTER_MIN_WIDTH_PX / NAVBAR_TITLE_MAX_WIDTH_PX,小程序端取的是同一对档。 */
  return (
    <NavBarCore
      platform={NAVBAR_PLATFORM}
      containerStyle={[
        styles.container,
        aiHome || sticky ? STICKY_STYLE : null,
        bgColor ? { backgroundColor: bgColor } : null,
      ]}
      rowStyle={[styles.row, { height: contentHeight }]}
      leftStyle={styles.leftSection}
      left={
        <>
          {onPack ? (
            <BackChevron
              onPress={onPack}
              label={t('common.back')}
              colorScheme={currentRnTheme()}
              color={textColor}
            />
          ) : null}
          {onBack && showBack !== false ? (
            <BackChevron
              onPress={onBack}
              label={t('common.back')}
              colorScheme={currentRnTheme()}
              color={textColor}
            />
          ) : null}
          {menuButton ? (
            <NavBarActionButton
              action={{
                icon: menuIcon ?? Menu,
                onPress: onMenuClick ?? (() => {}),
                a11yLabel: t('common.menu'),
              }}
            />
          ) : null}
          {/* “一会再说”后的重启小钮：菜单钮右侧，和桌面蓝胶囊同源。 */}
          <UpdateReadyMini />
          {leftActions?.map((action, index) => (
            <NavBarActionButton key={index} action={action} />
          ))}
          {!hasLeftContent ? <View style={styles.sidePlaceholder} /> : null}
        </>
      }
      centerStyle={[
        styles.center,
        showTitleSwitch ? styles.centerSwitch : null,
        startAlignTitle ? styles.centerStart : null,
      ]}
      center={
        showTitleSwitch ? (
          <>
            <Tappable
              onPress={() => onActiveNav?.(0)}
              hitSlop={ACTION_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={t('NavBar.text1')}
              style={styles.titleSwitchChip}
            >
              <Text
                style={[
                  styles.titleSwitchText,
                  activeTitleIndex === 0
                    ? styles.titleSwitchTextActive
                    : styles.titleSwitchTextIdle,
                ]}
                numberOfLines={1}
              >
                {t('NavBar.text1')}
              </Text>
            </Tappable>
            <Tappable
              onPress={() => onActiveNav?.(1)}
              hitSlop={ACTION_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={t('ranking.title')}
              style={styles.titleSwitchChip}
            >
              <Text
                style={[
                  styles.titleSwitchText,
                  activeTitleIndex === 1
                    ? styles.titleSwitchTextActive
                    : styles.titleSwitchTextIdle,
                ]}
                numberOfLines={1}
              >
                {t('ranking.title')}
              </Text>
            </Tappable>
          </>
        ) : undefined
      }
      title={title}
      titleStyle={[
        styles.title,
        startAlignTitle ? styles.titleStart : null,
        { color: ink, maxWidth: titleMaxWidth },
      ]}
      subtitle={subtitle}
      subtitleStyle={[styles.subtitle, { color: subInk }]}
      rightStyle={styles.rightSection}
      right={
        <>
          {showFeedback ? (
            <NavBarActionButton
              action={{
                icon: MessageCircle,
                onPress: onFeedbackClick ?? (() => {}),
                a11yLabel: t('NavBar.feedback'),
              }}
            />
          ) : null}
          {showFenLei ? (
            <NavBarActionButton
              action={{
                icon: Menu,
                onPress: onFenLeiClick ?? (() => {}),
                a11yLabel: t('NavBar.fenlei'),
              }}
            />
          ) : null}
          {showSearch ? (
            <NavBarActionButton
              action={{
                icon: Search,
                onPress: onSearchClick ?? (() => {}),
                a11yLabel: t('common.search'),
              }}
            />
          ) : null}
          {onJoinClick ? (
            <Button
              variant="secondary"
              size="touch"
              onPress={onJoinClick}
              hitSlop={ACTION_HIT_SLOP}
              style={styles.joinButton}
            >
              <Text style={styles.joinButtonText} numberOfLines={1}>
                {joinText ?? t('NavBar.z1')}
              </Text>
            </Button>
          ) : null}
          {rightActions?.map((action, index) => (
            <NavBarActionButton key={index} action={action} showLabel={!hideActionLabels} />
          ))}
          {rightAction ? <View style={styles.legacyRight}>{rightAction}</View> : null}
          {rightText ? (
            <Button
              variant="ghost"
              size="mini"
              onPress={onRightClick}
              hitSlop={ACTION_HIT_SLOP}
              style={styles.rightTextBtn}
              accessibilityLabel={rightText}
            >
              <Text
                style={[styles.actionLabel, { color: ink, maxWidth: actionLabelMaxWidth }]}
                numberOfLines={1}
              >
                {rightText}
              </Text>
            </Button>
          ) : null}
          {!hasRightContent ? <View style={styles.sidePlaceholder} /> : null}
        </>
      }
      trailing={notificationNode}
    />
  )
}

interface NavBarActionButtonProps {
  action: NavBarAction
  /** 大字号下侧槽空间不足时只留图标;语义仍由 a11yLabel 保留 */
  showLabel?: boolean
}

function NavBarActionButton({ action, showLabel = true }: NavBarActionButtonProps) {
  const { width: viewportWidth } = useWindowDimensions()
  const labelMaxWidth = actionLabelMaxWidthFor(viewportWidth)
  const renderIcon = (): ReactNode => {
    if (typeof action.icon === 'string') {
      if (isImageUrl(action.icon)) {
        return (
          <AppImage source={{ uri: action.icon }} style={styles.actionImage} resizeMode="contain" />
        )
      }
      return (
        <Text style={styles.actionEmoji} allowFontScaling={false}>
          {action.icon}
        </Text>
      )
    }
    // AppIcon 窄类型只声明 size/color;lucide 图标本体支持 strokeWidth,这里局部放宽到含线宽档,
    // 不改共享 AppIcon 契约。线宽统一(2026-12-09):抽屉钮自绘 1.75、lucide 默认 2,并排粗细可辨,
    // 侧钮压到同一档,与 iOS 导航图标观感对齐(web 侧 lucide 用默认 2,不跨端迁就)。
    const Icon = action.icon as ComponentType<{
      size?: number
      color?: string
      strokeWidth?: number
    }>
    return <Icon size={NAVBAR_ACTION_GLYPH_PX} color={tokens.text.medium} strokeWidth={1.75} />
  }
  return (
    <Button
      variant="ghost"
      size="mini"
      onPress={action.onPress}
      style={styles.actionBtn}
      accessibilityLabel={action.a11yLabel ?? action.label}
    >
      {renderIcon()}
      {showLabel && action.label ? (
        <Text style={[styles.actionLabel, { maxWidth: labelMaxWidth }]} numberOfLines={1}>
          {action.label}
        </Text>
      ) : null}
    </Button>
  )
}

/// 2026-11-24:整条顶栏改为玻璃面(NavChrome 绘制),行内可交互件不再各自套白色底片,
/// 只有「加入群」保留独立 CTA 描边;标题、返回键、侧钮直接坐在玻璃上。
/** 长标题起始缩进的额外让位 34:由间距 token 派生(32+2),与侧内边距相加消费。 */
const NAVBAR_CENTER_START_EXTRA = rnSpacing['3xl'] + rnSpacing['2xs']

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  row: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  leftSection: {
    position: 'absolute',
    left: NAVBAR_SIDE_PADDING_PX,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  center: {
    // 标题层独立居中:不参与左右槽的流式分配,两端槽宽不等也保持屏幕几何中心。
    // 早先是 flex:1 夹在两侧之间,偏移量 = (左槽宽 - 右槽宽)/2 —— 首页实测左偏 42dp。
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // 标题区下限唯一源 navbar-spec(2026-09-23 P1 定格 80);小程序端标题容器取同一档的 rpx 投影
    minWidth: NAVBAR_CENTER_MIN_WIDTH_PX,
    // 覆盖整行但自身不接收点击:侧钮仍可穿透点到
    pointerEvents: 'box-none',
  },
  // ai-home 首页标题切换(每日资讯/排行榜):与小程序端同一套中心双标签与激活态。
  centerSwitch: {
    flexDirection: 'row',
    gap: rnSpacing.xl,
  },
  titleSwitchChip: {
    height: 28,
    paddingHorizontal: rnSpacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSwitchText: {
    fontSize: NAVBAR_TITLE_FONT_PX,
  },
  titleSwitchTextActive: {
    color: tokens.brand.DEFAULT,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  titleSwitchTextIdle: {
    color: tokens.text.secondary,
    fontWeight: FONT_WEIGHTS.regular,
  },
  // 2× 字号 + 长标题:让标题从左侧按钮之后起排,避免与右侧操作区在屏心相撞。
  centerStart: {
    alignItems: 'flex-start',
    paddingLeft: NAVBAR_SIDE_PADDING_PX + NAVBAR_CENTER_START_EXTRA,
  },
  titleStart: {
    textAlign: 'left',
  },
  title: {
    // 字号唯一源 navbar-spec(2026-09-23 P1 定格 16,防"智汇AI"截断;与小程序端同档)
    fontSize: NAVBAR_TITLE_FONT_PX,
    // 截断上限唯一源 navbar-spec:小程序 ai-home 标题就是这一档(原 rpx(300) = 150px)
    maxWidth: NAVBAR_TITLE_MAX_WIDTH_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    // 2026-11-24:玻璃整条已由 NavChrome 绘制,标题不再单独套胶囊底片,只保留居中与截断。
    overflow: 'hidden',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: NAVBAR_SUBTITLE_FONT_PX,
    color: tokens.text.secondary,
    marginTop: NAVBAR_SUBTITLE_MARGIN_TOP_PX,
  },
  rightSection: {
    position: 'absolute',
    right: NAVBAR_SIDE_PADDING_PX,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: NAVBAR_SIDE_PLACEHOLDER_PX,
    gap: rnSpacing.xs,
  },
  legacyRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  sidePlaceholder: {
    width: NAVBAR_SIDE_PLACEHOLDER_PX,
  },
  // ===== B 组收口:ai-home 槽位 / 通知条(与小程序端同名同义)=====
  joinButton: {
    // 2026-12-14 收编:原手写 1.5px 品牌强调描边 + 卡底,与其余次按钮不是一张脸;
    // 形状统一取 secondary/touch(44,正好等于 NAVBAR_ROW_HEIGHT_PX),只留宽度与内边距。
    minWidth: NAVBAR_SIDE_PLACEHOLDER_PX,
    paddingHorizontal: rnSpacing.sm,
  },
  joinButtonText: {
    fontSize: NAVBAR_ACTION_LABEL_FONT_PX,
    color: tokens.brand.DEFAULT,
    fontWeight: FONT_WEIGHTS.bold,
  },
  rightTextBtn: {
    ...navbarActionBoxStyle((px: number) => px),
    paddingHorizontal: rnSpacing['xs-loose'],
    justifyContent: 'center',
    flexShrink: 0,
  },
  notification: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // 通知条与页头/内容同一条垂直边线(2026-12-14):走 navbar-spec 的侧边档,不再自成 16
    paddingHorizontal: NAVBAR_SIDE_PADDING_PX,
    paddingVertical: rnSpacing.sm,
  },
  notificationText: {
    flex: 1,
    fontSize: NAVBAR_SUBTITLE_FONT_PX,
  },
  notificationClose: {
    // 对齐小程序 ml-[16rpx] = 8px 的真实档位(原 md=12 为跨端多出的一处差异)
    marginLeft: rnSpacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: {
    // 盒宽/盒高/居中唯一源 navbar-spec;gap 与内边距是"图标+文字"并排的端内布局,不是跨端档
    ...navbarActionBoxStyle((px: number) => px),
    paddingHorizontal: rnSpacing['xs-loose'],
    gap: rnSpacing.xs,
    // 2× 字号下文字变宽,侧钮不得被右槽压扁成「意...」;按内容撑开,优先保住完整文案。
    flexShrink: 0,
  },
  actionImage: {
    width: NAVBAR_ACTION_GLYPH_PX,
    height: NAVBAR_ACTION_GLYPH_PX,
  },
  actionEmoji: {
    fontSize: NAVBAR_ACTION_GLYPH_PX,
    color: tokens.text.primary,
    lineHeight: NAVBAR_ACTION_GLYPH_PX + 2,
    includeFontPadding: false,
  },
  actionLabel: {
    fontSize: NAVBAR_ACTION_LABEL_FONT_PX,
    color: tokens.text.primary,
    // 侧按钮文字宽度上限唯一源 navbar-spec;小程序端的 rightText 取同一档(不再是"只有 RN 有上限")
    maxWidth: NAVBAR_ACTION_LABEL_MAX_WIDTH_PX,
  },
})

export default NavBar
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
