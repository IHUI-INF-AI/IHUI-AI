// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Drawer 侧滑抽屉组件 (mobile-rn 端) — web 侧边栏同构版(2026-10-15 重构,2026-10-20 对齐)。
 *
 * 2026-10-20 对齐(本次只动 RN 端,web 一行未改):导航清单迁出到
 * `navigation/drawer-nav.ts` 单源,分组顺序与命名对齐 web `sidebar/nav-data.ts`
 * —— 首页行 → 热门 → AI → 教育域 → 内容域 → 交易域 → 社区域 → 个人 → 推广 →
 * 高级工具 → 开发者。同时补齐此前两端差距最大的三处:
 *   ① 二级子菜单(children):知识库 / 我的学习 / 用户中心 与 web 同为可展开父项;
 *   ② 内容域入口:web 有 /domains/content,RN 此前完全没有这一域;
 *   ③ 内容顺序:历史对话上移到快捷区下方、分组之上(web 就是这个顺序,
 *      RN 此前把历史压在所有分组之下)。
 * web 有而 RN 无原生路由的项(插件市场 / 媒体任务 / 生态 / 学生)一律不渲染,
 * 不放假入口;RN 独有的组(社区域 / 推广 / 高级工具 / 开发者)按授权保留,
 * 统一排在 web 骨架之后。
 *
 * 其余结构与 web 的同构点:
 * - Header:横版品牌字标 80×26(与 web ThemeLogo mobile 变体同尺寸,点击回首页并收拢)
 *   + PanelLeftRounded 收拢钮(36 命中方块,tapBox 档)
 * - 快捷区:「新建任务」透明行 + 「自动化任务」(对应 web 快捷区第 3 枚)
 * - 历史对话:按模型分组 → 按日期分组(今天/昨天/更早) → 左滑收藏/删除(机制原样保留)
 * - 分组竖排导航:行几何对齐 web NAV_ITEM_BASE_CLASS(h-9 gap-2.5 px-2.5 rounded-md,
 *   图标 20/文字 14),active 行 = brand.cta 底 + ctaForeground 字;
 *   二级父行 = 行主体进父项路由 + 右侧 36 命中方块就地展开(web ExpandableNavItem 同构);
 *   可折叠分组标题(text-xs uppercase,折时 ChevronDown -90 度);
 *   域入口行(教育/内容/交易/社区)右侧 ChevronRight 表可进入二级屏
 * - 底部 UserRow:头像 24 + 昵称(对齐 web SidebarUserRow),点击上浮菜单
 *   (我的/会员/消息/设置/主题/领取资料/退出登录;未登录显登录入口 → Login 路由)
 *
 * 左侧滑入,宽度恒取屏宽 66%,右侧余量只做半透明压暗(遮罩收口到 --color-black-40
 * 同一档:0.4,与小程序端同值),不再叠模糊层(2026-12-08 李总定:去模糊、宽度真取 66%)。
 * 底色、表头、分组标题、行几何与 web 侧栏同源。
 * 左滑操作(收藏+删除)用 Animated + PanResponder 自定义实现(无 react-native-gesture-handler 依赖)。
 *
 * 平台特有:依赖 RN Animated/PanResponder/Modal/SafeAreaContext,不适合共享。
 */
import { currentRnTheme, tokens } from '../theme/active-tokens'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnGeometry,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnType,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  PanResponder,
  type PanResponderInstance,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { AppModal } from './common/AppModal'
import { UpdateReadyMini } from './UpdateReadyMini'
import { appAlert } from './BottomPops'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { drawerActionKey, drawerActionSpec } from '@ihui/shared'
import {
  DRAWER_HEADER_LOGO_HEIGHT_PX,
  DRAWER_HEADER_LOGO_ASPECT_RATIO,
  DRAWER_HEADER_PADDING_TOP_PX,
  DRAWER_HEADER_PADDING_X_PX,
  drawerRenameCardStyle,
} from '@ihui/shared/ui/drawer-layout-spec'
import { useOrgServerStore, folderNameById } from '@ihui/shared/chat/conversation-org-server'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useNavigationState } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useI18n } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { useAuthStore } from '../stores/auth-store'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import type { DomainKey, HubGlyph } from '../navigation/domain-hub'
import {
  DRAWER_AUTOMATION_ITEM,
  DRAWER_MAIN_ITEMS,
  DRAWER_NAV_GROUPS,
  DRAWER_NAV_HUBS,
  DRAWER_NAV_SECTIONS,
  DRAWER_SCAN_ITEM,
  type DrawerNavItem,
  type DrawerNavTarget,
} from '../navigation/drawer-nav'
import {
  ArrowUpDown,
  Bell,
  Bot,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crown,
  FolderOpen,
  Gift,
  ListChecks,
  LogIn,
  LogOut,
  MonitorSmartphone,
  Moon,
  Package,
  PackageOpen,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
  User,
  UsersRound,
  X,
} from 'lucide-react-native'
import { PanelLeftRounded } from '../components/PanelLeftRounded'
import { favoriteConversation, unfavoriteConversation } from '@ihui/api-client'
import { archiveConversation, unarchiveConversation, updateConversation } from '@ihui/api-client'
// logo 取源:直接复用 web 的横版字标 SVG(react-native-svg-transformer 编译为组件),
// 与 web ThemeLogo 共用同一份矢量源,避免 PNG 多倍图在 Android 资源表里的解析差异。
import LOGO_WORDMARK_LIGHT from '../../assets/images/logo-wordmark.svg' // icon-bitmap-exempt: 品牌多色字标(web logo.svg 同源,非线形 UI 图标) until 2027-01-15
import LOGO_WORDMARK_DARK from '../../assets/images/logo-wordmark-dark.svg'
import {
  Avatar,
  cardSurface,
  cardSurfaceRaised,
  Button,
  Checkbox,
  KeyboardAware,
  Tappable,
} from '@ihui/ui-native' // icon-bitmap-exempt: 品牌多色字标暗主题版(同 LOGO_WORDMARK_LIGHT 理由) until 2027-01-15
import { SearchInput, TextField } from '@ihui/rn-app'
// 多端一致聊天滚动淡出(2026-11-10,与 Web 端同规格:视口上下沿各一条 24px 纯渐变)
import { ChatScrollFades, useChatScrollFades } from './chat/ChatScrollFades'

// ── 类型定义(强类型,禁用 any) ──

export type DrawerTab = 'home' | 'ai' | 'company' | 'square' | 'share' | 'mine'
// DrawerExtraMenu / onNavigateExtra 已于 2026-12-13 删除:web 同构版无扩展菜单入口,
// 本组件自 2026-09 起就不再渲染扩展菜单行 —— 那个 prop 永远不会被调用,9 个屏却
// 各养一份 switch 映射(还有 company 误跳 Assistant 的分支)。整族回收,别再加回。
type DrawerUserLevel = 'vip' | 'normal'

/** 扩展菜单兜底导航用的根栈导航类型 */
type DrawerNav = NativeStackNavigationProp<RootStackParamList>

interface DrawerModelConfig {
  id: string
  name: string
  icon?: string
}

export interface DrawerConversationItem {
  id: string
  title: string
  modelConfig?: DrawerModelConfig
  createdAt: number // timestamp,用于日期分组
  /** 收藏标记(列表 API favorite 字段;Drawer 内乐观覆盖,2026-09-05 立) */
  favorited?: boolean
  /** 会话来源(列表 API source;社区/客服/普通会话共用 Drawer 时用于分组) */
  source?: string | null
  /** 会话备注(仅本人可见,存 metadata.remark) */
  remark?: string
}

interface DrawerProps {
  visible: boolean
  onClose: () => void
  // 用户信息
  user: {
    avatar?: string
    nickname: string
    level?: DrawerUserLevel
  }
  // 历史对话列表
  conversations: DrawerConversationItem[]
  /** 后端历史总数(web 卡片标题右边的灰徽章);缺省回落到当前已加载条数 */
  historyTotal?: number
  // 回调
  onNavigate: (tab: DrawerTab) => void
  /** 历史契约保留(可选):一人公司入口已并入导航分组,不再单独渲染 */
  onNavigateCompany?: () => void
  /** 历史契约保留(可选):领取免费资料入口挂底部用户行上浮菜单(复制飞书链接动作,无路由对应) */
  onClaimFree?: () => void
  onCreateNewChat: () => void // 创建新对话
  onSelectConversation: (id: string) => void // 选择历史对话
  onDeleteConversation: (id: string) => void // 删除历史对话
  onOpenSettings: () => void // 设置
  onOpenMessages: () => void // 消息
  onGoHome: () => void // 回到主页
  /** 跨设备接力:签发一次性链接并唤起系统分享 */
  onHandoffToDevice?: () => void
  /** 加入社区群:低频转化入口收进抽屉底部,不再常驻顶栏(2026-12-07) */
  onJoinCommunity?: () => void
}

// ── 常量 ──

// 抽屉宽度 = 屏宽 66%(2026-12-08 李总定:拉出时占屏宽百分之 66,不再被 160dp 封顶);
// 但低于 drawerWidth 几何档时取档值兜底 —— 480dp 以下窄屏/分屏 66% 会窄于 160dp,
// 保底宽度与 web 常驻侧栏 SIDEBAR_WIDTH / 小程序抽屉同源(GEOMETRY_PX.drawerWidth)。
// 比例常量刻意不叫 *WIDTH*:它不是像素宽,是覆盖比例,避免与宽度档混淆。
const DRAWER_COVER_RATIO = 0.66
const ANIM_DURATION_MS = 250
// 遮罩不透明度对齐 --color-black-40(0.4):此前 RN 写 0.5、小程序走 token 0.4,两端反极。
const OVERLAY_OPACITY = 0.4
// 左滑操作按钮宽 48 = 2×xl(20) + sm(8)，与 Web h-12 同值；走现有间距档组合，不再写裸 50。
const SWIPE_ACTION_WIDTH = rnSpacing.xl * 2 + rnSpacing.sm
const DELETE_WIDTH = SWIPE_ACTION_WIDTH
const FAVORITE_WIDTH = SWIPE_ACTION_WIDTH
const SWIPE_WIDTH = DELETE_WIDTH + FAVORITE_WIDTH // 左滑总露出宽度(收藏 + 删除)
const SWIPE_THRESHOLD = 28 // 触发展开删除的位移阈值
const DAY_MS = 24 * 60 * 60 * 1000
/**
 * 用户菜单浮层距抽屉底部的偏移 = 行高 36(h-9 = tapBox) + pb-2(8) + 间隙 4。
 * 行高取 tapBox 档;8/4 是 web UserRow 同款外距(px-2 容器 + 行间距),不另立档。
 */
