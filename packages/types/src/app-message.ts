// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * packages/types/src/app.ts 的业务域拆分产物之一 —— 本文件承载「message」域。
 *
 * 拆分原因:原 app.ts 单文件行数已超架构契约表对受管模块的单文件上限(config/architecture-policy.yaml
 * 的 contract-file-lines / C1),按业务域拆多入口是既定出路(EX-C2-1 的理由原文即此)。
 * 公开导出面由 ./app.ts 这个 barrel 用 export * 原样递出,与拆分前逐名等值 —— 消费端不得因此改动。
 * 要加类型请加到对应域文件;不要让类型回到 app.ts(app.ts 只允许再导出)。
 */

import type { ReactNode } from 'react'

import type { TFunction } from './app-shared.js'
import type { OnNavigate, OnToast } from './app-host-ports.js'
import type { ToolCall } from './chat.js'

/** 消息中心 Tab key(可扩展为任意 string) */
export type MessageTab = 'system' | 'order' | 'course' | 'social' | (string & {})

/** 消息项(平台注入,字段对齐 mobile-rn MessageCenterScreen Message) */
export interface MessageCenterItem {
  id: string
  type: MessageTab
  title: string
  content: string
  /** 是否已读 */
  read: boolean
  createdAt: string
  /** G2 自动化终态深链会话 id(通知 data jsonb 透传;无则不渲染「查看会话」) */
  sessionId?: string
}

/** 消息中心会话列表项(对齐 Uniapp message 页聊天列表 chatList)
 * 字段对齐 mobile-rn MessageCenterScreen conversations */
export interface MessageConversationItem {
  id: string
  name: string
  avatar?: string
  /** 最后一条消息预览(对齐原 chat-item lastMessage) */
  lastMessage?: string
  /** 最后消息时间(对齐原 chat-item time) */
  time?: string
  /** 未读数(可选,>0 显示红点) */
  unread?: number
  /** 状态文案(可选,如「在线」) */
  status?: string
  /** 是否置顶(chat_conversations.pinned;服务端列表接口已按置顶优先排序返回) */
  pinned?: boolean
}

/** 消息中心私信对话消息(可选;仅小程序私信详情使用) */
export interface MessagePrivateChatMessage {
  id: string
  content: string
  createdAt?: string
  /** 是否本人发出(右侧气泡) */
  self?: boolean
}

/** 消息中心私信对话视图(可选;缺省不渲染,RN 端零变化) */
export interface MessagePrivateChatProps {
  userName: string
  messages: MessagePrivateChatMessage[]
  inputValue: string
  onInputChange: (value: string) => void
  onSend: () => void
  onBack: () => void
  placeholder?: string
  sendLabel?: string
  emptyText?: string
}

/** 消息中心通知设置项 */
export interface MessageSettingsItem {
  key: string
  label: string
  desc?: string
  enabled: boolean
}

/** 消息中心通知设置弹层(可选;缺省不渲染,RN 端零变化) */
export interface MessageSettingsModalProps {
  visible: boolean
  title: string
  subtitle?: string
  closeLabel: string
  items: MessageSettingsItem[]
  onToggle: (key: string, enabled: boolean) => void
  onClose: () => void
}

