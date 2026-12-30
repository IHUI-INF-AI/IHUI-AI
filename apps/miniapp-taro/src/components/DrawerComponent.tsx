// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { aizhsUrl } from '@/constants/icon-urls'

import { useTt, type TtFn } from '@/i18n'

import { View, Text, ScrollView, Image } from '@tarojs/components'

import { navigateTo } from '@tarojs/taro'

import { FONT_WEIGHTS, cn, rnRadiusFor, taroGeometry, taroSpacing } from '@ihui/design-tokens'

import { DEFAULT_CONVERSATION_TITLE, drawerActionKey, plainTitleText } from '@ihui/shared'
import {
  DRAWER_HEADER_LOGO_HEIGHT_PX,
  DRAWER_HEADER_PADDING_BOTTOM_PX,
  DRAWER_HEADER_PADDING_TOP_PX,
  DRAWER_HEADER_PADDING_X_PX,
} from '@ihui/shared/ui/drawer-layout-spec'

import { listConversations } from '@ihui/api-client'

import { useEffect, useState, type CSSProperties } from 'react'

import LineIcon, { isIconName } from '@/components/LineIcon'

import EmptyState from '@/components/EmptyState'

import ScrollEdgeFades from '@/components/ScrollEdgeFades'

import { useAppTheme } from '@/lib/theme'

import { COLORS } from '@/constants/style'

// 图片内容(非 UI 图标)只有两枚:头部品牌 logo 与默认头像 —— 其余界面图标一律 LineIcon 矢量
// (O81 票:菜单/标签/设置/模型兜底图标从 CDN 位图收进矢量,与 RN 端 lucide 同一载体类)
// icon-bitmap-exempt: 品牌多色插画 logo(非线形 UI 图标;RN 侧同资产 Drawer.tsx LOGO_LIGHT/LOGO_DARK 已同例豁免) until 2027-01-15
const choutilogoH = aizhsUrl('remote-images/choutilogo_h.png')
// icon-bitmap-exempt: 用户头像兜底插画(非 UI 图标;RN 侧同一张图见 IntroducePopup.tsx DECOR_AVATAR_FALLBACK) until 2027-01-15
const daixaodimingPng = aizhsUrl('remote-images/daixaodiming.png')
import { rpx } from '@/utils/rpx'

import { getTopBarMetrics } from '@/utils/system-info'

import { useDrawerScrollBump } from '@/lib/use-drawer-scroll-fade'
import { Avatar, Button } from '@ihui/ui-native'

/**
 * DrawerComponent 抽屉组件
 *
 * 两种模式:
 * - 默认(side='bottom'):底部弹层(原实现,兼容 MaterialPopup / SkillsPopup / ranking 等)
 * - side='left'(首页专用):左侧抽屉,对齐原项目 DrawerComponentall.vue:
 *   - 宽 `taroGeometry.drawerWidth`(单源 160px ⇒ 320rpx,与 web 常驻侧栏 SIDEBAR_WIDTH 同值),右圆角取 2xl 档
 *   - 头部 logo + 关闭按钮(矢量)
 *   - 5 个菜单项横排(AI 应用/AI 榜单/灵感/资讯/课程)
 *   - 3 个标签(我的公司/领取免费资料/创建新对话)
 *   - 历史对话列表(按模型 + 日期分组,scroll-y)
 *   - 底部用户信息(头像 + 昵称 + 设置/消息)
 *
 * 左侧抽屉内容通过 props(groupedData / userinfo / menuItems 等)传入,
 * 也支持 children 兜底渲染自定义内容。
 */

export interface DrawerChatItem {
  id: string | number
  title: string
  date: string
}

interface DrawerDateGroup {
  date: string
  chats: DrawerChatItem[]
}

export interface DrawerModelGroup {
  modelName: string
  modelLogo?: string
  dateGroups: DrawerDateGroup[]
}

export interface DrawerMenuItem {
  key: string
  label: string
  icon?: string
}

export interface DrawerUserInfo {
  avatar?: string
  nickname?: string
}