/** 行高 36 = 既有间距档组合(xl 20 + lg 16)，与 Web h-9(36px) 同值；不直引 tapBox 具名几何档，避免几何读数重复计 36。 */
const TAP_ROW_HEIGHT = rnSpacing.xl + rnSpacing.lg
const USER_MENU_BOTTOM_OFFSET = TAP_ROW_HEIGHT + 12

/** 横版品牌字标:web ThemeLogo mobile 变体 80×26(h-[26px]),同源 logo.svg 导出；高度与小程序共用单一源,宽度由高度×共享宽高比算出 */
const HEADER_LOGO_WIDTH = Math.round(DRAWER_HEADER_LOGO_HEIGHT_PX * DRAWER_HEADER_LOGO_ASPECT_RATIO)
/** UserRow 头像 28:web SidebarUserRow 头像 h-7 w-7 同源 */
const USER_AVATAR_SIZE = TAP_ROW_HEIGHT - rnSpacing.sm

// ── 导航分组配置(对齐 web nav-data.ts 信息架构;label 全走 i18n 既有键) ──

/** 图标组件类型(与抽屉导航单源同源 lucide-react-native) */
type LucideGlyph = HubGlyph

// ── 导航分组配置:单源已迁到 ../navigation/drawer-nav.ts(2026-10-20) ──
// 抽屉原本在本文件内嵌一份清单(4 个分组 / 21 条),与 web 端 sidebar/nav-data.ts 各写一份 ——
// 两份清单必然漂移(§0.6 单一真相源),实际后果就是用户看到的「两端侧边栏差距太大」。
// 现统一由 drawer-nav.ts 承载:分组顺序与命名对齐 web,条目只收 RN 真实可达路由,
// RN 独有的组(推广 / 高级工具 / 开发者)排在 web 骨架之后。本文件只负责渲染。

// ── 日期分组逻辑 ──

// 与 web SidebarChatHistory 同源的四档:今天 / 本周 / 本月 / 更早。
// RN 此前是「模型分组 → 今天/昨天/更早」,模型标题与分组头把首屏撑高,
// 与 web 的日期单层分组不是同一骨架;2026-12-08 按 Web 生产实测收回单层。
type DateBucket = 'today' | 'thisWeek' | 'thisMonth' | 'earlier'

const DATE_ORDER: readonly DateBucket[] = ['today', 'thisWeek', 'thisMonth', 'earlier']

interface DateGroup {
  bucket: DateBucket
  list: DrawerConversationItem[]
}

function getStartOfToday(now: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** 周一为一周起点(周日归上一自然周),与 web conversation-date-group 同口径。 */
function getStartOfWeek(todayStart: number): number {
  const day = new Date(todayStart).getDay()
  const offset = (day + 6) % 7
  return todayStart - offset * DAY_MS
}

function getStartOfMonth(now: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  return d.getTime()
}

function getDateBucket(createdAt: number, now: number): DateBucket {
  const todayStart = getStartOfToday(now)
  if (createdAt >= todayStart) return 'today'
  if (createdAt >= getStartOfWeek(todayStart)) return 'thisWeek'
  if (createdAt >= getStartOfMonth(now)) return 'thisMonth'
  return 'earlier'
}

/** 单层日期分组:组内按 createdAt 降序,四档按 web 顺序输出。 */
function groupByDate(conversations: DrawerConversationItem[]): DateGroup[] {
  const now = Date.now()
  const sorted = [...conversations].sort((a, b) => b.createdAt - a.createdAt)
  const bucketMap = new Map<DateBucket, DrawerConversationItem[]>()
  for (const item of sorted) {
    const bucket = getDateBucket(item.createdAt, now)
    const arr = bucketMap.get(bucket)
    if (arr) {
      arr.push(item)
    } else {
      bucketMap.set(bucket, [item])
    }
  }
  return DATE_ORDER.filter((b) => bucketMap.has(b)).map((b) => ({
    bucket: b,
    list: bucketMap.get(b) as DrawerConversationItem[],
  }))
}

// ── 左滑删除项(Animated + PanResponder 自定义实现) ──

interface SwipeItemProps {
  item: DrawerConversationItem
  isOpen: boolean
  onOpen: (id: string) => void
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onToggleFavorite: (id: string, next: boolean) => void
  /** 批量选择态:行首显示勾选位,整行高亮 */
  selected?: boolean
  /** 行内文件夹徽章(与 web 同款 FolderOpen + 分组名) */
  folderName?: string
  /** 长按动作表(首项重命名) */
  onLongPress?: (item: DrawerConversationItem) => void
}

function SwipeableConversationItem({
  item,
  isOpen,
  onOpen,
  onSelect,
  onDelete,
  onToggleFavorite,
  selected = false,
  folderName,
  onLongPress,
}: SwipeItemProps) {
  const { t } = useI18n()
  const translateX = useRef(new Animated.Value(0)).current
  // 用 ref 跟踪当前 offset / 最后位移,避免读取 Animated.Value 私有字段(_value)
  const offsetRef = useRef(0)
  const lastXRef = useRef(0)
  // 只有真正左滑/已展开时才铺黄红实底;静止时透明,否则圆角外沿会漏出 1px 粉边
  // (2026-12-08 Web 并排放大实测:web 历史行是纯文字,任何常驻底色/边线都算不同形)
  const [dragging, setDragging] = useState(false)

  const panResponder = useMemo<PanResponderInstance>(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 5 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: () => {
          lastXRef.current = offsetRef.current
          setDragging(true)
        },
        onPanResponderMove: (_e, g) => {
          const next = Math.max(-SWIPE_WIDTH, Math.min(0, offsetRef.current + g.dx))
          lastXRef.current = next
          translateX.setValue(next)
        },
        onPanResponderRelease: () => {
          const shouldOpen = lastXRef.current < -SWIPE_THRESHOLD
          const target = shouldOpen ? -DELETE_WIDTH : 0
          offsetRef.current = target
          Animated.spring(translateX, {
            toValue: target,
            useNativeDriver: true,
            tension: 80,
            friction: 10,
          }).start()
          setDragging(false)
          if (shouldOpen) onOpen(item.id)
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: offsetRef.current,
            useNativeDriver: true,
          }).start()
          setDragging(false)
        },
      }),
    [item.id, onOpen, translateX],
  )

  // 外部强制关闭(当 openSwipeId 切换到其他 item 时,本 item 收起)
  useEffect(() => {
    if (!isOpen && offsetRef.current !== 0) {
      offsetRef.current = 0
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start()
    }
  }, [isOpen, translateX])

  const handleSelect = () => {
    if (offsetRef.current !== 0) {
      // 处于打开状态,先收起,不触发选择
      offsetRef.current = 0
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start()
      return
    }
    onSelect(item.id)
  }

  return (
    <View
      className="relative overflow-hidden"
      style={{ backgroundColor: tokens.surface.card, borderRadius: rnRadiusFor.control }}
    >
      {/* 操作按钮(底层,右侧露出:收藏 + 删除) */}
      <View
        className="absolute top-0 bottom-0 right-0 flex-row items-stretch justify-end"
        style={styles.swipeRow}
      >
        <View
          className="items-center justify-center"
          style={[
            styles.swipeFavoriteBtn,
            { backgroundColor: isOpen || dragging ? tokens.warning.DEFAULT : 'transparent' },
          ]}
        >
          <Button
            variant="ghost"
            size="auto"
            style={[styles.swipeBtn, styles.swipeBtnLayout]}
            onPress={() => onToggleFavorite(item.id, !item.favorited)}
            accessibilityLabel={`${item.favorited ? t('drawer.collected') : t('drawer.collect')} ${item.title}`}
          >
            <Star
              size={ICON_SIZES.md}
              color={tokens.surface.light}
              fill={item.favorited ? tokens.surface.light : 'transparent'}
            />
            <Text style={styles.swipeBtnText}>
              {item.favorited ? t('drawer.collected') : t('drawer.collect')}
            </Text>
          </Button>
        </View>
        <View
          className="items-center justify-center"
          style={[
            styles.swipeDeleteBtn,
            { backgroundColor: isOpen || dragging ? tokens.danger.DEFAULT : 'transparent' },
          ]}
        >
          <Button
            variant="ghost"
            size="auto"
            style={[styles.swipeBtn, styles.swipeBtnLayout]}
            onPress={() => onDelete(item.id)}
            accessibilityLabel={`${t(drawerActionKey('delete'))} ${item.title}`}
          >
            <Trash2 size={ICON_SIZES.md} color={tokens.surface.light} />
            <Text style={styles.swipeBtnText}>{t('drawer.delete')}</Text>
          </Button>
        </View>
      </View>
      {/* 内容(上层,跟随手势平移) */}
      <Animated.View style={{ transform: [{ translateX }] }} {...panResponder.panHandlers}>
        <Tappable
          className="flex-row items-center rounded-md active:opacity-60"
          style={{
            // 外层行壳已是 card 卡面:静息透明,选中态用 muted 反衬,不再同色叠 card。
            backgroundColor: selected ? tokens.surface.muted : 'transparent',
            // 圆角必须与容器同值:NativeWind 的 rounded-md 在 RN 端是 5.25dp,
            // 比容器 6dp 小,底层红/粉删除键的底色就会从四个角漏出来(1.31.0 实拍可见粉边)
            borderRadius: rnRadiusFor.control,
            paddingHorizontal: rnSpacing.md,
            paddingVertical: rnSpacing['xs-loose'],
            minHeight: TAP_ROW_HEIGHT,
          }}
          onPress={handleSelect}
          onLongPress={onLongPress ? () => onLongPress(item) : undefined}
          android_ripple={{ color: tokens.surface.muted }}
        >
          {selected ? <Checkbox checked style={{ marginRight: rnSpacing.sm }} /> : null}
          <View style={{ flex: 1, minWidth: rnSpacing.none }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: rnSpacing.xs }}>
              <Text
                numberOfLines={1}
                style={{
                  flexShrink: 1,
                  color: tokens.text.primary,
                  fontSize: rnType.body.size,
                  fontWeight: FONT_WEIGHTS.medium,
                  includeFontPadding: false,
                  lineHeight: rnType.body.lineHeight,
                }}
              >
                {item.title}
              </Text>
              {folderName ? <FolderOpen size={ICON_SIZES.md} color={tokens.text.medium} /> : null}
            </View>
            <Text
              numberOfLines={1}
              style={{
                marginTop: rnSpacing.xs,
                color: tokens.text.medium,
                fontSize: rnType.badge.size,
                includeFontPadding: false,
                lineHeight: rnType.badge.lineHeight,
              }}
            >
              {item.modelConfig?.name || t('drawer.defaultModel')}
              {item.remark ? ` · ${item.remark}` : ''}
            </Text>
          </View>
        </Tappable>
      </Animated.View>
    </View>
  )
}

