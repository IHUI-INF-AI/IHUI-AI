// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序聊天页「端内壳」——把页内视觉节点装配进共享 ChatScreen。
 *
 * 分工(§3 共享层优先):
 * - 布局/槽位顺序/消息列表宿主 = `packages/app/src/features/chat/ChatScreen.tsx`(共享层,不判端);
 * - 本文件只做「端侧节点注入」:权限档行、上下文归因条、快捷问题、任务/MCP/goal/审批、
 *   队列条、输入区、抽屉与弹层。共享层不认识这些节点,也不做 if(端) 分支;
 * - 页内状态/回调以 `ctx` shorthand 传入(键名即页内局部名,零第二份改名)。
 *
 * 负向纪律:本文件不得出现 SSE/接口/持久化逻辑;行为一律来自页内回调或端内子件。
 */

import { Text, View, ScrollView, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useI18n } from '@/i18n'
import { taroType, FONT_WEIGHTS, rnRadius, taroSpacing } from '@ihui/design-tokens'
import { rpx } from '@/utils/rpx'
import { getModelContextCapacity, type Agent } from '@ihui/api-client'
import { formatDateByTemplate } from '@ihui/shared'
import { icon } from '@/constants/remote-icons'
import { CategoryMenu } from '@ihui/rn-app/components/category/CategoryMenu'
import { onToast } from '@/host/on-toast'
import { getToken } from '@/utils/auth'
import LineIcon from '@/components/LineIcon'
import { Tappable, QuickActionButton } from '@ihui/ui-native'
import { PenLine } from 'lucide-react-native'
import {
  DrawerComponent,
  EmptyState,
  InputArea,
  ModelConfigDialog,
  SearchBar,
  type ModelConfig,
} from '@/components'
import { ScrollEdgeFades } from '@/components/BottomFadeMask'
import ChatMessageItem from './ChatMessageItem'
import { NoticeLog } from './notice-log'
import MessageVersionMenu from './message-version-menu'
import ContextUsageStrip from './context-usage-strip'
import CompactionBoundaryStrip from './compaction-boundary-strip'
import { budgetStopReasonText } from '@ihui/shared/chat/budget-stop-note'
import {
  matchSlashCommands,
  resolveSlashCommands,
  type SlashCommand,
} from '@ihui/shared/chat/slash-commands'
// 2026-12-10:提示留痕的落点判据(三端同源),本壳只负责挂进共享列表的 tailNodes
import { placeNotices, type ChatNotice } from '@ihui/shared/chat/notice-log'
import { describeBudgetStopMeta } from './chat-cap-text'
import type { BudgetStopView } from '@/lib/chat-budget-ledger-frames'
import McpStatusStrip from './mcp-status-strip'
import ToolApprovalCard from './tool-approval-card'
import QueueInteractionBar from './queue-interaction-bar'
import { ChatListHeader, ChatThinkingPlaceholder } from './chat-list-extras'
import { ModelDrawer, AgentDrawer, HistoryDrawer } from './ChatDrawers'
import AgentTipDialog from './AgentTipDialog'
import type { ChatScreenMessage, ChatScreenProps } from '@ihui/rn-app'
import { Button } from '@ihui/ui-native'

type SkillCategory = 'all' | 'text' | 'image' | 'video' | 'audio'

/** 本地视图模型:契约主键是 Agent.agentId,本端沿用 id 承载(对齐 mobile-rn AgentShopItem.id) */
export type AgentItem = Pick<Agent, 'name'> & {
  id: string
  description?: string
  avatar?: string
  useCount?: number
  category?: SkillCategory
}

interface SkillsPopupProps {
  visible?: boolean
  agents?: AgentItem[]
  loading?: boolean
  selectedId?: string
  onSelect?: (agent: AgentItem) => void
  onClose?: () => void
}

const CATEGORIES: { key: SkillCategory; labelKey: string }[] = [
  { key: 'all', labelKey: 'common.all' },
  { key: 'text', labelKey: 'aigc.list.catText' },
  { key: 'image', labelKey: 'aigc.list.catImage' },
  { key: 'video', labelKey: 'aigc.list.catVideo' },
  { key: 'audio', labelKey: 'aigc.list.catAudio' },
]