/** 消息中心共享屏 props */
export interface MessageCenterScreenProps {
  t: TFunction
  items: MessageCenterItem[]
  /** 当前激活 tab */
  activeTab: MessageTab
  /** tab 切换回调,平台注入重新拉取逻辑 */
  onSelectTab: (tab: MessageTab) => void
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击消息卡片回调,可选 */
  onPressItem?: (item: MessageCenterItem) => void
  /** 会话列表(对齐 Uniapp message 页聊天列表;不传则不渲染该区块) */
  conversations?: MessageConversationItem[]
  /** 点击会话回调(对齐 Uniapp handleChatClick → 会话聊天页) */
  onPressConversation?: (item: MessageConversationItem) => void
  /** 置顶/取消置顶会话回调(可选;不传则会话行不渲染置顶按钮)。
   *  调用方一律经 @ihui/api-client setConversationPinned 发起,失败必须有可见反馈。 */
  onTogglePin?: (item: MessageConversationItem) => void
  /** 会话行「标记已读」入口(可选;不传则不渲染) */
  onMarkReadConversation?: (item: MessageConversationItem) => void
  conversationMarkReadLabel?: string
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
  /** 可配置 tab 列表(平台注入 label 与未读数);不传回落到 system/order/course/social 四档 */
  tabs?: { key: string; label: string; unread?: number }[]
  /** 会话区块只在激活 tab 命中该 key 时渲染;不传则在所有 tab 渲染(现状) */
  conversationsTab?: string
  /** 会话区块在多个 tab 下渲染(可选;优先于 conversationsTab) */
  conversationsTabs?: string[]
  /** 搜索条;传了才渲染。过滤由平台负责(共享屏不发请求) */
  search?: { value: string; placeholder?: string; onChangeText: (v: string) => void }
  /** 页头右侧设置入口;不传则不渲染该按钮 */
  onPressSettings?: () => void
  /** 页头下方通知横幅;不传则不渲染 */
  notification?: { text: string; onPress?: () => void }
  /** 消息卡片「标记已读」入口;不传则不渲染(仅未读卡片显示) */
  onMarkRead?: (item: MessageCenterItem) => void
  /** 会话行「删除会话」入口;不传则不渲染 */
  onDeleteConversation?: (item: MessageConversationItem) => void
  /** 自定义 tab 内容(如私信 tab);返回 null 回落默认会话/消息区 */
  renderTabBody?: (tab: string) => ReactNode | null
  /** 通知设置弹层(可选;缺省不渲染) */
  settingsModal?: MessageSettingsModalProps
  /** 私信对话视图(可选;传入时整屏切换到对话,缺省不渲染) */
  privateChat?: MessagePrivateChatProps
  /** 是否还有下一页;显式 false 时隐藏「加载更多」(不传且给了 onLoadMore 则显示) */
  hasMore?: boolean
  /** 正在加载下一页 */
  loadingMore?: boolean
  /** 加载更多回调;不传则不渲染底部入口 */
  onLoadMore?: () => void
  /** 空态文案(默认 messageCenter.empty) */
  emptyText?: string
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
}

/** 批次 15(2026-07-29):消息/记录/关系类(私聊/群聊/系统/详情/积分/学习/收益/邀请/关注/收藏) */