// ── 批量动作按钮(抽屉批量条与 web ConversationBatchBar 同语义) ──
function BatchAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button variant="secondary" size="xs" accessibilityLabel={label} onPress={onPress}>
      {label}
    </Button>
  )
}

/**
 * 抽屉的「web px = RN dp」尺寸常量(2026-12-08 实拍量出来的落差)。
 *
 * 为什么不能直接照抄 h-9 / gap-2.5:NativeWind 的 rem 基数是 14(h-9 = 2.25rem = 31.5dp),
 * web 侧是 16(h-9 = 36px)。同一个类名在两端差 12.5%,单行只差 4.5dp 看不出来,
 * 十几行叠起来首屏就短掉 60dp,与 web 的骨架对不上(1.30.8 对照图已量到 991 vs 1113)。
 * 抽屉这一屏按 1 web px = 1 dp 写显式数值,行高/内边距/间距才与 web 逐行重合;
 * 其余屏未改 NativeWind 默认,不受影响。
 */
/**
 * web 2026-12-30 侧栏菜单统一口径：顶栏/菜单/分组/更多/子项/底栏边界统一只留 4dp。
 * 此前这里仍沿用旧 Web 的 12dp 分组间距、2dp 子项间距、28dp「更多」行高，
 * 与 Web 当前的 h-9(36px) + gap-1(4px) 单一节奏不一致；现按同一份 36/4 口径对齐。
 */
const WEB_ROW_HEIGHT = TAP_ROW_HEIGHT
const WEB_ROW_PAD_X = rnSpacing['sm-loose']
const WEB_ROW_GAP = rnSpacing['sm-loose']
/** 分组/相邻菜单块之间统一 4dp（与 Web SIDEBAR_MENU_LIST_GAP_CLASS 的 gap-1 同值）。 */
const WEB_SECTION_GAP = rnSpacing.xs
const drawerRowStyle = {
  height: WEB_ROW_HEIGHT,
  columnGap: WEB_ROW_GAP,
  paddingHorizontal: WEB_ROW_PAD_X,
} as const

const drawerLoginButtonStyle = {
  columnGap: WEB_ROW_GAP,
  paddingHorizontal: WEB_ROW_PAD_X,
} as const

// ── 导航行(web NAV_ITEM_BASE_CLASS 同构:h-9 gap-2.5 px-2.5 rounded-md,图标 20/文字 14) ──

interface NavRowModel {
  key: string
  label: string
  Icon: LucideGlyph
  active: boolean
  onPress: () => void
  /**
   * 二级子项(2026-10-20 立,对齐 web NavItem.children)。
   * web 的「模型 / 知识库 / 我的学习 / 用户」都是可展开父项,RN 此前只有一层 ——
   * 这是两端**结构**差距最大的一处(不只是条目多少)。补齐后「知识库 / 我的学习 /
   * 用户中心」与 web 同形:父项可点进、箭头就地展开、子项缩进一列。
   */
  children?: readonly NavRowModel[]
  /** 只显示图标(2026-11-06:「扫一扫」去文字),文字只作 accessibilityLabel */
  iconOnly?: boolean
}

function NavRow({ item }: { item: NavRowModel }) {
  const { Icon, active } = item
  return (
    <Tappable
      onPress={item.onPress}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      className={
        item.iconOnly
          ? 'items-center justify-center rounded-md active:opacity-60'
          : 'flex-row items-center rounded-md active:opacity-60'
      }
      style={[
        item.iconOnly ? { width: WEB_ROW_HEIGHT, height: WEB_ROW_HEIGHT } : drawerRowStyle,
        active ? styles.navRowActive : null,
      ]}
      android_ripple={{ color: tokens.surface.muted }}
    >
      <Icon
        size={ICON_SIZES.xl}
        color={active ? tokens.brand.ctaForeground : tokens.text.secondary}
      />
      {item.iconOnly ? null : (
        <Text
          numberOfLines={1}
          className="flex-1 font-medium"
          style={active ? styles.navRowActiveText : styles.navRowText}
        >
          {item.label}
        </Text>
      )}
    </Tappable>
  )
}

/**
 * 可展开导航行(web ExpandableNavItem 同构,2026-10-20 立)
 *
 * - 行主体点按 = 进父项路由(与 web 父项 href 行为一致,不是只能展开);
 * - 右侧 36 命中方块切展开/收起(箭头 -90 度表收起,与折叠分组同款手势);
 * - 父项高亮 = 自身命中 **或任一子项命中**(与 web 折叠父项同口径:
 *   用户在子页时,侧栏父项必须仍是亮的,否则看不出自己在哪一组)。
 */
function NavExpandableRow({ item }: { item: NavRowModel }) {
  const [expanded, setExpanded] = useState(false)
  const { Icon, active } = item
  return (
    <View>
      <View className="flex-row items-center">
        <Tappable
          onPress={item.onPress}
          className="flex-1 flex-row items-center rounded-md active:opacity-60"
          style={[drawerRowStyle, active ? styles.navRowActive : null]}
          android_ripple={{ color: tokens.surface.muted }}
        >
          <Icon
            size={ICON_SIZES.xl}
            color={active ? tokens.brand.ctaForeground : tokens.text.secondary}
          />
          <Text
            numberOfLines={1}
            className="flex-1 font-medium"
            style={active ? styles.navRowActiveText : styles.navRowText}
          >
            {item.label}
          </Text>
        </Tappable>
        <Button
          variant="icon-muted"
          size="icon-lg"
          onPress={() => setExpanded((v) => !v)}
          accessibilityLabel={item.label}
          android_ripple={{ color: tokens.surface.muted }}
        >
          <View style={{ transform: [{ rotate: expanded ? '0deg' : '-90deg' }] }}>
            <ChevronDown size={ICON_SIZES.md} color={tokens.text.secondary} />
          </View>
        </Button>
      </View>
      {expanded && item.children ? (
        // web NAV_CHILD_CLASS pl-5 = 20px 左缩进(与父级图标位置对齐),子项同样保持 4dp 行距
        <View style={{ paddingLeft: rnSpacing.xl, rowGap: rnSpacing.xs }}>
          {item.children.map((child) => (
            <NavRow key={child.key} item={child} />
          ))}
        </View>
      ) : null}
    </View>
  )
}

// ── 域入口行(P3 侧边栏收敛:教育/内容/交易/社区收进 DomainHubScreen 二级屏) ──
interface NavDomainRowProps {
  label: string
  Icon: HubGlyph
  onPress: () => void
}

function NavDomainRow({ label, Icon, onPress }: NavDomainRowProps) {
  return (
    <Tappable
      onPress={onPress}
      className="flex-row items-center rounded-md active:opacity-60"
      style={drawerRowStyle}
      android_ripple={{ color: tokens.surface.muted }}
    >
      <Icon size={ICON_SIZES.xl} color={tokens.text.secondary} />
      <Text numberOfLines={1} className="flex-1 font-medium" style={styles.navRowText}>
        {label}
      </Text>
    </Tappable>
  )
}

// ── 可折叠分组(web NavGroupSection 同构:h-9 px-2.5 text-body font-semibold,
//    「热门」只变红不加 Flame 图标;折时 ChevronDown -90 度,内容 pl-2 gap-1) ──

interface NavGroupSectionProps {
  title: string
  variant?: 'hot'
  defaultOpen: boolean
  items: readonly NavRowModel[]
}

function NavGroupSection({ title, variant, defaultOpen, items }: NavGroupSectionProps) {
  const [expanded, setExpanded] = useState(defaultOpen)
  return (
    // web 分组之间统一 gap-1 = 4dp（2026-12-30 与 Web 侧栏收口后同口径）
    <View style={{ marginTop: WEB_SECTION_GAP }}>
      <Tappable
        onPress={() => setExpanded((v) => !v)}
        className="flex-row items-center rounded-md active:opacity-60"
        style={{
          height: WEB_ROW_HEIGHT,
          paddingHorizontal: WEB_ROW_PAD_X,
          columnGap: rnSpacing.sm,
        }}
        android_ripple={{ color: tokens.surface.muted }}
      >
        <Text
          numberOfLines={1}
          className="flex-1 font-semibold tracking-wider"
          style={{
            color: variant === 'hot' ? tokens.danger.DEFAULT : tokens.text.secondary,
            fontSize: rnType.body.size,
            lineHeight: rnType.body.lineHeight,
            opacity: variant === 'hot' ? 1 : 0.6,
          }}
        >
          {title}
        </Text>
        <View style={{ transform: [{ rotate: expanded ? '0deg' : '-90deg' }] }}>
          <ChevronDown
            size={ICON_SIZES.md}
            color={variant === 'hot' ? tokens.danger.DEFAULT : tokens.text.secondary}
          />
        </View>
      </Tappable>
      {expanded ? (
        // web 分组内容:flex-col gap-1 + pl-2(8px) —— 行距 4dp、左内边距 8dp
        <View style={{ rowGap: rnSpacing.xs, paddingLeft: rnSpacing.sm }}>
          {items.map((item) =>
            item.children && item.children.length > 0 ? (
              <NavExpandableRow key={item.key} item={item} />
            ) : (
              <NavRow key={item.key} item={item} />
            ),
          )}
        </View>
      ) : null}
    </View>
  )
}

// ── 主组件 ──