function SkillsPopup({
  visible = false,
  agents = [],
  loading = false,
  selectedId = '',
  onSelect,
  onClose,
}: SkillsPopupProps) {
  const { t } = useI18n()
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState<SkillCategory>('all')

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return agents.filter((a) => {
      const matchCat = category === 'all' || a.category === category
      const matchKw =
        !kw || a.name.toLowerCase().includes(kw) || (a.description || '').toLowerCase().includes(kw)
      return matchCat && matchKw
    })
  }, [agents, keyword, category])

  const handleSelect = useCallback(
    (agent: AgentItem) => {
      onSelect?.(agent)
    },
    [onSelect],
  )

  return (
    <DrawerComponent visible={visible} onClose={onClose} height="70vh">
      <View className="px-lg py-md mb-sm">
        <Text className="text-title font-semibold text-foreground dark:text-muted-foreground">
          {t('ai.skillsPopup.title')}
        </Text>
      </View>

      {/* 搜索栏(统一圆角输入井,共享 SearchBar) */}
      <View className="px-lg py-sm">
        <SearchBar
          className=""
          value={keyword}
          placeholder={t('ai.skillsPopup.searchPlaceholder')}
          onInput={setKeyword}
          onClear={() => setKeyword('')}
        />
      </View>

      <View className="mb-sm px-md py-sm">
        <CategoryMenu
          items={CATEGORIES.map((c) => ({ id: c.key, label: t(c.labelKey) }))}
          selectedId={category}
          onSelect={(id) => setCategory(id as SkillCategory)}
        />
      </View>

      <ScrollView scrollY className="flex-1" style={{ maxHeight: '50vh' }}>
        {loading ? (
          <View className="py-5xl text-center text-body text-muted-foreground">
            <Text>{t('ai.common.loading')}</Text>
          </View>
        ) : filtered.length ? (
          <View className="px-md py-sm">
            {filtered.map((agent) => (
              <Tappable
                key={agent.id}
                className={`flex items-center p-md mb-sm rounded-md ${selectedId === agent.id ? 'bg-muted-soft border border-line-selected' : 'bg-muted'}`}
                onClick={() => handleSelect(agent)}
                hoverClass="opacity-60"
              >
                {agent.avatar ? (
                  <Image
                    className="w-4xl h-4xl rounded-md mr-md bg-muted"
                    src={agent.avatar}
                    mode="aspectFill"
                  />
                ) : (
                  <View className="w-4xl h-4xl rounded-md mr-md bg-cta flex items-center justify-center text-cta-foreground text-title font-semibold">
                    <Text>{agent.name.charAt(0)}</Text>
                  </View>
                )}
                <View className="flex-1 min-w-none">
                  <View className="flex items-center">
                    <Text className="text-body font-medium text-foreground dark:text-muted-foreground truncate">
                      {agent.name}
                    </Text>
                    {selectedId === agent.id ? (
                      <LineIcon
                        name="check-success"
                        size="14px"
                        color="var(--color-success)"
                        className="ml-sm"
                      />
                    ) : null}
                  </View>
                  {agent.description ? (
                    <Text className="block text-label text-muted-foreground dark:text-muted-foreground mt-xs truncate">
                      {agent.description}
                    </Text>
                  ) : null}
                </View>
                {typeof agent.useCount === 'number' ? (
                  <View className="ml-sm text-label text-muted-foreground">
                    <Text>{t('ai.skillsPopup.uses', { n: agent.useCount })}</Text>
                  </View>
                ) : null}
              </Tappable>
            ))}
          </View>
        ) : (
          <EmptyState
            appearance="inline"
            title={keyword ? t('ai.skillsPopup.notFound') : t('ai.skillsPopup.empty')}
          />
        )}
      </ScrollView>
    </DrawerComponent>
  )
}

export type MaterialTab = 1 | 2 | 3 | 4

interface MaterialItem {
  id: string
  title: string
  thumbnail?: string
  createdAt?: string
  content?: string
  tab?: MaterialTab
}

interface MaterialPopupProps {
  visible?: boolean
  tab?: MaterialTab
  items?: MaterialItem[]
  loading?: boolean
  hasMore?: boolean
  selectedId?: string
  onTabChange?: (tab: MaterialTab) => void
  onSelect?: (item: MaterialItem) => void
  onClose?: () => void
  onUpload?: (tab: MaterialTab) => void
  onLoadMore?: () => void
}

const TABS: { key: MaterialTab; labelKey: string; icon: string }[] = [
  { key: 1, labelKey: 'aigc.list.catText', icon: icon('addText') },
  { key: 2, labelKey: 'aigc.list.catImage', icon: icon('addPicter') },
  { key: 3, labelKey: 'aigc.list.catVideo', icon: icon('addVideo') },
  { key: 4, labelKey: 'aigc.list.catAudio', icon: icon('addAudio') },
]

function formatTime(ts?: string): string {
  return formatDateByTemplate(ts, 'MM/DD')
}

function MaterialPopup({
  visible = false,
  tab = 1,
  items = [],
  loading = false,
  hasMore = false,
  selectedId = '',
  onTabChange,
  onSelect,
  onClose,
  onUpload,
  onLoadMore,
}: MaterialPopupProps) {
  const { t } = useI18n()
  const handleScrollToLower = useCallback(() => {
    if (hasMore && !loading && onLoadMore) onLoadMore()
  }, [hasMore, loading, onLoadMore])

  const handleUploadClick = useCallback(() => {
    onUpload?.(tab)
  }, [tab, onUpload])

  const isTextTab = tab === 1
  const isImageTab = tab === 2

  return (
    <DrawerComponent visible={visible} onClose={onClose} height="75vh">
      <View className="flex items-center justify-between px-lg py-md mb-sm">
        <Text className="text-title font-semibold text-foreground dark:text-muted-foreground">
          {t('ai.materialPopup.title')}
        </Text>
        {/* weapp 端不支持 CSS :active,active:bg-primary 为死样式,改用 hoverClass 提供按压反馈 */}
        <Button size="xs" variant="default" hoverClass="opacity-60" onClick={handleUploadClick}>
          <Text>＋ {t('ai.materialPopup.upload')}</Text>
        </Button>
      </View>

      <View className="px-md py-sm mb-sm">
        <CategoryMenu
          items={TABS.map((tabItem) => ({
            id: String(tabItem.key),
            label: t(tabItem.labelKey),
            image: { uri: tabItem.icon },
          }))}
          selectedId={String(tab)}
          onSelect={(id) => onTabChange?.(Number(id) as MaterialTab)}
        />
      </View>

      <ScrollView
        scrollY
        className="flex-1"
        style={{ maxHeight: '55vh' }}
        onScrollToLower={handleScrollToLower}
        lowerThreshold={80}
      >
        {loading && !items.length ? (
          <View className="py-5xl text-center text-body text-muted-foreground">
            <Text>{t('ai.common.loading')}</Text>
          </View>
        ) : items.length ? (
          <View className="px-md py-sm">
            {isImageTab ? (
              <View className="grid grid-cols-3 gap-sm">
                {items.map((item) => (
                  <Tappable
                    key={item.id}
                    className={`relative aspect-square rounded-md overflow-hidden bg-muted ${selectedId === item.id ? 'ring-2 ring-line-selected' : ''}`}
                    hoverClass="opacity-80"
                    onClick={() => onSelect?.(item)}
                  >
                    {item.thumbnail ? (
                      <Image className="w-full h-full" src={item.thumbnail} mode="aspectFill" />
                    ) : (
                      <View className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Image className="w-3xl h-3xl" src={icon('addPicter')} mode="aspectFit" />
                      </View>
                    )}
                    <View className="absolute bottom-none left-none right-none px-xs py-xs bg-black">
                      <Text className="block text-label text-[var(--color-white-98)] truncate">
                        {item.title}
                      </Text>
                    </View>
                  </Tappable>
                ))}
              </View>
            ) : (
              <View>
                {items.map((item) => (
                  <Tappable
                    key={item.id}
                    className={`flex p-md mb-sm rounded-md ${selectedId === item.id ? 'bg-muted-soft border border-line-selected' : 'bg-muted'}`}
                    onClick={() => onSelect?.(item)}
                    hoverClass="opacity-60"
                  >
                    <View className="w-5xl h-5xl mr-md rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      {item.thumbnail ? null : (
                        <Image
                          className="w-xl h-xl"
                          src={
                            isTextTab
                              ? icon('addText')
                              : tab === 3
                                ? icon('addVideo')
                                : icon('addAudio')
                          }
                          mode="aspectFit"
                        />
                      )}
                    </View>
                    <View className="flex-1 min-w-none">
                      <View className="flex items-center">
                        <Text className="text-body font-medium text-foreground dark:text-muted-foreground truncate">
                          {item.title}
                        </Text>
                        {selectedId === item.id ? (
                          <LineIcon
                            name="check-success"
                            size="14px"
                            color="var(--color-success)"
                            className="ml-sm"
                          />
                        ) : null}
                      </View>
                      {isTextTab && item.content ? (
                        <Text className="block text-label text-muted-foreground dark:text-muted-foreground mt-xs line-clamp-2">
                          {item.content}
                        </Text>
                      ) : null}
                      {item.createdAt ? (
                        <Text className="block text-label text-muted-foreground mt-xs">
                          {formatTime(item.createdAt)}
                        </Text>
                      ) : null}
                    </View>
                  </Tappable>
                ))}
              </View>
            )}

            {loading && items.length ? (
              <View className="py-md text-center text-label text-muted-foreground">
                <Text>{t('ai.materialPopup.loadMore')}</Text>
              </View>
            ) : null}
            {!loading && !hasMore && items.length ? (
              <View className="py-md text-center text-label text-muted-foreground">
                <Text>{t('ai.materialPopup.noMore')}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <EmptyState appearance="inline" title={t('ai.materialPopup.empty')} />
        )}
      </ScrollView>
    </DrawerComponent>
  )
}