/** 私信列表项(对齐 mobile-rn MessageDirectScreen Item) */
export interface MessageDirectItem {
  memberId: string
  nickname: string
  /** 对方头像地址(可选;缺省显示姓名首字头像) */
  avatarUrl?: string
  lastMessage: string
  lastMessageTime: string
  unreadCount: number
}
export interface MessageDirectScreenProps {
  t: TFunction
  items: MessageDirectItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: MessageDirectItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 群聊列表项(对齐 mobile-rn MessageGroupScreen Item) */
export interface MessageGroupItem {
  groupId: string
  groupName: string
  lastMessage: string
  lastMessageTime: string
  unreadCount: number
}
export interface MessageGroupScreenProps {
  t: TFunction
  items: MessageGroupItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: MessageGroupItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 系统消息列表项(对齐 mobile-rn MessageSystemScreen Item) */
export interface MessageSystemItem {
  id: string
  title: string
  content: string
  time: string
  read: boolean
}
export interface MessageSystemScreenProps {
  t: TFunction
  items: MessageSystemItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: MessageSystemItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 消息详情(对齐 mobile-rn MessageDetailScreen Message) */
export interface MessageDetailData {
  id: string
  subject: string
  content: string
  fromUser: string
  createdAt: string
  read: boolean
}
export interface MessageDetailScreenProps {
  t: TFunction
  message: MessageDetailData | null
  loading: boolean
  error: string
  onReply: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * 站内消息详情(通知条目口径,2026-11-27 三端统一)。
 *
 * 与上面的 MessageDetailData(edu_messages 站内信)是两套数据源:
 * 通知详情不另开接口 —— 通知列表行本身就带全文 content,列表页只是 CSS 截断展示。
 * 三端一律经 @ihui/shared/notifications 的 buildNoticeDetail 投影成本类型,禁止端内重写。
 */
export interface NoticeDetailData {
  id: string
  /** 标题;空标题已由共享投影按正文首行兜底 */
  title: string
  /** 全文正文(不截断) */
  content: string
  /** 原始通知类型(system / order / course / comment / follow / automation …) */
  type: string
  /** 视觉严重档(与列表行图标同源;各端拿不到时缺省 info) */
  level?: 'info' | 'success' | 'warning' | 'error'
  createdAt: string
  read: boolean
  /** G2 自动化等通知的可深链会话 id(读不到就是 null,不制造假入口) */
  sessionId?: string | null
}

/**
 * RN / 小程序共享的站内消息详情抽屉 props。
 * 渲染与字段三端同源(同一份 packages/app 组件),平台只注入剪贴板与深链导航。
 */
export interface NoticeDetailSheetProps {
  t: TFunction
  visible: boolean
  detail: NoticeDetailData | null
  onClose: () => void
  /** 复制消息(平台实现剪贴板);不传则复制按钮不渲染 */
  onCopy?: (detail: NoticeDetailData) => void
  /** 查看会话(detail.sessionId 存在时才渲染);不传则入口不渲染 */
  onOpenSession?: (sessionId: string) => void
  /** 删除本条(平台实现删除出口);不传则不渲染删除按钮(只读公告不提供删除) */
  onDelete?: (detail: NoticeDetailData) => void
  colorScheme?: 'light' | 'dark'
}

/** 批次 29(2026-07-29):AI 主聊天屏 + 开发者入口屏(2 屏迁移自 mobile-rn) */

/** 消息版本族的位置读数（与 @ihui/shared/chat/message-version-family-index 同形）。 */
export interface MessageVersionInfo {
  rootId: string
  index: number
  total: number
  entries: { id: string; ordinal: number; summary: string }[]
}

/** AI 聊天消息(平台无关镜像,字段对齐 @ihui/shared ChatMessage) */
export interface ChatScreenMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  /** 票64(2026-10-18 立):消息级钉选/收藏时刻,由服务端盖章下发(null = 未标记)。
   *  渲染态取这一维,不另立本地布尔 —— 本地布尔会把"库没写进去"显示成"已经钉上了"。 */
  pinnedAt?: string | null
  bookmarkedAt?: string | null
  /** 票64:服务端真实消息 id。历史回放路径的 `id` 带 `-${idx}` 显示后缀(防 FlatList 撞 key),
   *  拿它去调标记接口会打不存在的行,故单独留一条不含后缀的写入口径。 */
  flagTargetId?: string
  /** 失败轮标记(对齐 shared ErrorAwareMessage):流式失败时由 applyStreamError 落 true,
   *  渲染侧据此把气泡换成错误卡片而非正文。此前未声明 ⇒ toChatScreenMessage 透传时被静默丢弃。 */
  error?: boolean
  /** D92/D71②:后端业务错误码。错误卡目录化用:据此出目录标题 + 具体建议动作,不填即 unknown 回落态。 */
  errorCode?: string
  /** 流式无限画布透传:思考过程原文(与气泡的 reasoning 同源) */
  reasoning?: string
  /** 流式无限画布透传:消息创建时间(毫秒时间戳) */
  createdAt?: number
  /** 流式无限画布透传:该轮是否已收到完成标记(决定最后一框是否仍显示流式态) */
  streamCompleted?: boolean
  /** 流式无限画布透传:工具调用列表(拆成工具节点框) */
  toolCalls?: readonly ToolCall[]
  /** 版本族坐标：所属族根消息 id（服务端盖章下发；未开族的消息缺省） */
  parentMessageId?: string | null
  /** 版本族序号：0 为族根，后续重新生成按递增序号入族（服务端盖章下发） */
  siblingIndex?: number | null
}

/** AI 模型选项(平台无关镜像,字段对齐 @ihui/api-client LlmModel) */
export interface ChatScreenModel {
  id: string
  name: string
  provider: string
  context_length: number
  input_price: number
}

/** 顶部导航条目(wrapper 注入,避免共享层依赖 react-navigation) */
export interface ChatScreenNavItem {
  key: string
  label: string
  onPress: () => void
}

/** 批次 30(2026-07-29):MessageInput 消息输入框共享组件(对齐 D 盘 InputArea.vue 全量能力) */

/** 输入框附件类型(图片/文档/视频) */
export type MessageInputFileType = 'image' | 'document' | 'video'

/** 输入框附件条目 */
export interface MessageInputFile {
  id: string
  /** 远端 URL 或本地 uri */
  url: string
  /** 文件名(文档/视频场景使用) */
  filename?: string
  type: MessageInputFileType
}

/** 智能体变量条目(供 D 盘 Agent 变量填槽使用) */
export interface MessageInputAgentVariable {
  /** 变量名(空时显示描述) */
  name: string
  /** 变量类型(text/image) */
  type: 'text' | 'image'
  /** 描述(占位符) */
  description: string
  /** 当前值(text 时为字符串,image 时为 url) */
  value: string
}

/** MessageInput props(平台无关,wrapper 注入所有平台能力) */
export interface MessageInputProps {
  t: TFunction
  /** 当前输入文本 */
  text: string
  /** 占位符(可选,默认用 t('messageInput.placeholder')) */
  placeholder?: string
  /** 是否流式中(显示停止按钮) */
  isStreaming: boolean
  /** 加载中(发送按钮变 loading) */
  isSending: boolean
  /** 是否禁用输入 */
  disabled: boolean
  /** 附件列表 */
  files: MessageInputFile[]
  /** Agent 变量填槽(无则不显示) */
  agentVariables?: MessageInputAgentVariable[]
  /** 是否显示添加附件按钮 */
  showAddFileBtn: boolean
  /** 焦点状态(用于样式切换) */
  isFocused: boolean
  /** 全屏放大模式(独立全屏编辑区) */
  isFullscreen: boolean
  /** 是否处于语音输入模式 */
  isVoiceMode: boolean
  /** 语音录制中(显示波形) */
  isRecording: boolean
  /** 错误提示 */
  error: string