interface DrawerComponentProps {
  visible: boolean
  onClose?: () => void
  /** 底部弹层高度(side='bottom' 时生效) */
  height?: string
  /** 底部弹层点击遮罩是否关闭(默认 true) */
  maskClosable?: boolean
  /** 兜底自定义内容(默认走 children) */
  children?: React.ReactNode
  /** 抽屉方向:默认 'bottom'(兼容旧调用),首页传 'left' */
  side?: 'bottom' | 'left'

  // ===== side='left' 专用 props(首页)=====
  /** 状态栏高度(注入抽屉顶部 padding) */
  statusBarHeight?: number
  /** 抽屉 logo 图片 URL */
  logoUrl?: string
  /** 6 个菜单项(AI 总管/AI 应用/AI 榜单/...) */
  menuItems?: DrawerMenuItem[]
  /** 3 个标签项(我的公司/领取资料/创建新对话)*/
  labelItems?: DrawerMenuItem[]
  /** 历史对话分组数据(按模型 + 日期) */
  groupedData?: DrawerModelGroup[]
  /** 当前选中对话 ID */
  activeChatId?: string | number
  /** 用户信息(底部显示) */
  userinfo?: DrawerUserInfo
  /** 菜单项点击回调 */
  onMenuItemClick?: (item: DrawerMenuItem) => void
  /** 标签项点击回调 */
  onLabelItemClick?: (item: DrawerMenuItem) => void
  /** 历史对话项点击回调 */
  onChatItemClick?: (chat: DrawerChatItem) => void
  /** 历史对话项删除回调(传入则显示删除按钮) */
  onRemoveChat?: (chat: DrawerChatItem) => void
  /** 创建新对话回调 */
  onCreateChat?: () => void
}

/**
 * 「其它端会话」一行(2026-11-24,真多端互通)。
 * 数据由组件自己从统一后端拉(见组件内 effect),4 个调用处零改动:
 * 只要是左抽屉就显示,不依赖父页面多传一份 props(少一处 props 就少一处漏接线)。
 */
interface CrossEndChatItem {
  id: string
  title: string
  /** 录入端:web / rn。本端(miniapp)产生的会话不进这个区块(它们在上面的历史列表里) */
  source: 'web' | 'rn'
}

/**
 * 点开异端会话 = 用 webview 打开 web 对话深链。
 * web 端深链 `/chat?conversationId=xxx`(apps/web/app/(main)/chat/page.tsx 已支持);
 * 登录态由 webview 页既有 SSO 链路自动换发(见 utils/sso.ts),不需要在这里带 token。
 * 走内联而不是 import `@/pages/webview/index` 的 navigateToWebView:组件层不反向依赖页面层。
 */
function openCrossEndChat(conversationId: string, title: string): void {
  const base = String(process.env.TARO_APP_WEB_URL || 'https://aizhs.top').replace(/\/+$/, '')
  const webUrl = `${base}/chat?conversationId=${encodeURIComponent(conversationId)}`
  navigateTo({
    url: `/pages/webview/index?url=${encodeURIComponent(webUrl)}&title=${encodeURIComponent(title)}`,
  })
}

// 6 个菜单项图标走 LineIcon 矢量(O81 票:原 CDN 位图与 RN 端 lucide 载体不同类;
// 词表内无同名素材时取近义矢量 —— AI 总管→bot、AI 应用→shopping-cart、AI 榜单→bar-chart-3、
// 灵感→lightbulb、资讯→file-text、课程→graduation-cap):
const DEFAULT_MENU_ITEMS = (tt: TtFn): DrawerMenuItem[] => [
  // 2026-12-04:AI 总管放首位 —— 它不是某个业务域,而是整个应用的总入口,
  // 位置该比"AI 应用"更靠前(与 RN 侧 drawer 同序)。
  { key: 'master', label: tt('nav.master', 'AI 总管'), icon: 'bot' },
  { key: 'appStore', label: tt('DrawerComponent.d1', 'AI 应用'), icon: 'shopping-cart' },
  { key: 'demand', label: tt('DrawerComponent.d2', 'AI 榜单'), icon: 'bar-chart-3' },
  { key: 'inspiration', label: tt('aigcList.title', '灵感'), icon: 'lightbulb' },
  { key: 'dynamic', label: tt('tabBar.feed', '资讯'), icon: 'file-text' },
  { key: 'course', label: tt('coursePlanet.course', '课程'), icon: 'graduation-cap' },
]