export function Drawer(props: DrawerProps) {
  const {
    visible,
    onClose,
    user,
    conversations,
    historyTotal,
    onNavigate,
    onCreateNewChat,
    onSelectConversation,
    onDeleteConversation,
    onOpenSettings,
    onOpenMessages,
    onClaimFree,
    onGoHome,
    onHandoffToDevice,
    onJoinCommunity,
  } = props

  const insets = useSafeAreaInsets()
  // 会话列表滚动淡出溢出判定(本组件自有 ScrollView,直接走标准 onScroll 接线)
  const fades = useChatScrollFades()
  const { t } = useI18n()
  const { logout, user: authUser } = useAuth()
  const isAdminUser = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const { resolvedTheme, setThemeMode } = useTheme()
  const navigation = useNavigation<DrawerNav>()
  // 分屏或远控横屏等窗口尺寸变化时抽屉宽度必须随窗口变化(常态永久竖屏,仅远控运行时切横屏)。
  // 恒取屏宽 66%(不再与 160dp 取 min) —— 抽屉拉出即占屏宽三分之二;
  // 窄屏(480dp 以下)66% 窄于 drawerWidth 档时按档兜底,保证最小可读宽度。
  const { width: screenWidth } = useWindowDimensions()
  const drawerWidth = Math.max(rnGeometry.drawerWidth, Math.round(screenWidth * DRAWER_COVER_RATIO))
  // web 桌面侧栏是 160px 紧凑档：首屏只留主入口 + 热门，其余收在「更多」。
  const compactNav = drawerWidth <= 200
  const LogoWordmark = resolvedTheme === 'dark' ? LOGO_WORDMARK_DARK : LOGO_WORDMARK_LIGHT

  // progress: 0 = 隐藏, 1 = 显示
  const progress = useRef(new Animated.Value(0)).current
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  /** 160dp 紧凑档「更多」展开态:对齐 web Sidebar 的 moreOpen(默认收起,点行展开低频域) */
  const [moreExpanded, setMoreExpanded] = useState(false)
  // 会话收藏乐观覆盖(id → favorited),避免 9 个屏各自接回调(2026-09-05)
  const [favOverrides, setFavOverrides] = useState<Record<string, boolean>>({})
  // 批量选择面(与 web ConversationBatchBar 同动作集合)
  const [batchMode, setBatchMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  // 历史卡片的搜索/排序/自定义栏展开态(对齐 web SidebarChatHistory + CustomNavSection)
  const [historySearchOpen, setHistorySearchOpen] = useState(false)
  const [historyQuery, setHistoryQuery] = useState('')
  const [historyNewestFirst, setHistoryNewestFirst] = useState(true)
  const [customOpen, setCustomOpen] = useState(true)
  const [renameTarget, setRenameTarget] = useState<DrawerConversationItem | null>(null)
  const [renameText, setRenameText] = useState('')
  const [remarkText, setRemarkText] = useState('')
  // 改名/备注保存后立即反映到当前列表,无需等待下次重新拉取
  const [titleOverrides, setTitleOverrides] = useState<Record<string, string>>({})
  const [remarkOverrides, setRemarkOverrides] = useState<Record<string, string>>({})
  // 历史搜索与重命名两处输入框已并到共享 TextField(它内部自带 focused 记账,
  // 满足 G-978007 那条"受控输入必须接 onFocus/focused"的普查锁 —— 记账从端内挪进组件)
  // 文件夹归属读 shared 服务端分组表(单一真相源,不再用端内本地元数据)
  const orgFolders = useOrgServerStore((s) => s.folders)
  const membership = useOrgServerStore((s) => s.membership)
  const assignMany = useOrgServerStore((s) => s.assignMany)

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: ANIM_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [progress, visible])

  // 关闭抽屉时重置左滑状态与用户菜单
  useEffect(() => {
    if (!visible) {
      setOpenSwipeId(null)
      setUserMenuOpen(false)
      setBatchMode(false)
      setSelectedIds([])
    }
  }, [visible])

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth - 20, 0],
  })
  const overlayOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, OVERLAY_OPACITY],
  })

  // 历史卡片:先按标题过滤(搜索态),再按日期单层分组。
  // 收藏乐观覆盖仍逐条应用,不改变分组口径。
  const visibleConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase()
    const hasOverrides =
      Object.keys(favOverrides).length > 0 ||
      Object.keys(titleOverrides).length > 0 ||
      Object.keys(remarkOverrides).length > 0
    const patched = !hasOverrides
      ? conversations
      : conversations.map((c) => ({
          ...c,
          ...(c.id in favOverrides ? { favorited: favOverrides[c.id] } : {}),
          ...(c.id in titleOverrides ? { title: titleOverrides[c.id] } : {}),
          ...(c.id in remarkOverrides ? { remark: remarkOverrides[c.id] } : {}),
        }))
    const filtered = q
      ? patched.filter(
          (c) => c.title.toLowerCase().includes(q) || (c.remark ?? '').toLowerCase().includes(q),
        )
      : patched
    return [...filtered].sort((a, b) =>
      historyNewestFirst ? b.createdAt - a.createdAt : a.createdAt - b.createdAt,
    )
  }, [
    conversations,
    favOverrides,
    titleOverrides,
    remarkOverrides,
    historyQuery,
    historyNewestFirst,
  ])
  const dateGroups = useMemo(() => groupByDate(visibleConversations), [visibleConversations])
  const historyCount = historyTotal ?? conversations.length

  /** 收藏切换(乐观更新,失败回滚;2026-09-05 矩阵① Chat 收藏补齐) */
  const handleToggleFavoriteConversation = useCallback(
    (id: string, next: boolean) => {
      setFavOverrides((prev) => ({ ...prev, [id]: next }))
      const call = next ? favoriteConversation(id) : unfavoriteConversation(id)
      call.catch(() => {
        setFavOverrides((prev) => {
          const { [id]: _rollback, ...rest } = prev
          return rest
        })
        appAlert(t('drawer.prompt'), t('drawer.favoriteFailed'))
      })
    },
    [t],
  )

  const handleSwipeOpen = useCallback((id: string) => {
    setOpenSwipeId((prev) => (prev === id ? prev : id))
  }, [])

  /** 自定义栏「+ / 添加常用功能」在 RN 侧落到全部功能索引页(与 web 的能力浏览同义)。 */
  const openAllFunctions = useCallback(() => {
    onClose()
    navigation.navigate('ProfileAllFunctions')
  }, [navigation, onClose])

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  const clearSelection = useCallback(() => {
    setBatchMode(false)
    setSelectedIds([])
  }, [])

  const handleBatchArchive = useCallback(() => {
    const ids = selectedIds
    if (ids.length === 0) return
    clearSelection()
    void Promise.all(ids.map((id) => archiveConversation(id).catch(() => null))).then(() =>
      appAlert(t('drawer.prompt'), t('drawer.batchArchiveDone')),
    )
  }, [clearSelection, selectedIds, t])

  const handleBatchUnarchive = useCallback(() => {
    const ids = selectedIds
    if (ids.length === 0) return
    clearSelection()
    void Promise.all(ids.map((id) => unarchiveConversation(id).catch(() => null)))
  }, [clearSelection, selectedIds])

  const handleBatchDelete = useCallback(() => {
    if (selectedIds.length === 0) return
    const ids = [...selectedIds]
    appAlert(drawerActionKey('delete'), t('drawer.confirmBatchDelete'), [
      { text: t('drawer.cancel'), style: 'cancel' },
      {
        text: drawerActionKey('delete'),
        style: 'destructive',
        onPress: () => {
          clearSelection()
          for (const id of ids) onDeleteConversation(id)
        },
      },
    ])
  }, [clearSelection, onDeleteConversation, selectedIds, t])

  const handleBatchMove = useCallback(() => {
    if (selectedIds.length === 0) return
    if (orgFolders.length === 0) {
      appAlert(t('drawer.prompt'), t('drawer.noFolders'))
      return
    }
    const ids = [...selectedIds]
    appAlert(drawerActionKey('moveToFolder'), undefined, [
      ...orgFolders.map((folder) => ({
        text: folder.name,
        onPress: () => {
          const userId = String(authUser?.id ?? '')
          void assignMany(userId, ids, folder.id).then((res) => {
            if (res.ok) clearSelection()
            else appAlert(t('drawer.prompt'), t('drawer.favoriteFailed'))
          })
        },
      })),
      { text: t('drawer.cancel'), style: 'cancel' as const },
    ])
  }, [assignMany, authUser?.id, clearSelection, orgFolders, selectedIds, t])

  const openRename = useCallback((item: DrawerConversationItem) => {
    setRenameTarget(item)
    setRenameText(item.title)
    setRemarkText(item.remark ?? '')
  }, [])

  const confirmRename = useCallback(() => {
    const target = renameTarget
    const nextTitle = renameText.trim()
    const nextRemark = remarkText.trim()
    if (!target || !nextTitle) return
    const id = target.id
    const patch: { title?: string; remark?: string | null } = {}
    if (nextTitle !== target.title) patch.title = nextTitle
    if (nextRemark !== (target.remark ?? '')) patch.remark = nextRemark || null
    setRenameTarget(null)
    if (Object.keys(patch).length === 0) return
    if (patch.title !== undefined) {
      setTitleOverrides((prev) => ({ ...prev, [id]: patch.title as string }))
    }
    if ('remark' in patch) {
      setRemarkOverrides((prev) => ({ ...prev, [id]: patch.remark ?? '' }))
    }
    void updateConversation(id, patch)
      .then((res) => {
        if (res?.success === false) throw new Error()
      })
      .catch(() => {
        // 保存失败回滚本地显示,并明确告知用户
        setTitleOverrides((prev) => {
          const next = { ...prev }
          if (target.title) next[id] = target.title
          else delete next[id]
          return next
        })
        setRemarkOverrides((prev) => {
          const next = { ...prev }
          if (target.remark) next[id] = target.remark
          else delete next[id]
          return next
        })
        appAlert(t('drawer.saveFailed'))
      })
  }, [renameTarget, renameText, remarkText, t])

  /**
   * active 判定:取根栈顶路由名;顶栈是 Main Tab 容器时取 params.screen
   * (HomeMain/CourseMain/...),与导航行 route 字段匹配。
   */
  const activeRouteName = useNavigationState((state) => {
    if (!state || state.routes.length === 0) return undefined
    // noUncheckedIndexedAccess:索引访问返回 T | undefined,须显式收窄
    const route = state.routes[state.index]
    if (!route) return undefined
    if (route.name === 'Main') {
      const params = route.params as { screen?: string } | undefined
      return params?.screen
    }
    return route.name
  })

  /** 导航行点击:drawerTab 走父级契约(由调用方 navigateDrawerTab 统一映射),其余直跳路由 */
  const handleNavTarget = useCallback(
    (target: DrawerNavTarget) => {
      if (target.type === 'drawerTab') {
        onNavigate(target.tab)
        onClose()
        return
      }
      onClose()
      if (target.type === 'main') {
        navigation.navigate('Main', { screen: target.screen })
      } else {
        // as never:navigate 重载按单一键名分派,联合键名(DrawerRouteName)匹配不了任何单一重载
        // (同 navigation-ref.ts / DistributionScreen 先例)
        navigation.navigate(target.name as never)
      }
    },
    [navigation, onClose, onNavigate],
  )

  const handleCreateNewChat = useCallback(() => {
    onCreateNewChat()
    onClose()
  }, [onCreateNewChat, onClose])

  const handleLogoPress = useCallback(() => {
    onGoHome()
    onClose()
  }, [onGoHome, onClose])

  const handleSelectConversation = (id: string) => {
    if (batchMode) {
      toggleSelected(id)
      return
    }
    onSelectConversation(id)
    onClose()
  }

  // 登录态判定必须看 auth store 的真实 user:宿主传进来的 `user` 带「未登录」兜底昵称,
  // 用 `user.nickname` 判会永远为真,底部就永远出用户行、出不了 web 同款登录按钮。
  const isLoggedIn = Boolean(authUser?.id)
  const displayName = authUser?.nickname || user.nickname
  const displayAvatar = resolveContentCoverUrl(authUser?.avatar || user.avatar)

  /** 未登录 → Login 路由(对齐 web UserRow 登录入口) */
  const handleLoginPress = useCallback(() => {
    onClose()
    navigation.navigate('Login')
  }, [navigation, onClose])

  /** 用户菜单-退出登录:确认后登出(文案全 i18n,替代旧硬编码"确定要退出登录吗?") */
  const handleLogoutPress = useCallback(() => {
    setUserMenuOpen(false)
    appAlert(t('common.logout'), t('settings.logoutConfirm'), [
      { text: t('drawer.cancel'), style: 'cancel' },
      { text: t('drawer.exit'), style: 'destructive', onPress: () => void logout() },
    ])
  }, [logout, t])

  /**
   * 单条导航项 → 渲染模型(递归构造子项,对齐 web children)。
   * 父项 active = 自身命中 **或任一子项命中**(与 web 折叠父项同口径)。
   */
  const buildNavRow = (item: DrawerNavItem): NavRowModel => {
    const children = item.children
      ?.filter((child) => !child.adminOnly || isAdminUser)
      .map(buildNavRow)
    const selfActive = item.route !== undefined && item.route === activeRouteName
    return {
      key: item.labelKey,
      label: t(item.labelKey),
      Icon: item.Icon,
      active: selfActive || Boolean(children?.some((child) => child.active)),
      onPress: () => handleNavTarget(item.target),
      children,
      iconOnly: item.iconOnly,
    }
  }

  // 渲染态导航分组(label 就地翻译 + active 判定 + 点击闭包);清单来自 drawer-nav 单源
  const navGroups = DRAWER_NAV_GROUPS.map((group) => ({
    key: group.key,
    title: t(group.titleKey),
    variant: group.variant,
    defaultOpen: group.defaultOpen,
    items: group.items.filter((item) => !item.adminOnly || isAdminUser).map(buildNavRow),
  }))

  /** 首页行 / 快捷区自动化任务 / 扫一扫:同取导航单源,不在 JSX 里再写一份(§0.6 单一真相源) */
  const mainRows = DRAWER_MAIN_ITEMS.map(buildNavRow)
  // web 侧栏「更多」是低频域收纳开关(默认收起、点行就地展开),不是独立页面入口。
  // RN 160dp 紧凑档照同一行为走;宽抽屉仍全量平铺。
  const toggleMore = () => setMoreExpanded((v) => !v)
  const automationRow = buildNavRow({ ...DRAWER_AUTOMATION_ITEM, labelKey: 'automations.title' })
  const scanRow = buildNavRow(DRAWER_SCAN_ITEM)
  // 加入社区群:与扫一扫同处底部工具区,但只有传了回调的宿主才显示(首页)
  const joinCommunityRow: NavRowModel | null = onJoinCommunity
    ? {
        key: 'join-community',
        label: t('home.navJoinGroup'),
        Icon: UsersRound,
        active: false,
        onPress: onJoinCommunity,
      }
    : null

  /** 域入口:收起抽屉后进 DomainHubScreen 二级屏(教育/内容/交易/社区,条目单源见 navigation/domain-hub) */
  const handleOpenDomain = useCallback(
    (domain: DomainKey) => {
      onClose()
      navigation.navigate('DomainHub', { domain })
    },
    [navigation, onClose],
  )

  const groupByKey = new Map(navGroups.map((group) => [group.key, group]))
  // web 展开「更多」后顺序是:更多 → 低频域组 → 热门;RN 数据面把热门排在第一,
  // 紧凑档在这里换序,避免展开后低频域跑到热门下面。
  const orderedNavSections = compactNav
    ? [
        ...DRAWER_NAV_SECTIONS.filter((s) => !(s.kind === 'group' && s.key === 'hot')),
        ...DRAWER_NAV_SECTIONS.filter((s) => s.kind === 'group' && s.key === 'hot'),
      ]
    : DRAWER_NAV_SECTIONS
  // 「更多」后面的计数 = 展开后新增的行数(热门组与主入口不在其中)。
  // 与 web 的 reduce 同一口径:数行、不数叶子;数据面增减自动跟着变。
  const moreCount = DRAWER_NAV_SECTIONS.filter(
    (s) => !(s.kind === 'group' && s.key === 'hot'),
  ).length

  // 用户菜单项(web SidebarUserRow 下拉的 RN 可达子集)
  const userMenuItems = isLoggedIn
    ? [
        {
          key: 'profile',
          labelKey: 'nav.profile',
          Icon: User,
          onPress: () => {
            setUserMenuOpen(false)
            handleNavTarget({ type: 'drawerTab', tab: 'mine' })
          },
        },
        {
          key: 'vip',
          labelKey: 'menu.vip',
          Icon: Crown,
          onPress: () => {
            setUserMenuOpen(false)
            handleNavTarget({ type: 'route', name: 'Vip' })
          },
        },
        {
          key: 'messages',
          labelKey: 'menu.messageCenter',
          Icon: Bell,
          onPress: () => {
            setUserMenuOpen(false)
            onOpenMessages()
          },
        },
        {
          key: 'settings',
          labelKey: 'menu.settings',
          Icon: Settings,
          onPress: () => {
            setUserMenuOpen(false)
            onOpenSettings()
          },
        },
        ...(onHandoffToDevice
          ? [
              {
                key: 'handoff',
                labelKey: 'drawer.handoffToDevice',
                Icon: MonitorSmartphone,
                onPress: () => {
                  setUserMenuOpen(false)
                  onHandoffToDevice()
                },
              },
            ]
          : []),
        {
          // 主题切换(对齐 web SidebarUserRow 下拉里的主题项):RN 无独立主题页,
          // 直接在菜单里 light/dark 对切(ThemeContext.setThemeMode 单点生效)。
          key: 'theme',
          labelKey: 'settings.theme',
          Icon: resolvedTheme === 'dark' ? Sun : Moon,
          onPress: () => {
            setUserMenuOpen(false)
            setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark')
          },
        },
        {
          key: 'claimFree',
          labelKey: 'drawer.claimFree',
          Icon: Gift,
          onPress: () => {
            setUserMenuOpen(false)
            onClaimFree?.()
          },
        },
        {
          key: 'logout',
          labelKey: 'common.logout',
          Icon: LogOut,
          onPress: handleLogoutPress,
        },
      ]
    : []

  return (
    <AppModal visible={visible} variant="none" onRequestClose={onClose}>
      <KeyboardAware style={{ flex: 1 }}>
        {/* 右侧余量:只保留半透明压暗层,同时承担点击空白关闭。
            2026-12-08 李总定:剩余区域不再做模糊(此前 2026-12-07 的虚化层已整体摘除),
            避免模糊层常驻吃 GPU,也不在抽屉滑动途中留亮缝。 */}
        <Animated.View
          pointerEvents={visible ? 'auto' : 'none'}
          style={[styles.overlay, { opacity: overlayOpacity }]}
        >
          <Tappable feedback={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        {/* 抽屉主体(左侧滑入) */}
        <Animated.View style={[styles.drawer, { width: drawerWidth, transform: [{ translateX }] }]}>
          <View
            className="flex-1"
            style={{
              paddingTop: insets.top,
              paddingBottom: insets.bottom,
              // web 移动抽屉是直角贴边面板(bg-background + shadow-elevation-xl),
              // 不做右侧圆角;底色取页面背景 #F5F5F5,与 web Sidebar 的 bg-background 同源。
              backgroundColor: tokens.surface.bg,
            }}
          >
            {/* 1. Header:横版品牌字标(点击回首页)+ PanelLeftRounded 收拢钮(web SidebarHeader mobile 同构) */}
            <View
              style={{
                height: TAP_ROW_HEIGHT + rnSpacing.sm,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingLeft: DRAWER_HEADER_PADDING_X_PX,
                paddingRight: DRAWER_HEADER_PADDING_X_PX,
                paddingTop: DRAWER_HEADER_PADDING_TOP_PX,
              }}
            >
              {/* web 160px 侧栏顶部同形(实拍核对 2026-12-08):左侧品牌字标 80×26,
                  右侧 PanelLeftRounded 收拢键;此前按「160 只留收拢键」理解把字标藏了,
                  与生产截图不符,已按 web 恢复。 */}
              <Tappable
                onPress={handleLogoPress}
                style={{ flex: 1, minWidth: rnSpacing.none, height: TAP_ROW_HEIGHT }}
                className="flex-row items-center active:opacity-60"
                android_ripple={{ color: tokens.surface.muted }}
                accessibilityRole="button"
                accessibilityLabel={t('legal.backToHome')}
              >
                <LogoWordmark width={HEADER_LOGO_WIDTH} height={DRAWER_HEADER_LOGO_HEIGHT_PX} />
              </Tappable>
              <Button
                variant="icon-muted"
                size="icon-lg"
                onPress={onClose}
                android_ripple={{ color: tokens.surface.muted }}
                accessibilityLabel={t('common.panelCollapse')}
              >
                {/* 收拢键图标(2026-10-15 用户定):与 web 端侧边栏拉出态同款的
                    PanelLeftRounded(箭头朝左 = 收拢方向);墨迹 text.medium 对齐 web text-foreground/80 */}
                <PanelLeftRounded size={ICON_SIZES.md} color={tokens.text.medium} />
              </Button>
            </View>

            {/* 会话列表(可滚动)+ 多端一致滚动淡出:包装层与视口同界,遮罩贴上下沿(仅溢出方向) */}
            <View className="flex-1">
              <ScrollView
                className="flex-1"
                showsVerticalScrollIndicator={false}
                onScroll={fades.onScroll}
                scrollEventThrottle={16}
                onLayout={fades.onLayout}
                onContentSizeChange={fades.onContentSizeChange}
                contentContainerStyle={styles.drawerScrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <View
                  className="pb-2"
                  style={{ paddingHorizontal: rnSpacing.sm, paddingTop: rnSpacing.xs }}
                >
                  {/* 1b. AI 总管(web SidebarQuickActions 第 1 枚,2026-11-28 定档):
                      不新开页,进 Master 工作台;与 web 同序置于「新建任务」上方。
                      web 每枚快捷块外面套 mb-1(4px),RN 也按 4dp 留缝,否则五行贴死、
                      与 web 的 40px 节奏差 4dp×4。 */}
                  <View style={{ marginBottom: rnSpacing.xs }}>
                    <NavRow
                      item={{
                        key: 'quick-master',
                        // web SidebarQuickActions 把这一枚的文案写死为「AI总管」(无空格,不随语言变),
                        // 实拍对照时 RN 用 nav.master 的「AI 总管」会多半个空格、文字起点右移,故逐字对齐。
                        label: 'AI总管',
                        Icon: Bot,
                        active: false,
                        onPress: () => {
                          onClose()
                          navigation.navigate('Master')
                        },
                      }}
                    />
                  </View>

                  {/* 2. 快捷区:「新建任务」透明行(web BTN_NEW_CONVERSATION_CLASS 同构:
                      2026-11-11 起不常驻灰底,避免被误读成选中态) */}
                  <View style={{ marginBottom: rnSpacing.xs }}>
                    <Tappable
                      onPress={handleCreateNewChat}
                      className="flex-row items-center rounded-md active:opacity-60"
                      style={drawerRowStyle}
                      android_ripple={{ color: tokens.surface.muted }}
                    >
                      <Plus size={ICON_SIZES.xl} color={tokens.text.primary} />
                      <Text
                        numberOfLines={1}
                        className="flex-1 font-medium"
                        style={{ color: tokens.text.primary, fontSize: rnType.body.size }}
                      >
                        {t('drawer.newChat')}
                      </Text>
                    </Tappable>
                  </View>

                  {/* 2a. 插件市场(web 快捷区第 3 枚 /plugins);RN 真实可达路由 = SkillMarketList */}
                  <View style={{ marginBottom: rnSpacing.xs }}>
                    <NavRow
                      item={{
                        key: 'quick-plugin-market',
                        label: t('webViewPortal.pluginMarket'),
                        Icon: Package,
                        active: false,
                        onPress: () => {
                          onClose()
                          navigation.navigate('PluginMarket')
                        },
                      }}
                    />
                  </View>

                  {/* 2b. 自动化任务(对齐 web 侧边栏快捷区第 4 枚 /self-media/automation) */}
                  <View style={{ marginBottom: rnSpacing.xs }}>
                    <NavRow item={automationRow} />
                  </View>

                  {/* 2c. 产物中心(web 快捷区第 5 枚 /artifacts);RN 真实可达路由 = Artifacts */}
                  <View style={{ marginBottom: rnSpacing.xs }}>
                    <NavRow
                      item={{
                        key: 'quick-artifacts',
                        label: t('artifacts.navEntry'),
                        Icon: PackageOpen,
                        active: false,
                        onPress: () => {
                          onClose()
                          navigation.navigate('Artifacts')
                        },
                      }}
                    />
                  </View>

                  {/* 3. 历史对话卡片(web SidebarChatHistory 同构:
                      rounded-lg + border border-line-container + bg-card + p-1.5;标题行 = 任务列表 + 总数 + 搜索/多选/排序,
                      列表 max-h-44 内部滚动,底部「查看全部 N」。2026-12-08 按 Web 生产
                      实测收回「模型分组」,改为与 web 同一套日期单层分组。 */}
                  <View style={styles.historyCard}>
                    <View
                      className="flex-row items-center justify-between"
                      style={{
                        paddingHorizontal: rnSpacing['xs-loose'],
                        paddingBottom: rnSpacing.xs,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="clip"
                        className="font-semibold uppercase tracking-wider"
                        style={{
                          color: tokens.text.secondary,
                          flexShrink: 1,
                          minWidth: rnSpacing.none,
                          fontSize: rnType.label.size,
                          opacity: 0.7,
                          includeFontPadding: false,
                          lineHeight: rnType.label.lineHeight,
                        }}
                      >
                        {t('drawer.taskList')}
                      </Text>
                      {isLoggedIn ? (
                        <View className="flex-row items-center" style={{ columnGap: rnSpacing.xs }}>
                          {historyCount > 0 ? (
                            <View
                              style={{
                                borderRadius: rnRadiusFor.chip,
                                backgroundColor: tokens.surface.muted,
                                paddingHorizontal: rnSpacing.sm,
                                paddingVertical: rnSpacing.xs,
                                justifyContent: 'center',
                                minHeight: rnSpacing.xl,
                              }}
                            >
                              <Text
                                style={{
                                  color: tokens.text.secondary,
                                  fontSize: rnType.badge.size,
                                  fontWeight: FONT_WEIGHTS.medium,
                                  fontVariant: ['tabular-nums'],
                                  includeFontPadding: false,
                                  lineHeight: rnType.badge.lineHeight,
                                }}
                              >
                                {historyCount}
                              </Text>
                            </View>
                          ) : null}
                          <Button
                            variant="icon-muted"
                            size="icon-xs"
                            onPress={() => {
                              setHistorySearchOpen((v) => !v)
                              if (historySearchOpen) setHistoryQuery('')
                            }}
                            accessibilityLabel={t(drawerActionKey('search'))}
                            accessibilityState={{ expanded: historySearchOpen }}
                            hitSlop={8}
                          >
                            {historySearchOpen ? (
                              <X size={ICON_SIZES.md} color={tokens.text.secondary} />
                            ) : (
                              <Search size={ICON_SIZES.md} color={tokens.text.secondary} />
                            )}
                          </Button>
                          <Button
                            variant="icon-muted"
                            size="icon-xs"
                            onPress={() => {
                              setBatchMode((v) => !v)
                              setSelectedIds([])
                            }}
                            accessibilityLabel={t(drawerActionKey('multiSelect'))}
                            accessibilityState={{ selected: batchMode }}
                            hitSlop={8}
                          >
                            <ListChecks
                              size={ICON_SIZES.md}
                              color={batchMode ? tokens.brand.DEFAULT : tokens.text.secondary}
                            />
                          </Button>
                          <Button
                            variant="icon-muted"
                            size="icon-xs"
                            onPress={() => setHistoryNewestFirst((v) => !v)}
                            accessibilityLabel={
                              historyNewestFirst
                                ? t(
                                    drawerActionSpec('sort').mobileAltKey ??
                                      drawerActionKey('sort'),
                                  )
                                : t(drawerActionKey('sort'))
                            }
                            hitSlop={8}
                          >
                            <ArrowUpDown
                              size={ICON_SIZES.md}
                              color={
                                historyNewestFirst ? tokens.text.secondary : tokens.brand.DEFAULT
                              }
                            />
                          </Button>
                        </View>
                      ) : null}
                    </View>

                    {historySearchOpen ? (
                      <SearchInput
                        colorScheme={currentRnTheme()}
                        value={historyQuery}
                        onChangeText={setHistoryQuery}
                        placeholder={t(drawerActionKey('search'))}
                        accessibilityLabel={t(drawerActionKey('search'))}
                        containerStyle={styles.historySearchInput}
                      />
                    ) : null}

                    {batchMode ? (
                      <View
                        className="mx-2.5 mt-2 rounded-md p-2"
                        style={{
                          backgroundColor:
                            tokens.surface.muted /* region-bg-exempt: 历史对话卡内批处理工具条 */,
                        }}
                      >
                        <Text
                          style={{ color: tokens.text.secondary, fontSize: rnType.caption.size }}
                        >
                          {t('drawer.selectedCount', { count: selectedIds.length })}
                        </Text>
                        <View className="mt-2 flex-row flex-wrap items-center gap-2">
                          <BatchAction
                            label={t(drawerActionKey('selectAll'))}
                            onPress={() => setSelectedIds(visibleConversations.map((c) => c.id))}
                          />
                          <BatchAction
                            label={t(drawerActionKey('invertSelection'))}
                            onPress={() =>
                              setSelectedIds(
                                visibleConversations
                                  .map((c) => c.id)
                                  .filter((id) => !selectedIds.includes(id)),
                              )
                            }
                          />
                          <BatchAction
                            label={t(drawerActionKey('moveToFolder'))}
                            onPress={handleBatchMove}
                          />
                          <BatchAction
                            label={t(drawerActionKey('archive'))}
                            onPress={handleBatchArchive}
                          />
                          <BatchAction
                            label={t(drawerActionKey('unarchive'))}
                            onPress={handleBatchUnarchive}
                          />
                          <BatchAction
                            label={t(drawerActionKey('delete'))}
                            onPress={handleBatchDelete}
                          />
                          <BatchAction
                            label={t(drawerActionKey('cancelSelection'))}
                            onPress={clearSelection}
                          />
                        </View>
                      </View>
                    ) : null}

                    <ScrollView
                      nestedScrollEnabled
                      showsVerticalScrollIndicator={false}
                      style={styles.historyList}
                      contentContainerStyle={{ paddingBottom: rnSpacing.sm }}
                    >
                      {!isLoggedIn || visibleConversations.length === 0 ? (
                        // web SidebarChatHistory 空态行同构:px-2 py-3 + gap-1.5 + 12px 灰字。
                        <View
                          className="flex-row items-center"
                          style={{
                            columnGap: rnSpacing['xs-loose'],
                            paddingHorizontal: rnSpacing.sm,
                            paddingVertical: rnSpacing.md,
                          }}
                        >
                          {isLoggedIn ? null : (
                            <LogIn size={ICON_SIZES.md} color={tokens.text.secondary} />
                          )}
                          <Text
                            numberOfLines={1}
                            className="flex-1"
                            style={{
                              color: tokens.text.secondary,
                              fontSize: rnType.label.size,
                              includeFontPadding: false,
                              lineHeight: rnType.label.lineHeight,
                            }}
                          >
                            {isLoggedIn ? t('drawer.noHistory') : t('drawer.loginRequired')}
                          </Text>
                        </View>
                      ) : (
                        dateGroups.map((dg) => (
                          <View key={dg.bucket}>
                            <Text
                              style={{
                                paddingHorizontal: rnSpacing.sm,
                                paddingVertical: rnSpacing.xs,
                                color: tokens.text.medium,
                                opacity: 0.6,
                                letterSpacing: TYPE_TRACKING.group,
                                fontSize: rnType.label.size,
                                fontWeight: FONT_WEIGHTS.medium,
                                includeFontPadding: false,
                                lineHeight: rnType.label.lineHeight,
                              }}
                            >
                              {t(`drawer.${dg.bucket}`)}
                            </Text>
                            {dg.list.map((item) => (
                              <SwipeableConversationItem
                                key={item.id}
                                item={item}
                                isOpen={openSwipeId === item.id}
                                onOpen={handleSwipeOpen}
                                onSelect={handleSelectConversation}
                                onDelete={onDeleteConversation}
                                onToggleFavorite={handleToggleFavoriteConversation}
                                selected={selectedIds.includes(item.id)}
                                folderName={
                                  folderNameById(orgFolders, membership[item.id] ?? null) ??
                                  undefined
                                }
                                onLongPress={openRename}
                              />
                            ))}
                          </View>
                        ))
                      )}
                    </ScrollView>

                    {isLoggedIn && visibleConversations.length > 0 ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        onPress={() => {
                          onClose()
                          navigation.navigate('ConversationHistory')
                        }}
                        accessibilityLabel={t('drawer.viewAll')}
                        style={{ marginTop: rnSpacing.xs }}
                      >
                        <Text
                          style={{
                            color: tokens.text.medium,
                            fontSize: rnType.caption.size,
                            includeFontPadding: false,
                            lineHeight: rnType.caption.lineHeight,
                          }}
                        >
                          {t('drawer.viewAll')}
                        </Text>
                        {historyCount > 0 ? (
                          <Text
                            style={{
                              color: tokens.text.medium,
                              fontSize: rnType.caption.size,
                              fontVariant: ['tabular-nums'],
                            }}
                          >
                            {historyCount}
                          </Text>
                        ) : null}
                      </Button>
                    ) : null}
                  </View>

                  {/* 4. 主导航五入口(2026-12-09 三端统一):
                      AI应用 / 社区 / 公司 / 资讯 / 我的
                      web 卡片 → 首行 = 4px，主行/更多逐项之间也统一 4px(rowGap)。 */}
                  <View style={{ rowGap: WEB_SECTION_GAP }}>
                    {mainRows.map((row) => (
                      <NavRow key={row.key} item={row} />
                    ))}
                    {/* web 2026-12-30 已把「更多」并入菜单行同一几何(h-9 36px + px-2.5)，
                        不再是旧的 28px 低一档行；计数与箭头按 Web 顺序排在最右。 */}
                    <Tappable
                      onPress={toggleMore}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: moreExpanded }}
                      className="flex-row items-center rounded-md active:opacity-60"
                      style={{
                        height: WEB_ROW_HEIGHT,
                        paddingHorizontal: WEB_ROW_PAD_X,
                        columnGap: rnSpacing.sm,
                      }}
                      android_ripple={{ color: tokens.surface.muted }}
                    >
                      <Text
                        numberOfLines={1}
                        className="flex-1"
                        style={{ color: tokens.text.secondary, fontSize: rnType.label.size }}
                      >
                        {t('common.more')}
                      </Text>
                      {/* web 侧栏同款计数(text-size-badge/600 + 60% 灰,tabular-nums):
                          web 数的是次要分组里的链接条目;RN 展开后是一行一个分组/域,
                          故数的是「展开后多出来的行数」,同样是现读数据、不写死数字。 */}
                      <Text
                        style={{
                          color: tokens.text.secondary,
                          fontSize: rnType.badge.size,
                          lineHeight: rnType.badge.lineHeight,
                          fontWeight: FONT_WEIGHTS.semibold,
                          fontVariant: ['tabular-nums'],
                          opacity: 0.6,
                        }}
                      >
                        {moreCount}
                      </Text>
                      {/* 展开态用 ChevronUp 实图:2026-12-08 实拍发现,给 lucide 组件直接套
                          rotate:-180 在原生端渲染不出来(收起态可见、展开态整枚消失),
                          改为换图标组件,形状与 web rotate-180 一致；箭头与 Web 同样放最右。 */}
                      {moreExpanded ? (
                        <ChevronUp size={ICON_SIZES.sm} color={tokens.text.secondary} />
                      ) : (
                        <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
                      )}
                    </Tappable>
                  </View>

                  {/* 4b. 自定义栏(web CustomNavSection 同构):登录态专属,标题行「自定义 +」,
                      空态「添加常用功能」行。RN 暂无自定义收藏数据面,点击落到「全部功能」索引页;
                      渲染位置在「更多」之后、「热门」之前,与 web 同序(839 高度下热门自然落到屏外)。 */}
                  {isLoggedIn ? (
                    <View style={{ paddingTop: WEB_SECTION_GAP, rowGap: WEB_SECTION_GAP }}>
                      <View
                        className="flex-row items-center"
                        style={{
                          height: TAP_ROW_HEIGHT,
                          paddingHorizontal: rnSpacing['sm-loose'],
                          columnGap: rnSpacing['xs-loose'],
                        }}
                      >
                        <Button
                          variant="ghost"
                          size="xs"
                          onPress={() => setCustomOpen((v) => !v)}
                          accessibilityState={{ expanded: customOpen }}
                          accessibilityLabel={t('drawer.customGroup')}
                          style={styles.customGroupToggle}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              color: tokens.text.secondary,
                              fontSize: rnType.label.size,
                              lineHeight: rnType.label.lineHeight,
                              fontWeight: FONT_WEIGHTS.semibold,
                              opacity: 0.6,
                            }}
                          >
                            {t('drawer.customGroup')}
                          </Text>
                          <View style={{ marginLeft: 'auto' }}>
                            {customOpen ? (
                              <ChevronDown size={ICON_SIZES.md} color={tokens.text.medium} />
                            ) : (
                              <ChevronRight size={ICON_SIZES.md} color={tokens.text.medium} />
                            )}
                          </View>
                        </Button>
                        <Button
                          variant="icon-muted"
                          size="icon-xs"
                          onPress={openAllFunctions}

                          accessibilityLabel={t('drawer.customEmptyHint')}
                          hitSlop={8}
                        >
                          <Plus size={ICON_SIZES.md} color={tokens.text.secondary} />
                        </Button>
                      </View>
                      {customOpen ? (
                        <Button
                          variant="ghost"
                          size="default"
                          onPress={openAllFunctions}
                          accessibilityLabel={t('drawer.customEmptyHint')}
                          style={{
                            alignSelf: 'stretch',
                            justifyContent: 'flex-start',
                          }}
                        >
                          <Plus size={ICON_SIZES.md} color={tokens.text.secondary} />
                          <Text
                            numberOfLines={1}
                            style={{
                              color: tokens.text.secondary,
                              fontSize: rnType.body.size,
                              lineHeight: rnType.body.lineHeight,
                              fontWeight: FONT_WEIGHTS.medium,
                              opacity: 0.6,
                            }}
                          >
                            {t('drawer.customEmptyHint')}
                          </Text>
                        </Button>
                      ) : null}
                    </View>
                  ) : null}

                  {/* 5. 竖排导航:折叠组(热门/AI/个人/推广/高级工具/开发者) + 域入口行(教育/内容/交易/社区 → 二级屏) */}
                  {orderedNavSections.map((section) => {
                    // 160dp 紧凑档严格对齐 web：web 首屏只剩「热门」两组入口，
                    // AI/教育/内容/交易等低频域全收在「更多」里。RN 若继续平铺折叠组，
                    // 首屏会多出 4 个分组标题，与 web 侧栏不同形。宽抽屉（平板）不受此限。
                    if (
                      compactNav &&
                      !moreExpanded &&
                      !(section.kind === 'group' && section.key === 'hot')
                    ) {
                      return null
                    }
                    if (section.kind === 'route') {
                      // 单页域(人事部/财务部):与域入口行同形,点直落该页,不套一层空目录。
                      // web 2026-12-30 收口后所有菜单块统一 gap-1 = 4px,行高 36 + 4 = 40px 同节奏。
                      return (
                        <View
                          key={`route-${section.target.name}`}
                          style={{ marginTop: WEB_SECTION_GAP }}
                        >
                          <NavDomainRow
                            label={t(section.labelKey)}
                            Icon={section.Icon}
                            onPress={() => handleNavTarget(section.target)}
                          />
                        </View>
                      )
                    }
                    if (section.kind === 'domain') {
                      const hub = DRAWER_NAV_HUBS[section.domain]
                      if (!hub) return null
                      return (
                        <View key={section.domain} style={{ marginTop: WEB_SECTION_GAP }}>
                          <NavDomainRow
                            label={t(hub.titleKey)}
                            Icon={hub.Icon}
                            onPress={() => handleOpenDomain(section.domain)}
                          />
                        </View>
                      )
                    }
                    const group = groupByKey.get(section.key)
                    if (!group) return null
                    return (
                      <NavGroupSection
                        key={group.key}
                        title={group.title}
                        variant={group.variant}
                        defaultOpen={group.defaultOpen}
                        items={group.items}
                      />
                    )
                  })}
                </View>
              </ScrollView>
              {/* 抽屉面板底色是 surface.bg:淡出用面板自身底色才能无缝融合(规格「当前页面背景色令牌」) */}
              <ChatScrollFades
                topVisible={fades.topVisible}
                bottomVisible={fades.bottomVisible}
                color={tokens.surface.bg}
              />
            </View>

            {/* 6b. 底部工具区:加入社区群(低频转化,从首页顶栏下移) + 扫一扫快捷入口;
                两者与快捷区/首页行走同一 buildNavRow 出口,active 态随对应路由高亮 */}
            {joinCommunityRow ? (
              <View className="shrink-0 px-2 pt-1">
                <NavRow item={joinCommunityRow} />
              </View>
            ) : null}
            {/* web 160px 侧栏底部没有扫一扫;紧凑档隐去,宽抽屉保留移动端快捷动作 */}
            {!compactNav ? (
              <View className="shrink-0 px-2 pt-1">
                <NavRow item={scanRow} />
              </View>
            ) : null}

            {/* 6. 底部 UserRow(web SidebarUserRow 同构):头像 28 + 昵称,点击上浮菜单。
                2026-12-30 与 Web 侧栏统一:顶边界 4dp(与上一行菜单只隔 4dp)、底边距 8dp。 */}
            <View
              className="shrink-0"
              style={{
                paddingHorizontal: rnSpacing.sm,
                paddingTop: rnSpacing.xs,
                paddingBottom: rnSpacing.sm,
              }}
            >
              {isLoggedIn ? (
                <View className="flex-row items-center" style={{ columnGap: rnSpacing.xs }}>
                  <Tappable
                    onPress={() => setUserMenuOpen((v) => !v)}
                    className="flex-1 flex-row items-center rounded-md active:opacity-60"
                    style={drawerRowStyle}
                    android_ripple={{ color: tokens.surface.muted }}
                  >
                    <Avatar
                      size={USER_AVATAR_SIZE}
                      name={displayName || t('drawer.notLoggedIn')}
                      source={displayAvatar ? { uri: displayAvatar } : undefined}
                      textColor={tokens.text.secondary}
                    />
                    <Text
                      numberOfLines={1}
                      className="flex-1"
                      style={{ color: tokens.text.secondary, fontSize: rnType.body.size }}
                    >
                      {displayName}
                    </Text>
                  </Tappable>
                  {/* 2026-12-18 李总纠偏：重启胶囊嵌进用户行右侧，不再单独占一排（与 Web 侧栏统一）。 */}
                  <UpdateReadyMini />
                </View>
              ) : (
                // web SidebarUserRow 未登录 trigger 同形:整宽 h-9 实底按钮、左图标 + 左对齐文字,
                // 不是"头像占位 + 登录二字"的透明行。底色/前景走 brand.cta 一对,明暗自动翻面。
                <Button
                  variant="default"
                  size="default"
                  style={drawerLoginButtonStyle}
                  onPress={handleLoginPress}
                  accessibilityLabel={t('common.login')}
                >
                  <LogIn size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
                  <Text
                    className="flex-1"
                    style={{
                      color: tokens.brand.ctaForeground,
                      fontSize: rnType.body.size,
                      lineHeight: rnType.body.lineHeight,
                      fontWeight: FONT_WEIGHTS.medium,
                    }}
                  >
                    {t('common.login')}
                  </Text>
                </Button>
              )}
            </View>

            {/* 7. 用户菜单浮层(点空白收起;下拉容器取角色档 card=8) */}
            {userMenuOpen ? (
              <>
                <Tappable style={styles.menuScrim} onPress={() => setUserMenuOpen(false)} />
                <View
                  style={[styles.userMenu, { bottom: insets.bottom + USER_MENU_BOTTOM_OFFSET }]}
                >
                  {userMenuItems.map(({ key, labelKey, Icon, onPress }) => (
                    <Tappable
                      style={{ height: TAP_ROW_HEIGHT }}
                      key={key}
                      onPress={onPress}
                      className="flex-row items-center gap-2.5 rounded-md px-2.5 active:opacity-60"
                      android_ripple={{ color: tokens.surface.muted }}
                    >
                      <Icon size={ICON_SIZES.md} color={tokens.text.secondary} />
                      <Text
                        numberOfLines={1}
                        className="flex-1"
                        style={{ color: tokens.text.secondary, fontSize: rnType.body.size }}
                      >
                        {t(labelKey)}
                      </Text>
                    </Tappable>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        </Animated.View>
        {renameTarget ? (
          <View style={styles.renameOverlay}>
            <Tappable
              feedback={false}
              style={StyleSheet.absoluteFill}
              onPress={() => setRenameTarget(null)}
            />
            <View style={styles.renameCard}>
              <Text style={styles.renameTitle}>{t('drawer.editConversation')}</Text>
              <Text style={styles.renameLabel}>{t('drawer.titleLabel')}</Text>
              <TextField
                colorScheme={currentRnTheme()}
                value={renameText}
                onChangeText={setRenameText}
                autoFocus
                style={styles.renameField}
                placeholderTextColor={tokens.text.medium}
              />
              <Text style={styles.renameLabel}>{t('drawer.remark')}</Text>
              <TextField
                colorScheme={currentRnTheme()}
                value={remarkText}
                onChangeText={setRemarkText}
                maxLength={200}
                style={styles.renameField}
                placeholder={t('drawer.remarkPlaceholder')}
                placeholderTextColor={tokens.text.medium}
              />
              <View className="mt-3 flex-row justify-end gap-3">
                <Button variant="ghost" size="sm" onPress={() => setRenameTarget(null)}>
                  {t('drawer.cancel')}
                </Button>
                <Button variant="default" size="sm" onPress={confirmRename}>
                  {t('common.confirm')}
                </Button>
              </View>
            </View>
          </View>
        ) : null}
      </KeyboardAware>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  // active 行品牌实底与配对前景(守门 83 R3/R4 成文形态:底/字拆兄弟 key 且名字同核心
  // navRowActive ↔ navRowActiveText,前景取 brand.ctaForeground 配对档,内联不参与配对判定)
  navRowActive: {
    backgroundColor: tokens.brand.cta,
  },
  // web SidebarChatHistory: rounded-lg border border-line-container bg-card p-1.5,
  // 列表 max-h-44(176px)内部滚动 —— 长历史不再把下方主导航顶出屏幕。
  historyCard: {
    ...cardSurface(tokens),
    // web 卡片是 w-full 无 mx-2(p-1.5 容器),宽度与上方「新建任务」按钮一致;
    // 外层已经是 px-2,本卡不得再加横向外边距,否则比 web 窄 8dp。
    // 2026-12-30 与 Web 侧栏统一 4dp 节奏；Web 卡片 → 下方首行菜单 = 4px
    marginTop: 0,
    marginBottom: rnSpacingFor.cardGap,
    padding: rnSpacing['xs-loose'],
    overflow: 'hidden',
  },
  historyList: {
    maxHeight: TAP_ROW_HEIGHT * 5,
    flexGrow: 0,
  },
  // web 历史卡标题行右侧三枚 20×20 图标钮(h-5 w-5,12px 图标)
  // 搜索框外观由共享 SearchInput 统一承担,这里只保留列表上方的外边距
  historySearchInput: {
    marginHorizontal: rnSpacing.xs,
    marginBottom: rnSpacing.xs,
  },
  // 底部 UserRow 常驻在滚动区外(web 侧栏登录/用户行同构);
  // 预留同高内边距,最后一条导航不被压住。
  drawerScrollContent: {
    // 2026-12-30 与 Web 侧栏统一 4dp 边界节奏:底部 UserRow 是滚动区外兄弟节点,
    // 不再在滚动内容尾部垫 64dp 空白(会造出超大尾距),由下方 pt-1/pb-2 精确留 4dp。
    paddingBottom: 0,
  },
  navRowActiveText: {
    color: tokens.brand.ctaForeground,
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  navRowText: {
    color: tokens.text.secondary,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  // 左滑露出的收藏/删除滑动按钮(纯静态,提取为模块级避免每次渲染重建内联对象):
  // swipeRow=露出的总宽度容器,swipeFavoriteBtn/swipeDeleteBtn=两块实底按钮,
  // swipeBtn=按钮内 Pressable 撑满,swipeBtnText=按钮文字(白字+小号 caption)。
  swipeRow: {
    width: SWIPE_WIDTH,
  },
  swipeFavoriteBtn: {
    width: FAVORITE_WIDTH,
    backgroundColor: tokens.warning.DEFAULT,
  },
  swipeDeleteBtn: {
    width: DELETE_WIDTH,
    backgroundColor: tokens.danger.DEFAULT,
  },
  swipeBtn: {
    width: '100%' as const,
    height: '100%',
  },
  swipeBtnLayout: {
    flexDirection: 'column' as const,
    gap: rnSpacing.xs,
    paddingHorizontal: 0,
  },
  customGroupToggle: {
    flex: 1,
    justifyContent: 'flex-start' as const,
  },
  swipeBtnText: {
    color: tokens.surface.light,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    // 底色只取纯黑档,不透明度由 OVERLAY_OPACITY(= --color-black-40 的 0.4)单点携带;
    // 旧写法 rgba(0,0,0,0.5) × 动画 0.5 叠加出 0.25 的实际观感,与小程序 0.4 反极,已收口。
    backgroundColor: tokens.gray.black,
  },
  // 模糊层已整体摘除(2026-12-08):右侧余量只剩压暗层,取样源也一并从 App 根层移除,
  // 不再写死比例第二份;压暗层保证可读与可点关闭。
  renameOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.gray.black,
    opacity: 0.96,
  },
  renameCard: {
    width: '82%' as const,
    padding: rnSpacing.md,
    ...drawerRenameCardStyle((px) => px),
    backgroundColor: tokens.surface.card,
  },
  renameLabel: {
    marginTop: rnSpacing.sm,
    marginBottom: rnSpacing.xs,
    color: tokens.text.secondary,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  renameTitle: {
    marginBottom: rnSpacing.sm,
    color: tokens.text.primary,
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  renameField: { color: tokens.text.primary, fontSize: rnType.body.size },
  drawer: {
    position: 'absolute',
    top: rnSpacing.none,
    bottom: rnSpacing.none,
    left: rnSpacing.none,
    backgroundColor: tokens.surface.bg,
    borderRightWidth: STROKE_WIDTH.base,
    borderRightColor: tokens.line.container,
  },
  menuScrim: {
    ...StyleSheet.absoluteFill,
  },
  userMenu: {
    ...cardSurfaceRaised(tokens),
    position: 'absolute',
    left: rnSpacing.sm,
    right: rnSpacing.sm,
    // 下拉菜单容器:角色档 card(§3.1"下拉"定在 card,2026-09-27 用户定档卡片一律此档)
    paddingVertical: rnSpacing.xs,
  },
})

export default Drawer
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