  onTextChange: (v: string) => void
  onSend: () => void
  onStop: () => void
  onFocus: () => void
  onBlur: () => void
  /** 切换全屏 */
  onFullscreenToggle: () => void
  /** 切换语音/键盘模式 */
  onVoiceToggle: () => void
  /** 添加图片(由 wrapper 实现相册/相机) */
  onAddImage: () => void
  /** 添加文件(由 wrapper 实现文档选择) */
  onAddFile: () => void
  /** 移除附件 */
  onRemoveFile: (id: string) => void
  /** 清空输入 */
  onClear: () => void
  /** 开始语音录制 */
  onVoiceStart: () => void
  /** 结束语音录制 */
  onVoiceEnd: () => void
  /** Agent 变量值变更(text) */
  onAgentVariableTextChange?: (index: number, value: string) => void
  /** Agent 变量值变更(image) */
  onAgentVariableImageChange?: (index: number) => void
  colorScheme?: 'light' | 'dark'
}

/** ChatScreen props(平台无关,wrapper 注入数据+SSE/截图/分享/导航回调) */
export interface ChatScreenProps {
  t: TFunction
  messages: ChatScreenMessage[]
  inputText: string
  isStreaming: boolean
  error: string
  models: ChatScreenModel[]
  model: string
  pickerOpen: boolean
  navItems: ChatScreenNavItem[]
  /** MessageInput 所需:wrapper 注入的附件列表 */
  inputFiles?: MessageInputFile[]
  /** MessageInput 所需:智能体变量填槽 */
  agentVariables?: MessageInputAgentVariable[]
  /** MessageInput 所需:输入框焦点 */
  isInputFocused?: boolean
  /** MessageInput 所需:全屏模式 */
  isInputFullscreen?: boolean
  /** MessageInput 所需:语音模式 */
  isVoiceMode?: boolean
  /** MessageInput 所需:语音录制中 */
  isRecording?: boolean
  /** MessageInput 所需:发送中(loading) */
  isSending?: boolean
  /** MessageInput 所需:输入错误 */
  inputError?: string
  onInputTextChange: (v: string) => void
  onSend: () => void
  onStop: () => void
  onModelChange: (id: string) => void
  onPickerOpenChange: (open: boolean) => void
  onLongPressMessage: (item: ChatScreenMessage) => void
  /** 消息气泡 ref 注册回调(wrapper 可用于截图等平台特定能力,共享层不依赖) */
  onMessageRef?: (id: string, el: unknown) => void
  /** MessageInput 事件:输入框焦点 */
  onInputFocus?: () => void
  /** MessageInput 事件:输入框失焦 */
  onInputBlur?: () => void
  /** MessageInput 事件:全屏切换 */
  onInputFullscreenToggle?: () => void
  /** MessageInput 事件:语音模式切换 */
  onInputVoiceToggle?: () => void
  /** MessageInput 事件:添加图片 */
  onInputAddImage?: () => void
  /** MessageInput 事件:添加文件 */
  onInputAddFile?: () => void
  /** MessageInput 事件:移除附件 */
  onInputRemoveFile?: (id: string) => void
  /** MessageInput 事件:清空输入 */
  onInputClear?: () => void
  /** MessageInput 事件:开始语音 */
  onInputVoiceStart?: () => void
  /** MessageInput 事件:结束语音 */
  onInputVoiceEnd?: () => void
  /** MessageInput 事件:Agent 变量文本变更 */
  onInputAgentVariableTextChange?: (index: number, value: string) => void
  /** MessageInput 事件:Agent 变量图片选择 */
  onInputAgentVariableImageChange?: (index: number) => void
  colorScheme?: 'light' | 'dark'
  /** 是否显示顶部标题栏(默认 true) */
  showHeader?: boolean
  /** 是否显示模型选择条(默认 true) */
  showModelBar?: boolean
  /** 是否显示输入栏(默认 true) */
  showInput?: boolean
  /** 消息区改用 RN 原生流式无限画布(输入栏仍由宿主或内建 MessageInput 承载) */
  flowCanvas?: boolean
  /** 画布会话标识:切换会话时重置视图与跟随态 */
  flowConversationKey?: string
  /** 画布节点「引用」回输入框(不传则隐藏引用按钮) */
  flowQuote?: (text: string) => void
  /** 画布节点「复制」(不传则隐藏复制按钮) */
  flowCopy?: (text: string) => void
  /** 画布错误节点「重试」(传了才在错误卡片上显示重试按钮) */
  flowRetry?: (messageId: string) => void
  /** 画布版本位置索引（键为消息 id，仅含多版本族；来自共享 buildVersionInfoByMessageId） */
  flowVersionInfoByMessageId?: ReadonlyMap<string, MessageVersionInfo>
  /** 画布版本切换回调（rootId + 目标消息 id；宿主只切读投影，不写库） */
  flowSelectMessageVersion?: (rootId: string, messageId: string) => void
  /** 画布 ↔ 经典消息列表切换;传了才显示切换入口(宿主持久化自己的偏好) */
  onFlowCanvasToggle?: () => void
  /** 自定义消息渲染(覆盖默认气泡) */
  renderMessage?: (item: ChatScreenMessage, index: number) => React.ReactNode
  /** 消息列表头部(wrapper 用于插入 Material 卡片、图片附件等) */
  renderListHeader?: React.ReactNode
  /** 消息列表尾部(wrapper 用于插入模型类型切换区等) */
  renderListFooter?: React.ReactNode
  /** 消息列表分隔符(wrapper 可传入 null 禁用默认间距) */
  itemSeparatorComponent?: React.ReactNode | null
  /** 根容器样式(wrapper 用于覆盖默认 flex:1,实现自定义布局) */
  containerStyle?: object
  /** 消息列表样式(wrapper 用于覆盖默认 flex:1) */
  flatListStyle?: object
  /** 消息列表 ref(wrapper 可用于加载历史后滚动到底部等平台特定能力) */
  onListRef?: (ref: unknown) => void
  /** 列表之后、输入区之上的状态槽(MCP 状态条等,端侧注入节点) */
  statusSlot?: React.ReactNode
  /** 状态槽之后的队列槽(侧队列交互条等,端侧注入节点) */
  queueSlot?: React.ReactNode
  /** 顶栏整栏覆盖节点(传则替代内建 ChatHeader;屏内不判端,端侧注入) */
  headerNode?: React.ReactNode
  /** 顶栏与消息列表之间的端侧槽(权限档行/端内上下文条等) */
  topSlot?: React.ReactNode
  /** 消息列表声明式透传槽(尾注/孤儿尾注/thinking/滚动语义;共享层只挂载) */
  messageListSlots?: {
    tailNodes?: ReadonlyMap<string, React.ReactNode>
    orphanTailNode?: React.ReactNode
    thinkingNode?: React.ReactNode
    className?: string
    scrollTop?: number
    scrollWithAnimation?: boolean
    showThinkingPlaceholder?: boolean
    /**
     * 流式贴底声明。缺省 false = 既有宿主(群聊/直播等)行为零变化。
     * 判据在 `@ihui/shared/chat` 的 stream-follow(回退即交还滚动权、触底即恢复、内容增长才贴底)。
     */
    followStream?: boolean
    /**
     * 滚动事件入口(两种宿主的形状差异由 `readScrollEventTop` 收口)。
     * 需要"用户上翻后不再拽回底部"的宿主必须挂它 —— 只挂 followStream 时,
     * 判据永远认为用户"一直在底部",于是流式期间照样每帧拽底。
     */
    onScroll?: (event: unknown) => void
    /** 到达底部(RN onEndReached / Taro onScrollToLower)⇒ 恢复跟随。 */
    onEndReached?: () => void
  }
  /** 输入区整栏覆盖节点(传则替代内建 MessageInput;屏内不判端) */
  inputSlot?: React.ReactNode
  /** 尾层覆盖节点(抽屉/弹层;共享层只挂载不判断) */
  overlaySlot?: React.ReactNode
  /** 宿主导航端口(逻辑 target 由宿主映射;屏内不得直接调用平台导航) */
  onNavigate: OnNavigate
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