// 3 个标签项图标同步矢量收口(我的公司→building-2 与底栏同义,领取资料→gift 与 RN Gift 同字,
// 创建新对话→message-square 维持):
const DEFAULT_LABEL_ITEMS = (tt: TtFn): DrawerMenuItem[] => [
  { key: 'company', label: tt('DrawerComponent.d3', '我的公司'), icon: 'building-2' },
  { key: 'freebie', label: tt('DrawerComponent.d4', '领取免费资料'), icon: 'gift' },
  { key: 'newChat', label: tt('DrawerComponent.d5', '创建新对话'), icon: 'message-square' },
]

export default function DrawerComponent(props: DrawerComponentProps) {
  const tt = useTt()
  /**
   * 2026-11-24 真多端互通:其它端(web / RN)产生的会话。
   * - 只在左抽屉可见时拉一次;组件内自己取数,4 个页面调用处零改动(少一处 props 就少一处漏接线);
   * - 失败静默:这一区块是附加信息,拉不到只让它不出现,绝不阻塞历史列表;
   * - 只取 source ∈ {web, rn}:本端(miniapp)产生的会话已在上面历史列表里,不重复列。
   */
  const [crossEndChats, setCrossEndChats] = useState<CrossEndChatItem[]>([])
  useEffect(() => {
    if (!props.visible || props.side !== 'left') return
    let cancelled = false
    listConversations({ pageSize: 50 })
      .then((res) => {
        if (cancelled || !res.success) return
        const rows = res.data?.conversations
        if (!Array.isArray(rows)) return
        // 逐条窄化比类型守卫安全:ListConversationsResult.conversations 是完整
        // ConversationDetail,写类型守卫会因"缺必填列"不被 TS 接受。
        const items: CrossEndChatItem[] = []
        for (const row of rows) {
          if (typeof row?.id !== 'string') continue
          if (row.source !== 'web' && row.source !== 'rn') continue
          items.push({ id: row.id, title: row.title || '', source: row.source })
          if (items.length >= 12) break
        }
        setCrossEndChats(items)
      })
      .catch(() => {
        /* 静默:异端会话区块是附加信息,拉不到不影响抽屉主功能 */
      })
    return () => {
      cancelled = true
    }
  }, [props.visible, props.side])
  // 左抽屉历史列表的边缘淡出(2026-11-10 多端一致规格,与 Web Sidebar 的 ScrollEdgeFades 同族):
  // 本端可直接拿到该 ScrollView 的 onScroll ⇒ 节流(≥150ms)后并入 depKey 触发重测,手指滑动即时更新。
  // 钩子必须在 `if (!visible) return null` 之前(条件钩子会炸 React 规则)。
  const { resolved } = useAppTheme()
  const { scrollTick: drawerScrollTick, bumpScroll: bumpDrawerScroll } = useDrawerScrollBump()
  const {
    visible,
    onClose,
    height = 'auto',
    maskClosable = true,
    children,
    side = 'bottom',
    // 兜底值不再自带一份 20 —— 全端状态栏高度只有 utils/system-info.ts 一个出口
    // (实测该 20 ≠ 真机 34dp,取值失败即与系统时钟叠字)
    statusBarHeight = getTopBarMetrics().statusBarHeight,
    logoUrl,
    menuItems = DEFAULT_MENU_ITEMS(tt),
    labelItems = DEFAULT_LABEL_ITEMS(tt),
    groupedData = [],
    activeChatId,
    userinfo,
    onMenuItemClick,
    onLabelItemClick,
    onChatItemClick,
    onRemoveChat,
    onCreateChat,
  } = props

  if (!visible) return null

  const handleMaskClick = () => {
    if (maskClosable) onClose?.()
  }

  const handleStop = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
  }

  // 菜单/标签图标渲染:LineIcon 名 → 主题着色;否则视为图片路径
  const renderIcon = (icon: string, size: number, extraStyle?: CSSProperties) => {
    if (isIconName(icon)) {
      return (
        <LineIcon
          name={icon}
          size={size}
          color="var(--color-muted-foreground)"
          style={extraStyle}
        />
      )
    }
    return (
      <Image
        src={icon}
        style={{ width: rpx(size), height: rpx(size), ...extraStyle }}
        mode="aspectFit"
      />
    )
  }

  if (side === 'left') {
    // ===== 左侧抽屉模式:对齐原项目 DrawerComponentall.vue =====
    return (
      <View className="fixed inset-none z-[1005]" onClick={handleMaskClick} catchMove>
        {/* 遮罩:var(--color-black-40) */}
        <View className="absolute inset-none" style={{ background: 'var(--color-black-40)' }} />
        {/* 抽屉主体:宽取几何档 taroGeometry.drawerWidth(160px ⇒ 320rpx,与 web/RN 同值)
            + 圆角 0 12 12 0 + 高 100vh */}
        <View
          className={cn(
            'ai-drawer-border absolute top-none bottom-none left-none flex flex-col',
            visible ? 'ai-drawer-border-visible' : 'ai-drawer-border-hidden',
          )}
          style={{
            width: rpx(taroGeometry.drawerWidth),
            background: 'var(--color-card)',
            borderTopLeftRadius: 0,
            // 抽屉本体 = 角色档 panel → xl(12),与 RN 腿同一处同一档
            // (此前两端都写 rnRadius['2xl']:数值一致但都偏离 RADIUS_ROLES,门 150 报的是"取了角色表哪一档")
            borderTopRightRadius: rnRadiusFor.panel,
            borderBottomRightRadius: rnRadiusFor.panel,
            borderBottomLeftRadius: 0,
            paddingTop: `${statusBarHeight}px`,
            overflow: 'hidden',
          }}
          onClick={handleStop}
          hoverClass="opacity-60"
        >
          {/* 头部:logo + 关闭按钮 */}
          <View
            className="flex items-center justify-between"
            style={{
              padding: `${rpx(DRAWER_HEADER_PADDING_TOP_PX)} ${rpx(DRAWER_HEADER_PADDING_X_PX)} ${rpx(DRAWER_HEADER_PADDING_BOTTOM_PX)}`,
            }}
          >
            <View className="flex items-center">
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  style={{ height: rpx(DRAWER_HEADER_LOGO_HEIGHT_PX) }}
                  mode="heightFix"
                />
              ) : (
                <Image
                  src={choutilogoH}
                  style={{ height: rpx(DRAWER_HEADER_LOGO_HEIGHT_PX) }}
                  mode="heightFix"
                />
              )}
            </View>
            <Button
              variant="bare"
              ariaLabel={tt('a11y.close', '关闭')}
              hoverClass="opacity-60"
              onClick={onClose}
            >
              <LineIcon
                name="x"
                size={taroGeometry.glyphMd}
                color="var(--color-muted-foreground)"
              />
            </Button>
          </View>

          {/* 6 个菜单项:竖排列表(2026-11-07 适配窄抽屉)
              原先是 `flex justify-between` 横排 5 项,每项 60rpx 图标。抽屉宽随几何档 drawerWidth
              由 500rpx 收到 320rpx 后,扣掉左右各 28rpx 内边距只剩 264rpx,而 5×60rpx = 300rpx
              仅图标就放不下 ⇒ 横排必然挤压重叠。改竖排后每行 = 36rpx 图标 + 12rpx 间距 + 标签,
              与下方 3 个标签项同一形态;行高取 tapBox 档保证可点面积。
              2026-12-30 与 Web/RN 侧栏统一:所有菜单行 36px 高,行间/分组边界统一 4px gap。 */}
          <View
            className="flex flex-col"
            style={{
              padding: 'var(--spacing-xs) var(--spacing-md-loose)',
              gap: 'var(--spacing-xs)',
            }}
          >
            {menuItems.map((item) => (
              <Button
                size="auto"
                variant="bare"
                key={item.key}
                className="flex items-center justify-start"
                style={{ minHeight: rpx(taroGeometry.tapBox) }}
                onClick={() => onMenuItemClick?.(item)}
                hoverClass="opacity-60"
              >
                {item.icon
                  ? renderIcon(item.icon, 36, { marginRight: rpx(taroSpacing['xs-loose']) })
                  : // 缺图兜底不得用字符「•」冒充图标 —— 走同一个 renderIcon,尺寸/间距与主分支
                    // 及下方标签项完全一致(竖排下漏 marginRight 会让图标贴住文字)
                    renderIcon('circle', 36, { marginRight: rpx(taroSpacing['xs-loose']) })}
                <Text
                  style={{
                    fontSize: rpx(taroGeometry.textBody),
                    color: 'var(--color-foreground)',
                  }}
                >
                  {item.label}
                </Text>
              </Button>
            ))}
          </View>

          {/* 3 个标签项(我的公司/领取资料/创建新对话):与上方菜单共用 36px 行高 + 4px 行距 */}
          <View className="flex flex-col" style={{ gap: 'var(--spacing-xs)' }}>
            {labelItems.map((item) => (
              <Button
                size="auto"
                variant="bare"
                key={item.key}
                className="flex items-center justify-start"
                style={{
                  fontSize: rpx(taroGeometry.textBody),
                  lineHeight: rpx(56),
                  color: 'var(--color-foreground)',
                  minHeight: rpx(taroGeometry.tapBox),
                  // 复合 padding 全部落 design-tokens 间距档(var(--spacing-*));
                  // 纵向不再叠加 padding,36px 行高由 minHeight 统一提供。
                  padding: '0 var(--spacing-md-loose)',
                }}
                onClick={() => {
                  if (item.key === 'newChat') {
                    onCreateChat?.()
                  } else {
                    onLabelItemClick?.(item)
                  }
                }}
                hoverClass="opacity-60"
              >
                {item.icon
                  ? renderIcon(item.icon, 36, { marginRight: rpx(taroSpacing['xs-loose']) })
                  : null}
                <Text className="flex-1">{item.label}</Text>
                {/* 入口箭头 = 矢量,与 RN 端 ChevronRight 同档(glyphSm),禁止字符 › » 冒充 */}
                <LineIcon
                  name="chevron-right"
                  size={taroGeometry.glyphSm}
                  color="var(--color-muted-foreground)"
                />
              </Button>
            ))}
          </View>

          {/* 历史对话标题:与上方菜单只隔 4px,统一全侧栏 4px 节奏 */}
          <View style={{ padding: 'var(--spacing-xs) var(--spacing-md)' }}>
            <Text
              className="font-bold"
              style={{
                fontSize: rpx(taroGeometry.textBody),
                color: 'var(--color-foreground)',
              }}
            >
              {tt('share.index.history', '历史对话')}
            </Text>
          </View>

          {/* 历史对话列表:scroll-y,按模型 + 日期分组 */}
          <ScrollView scrollY className="drawer-history-scroll flex-1" onScroll={bumpDrawerScroll}>
            {groupedData.length === 0 ? (
              <EmptyState
                text={tt('DrawerComponent.empty1', '暂无历史对话')}
                aiPrompt="还没有历史对话，帮我看看能问 AI 哪些问题或者怎么开始一段对话"
              />
            ) : (
              groupedData.map((modelGroup) => (
                <View key={modelGroup.modelName}>
                  {/* 模型标题:有官方 modelLogo 用图,兜底改矢量 bot(与 RN 端 Bot 同字),不再拿位图冒充图标 */}
                  <View
                    className="inline-flex items-center"
                    style={{ padding: 'var(--spacing-xs-loose) var(--spacing-md)' }}
                  >
                    {modelGroup.modelLogo ? (
                      <Image
                        src={modelGroup.modelLogo}
                        style={{
                          width: rpx(taroGeometry.glyphMd),
                          height: rpx(taroGeometry.glyphMd),
                        }}
                        mode="aspectFit"
                      />
                    ) : (
                      <LineIcon
                        name="bot"
                        size={taroGeometry.glyphMd}
                        color="var(--color-muted-foreground)"
                      />
                    )}
                    <Text
                      className="font-bold"
                      style={{
                        marginLeft: 'var(--spacing-xs-loose)',
                        fontSize: rpx(taroGeometry.textLabel),
                        color: 'var(--color-muted-foreground)',
                      }}
                    >
                      {modelGroup.modelName}
                    </Text>
                  </View>
                  {/* 日期分组 */}
                  {modelGroup.dateGroups.map((dateGroup) => (
                    <View key={dateGroup.date}>
                      <View style={{ padding: 'var(--spacing-xs-loose) var(--spacing-md)' }}>
                        <Text
                          style={{
                            fontSize: rpx(taroGeometry.textCaption),
                            color: 'var(--color-muted-foreground)',
                          }}
                        >
                          {dateGroup.date}
                        </Text>
                      </View>
                      {/* 对话项 */}
                      {dateGroup.chats.map((chat) => {
                        const isActive = chat.id === activeChatId
                        return (
                          <View
                            key={chat.id}
                            className={cn(
                              'flex items-center justify-between',
                              isActive && 'ai-menu-item-active',
                            )}
                            style={{ padding: 'var(--spacing-sm-loose) var(--spacing-md)' }}
                          >
                            <Button
                              variant="bare"
                              className="flex-1 min-w-[var(--spacing-none)]"
                              onClick={() => onChatItemClick?.(chat)}
                              hoverClass="opacity-60"
                            >
                              <Text
                                className="truncate flex-1"
                                style={{
                                  fontSize: rpx(taroGeometry.textBody),
                                  color: isActive
                                    ? 'var(--color-primary)'
                                    : 'var(--color-foreground)',
                                  fontWeight: isActive ? FONT_WEIGHTS.bold : FONT_WEIGHTS.regular,
                                }}
                              >
                                {plainTitleText(chat.title) ?? DEFAULT_CONVERSATION_TITLE}
                              </Text>
                            </Button>
                            {onRemoveChat ? (
                              // 删除键载体 = 矢量(RN 端左滑删除同为矢量),文字 × 冒充图标已收口
                              <Button
                                variant="bare"
                                ariaLabel={tt(drawerActionKey('delete'), '删除')}
                                className="flex-shrink-0"
                                style={{
                                  marginLeft: 'var(--spacing-xs-loose)',
                                  padding: '0 var(--spacing-xs)',
                                }}
                                hoverClass="opacity-60"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onRemoveChat(chat)
                                }}
                              >
                                <LineIcon
                                  name="x"
                                  size={taroGeometry.controlGlyph}
                                  color="var(--color-muted-foreground)"
                                />
                              </Button>
                            ) : null}
                          </View>
                        )
                      })}
                    </View>
                  ))}
                </View>
              ))
            )}

            {/* 其它端会话(2026-11-24,真多端互通):web / RN 产生的会话在这里可见可点,
                点开由 webview 打开 web 对话深链(SSO 自动换登录态),不是只读快照。
                本端产生的会话不进这里 —— 它们已经在上面按模型/日期分组的历史列表里。 */}
            {crossEndChats.length > 0 ? (
              <View>
                <View
                  style={{ padding: 'var(--spacing-sm-loose) var(--spacing-md) var(--spacing-xs)' }}
                >
                  <Text
                    className="font-bold"
                    style={{
                      fontSize: rpx(taroGeometry.textCaption),
                      color: 'var(--color-muted-foreground)',
                    }}
                  >
                    {tt('DrawerComponent.crossEnd', '来自其它端')}
                  </Text>
                </View>
                {crossEndChats.map((chat) => (
                  <Button
                    variant="bare"
                    key={chat.id}
                    className="flex items-center"
                    style={{ padding: 'var(--spacing-sm-loose) var(--spacing-md)' }}
                    hoverClass="opacity-60"
                    onClick={() => openCrossEndChat(chat.id, chat.title)}
                  >
                    <Text
                      className="truncate flex-1"
                      style={{
                        fontSize: rpx(taroGeometry.textBody),
                        color: 'var(--color-foreground)',
                      }}
                    >
                      {plainTitleText(chat.title) ?? DEFAULT_CONVERSATION_TITLE}
                    </Text>
                    {/* 来源端 = 文字标签(不是图标):异端徽章语义优先,三端同词表
                        (sourceWeb / sourceApp 已在四包 × 5 语言里登记) */}
                    <Text
                      className="flex-shrink-0"
                      style={{
                        marginLeft: 'var(--spacing-xs-loose)',
                        fontSize: rpx(taroGeometry.textCaption),
                        color: 'var(--color-muted-foreground)',
                      }}
                    >
                      {chat.source === 'rn' ? tt('sourceApp', 'App') : tt('sourceWeb', '网页')}
                    </Text>
                  </Button>
                ))}
              </View>
            ) : null}
          </ScrollView>

          {/* 历史列表滚动视口上/下边缘淡出(多端一致规格 24px 纯渐变,仅溢出方向显示,
              pointer-events 穿透;色 = 抽屉面板底 var(--color-card) 的 JS 同源值 bgSecondary) */}
          <ScrollEdgeFades
            scrollSelector=".drawer-history-scroll"
            depKey={`${groupedData.length}:${crossEndChats.length}:${drawerScrollTick}`}
            bgColorHsl={COLORS.bgSecondary[resolved]}
          />

          {/* 底部用户信息 */}
          {userinfo ? (
            <View
              className="flex items-center justify-between"
              style={{
                padding: 'var(--spacing-xs-loose) var(--spacing-xs-loose)',
                background: 'var(--color-card)',
              }}
            >
              <View className="flex items-center">
                {/* 头像统一走共享 Avatar(与 RN Drawer 同一个组件、同一圆角角色),不再自绘 Image+radius。 */}
                <Avatar
                  size={24}
                  shape="square"
                  name={userinfo.nickname}
                  source={{ uri: userinfo.avatar || daixaodimingPng }}
                />
                <Text
                  style={{
                    marginLeft: 'var(--spacing-xs-loose)',
                    fontSize: rpx(taroGeometry.textStrong),
                    color: 'var(--color-foreground)',
                  }}
                >
                  {userinfo.nickname || tt('profileEdit.notLoggedIn', '未登录')}
                </Text>
              </View>
              <View className="flex items-center" style={{ gap: 'var(--spacing-sm)' }}>
                <LineIcon
                  name="settings"
                  size={taroGeometry.glyphMd}
                  color="var(--color-muted-foreground)"
                />
                <LineIcon
                  name="message-circle"
                  size={taroGeometry.glyphMd}
                  color="var(--color-muted-foreground)"
                />
              </View>
            </View>
          ) : null}
        </View>
      </View>
    )
  }

  // ===== 默认模式:底部弹层(兼容 MaterialPopup / SkillsPopup / ranking)=====
  return (
    <View className="fixed inset-none z-[90] flex flex-col justify-end">
      <View
        className="absolute inset-none bg-[var(--color-black-40)] transition-opacity"
        onClick={handleMaskClick}
        catchMove
      />
      <View
        className="relative bg-card ui-panel rounded-t-xl overflow-hidden transition-transform"
        style={{ maxHeight: '80vh', height }}
        onClick={handleStop}
        hoverClass="opacity-60"
      >
        <View className="flex justify-center pt-sm pb-xs">
          <View className="w-[calc(var(--spacing-3xl)+var(--spacing-xs))] h-xs rounded-md bg-muted" />
        </View>
        {children}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