// 端内壳上下文:页级状态/回调按页内局部名 shorthand 传入。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ChatShellCtx = Record<string, any>

/**
 * 装配共享屏 props:所有节点在共享层槽位上挂载,顺序由共享层固定
 * (header → top → list → status → queue → input → overlay)。
 */
export function buildChatShellProps(ctx: ChatShellCtx): ChatScreenProps {
  const {
    t,
    tt,
    messages,
    messageRows,
    versionList,
    businessFormTails,
    currentModelName,
    currentModel,
    models,
    modelsLoading,
    modelsRefreshing,
    refreshModels,
    modelPoolScope,
    handleModelScopeChange,
    // 提示留痕(页内独立 state):只读消费,记录规则全在 shared,壳不判去重/上限
    notices,
    modelDrawerVisible,
    setModelDrawerVisible,
    openModelDrawer,
    selectModel,
    agent,
    chatHistories,
    historyDrawerVisible,
    setHistoryDrawerVisible,
    setAgentDrawerVisible,
    setAgentTipVisible,
    agentTipVisible,
    closeAgentTip,
    agentDrawerVisible,
    handleClearHistory,
    handleSelectHistory,
    clearChat,
    workspaceTier,
    tierText,
    latestCacheTokens,
    // 批次 3:七类上下文账本 / 压缩边界 / 预算停止终态(均由页内 SSE 或进入会话查询落 state)
    contextLedger,
    compactionBoundary,
    budgetStop,
    scrollTop,
    scrollToBottom,
    handleListScroll,
    handleReachBottom,
    earlierHasMore,
    loadingEarlier,
    handleLoadEarlier,
    tishiShow,
    setTishiShow,
    quickMarkingBusy,
    handleQuickMarkingPrompt,
    user,
    handleRecharge,
    favoritedMsgs,
    toggleFavorite,
    thinking,
    streamActivities,
    streamActivityExpanded,
    setStreamActivityExpanded,
    taskStatusBarNode,
    goalNotice,
    approvalQueue,
    approvalRecords,
    approvalSending,
    handleApprovalDecision,
    sideQueue,
    handleSideQueueGuide,
    handleReuse,
    handleRegenerate,
    handleLongPress,
    handleEdit,
    handleSpeak,
    setReasoningPopupContent,
    setReasoningPopupVisible,
    reasoningPopupVisible,
    reasoningPopupContent,
    selectedMaterial,
    setSelectedMaterial,
    materialDrawerVisible,
    setMaterialDrawerVisible,
    materialTab,
    setMaterialTab,
    openSkillsPopup,
    materials,
    materialsLoading,
    materialHasMore,
    handleLoadMore,
    openMaterialDrawer,
    handleMaterialUpload,
    selectMaterial,
    skillsPopupVisible,
    setSkillsPopupVisible,
    agents,
    agentsLoading,
    activeAgentId,
    selectSkill,
    inputValue,
    setInputValue,
    pendingQuestion,
    onSubmitQuestionAnswer,
    onWithdrawQuestion,
    imgsList,
    sendMessage,
    handleImageAdd,
    handleRemoveImage,
    handleVoicePress,
    handleVoiceRelease,
    stopGeneration,
    handleSwitchMessageVersion,
    floderInputIcon,
    fileIcon,
    modelConfig,
    modelConfigVisible,
    setModelConfigVisible,
    handleModelConfigEdited,
    promoteModelConfigDefaults,
    resetModelConfig,
    conversationId,
  } = ctx

  const renderMessage = (_item: ChatScreenMessage, index: number): ReactNode => {
    const entry = versionList.items[index]
    if (!entry) return null
    const { msg, idx } = entry
    return (
      <>
        <ChatMessageItem
          msg={msg}
          onReuse={handleReuse}
          // 票59:把"点的是哪一条"传下去 —— 不给 target 时 handleRegenerate 只会
          // 落到最后一条助手消息上,给旧回答重生成就会挂错版本族。
          onRegenerate={msg.role === 'assistant' ? () => handleRegenerate(msg) : undefined}
          onLongPress={() => handleLongPress(msg, idx)}
          onEdit={msg.role === 'user' ? () => handleEdit(msg, idx) : undefined}
          isFavorited={
            msg.role === 'assistant' && !msg.error && msg.timestamp
              ? favoritedMsgs.has(String(msg.timestamp))
              : undefined
          }
          onToggleFavorite={
            msg.role === 'assistant' && !msg.error && msg.timestamp
              ? () => toggleFavorite(msg)
              : undefined
          }
          onSpeak={msg.role === 'assistant' && !msg.error ? handleSpeak : undefined}
          onOpenReasoning={
            msg.role === 'assistant' && msg.reasoning
              ? () => {
                  setReasoningPopupContent(msg.reasoning || '')
                  setReasoningPopupVisible(true)
                }
              : undefined
          }
          /* 票59:版本切换器锚在当前激活的 assistant 消息之后(与 web 气泡尾同一位置语义)。
             判族/位置读数唯一源 = @ihui/shared/chat/message-version-family,端内零第二份实现;
             节点经注入位进共享件,共享件不认识端也不判族。 */
          versionMenuSlot={
            msg.role === 'assistant' && msg.id ? (
              <MessageVersionMenu
                messages={versionList.familyRows}
                messageId={msg.id}
                onSwitch={handleSwitchMessageVersion}
              />
            ) : null
          }
        />
      </>
    )
  }

  const headerNode = (
    <View className="nav-bar safe-area-bottom" style={{ background: 'transparent' }}>
      <Button
        size="auto"
        variant="ghost"
        className="nav-left"
        hoverClass="opacity-60"
        onClick={openModelDrawer}
      >
        {/* 对齐 RN ChatScreen modelBar 的「{模型}: {当前模型}」:选择器此前没有字段名,只有值 */}
        <Text
          style={{
            fontSize: taroType.caption.fontSize,
            color: 'var(--color-muted-foreground)',
            marginRight: 'var(--spacing-xs)',
          }}
        >
          {t('chat.modelLabel')}:
        </Text>
        <Text className="nav-title">{currentModelName || t('ai.title')}</Text>
        <LineIcon
          name="chevron-down"
          size={24}
          color="var(--color-muted-foreground)"
          className="nav-arrow"
        />
      </Button>
      {/* 顶栏标题位(共享屏 header 第一行是产品名,本端此前整块缺失):
          与共享屏同一视觉层级——标题居左组与入口组之间、弱化字号。
          取共享屏同一个键,端内不再自立标题文案。 */}
      <Text className="min-w-none flex-1 truncate px-[8rpx] text-center text-body font-semibold text-foreground">
        {t('chat.title')}
      </Text>
      <View className="nav-right">
        {/* 无限画布入口(2026-12-27):与 Web AI 面板画布按钮、RN 聊天画布入口同一能力;
            小程序此前只有跳转壳、没有任何可见入口,画布实际打不开。 */}
        <Button
          size="xs"
          variant="ghost"
          ariaLabel="无限画布"
          hoverClass="opacity-60"
          onClick={() => Taro.navigateTo({ url: '/pkg-mirror3/agent-canvas/index' })}
        >
          画布
        </Button>
        {agent ? (
          <Button
            size="xs"
            variant="ghost"
            hoverClass="opacity-60"
            onClick={() => setAgentDrawerVisible(true)}
          >
            <Text className="nav-agent">{agent.name}</Text>
          </Button>
        ) : null}
        <Button
          size="icon-xs"
          variant="ghost"
          hoverClass="opacity-60"
          onClick={() => setAgentTipVisible(true)}
        >
          ?
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          className="mr-[var(--spacing-sm)]"
          ariaLabel={t('ai.history.title')}
          hoverClass="opacity-60"
          onClick={() => setHistoryDrawerVisible(true)}
        >
          <Image src={fileIcon} className="w-[30rpx] h-[30rpx]" mode="aspectFit" />
        </Button>
        {messages.length ? (
          <Button size="xs" variant="ghost" hoverClass="opacity-60" onClick={clearChat}>
            {t('ai.clear')}
          </Button>
        ) : null}
      </View>
    </View>
  )

  const topSlot = (
    <>
      {/* D111:权限档交代行(取数失败整行隐藏,不假装知道档位;缺键用端内中文兜底) */}
      {workspaceTier !== null ? (
        <View
          className="permission-tier"
          style={{ padding: `${rpx(taroSpacing.xs)} ${rpx(taroSpacing.md)}` }}
        >
          <Text
            style={{ fontSize: taroType.caption.fontSize, color: 'var(--color-muted-foreground)' }}
          >
            {tierText.label}: {tierText.title} · {tierText.desc}
          </Text>
        </View>
      ) : null}

      {/* 上下文占用归因条(消费共享引擎,tailPreview 语义与 web 端一致)。
          G-403:缓存两维由 onUsage 帧落到页级 state 后传入 —— 没采到时组件收 null,
          归因条显示"不可得"而非 0(与 web 端同一口径)。 */}
      {messages.length ? (
        <ContextUsageStrip
          messages={messages}
          maxTokens={currentModel ? getModelContextCapacity(currentModel) : 0}
          cacheReadTokens={latestCacheTokens.cacheReadTokens}
          cacheWriteTokens={latestCacheTokens.cacheWriteTokens}
          contextLedger={contextLedger?.ledger ?? null}
          contextLedgerTurn={contextLedger?.turnIndex ?? null}
        />
      ) : null}
      {/* 批次 3:压缩边界回看。boundary 缺席/旧会话无此能力时组件返回 null,不占位。 */}
      <CompactionBoundaryStrip boundary={compactionBoundary} />
    </>
  )

  const statusSlot = (
    <>
      {selectedMaterial ? (
        <View className="material-tag">
          <Text className="material-tag-text">{selectedMaterial.title}</Text>
          <Button
            size="icon-xs"
            variant="ghost"
            ariaLabel={t('a11y.closeTag')}
            ariaRole="button"
            hoverClass="opacity-60"
            onClick={() => setSelectedMaterial(null)}
          >
            <LineIcon name="x" size={32} color="var(--color-muted-foreground)" />
          </Button>
        </View>
      ) : null}

      {/* 任务进度状态条(plan_updated 驱动;共享派生层返回 null 时整体不挂载,零占位)。
          实例由 chat.tsx 持有并注入,本壳只负责在原挂载位渲染 —— 同屏唯一实例。 */}
      {taskStatusBarNode}

      {/*
        D154(2026-10-01 收口渲染面):MCP 连接状态行。数据源是共享层那一份 `mcpStatusLedger`
        (帧怎么进表由 `src/lib/user-broadcast.ts` 那条唯一接线负责,本端渲染侧只读表 ⇒ 无第二条连接)。
        空表 ⇒ 组件返回 null、零占位(连上不是要提示的事,与 TaskStatusBar 同一纪律)。
      */}
      <McpStatusStrip />

      {/*
        D152(2026-09-29 立):会话目标(goal)的服务端主副本经下行帧 `goal_updated` 到达后,
        本端以一行胶囊呈现「目标原文 + 状态档」——票面要求的是**看得见状态**这一档,
        刻意不给输入口/操作按钮(本端没有 /goal 的发起面,"看得见却改不了"是假 affordance)。
        `status:'cleared'` ⇒ describeGoalNotice 返回 null ⇒ 整行消失(幂等)。
      */}
      {goalNotice ? (
        <View
          data-testid="goal-notice-strip"
          className="mx-[20rpx] mt-[8rpx] flex flex-row items-center rounded-md bg-muted px-[16rpx] py-[8rpx]"
        >
          <Text className="text-caption font-semibold text-muted-foreground">
            {goalNotice.label}
          </Text>
          {goalNotice.objective ? (
            <Text className="ml-[12rpx] flex-1 text-caption text-foreground">
              {goalNotice.objective}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/*
        D136(2026-10-01 立,承 V4 #94/D84):高危工具审批确认卡(渲染位)。
        卡上没有"关闭"出口(审批不能被关掉绕过)。已处理记录渲染在卡体外(records),
        被拒/未生效的条目留人工放行出口(§30)。队列空且无记录 ⇒ 组件返回 null、零占位。
      */}
      <ToolApprovalCard
        request={approvalQueue[0] ?? null}
        queueCount={Math.max(0, approvalQueue.length - 1)}
        records={approvalRecords}
        sending={approvalSending}
        tt={tt}
        onDecision={(payload) => void handleApprovalDecision(payload)}
      />
    </>
  )

  const queueSlot = (
    /* D38:队列交互条(空队列返回 null,零占位);运行中发送一律入队,单条引导由 onGuide 上抛 */
    <QueueInteractionBar
      items={sideQueue.items}
      streaming={thinking}
      // G-171a:待决审批事实喂入许可门(真实来源 = approvalQueue 非空)
      awaitingApproval={approvalQueue.length > 0}
      onReorder={sideQueue.reorder}
      onUndo={(itemId) => {
        const removed = sideQueue.remove(itemId)
        if (removed) setInputValue(removed)
      }}
      onEdit={sideQueue.edit}
      onGuide={(itemId) => void handleSideQueueGuide(itemId)}
    />
  )

  /**
   * 斜杠命令:2026-11-27 与 RN 同源下沉 `@ihui/shared/chat/slash-commands`。
   * 本端可真执行 `/new /clear /model /status /help` 与模板类;`/compact` 依赖手动压缩端点、
   * `/goal` 依赖 RN 目标卡与 goal_updated 落点,小程序暂未接,先不出现在候选里,
   * 避免"点了没反应"的假 affordance。
   */
  const slashCommands = resolveSlashCommands(t).filter(
    (cmd) => cmd.id !== 'slashCompact' && cmd.id !== 'slashGoal',
  )
  const slashCandidates = inputValue.trimStart().startsWith('/')
    ? matchSlashCommands(inputValue, slashCommands)
    : []

  const runSlashCommand = (cmd: SlashCommand): void => {
    if (cmd.id === 'slashNew') {
      setInputValue('')
      clearChat()
      return
    }
    if (cmd.id === 'slashClear') {
      setInputValue('')
      return
    }
    if (cmd.id === 'slashModel') {
      setInputValue('')
      openModelDrawer()
      return
    }
    if (cmd.id === 'slashStatus') {
      setInputValue('')
      onToast(
        t('slashCmd.statusToast', {
          model: currentModelName || currentModel || t('chat.modelLabel'),
          count: messages.length,
          state: t(thinking ? 'slashCmd.stateStreaming' : 'slashCmd.stateIdle'),
        }),
        { kind: 'info', duration: 3000 },
      )
      return
    }
    if (cmd.id === 'slashHelp') {
      setInputValue('')
      // 只列本端真能执行的命令:共享 formatSlashHelp 会带上 /compact,本端暂未接。
      onToast(
        t('slashCmd.helpPrefix', {
          list: slashCommands.map((c) => `${c.trigger} ${c.title}`).join(' · '),
        }),
        { kind: 'info', duration: 4000 },
      )
      return
    }
    if (cmd.promptTemplate !== undefined) {
      setInputValue(cmd.promptTemplate)
      return
    }
    setInputValue('')
  }

  const inputSlot = (
    <View className="input-box-content safe-area-bottom">
      {/* 斜杠命令候选:输入以 `/` 开头时出现;点一条即执行或填充模板。 */}
      {slashCandidates.length > 0 ? (
        <View className="mx-[8rpx] mb-[8rpx] overflow-hidden ui-popover rounded-md border border-line-container bg-card">
          <ScrollView scrollY showScrollbar={false} className="max-h-[360rpx]">
            {slashCandidates.map((cmd) => (
              <Tappable
                key={cmd.id}
                className="px-[20rpx] py-[14rpx]"
                hoverClass="opacity-60"
                onClick={() => runSlashCommand(cmd)}
              >
                <View className="flex flex-row items-center justify-between">
                  <Text className="text-body font-medium text-foreground">{cmd.title}</Text>
                  <Text className="text-caption text-muted-foreground">{cmd.trigger}</Text>
                </View>
                {cmd.description ? (
                  <Text className="mt-[2rpx] text-caption text-muted-foreground">
                    {cmd.description}
                  </Text>
                ) : null}
              </Tappable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      {/* 作业拍照批改快捷按钮:与 Web / RN 共用唯一 QuickActionButton 与同一句提示词,
          输入区上方常驻,流式生成中隐藏(对齐 RN ChatInputBar.quickPromptRow)。 */}
      {thinking ? null : (
        <View className="quick-action-row">
          <QuickActionButton
            icon={PenLine}
            label={t('eduMarking.chatQuickPrompt')}
            accessibilityLabel={`${t('eduMarking.chatQuickPrompt')} · ${t('eduMarking.chatQuickPromptHint')}`}
            testID="ai-marking-quick-prompt"
            busy={quickMarkingBusy === true}
            onPress={() => void handleQuickMarkingPrompt()}
          />
        </View>
      )}
      <View className="tool-icons">
        {/* `/` 入口:小程序没有键盘斜杠习惯,给一个可见触发钮,点一下即打开候选。 */}
        <Button
          size="icon-xs"
          variant="ghost"
          hoverClass="opacity-60"
          ariaRole="button"
          ariaLabel={t('slashCmd.paletteTitle')}
          onClick={() => setInputValue('/')}
        >
          <Text
            className="font-semibold text-muted-foreground"
            style={{ fontSize: taroType.bodySm.fontSize }}
          >
            /
          </Text>
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          ariaLabel={t('ai.materialPopup.title')}
          hoverClass="opacity-60"
          onClick={openMaterialDrawer}
        >
          <Image src={floderInputIcon} className="tool-icon w-[40rpx] h-[40rpx]" mode="aspectFit" />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          ariaLabel={t('aiSkill.title')}
          ariaRole="button"
          hoverClass="opacity-60"
          onClick={(e) => {
            // 技能图标嵌在输入区内,不 stopPropagation 会穿透触发外层 onFocus/onClick,
            // 弹起键盘后又立刻被弹层顶掉。
            e.stopPropagation()
            openSkillsPopup()
          }}
        >
          <LineIcon
            name="brain"
            size={40}
            color="var(--color-muted-foreground)"
            className="tool-icon w-[40rpx] h-[40rpx]"
          />
        </Button>
        {/* 模型参数入口(2026-12-07 接活):与上方工具图标同族,矢量 LineIcon,字色 muted-foreground。
            点开挂载 ModelConfigDialog(default 变体);不 stopPropagation 会穿透输入区聚焦。 */}
        <Button
          size="icon-xs"
          variant="ghost"
          ariaLabel={tt('model.configTitle', '模型配置')}
          ariaRole="button"
          hoverClass="opacity-60"
          onClick={(e) => {
            e.stopPropagation()
            setModelConfigVisible(true)
          }}
        >
          <LineIcon
            name="sliders-horizontal"
            size={40}
            color="var(--color-muted-foreground)"
            className="tool-icon w-[40rpx] h-[40rpx]"
          />
        </Button>
      </View>
      <InputArea
        variant="ai-home"
        value={inputValue}
        onInput={(text: string) => setInputValue(text)}
        placeholder={t('ai.inputPlaceholder')}
        imgsList={imgsList}
        onSend={(text: string) => sendMessage(text)}
        onImageAdd={handleImageAdd}
        onRemoveImage={handleRemoveImage}
        onVoicePress={handleVoicePress}
        onVoiceRelease={handleVoiceRelease}
        onKeyboardHeightChange={(h: number) => {
          if (h > 0) {
            // 键盘弹起时滚动到底部
            setTimeout(() => scrollToBottom(), 100)
          }
        }}
      />
      {thinking ? (
        <Button
          size="sm"
          variant="default"
          className="ml-[var(--spacing-sm)]"
          hoverClass="opacity-60"
          onClick={stopGeneration}
        >
          {t('ai.stop')}
        </Button>
      ) : null}
    </View>
  )

  const overlaySlot = (
    <>
      {/* 消息滚动视口上/下边缘淡出(2026-11-10 多端一致规格:纯渐变 24px、仅溢出方向显示、
          pointer-events 穿透;与 Web ScrollEdgeFades / 胶囊 BottomFadeMask 同族,见该组件头注)。
          消息列表宿主在共享层(经 rn-compat 渲染,拿不到 onScroll)⇒ 选择器快照 + IO 实时触发
          (IO 观察行节点,根治纯手指滑动滞后,见 ScrollEdgeFades 头注);行节点在孙级
          (rn-compat ScrollView 垫了一层 contentContainer view)⇒ childSelector 指到行层。
          depKey 并入 消息数/流式态/scrollTop(流式每个增量都会翻动 scrollTop,重建 IO 观察)。
          颜色 = 页面背景令牌:chat.css .page 用 var(--color-background),与 COLORS.bgPrimary 同源同值。
          z-index=40 依据(2026-11-10 复核 chat.css):.msg-list 与 .input-area(z:5)为 flex 兄弟
          无空间重叠;浮层族 agent 全屏 998 / 输入全屏放大 999 / 弹层 1000 均 > 40 ⇒ 淡出条正确
          沉于全屏态之下;胶囊 50 > 40 ⇒ 不压胶囊。无冲突,维持默认 40。 */}
      <ScrollEdgeFades
        scrollSelector=".msg-list"
        childSelector=".msg-list > view > view"
        depKey={`${messages.length}:${thinking ? 1 : 0}:${scrollTop}`}
      />
      <ModelDrawer
        visible={modelDrawerVisible}
        onClose={() => setModelDrawerVisible(false)}
        models={models}
        selectedId={currentModel}
        loading={modelsLoading}
        refreshing={modelsRefreshing}
        onRefresh={refreshModels}
        poolScope={modelPoolScope}
        onPoolScopeChange={handleModelScopeChange}
        onSelect={selectModel}
      />
      <MaterialPopup
        visible={materialDrawerVisible}
        tab={materialTab}
        items={materials.map(
          (m: {
            id: string
            title: string
            coverUrl?: string
            content?: string
            createdAt?: string
          }) => ({
            id: m.id,
            title: m.title,
            thumbnail: m.coverUrl,
            content: m.content,
            createdAt: m.createdAt,
            tab: materialTab,
          }),
        )}
        loading={materialsLoading}
        hasMore={materialHasMore}
        selectedId={selectedMaterial?.id}
        onTabChange={setMaterialTab}
        onSelect={(item: {
          id: string
          title: string
          thumbnail?: string
          content?: string
          createdAt?: string
        }) =>
          selectMaterial({
            id: item.id,
            title: item.title,
            coverUrl: item.thumbnail,
            content: item.content,
            createdAt: item.createdAt,
          })
        }
        onClose={() => setMaterialDrawerVisible(false)}
        onUpload={handleMaterialUpload}
        onLoadMore={handleLoadMore}
      />
      <SkillsPopup
        visible={skillsPopupVisible}
        agents={agents}
        loading={agentsLoading}
        selectedId={activeAgentId}
        onSelect={selectSkill}
        onClose={() => setSkillsPopupVisible(false)}
      />
      {/* 模型参数面板(2026-12-07 接活):default 变体,文本模型;会话 id 在位才挂
          「提升为默认」出口(与 RN 同一判据 —— 纯本地新聊没有会话可提升)。 */}
      <ModelConfigDialog
        visible={modelConfigVisible}
        variant="default"
        modelType="text"
        config={modelConfig}
        onChange={(next: ModelConfig | Record<string, unknown>) =>
          handleModelConfigEdited(next as ModelConfig)
        }
        onClose={() => setModelConfigVisible(false)}
        onPromoteToDefaults={conversationId ? promoteModelConfigDefaults : undefined}
        onResetAll={resetModelConfig}
      />
      <AgentDrawer
        visible={agentDrawerVisible}
        onClose={() => setAgentDrawerVisible(false)}
        agent={agent}
      />
      <HistoryDrawer
        visible={historyDrawerVisible}
        onClose={() => setHistoryDrawerVisible(false)}
        histories={chatHistories}
        onSelect={handleSelectHistory}
        onClear={handleClearHistory}
      />
      <AgentTipDialog visible={agentTipVisible} onClose={closeAgentTip} />
      {/* BUG-67:AI 主动提问卡(question 帧 → onRawLine 认领 → onQuestion → 页级挂起态)。
          挂共享屏既有 overlaySlot(容器内最后渲染位,视口固定定位 + zIndex 层级语义),
          不再以页级浮层写回 chat.tsx;点选项把回答写回输入框,用户点发送即续流;
          关闭只收卡,不吞掉已有输入。 */}
      {pendingQuestion ? (
        <View
          style={{
            position: 'fixed',
            left: '16px',
            right: '16px',
            bottom: '96px',
            zIndex: 999,
            padding: '16px',
            borderRadius: rnRadius.xl,
            backgroundColor: 'var(--color-card)',
            boxShadow: '0 2px 12px rgba(0,0,0,0.18)',
          }}
        >
          <Text
            style={{
              fontSize: taroType.strong.fontSize,
              fontWeight: FONT_WEIGHTS.bold,
              color: 'var(--color-foreground)',
            }}
          >
            {pendingQuestion.prompt}
          </Text>
          {pendingQuestion.options.map((o: { id: string; label: string }) => (
            <Button
              size="sm"
              variant="secondary"
              className="mt-[10px] w-full justify-start"
              key={o.id}
              hoverClass="opacity-60"
              onClick={() => {
                void onSubmitQuestionAnswer([o.id], '')
              }}
            >
              {o.label}
            </Button>
          ))}
          <Button
            size="xs"
            variant="ghost"
            className="mt-[10px] self-start"
            hoverClass="opacity-60"
            onClick={() => {
              onWithdrawQuestion()
            }}
          >
            {pendingQuestion.allowCustom
              ? pendingQuestion.allowMultiple
                ? '可多选 / 自行输入,也可关闭'
                : '可自行输入,也可关闭'
              : '关闭'}
          </Button>
        </View>
      ) : null}
      {reasoningPopupVisible ? (
        <Tappable feedback={false}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'var(--color-black-50)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onClick={() => setReasoningPopupVisible(false)}
          hoverClass="opacity-60"
        >
          <Tappable feedback={false}
            style={{
              width: 'calc(100% - 80rpx)',
              maxHeight: '50vh',
              background: 'var(--color-card)',
              borderRadius: rnRadius.lg,
              padding: 'var(--spacing-sm-loose)',
              overflow: 'auto',
            }}
            onClick={(e: { stopPropagation: () => void }) => e.stopPropagation()}
            hoverClass="opacity-60"
          >
            <View
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 'var(--spacing-xs-loose)',
              }}
            >
              <Text
                style={{
                  fontSize: taroType.body.fontSize,
                  fontWeight: FONT_WEIGHTS.semibold,
                  color: 'var(--color-foreground)',
                }}
              >
                {t('ai.chatMessageItem.thinkingProcess')}
              </Text>
              <Button
                size="icon-xs"
                variant="ghost"
                ariaLabel={t('a11y.close')}
                ariaRole="button"
                hoverClass="opacity-60"
                onClick={() => setReasoningPopupVisible(false)}
              >
                <LineIcon name="x" size={32} color="var(--color-muted-foreground)" />
              </Button>
            </View>
            <Text
              style={{
                fontSize: taroType.label.fontSize,
                color: 'var(--color-foreground)',
                lineHeight: '1.6',
                whiteSpace: 'pre-wrap',
              }}
            >
              {reasoningPopupContent}
            </Text>
          </Tappable>
        </Tappable>
      ) : null}
    </>
  )

  // 2026-12-10(用户口径「别是现在这个结构在这里显示，而是真正在 ai 对话流里显示」):
  // 提示条按发生时刻挂到对应消息之后(共享列表 `tailNodes` 的既有契约),不再堆在流尾。
  const noticePlacement = placeNotices(
    notices as readonly ChatNotice[],
    (messageRows as Array<ChatScreenMessage & { timestamp?: number }>).map((m) => ({
      id: m.id,
      at: m.timestamp,
    })),
  )
  const tailNodes = new Map<string, ReactNode>(businessFormTails.tailNodes ?? [])
  for (const [messageId, list] of noticePlacement.afterMessage) {
    const existing = tailNodes.get(messageId)
    tailNodes.set(
      messageId,
      (
        <>
          {existing}
          <NoticeLog notices={list} />
        </>
      ) as ReactNode,
    )
  }
  const headerWithNotices = (
    <>
      {headerNode}
      {noticePlacement.beforeFirst.length > 0 ? (
        <NoticeLog notices={noticePlacement.beforeFirst} />
      ) : null}
    </>
  )

  return {
    t,
    messages: messageRows,
    inputText: inputValue,
    isStreaming: thinking,
    error: '',
    models,
    model: currentModel,
    pickerOpen: false,
    navItems: [],
    onInputTextChange: (v: string) => setInputValue(v),
    onSend: () => sendMessage(inputValue),
    onStop: stopGeneration,
    onModelChange: selectModel,
    onPickerOpenChange: () => undefined,
    onLongPressMessage: () => undefined,
    onNavigate: (target: string) => {
      void Taro.navigateTo({ url: target })
    },
    onToast,
    showHeader: false,
    showModelBar: false,
    showInput: false,
    renderMessage,
    renderListHeader: (
      <ChatListHeader
        t={t}
        earlierHasMore={earlierHasMore}
        loadingEarlier={loadingEarlier}
        onLoadEarlier={handleLoadEarlier}
        agent={agent}
        tishiShow={tishiShow}
        onToggleTishi={() => setTishiShow((v: boolean) => !v)}
        showWelcome={!messages.length}
        tokenBalance={(user as Record<string, unknown>)?.tokenBalance as number | undefined}
        isLoggedIn={!!user || !!getToken()}
        onRecharge={handleRecharge}
      />
    ),
    renderListFooter: (
      <>
        {/* 批次 3:预算硬停止 = 会话终态的内联提示(非失败卡)。只消费 level='stopped' 的
            BudgetStopView;其后即使再来 warning 帧也不会改写该 state,提示因此不被覆盖。 */}
        {budgetStop ? (
          <View className="budget-stop-inline">
            <Text className="budget-stop-main">
              {budgetStopReasonText((budgetStop as BudgetStopView).reasonCode)}
            </Text>
            <Text className="budget-stop-meta">
              {describeBudgetStopMeta(budgetStop as BudgetStopView)}
            </Text>
          </View>
        ) : null}
        {/* W5:流式执行事件最小可视化(工具调用 / subagent / 计划 / 终端等),简化列表 + 可折叠 */}
        {streamActivities.length > 0 ? (
          <View className="msg-item assistant">
            <View className="avatar assistant">{t('ai.chatMessageItem.ai')}</View>
            <View className="bubble">
              <Button
                size="xs"
                variant="ghost"
                className="justify-start"
                hoverClass="opacity-60"
                onClick={() => setStreamActivityExpanded((v: boolean) => !v)}
              >
                {t('ai.stream.title')} ({streamActivities.length}){' '}
                {streamActivityExpanded ? t('ai.chatMessageItem.collapse') : t('ai.tishi.view')}
              </Button>
              {streamActivityExpanded ? (
                <View style={{ marginTop: 'var(--spacing-xs)' }}>
                  {streamActivities.map((a: { id: string; text: string }) => (
                    <Text
                      key={a.id}
                      className="bubble-text"
                      style={{
                        display: 'block',
                        fontSize: taroType.caption.fontSize,
                        lineHeight: '1.6',
                      }}
                    >
                      · {a.text}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
      </>
    ),
    messageListSlots: {
      className: 'msg-list',
      scrollTop,
      scrollWithAnimation: true,
      // D4:跟底的两个入口挂在这里,判据在页内(shared/chat/stream-follow),共享列表只透传。
      onScroll: handleListScroll,
      onEndReached: handleReachBottom,
      showThinkingPlaceholder: true,
      thinkingNode: <ChatThinkingPlaceholder t={t} />,
      // 2026-12-10:业务表单与提示留痕都按 messageId 锚到对应行之后(同一 map,
      // 同锚点时 Fragment 拼接而非覆盖),流尾只留业务表单自己的 orphan 节点。
      tailNodes,
      orphanTailNode: businessFormTails.orphanTailNode,
    },
    headerNode: headerWithNotices,
    topSlot,
    statusSlot,
    queueSlot,
    inputSlot,
    overlaySlot,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
