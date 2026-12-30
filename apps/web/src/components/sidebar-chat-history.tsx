// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { resolveConversationRemark } from '@ihui/shared/utils/conversation-remark'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import {
  Trash2,
  MessageCirclePlus,
  MoreVertical,
  Download,
  Archive,
  ArchiveRestore,
  Pencil,
  FileText,
  FileCode,
  FileJson,
  FileDown,
  Camera,
  Image as ImageIcon,
  Link2,
  Copy,
  FileArchive,
  LogIn,
  ListFilter,
  FolderOpen,
  // D165:侧栏「移动到分组」入口图标(文件夹 + 入箭头)
  FolderInput,
  Tags,
  Pin,
  PinOff,
  Star,
  // D187:侧栏「标记为未读」菜单图标(信封=未读语义)
  Mail,
  // V3 #62:侧栏会话搜索开关图标(放大镜=收起态,X=激活态,点击收起并清空)
  Search,
  X,
  // V3 #62:侧栏批量选择开关(多选态)
  ListChecks,
  // 按钮层级重构(2026-10-26):导出/压缩收进二级子菜单,压缩项与历史页 conversation-list 同型用 Shrink
  Shrink,
  // 2026-11-24:会话来源端徽章(非本端录入才显示)
  Smartphone,
  AppWindow,
} from 'lucide-react'
import { ArrowUpDown } from '@/components/icons/lucide-safe'
import { cn } from '@/lib/utils'
import { SIDEBAR_MENU_POPUP_ITEM_CLASS, SIDEBAR_MENU_POPUP_LIST_CLASS } from '@/lib/nav-styles'
import { fetchApi } from '@/lib/api'
import { formatMonthDayTime } from '@/lib/format'
import {
  archiveConversation,
  unarchiveConversation,
  setConversationPinned,
  // V3 #62:侧栏批量动作走 api-client 唯一出口(§3 禁止端内裸 fetch 调后端)
  batchOperateConversations,
  type BatchConversationAction,
} from '@ihui/api-client'
import {
  DEFAULT_CONVERSATION_TITLE,
  filterByFolder,
  getOrgMeta,
  listFolderNames,
  plainTitleText,
  sortPinnedFirst,
} from '@ihui/shared'
// 2026-11-05:日期分桶下沉到共享层(小程序历史页同源消费),语义改动只改那一份。
import {
  buildConversationsListUrl,
  filterConversationsByKeyword,
  groupByDate,
  mergeSearchConversationSources,
} from '@/components/sidebar-chat-history-model'
export { filterConversationsByKeyword, groupByDate } from '@/components/sidebar-chat-history-model'
import { useChatStore } from '@/stores/chat'
import { useConversationOrgMap, useConversationOrgStore } from '@/stores/conversation-org'
// D165:分组置顶(pin/unpin)客户端 store —— 只存分组名,分组本身仍以 orgMap 派生
import { useConversationGroupPinStore, usePinnedFolders } from '@/stores/conversation-group-pin'
// D165:移动到分组/分组置顶排序的判据层(纯函数)。UI 只负责取数与呈现,
// 四态判据与排序规则一律走这里,不在组件里复刻第二份。
import { resolveMoveToGroup, orderFoldersWithPinned } from '@/components/sidebar/move-to-group'
// D165:移动对话框(受控;目标选择态归它自己,四态判定与写入归宿主)
import { MoveToGroupDialog } from '@/components/sidebar/move-to-group-dialog'
// 2026-11-21:置顶类常驻开关的图标唯一实现(状态式,防"图标与高亮态相反")
import { PinToggleIcon } from '@/components/common/pin-toggle-icon'
// D187:侧栏「标记为未读」客户端标记 store(localStorage 按 userId 分桶,打开即清)
import {
  useConversationUnreadMarks,
  useConversationUnreadMarkStore,
} from '@/stores/conversation-unread-mark'
import {
  ConversationOrgDialog,
  type ConversationOrgSubmitValue,
} from '@/components/chat/conversation-org-dialog'
import {
  ConversationAttentionBadges,
  type ConversationAttentionById,
} from '@/components/chat/conversation-list'
import { isWaitingForConversation, resolveConversationAttention } from '@/hooks/use-sidebar'
import {
  downloadConversationJson,
  downloadConversationSnapshot,
  downloadConversationShareCard,
  downloadConversationZip,
  copyConversationMarkdown,
  shareConversationLink,
  printConversationPdf,
  type ExportRoleLabel,
} from '@/components/chat/conversation-export'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { useToast } from '@/hooks/use-toast'
import { useConversationListActions } from '@/hooks/use-conversation-list-actions'
import { useConversationRowActions } from '@/hooks/use-conversation-row-actions'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
// D187:标记未读圆点悬停提示(§4 禁原生提示窗,与 conversation-list 未读徽章同款)
import { Tooltip } from '@/components/feedback'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  // 按钮层级重构(2026-10-26):Radix 二级子菜单三件套 + 分隔线
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import {
  Loading,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Input,
  Button, // D191:重命名对话框 helper 描述行(对齐 Dialog a11y 语义, 关联 title)
  DialogDescription, // V3 #62:侧栏搜索框复用全项目统一搜索井(/chat/history 页同款)
  Checkbox,
  TapTarget,
} from '@ihui/ui-react'
// V3 #62:侧栏搜索框(批量选择复选框与 /chat/history 同一控件)
import { SearchInput } from '@ihui/ui-react/search-input'
// V3 #62:侧栏批量选择的选中集唯一持有者 + 动作条(动作条不持有选中集,只读 props)
import { useConversationSelection } from '@/components/sidebar/use-conversation-selection'
import { ConversationBatchBar } from '@/components/sidebar/conversation-batch-bar'
// D186:归档「不再提示」偏好(勾选后持久化到 localStorage,后续归档跳过二次确认)
import { useArchivePrefsStore } from '@/stores/archive-prefs'
// D179:会话绑定 Issue(搜索对话框 + 行徽章 + metadata.issueBinding 解析)
import {
  IssueBindDialog,
  LinkedIssueBadge,
  resolveIssueBinding,
} from '@/components/chat/issue-bind-dialog'

export interface ConversationItem {
  id: string
  title: string
  model: string
  lastMessageAt: string
  messageCount: number
  /** 会话创建/更新时间(后端列表接口已返回);lastMessageAt 缺失时作为分桶时间回退,见 resolveConversationTime */
  createdAt?: string | null
  updatedAt?: string | null
  archivedAt?: string | null
  /** 2026-08-30 立:会话置顶标记(后端已排序置顶优先;侧栏展示 + 菜单切换) */
  pinned?: boolean
  /** 2026-12-30 立:会话收藏标记(后端列表已回传;侧栏星标 + 菜单/批量切换) */
  favorite?: boolean
  /** D53 会话注意力态(G-64):该行未读更新数(>0 显示未读徽章);后端暂无字段时由 attentionById 覆盖 */
  unreadCount?: number
  /** D53:该行显式等待态(备用通道,主链路走 attentionById + pendingQuestion 联动) */
  hasPendingQuestion?: boolean
  /** D179:会话业务元数据原样透传(绑定 Issue 走 metadata.issueBinding,经 resolveIssueBinding 解析) */
  metadata?: unknown
  /** 2026-11-24:该会话由哪个端录入(统一后端 chat_conversations.source);缺省视为 web */
  source?: 'web' | 'rn' | 'miniapp'
}

interface ConversationsResponse {
  conversations: ConversationItem[]
  total: number
  page: number
  pageSize: number
}

async function fetchConversations(
  page = 1,
  search = '',
  archivedOnly = false,
): Promise<ConversationsResponse> {
  // 后端 GET /api/chat/conversations 已支持 search（按标题 + 备注，跨全量历史分页），
  // archivedOnly=1 时只返回已归档会话；关键词非空时交给服务端过滤，不再只筛当前已加载的首页。
  const res = await fetchApi<ConversationsResponse>(
    buildConversationsListUrl(page, search, archivedOnly),
  )
  return unwrapApiResult(res)
}

/**
 * 创建时标题(2026-11-16 立):后端在首次命名 / 首次改名时把"第一个有信息量的标题"
 * 留档到 `metadata.originalTitle`,此后自动重估只改 title、不再覆盖它。
 * 非法/缺失一律返回 null(侧栏据此不渲染历史提示,保持原样)。
 */
function resolveOriginalTitle(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null
  const value = (metadata as Record<string, unknown>).originalTitle
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

/**
 * 侧边栏内嵌的任务列表卡片(对齐旧架构 SidebarChatHistory.vue 视觉设计)。
 * - 卡片容器:border + rounded-md + bg-card,宽度与上方"新建任务"按钮一致(w-full,无 mx-2)
 * - 列表 max-h-220px 滚动
 * - hover/active 用 ::before 伪元素 inset-x-2 实现悬浮胶囊效果
 * - active 左侧 2px 高亮条
 * - 操作按钮:MoreVertical 三点菜单 + DropdownMenu(重命名 / 归档 / 导出 / 压缩 / 删除)
 * - 删除确认:用 ConfirmDialog,删除成功/失败用 sonner toast 反馈
 * - 重命名:用 Dialog + Input
 * - 按时间分组:今天 / 本周(7天内)/ 本月(30天内)
 * - 空状态:图标 + 文案 + "新建任务"引导按钮
 * - 折叠态完全不渲染(避免无文字宽度)
 */
export type SidebarChatHistoryProps = {
  collapsed: boolean
  /** D53 注意力覆盖表(可选,派生输入,不碰 store) */
  attentionById?: ConversationAttentionById
  /** 移动端抽屉传入:选中会话/点新建后收起抽屉,避免抽屉继续盖住聊天区 */
  onCloseMobile?: () => void
}

/** 折叠态零 Hook 早退:侧栏折叠时不订阅查询/Store,按需分包也不会被拉取 */
export function SidebarChatHistory(props: SidebarChatHistoryProps) {
  if (props.collapsed) return null
  return <SidebarChatHistoryContent {...props} collapsed={false} />
}

function SidebarChatHistoryContent({
  collapsed,
  attentionById,
  onCloseMobile,
}: SidebarChatHistoryProps) {
  const t = useTranslations('chatHistory')
  const tc = useTranslations('aiChat')
  // D188:运行中徽标文案复用 shared taskStatus.activityRunning(既有词汇,不新建键)
  const tTask = useTranslations('taskStatus')
  const te = useTranslations('chat.exportMenu')
  // V3 #62:复用 chatSearchBar.searchAriaLabel(旧孤儿件 ChatSearchBar 仍在库内未接线,
  // D149 三分法处置=保留;该文件删除前本键在此与它双消费,此处不是唯一消费者)
  const t2 = useTranslations('chatSearchBar')
  const tCommon = useTranslations('common')
  const tChat = useTranslations('chat')
  const ts = useTranslations('settings')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const { success, error } = useToast()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  // 2026-09-02 ready 来源补充:bootstrap 未就绪时 isAuthenticated 可能是 localStorage
  // 残留的 true,需等 ready 后再按真实登录态渲染(与 LoginDialog/PageClient 同模式)。
  const { ready } = useAuthBootstrap()
  const currentConversationId = useChatStore((s) => s.conversationId)
  // D53 联动(store 只读):挂起的提问归属当前会话 → 当前行自动进入等待态
  const pendingQuestion = useChatStore((s) => s.pendingQuestion)
  // D188:运行中徽标(单流架构,仅当前会话可能处于流式运行态)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const openPanel = useAiPanelStore((s) => s.openPanel)

  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  // 行「⋯」菜单受控开合:三点按钮与行右键共用同一开关态(与工作台会话栏同构)
  const [menuOpenId, setMenuOpenId] = React.useState<string | null>(null)
  // 收藏动作复用共享行级动作出口(单一实现,与 /chat/history、工作台会话栏同源)
  const { favMutation } = useConversationRowActions()
  const {
    pendingRenameId,
    setPendingRenameId,
    renameValue,
    setRenameValue,
    remarkValue,
    setRemarkValue,
    renamePending,
    handleRename,
    confirmRename,
    handleExport,
    handleCompress,
  } = useConversationListActions(setBusyId)
  const renameInputRef = React.useRef<HTMLInputElement>(null)

  // D20 会话组织(G-11):文件夹/标签客户端元数据 store(v1,localStorage 按 userId 分桶)
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const orgMap = useConversationOrgMap(userId)
  const setOrgFolder = useConversationOrgStore((s) => s.setFolder)
  const setOrgTags = useConversationOrgStore((s) => s.setTags)
  const orgFolders = React.useMemo(() => listFolderNames(orgMap), [orgMap])
  // D165:已置顶分组(只读快照)。置顶顺序由 orderFoldersWithPinned 决定,
  // 分组本身仍以 orgMap 派生 —— 置顶记录里已不存在的分组不会凭空长出来。
  const pinnedFolders = usePinnedFolders(userId)
  const toggleGroupPin = useConversationGroupPinStore((s) => s.togglePin)
  /** 置顶优先的分组清单(筛选下拉与移动对话框共用同一份顺序) */
  const orderedFolders = React.useMemo(
    () => orderFoldersWithPinned(orgFolders, pinnedFolders),
    [orgFolders, pinnedFolders],
  )
  // D165:移动到分组对话框的宿主态。ids 为空数组=不打开;单选与批量走同一个对话框。
  // 目标分组的选择态归对话框自己所有(它每次 open 重置),宿主只在提交那一刻取回目标。
  const [pendingMoveIds, setPendingMoveIds] = React.useState<string[]>([])
  // D187:当前用户的「标记为未读」集合(只读快照;动作经 store 单独取,引用稳定)
  const unreadMarks = useConversationUnreadMarks(userId)
  const markUnread = useConversationUnreadMarkStore((s) => s.markUnread)
  const clearUnreadMark = useConversationUnreadMarkStore((s) => s.clearMark)
  /** 文件夹筛选:undefined=全部,null=未分组,字符串=指定文件夹 */
  const [folderFilter, setFolderFilter] = React.useState<string | null | undefined>(undefined)
  // 2026-12-31:头部归档按钮控制任务列表在「进行中 / 已归档」之间切换;
  // 归档列表由服务端 archivedOnly=1 过滤,前端不再用 favoriteOnly 冒充归档。
  const [showArchived, setShowArchived] = React.useState(false)
  // 2026-12-30:拖拽会话到另一个会话的文件夹徽章上直接归类(归入后自动沿用该徽章所属分组)
  const [folderDropTargetId, setFolderDropTargetId] = React.useState<string | null>(null)
  // D189:排序方式(pinnedFirst=置顶优先=既有默认行为;byTime=后端返回序=按时间)
  const [sortMode, setSortMode] = React.useState<'pinnedFirst' | 'byTime'>('pinnedFirst')
  const [pendingOrgItem, setPendingOrgItem] = React.useState<ConversationItem | null>(null)
  // D179:「绑定 Issue」对话框宿主行(绑定/换绑/解绑都在对话框内完成)
  const [issueDialogFor, setIssueDialogFor] = React.useState<ConversationItem | null>(null)

  // V3 #62:侧栏会话搜索(收起态=放大镜按钮,展开态=SearchInput)。
  // 本地过滤用于即时反馈(标题/备注/文件夹/标签);关键词稳定 250ms 后再叠加服务端搜索
  // （按标题+备注跨全量历史分页,不再只筛已加载的首页 20 条）。
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const trimmedSearchQuery = searchQuery.trim()
  const searching = trimmedSearchQuery.length > 0
  const [serverSearchKeyword, setServerSearchKeyword] = React.useState('')
  React.useEffect(() => {
    if (!trimmedSearchQuery) {
      setServerSearchKeyword('')
      return
    }
    const timer = window.setTimeout(() => setServerSearchKeyword(trimmedSearchQuery), 250)
    return () => window.clearTimeout(timer)
  }, [trimmedSearchQuery])
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  // 展开时自动聚焦(对齐旧孤儿件 ChatSearchBar 的 show→focus 交互;该文件仍在库内
  // 未接线、D149 处置保留 —— 此前注释误称"已删除",按磁盘现状更正)
  React.useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])
  /** 收起搜索:必须同步清空关键词,否则隐藏的输入框会残留旧过滤条件导致列表"消失" */
  const closeSearch = React.useCallback(() => {
    setSearchOpen(false)
    setSearchQuery('')
  }, [])

  React.useEffect(() => {
    if (pendingRenameId) {
      const id = requestAnimationFrame(() => {
        renameInputRef.current?.focus()
        renameInputRef.current?.select()
      })
      return () => cancelAnimationFrame(id)
    }
  }, [pendingRenameId])

  // 2026-10-15:本行原本只看 isAuthenticated —— 冷启动时它可能是 localStorage 残留的
  // true 而 bootstrap 还没跑完,侧栏照样抢跑一发注定 401 的请求(L252-254 已取 ready
  // 却没进 enabled,即本模式原始缺陷)。补 ready 后所有会话冷启动的抢跑一并止血。
  const listEnabled = ready && isAuthenticated && !collapsed
  const {
    data,
    isLoading: isBaseLoading,
    error: baseQueryError,
    fetchNextPage: fetchNextBasePage,
    hasNextPage: baseHasNextPage,
    isFetchingNextPage: isFetchingNextBasePage,
  } = useInfiniteQuery({
    queryKey: ['chat', 'conversations', 'infinite', showArchived ? 'archived' : 'active'],
    queryFn: ({ pageParam = 1 }) => fetchConversations(pageParam, '', showArchived),
    initialPageParam: 1,
    getNextPageParam: (last) => {
      const totalPages = Math.ceil(last.total / last.pageSize)
      return last.page < totalPages ? last.page + 1 : undefined
    },
    enabled: listEnabled,
    staleTime: 30 * 1000,
  })

  // 关键词服务端搜索(2026-12-30 修复):仅关键词稳定(防抖 250ms)后启用,
  // 走同一列表接口的 search 参数按标题+备注跨全量历史搜索,分页语义与基础列表一致。
  const serverSearchReady = searching && serverSearchKeyword === trimmedSearchQuery
  const {
    data: searchData,
    isLoading: isSearchLoading,
    error: searchQueryError,
    fetchNextPage: fetchNextSearchPage,
    hasNextPage: searchHasNextPage,
    isFetchingNextPage: isFetchingNextSearchPage,
  } = useInfiniteQuery({
    queryKey: [
      'chat',
      'conversations',
      'infinite',
      'search',
      showArchived ? 'archived' : 'active',
      serverSearchKeyword,
    ],
    queryFn: ({ pageParam = 1 }) =>
      fetchConversations(pageParam, serverSearchKeyword, showArchived),
    initialPageParam: 1,
    getNextPageParam: (last) => {
      const totalPages = Math.ceil(last.total / last.pageSize)
      return last.page < totalPages ? last.page + 1 : undefined
    },
    enabled: listEnabled && serverSearchReady,
    staleTime: 30 * 1000,
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetchApi(`/api/chat/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: (_data, id) => {
      // 2026-12-30 修复:删掉的正是当前打开会话 → 清空当前会话，避免 AI 面板继续停在已删除会话上。
      if (useChatStore.getState().conversationId === id) {
        useChatStore.getState().setConversationId(null)
      }
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      success(tc('deleteSuccess'))
      setPendingDeleteId(null)
    },
    onError: (err: Error) => {
      error(err.message || tc('deleteFailed'))
    },
  })

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await archiveConversation(id)
      return unwrapApiResult(res)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
  })

  const unarchiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await unarchiveConversation(id)
      return unwrapApiResult(res)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
  })

  // D20 置顶/取消置顶(G-11;后端 2026-08-30 已支持 pinned 排序,侧栏补齐入口)
  const pinMutation = useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) =>
      setConversationPinned(id, pinned),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
    onError: () => error(tc('toast.pinFailed')),
  })

  // V3 #62:搜索/筛选管道必须提到条件早退之前算完 —— useConversationSelection 是
  // hook,摆在 `if (collapsed) return null` / 未登录 return 之后就违反 Rules of Hooks
  // (折叠与展开两条路径的 hook 数量不同)。管道本身与移动前逐字同形,只是换了位置。
  // 基础列表(不带关键词):本地即时过滤与文件夹/标签元数据匹配的取样面
  const baseItems = React.useMemo(
    // flatten 所有已加载页的 conversations(infinite scroll 累积)
    () => data?.pages.flatMap((p) => p.conversations) ?? [],
    [data],
  )
  // 服务端搜索结果(关键词稳定后按标题+备注跨全量历史分页)
  const serverSearchItems = React.useMemo(
    () => searchData?.pages.flatMap((p) => p.conversations) ?? [],
    [searchData],
  )
  // 本地关键词匹配:输入瞬间的即时反馈;文件夹/标签是客户端元数据,服务端搜不到,需本地补
  const localSearchItems = React.useMemo(
    () => (searching ? filterConversationsByKeyword(baseItems, searchQuery, orgMap) : baseItems),
    [searching, baseItems, searchQuery, orgMap],
  )
  // D20(G-11) + V3 #62 + D189:管道 = 关键词结果(服务端+本地并集) → 文件夹筛选 → 排序
  // (D189 切换器:置顶优先=既有稳定排序;按时间=保持后端返回序,不再重排)
  const items = React.useMemo(() => {
    let source: ConversationItem[]
    if (!searching) {
      source = baseItems
    } else if (serverSearchReady) {
      // 服务端结果覆盖全量历史的标题/备注匹配;本地再补上已加载基础列表里命中关键词的
      // 文件夹/标签/备注项,按 id 去重 —— 既跨页又不在搜索时丢掉客户端元数据匹配。
      source = mergeSearchConversationSources(serverSearchItems, localSearchItems)
    } else {
      // 防抖窗口内先展示本地即时结果,不阻塞输入
      source = localSearchItems
    }
    const filtered = filterByFolder(source, orgMap, folderFilter)
    return sortMode === 'pinnedFirst' ? sortPinnedFirst(filtered) : filtered
  }, [
    searching,
    serverSearchReady,
    serverSearchItems,
    localSearchItems,
    baseItems,
    folderFilter,
    sortMode,
  ])
  /** 当前**可见**会话 id:全选/反选的取值面(不得拿未筛的全量列表,否则会勾上用户看不见的项) */
  const visibleIds = React.useMemo(() => items.map((item) => item.id), [items])
  // 非搜索态的时间分组只随可见列表变化重算（搜索态平铺不分组，不白算）
  const groupedItems = React.useMemo(
    () => (searching ? [] : groupByDate(items)),
    [searching, items],
  )
  // V3 #62:选中集的唯一持有者。行内复选框与批量动作条都只读这一份,不分叉。
  const selection = useConversationSelection(visibleIds)
  const [batchBusy, setBatchBusy] = React.useState(false)
  // D186:批量在飞动作(批量归档在途时动作条按钮文案切「正在归档任务...」)
  const [lastBatchAction, setLastBatchAction] = React.useState<BatchConversationAction | null>(null)
  // D186:归档二次确认(打开中的待归档会话 + 确认钮在途态 + 不再提示勾选)
  const [pendingArchive, setPendingArchive] = React.useState<ConversationItem | null>(null)
  const [archiveConfirmPending, setArchiveConfirmPending] = React.useState(false)
  const [archiveNoAsk, setArchiveNoAsk] = React.useState(false)

  // V3 #62:批量动作(删除/归档/取消归档)。走 api-client 唯一出口;
  // !success 必须 throw —— 否则后端 400(如单次 >100 项)会被当成成功、界面无反馈。
  const batchMutation = useMutation({
    mutationFn: async ({ action, ids }: { action: BatchConversationAction; ids: string[] }) => {
      const res = await batchOperateConversations(action, ids)
      return unwrapApiResult(res)
    },
    onSuccess: (_data, { action, ids }) => {
      // 2026-12-30 修复:批量删除里包含当前打开的会话 → 清空当前会话，避免停在已删会话上。
      const currentId = useChatStore.getState().conversationId
      if (action === 'delete' && currentId && ids.includes(currentId)) {
        useChatStore.getState().setConversationId(null)
      }
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      const msgMap: Record<BatchConversationAction, string> = {
        delete: t('batchDeleteSuccess'),
        archive: t('batchArchiveSuccess'),
        unarchive: t('batchUnarchiveSuccess'),
        favorite: t('batchFavoriteSuccess'),
        unfavorite: t('batchUnfavoriteSuccess'),
      }
      success(msgMap[action])
      // 删除成功后显式清空:可见集裁剪已让残留不可见,但选中态本身不该继续挂着
      if (action === 'delete') selection.clear()
    },
    onError: (err: Error, { action }) => {
      // 2026-12-30 修复:批量归档/收藏失败此前统一回退成「删除失败」,误报操作类型;
      // 按动作取各自兜底提示(收藏类没有专属失败词条时用通用「操作失败,请稍后重试」)。
      const fallback =
        action === 'delete'
          ? tc('deleteFailed')
          : action === 'archive' || action === 'unarchive'
            ? tc('toast.archiveFailed')
            : ts('operationFailedRetry')
      error(toFriendlyOr(err, fallback))
    },
  })

  const runBatch = (action: BatchConversationAction) => {
    const ids = [...selection.orderedSelectedIds]
    if (ids.length === 0) return
    setBatchBusy(true)
    setLastBatchAction(action)
    batchMutation.mutate({ action, ids }, { onSettled: () => setBatchBusy(false) })
  }

  if (collapsed) return null

  // 2026-09-02 修复:bootstrap 未就绪时,即使 localStorage 残留 isAuthenticated=true,
  // token 仍为 null,直接渲染对话列表会导致 401 或空状态闪现。
  // 等待 ready 后再按真实登录态渲染。
  // 2026-10-26 收窄:「还没查完」≠「确认未登录」(与 admin/layout 同口径)——!ready 这一格
  // 只给"校验中"加载态,绝不渲染「请先登录」,否则冷启动静默续期中的已登录用户被画成被踢出。
  if (!ready) {
    return (
      <div
        role="region"
        data-sidebar-expanded-only
        aria-label={t('title')}
        className="w-full rounded-lg bg-card p-1.5"
      >
        <div className="flex items-center justify-between px-1.5 pb-1 text-label font-semibold uppercase tracking-wider text-muted-foreground/70">
          <span>{tc('history')}</span>
        </div>
        <div className="font-[weight:inherit] flex items-center gap-1.5 px-2 py-3 text-label text-muted-foreground">
          <Loading iconOnly size="md" className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t('loading')}</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div
        role="region"
        data-sidebar-expanded-only
        aria-label={t('title')}
        className="w-full rounded-lg bg-card p-1.5"
      >
        <div className="flex items-center justify-between px-1.5 pb-1 text-label font-semibold uppercase tracking-wider text-muted-foreground/70">
          <span>{tc('history')}</span>
        </div>
        <div className="font-[weight:inherit] flex items-center gap-1.5 px-2 py-3 text-label text-muted-foreground">
          <LogIn className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t('loginRequired')}</span>
        </div>
      </div>
    )
  }

  // total: 后端真实总数(首页返回,所有页一致)
  // items / baseItems / 管道已上移到条件早退之前(V3 #62,Rules of Hooks)
  const total = data?.pages[0]?.total ?? 0
  // 搜索态:防抖窗口内或服务端首屏尚未返回时视为加载中,避免把“还在搜”误显示成“无匹配”
  const searchPending =
    searching && (!serverSearchReady || (isSearchLoading && serverSearchItems.length === 0))
  const isLoading = searching ? searchPending && items.length === 0 : isBaseLoading
  const queryError = searching ? searchQueryError : baseQueryError
  const hasNextPage = searching
    ? serverSearchReady && (searchHasNextPage ?? false)
    : baseHasNextPage
  const isFetchingNextPage = searching
    ? serverSearchReady && isFetchingNextSearchPage
    : isFetchingNextBasePage
  const fetchNextPage = () => {
    if (searching) {
      if (serverSearchReady) void fetchNextSearchPage()
    } else {
      void fetchNextBasePage()
    }
  }
  const filteredOut = items.length === 0 && (searching || baseItems.length > 0)

  const handleSelect = (item: ConversationItem) => {
    // D187:打开会话 = 已读,清掉「标记为未读」标记
    if (userId) clearUnreadMark(userId, item.id)
    // 以 store 的实时会话 id 为准(同一行连点只触发一次切换);不同行的快速切换
    // 不再被旧实现的 400ms 全局锁吞掉(点了另一条会话没反应)。
    if (useChatStore.getState().conversationId === item.id) {
      openPanel()
      // 2026-12-30 修复:移动端抽屉里点当前会话也要收起抽屉,否则聊天区被抽屉盖住
      onCloseMobile?.()
      return
    }
    useChatStore.getState().setConversationId(item.id)
    openPanel()
    // 2026-12-30 修复:移动端抽屉选择会话后收起抽屉(桌面调用方不传,无副作用)
    onCloseMobile?.()
  }

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setPendingDeleteId(id)
  }

  const confirmDelete = () => {
    if (pendingDeleteId) {
      setBusyId(pendingDeleteId)
      deleteMutation.mutate(pendingDeleteId, {
        onSettled: () => setBusyId(null),
      })
    }
  }

  // D186:归档/取消归档的执行体(从确认弹层与行内菜单两条路径收敛到这里)
  const runArchiveToggle = (
    item: ConversationItem,
    callbacks?: { onSuccess?: () => void; onError?: () => void },
  ) => {
    setBusyId(item.id)
    const mutation = item.archivedAt ? unarchiveMutation : archiveMutation
    mutation.mutate(item.id, {
      onSettled: () => setBusyId(null),
      onSuccess: () => {
        success(item.archivedAt ? tc('toast.unarchived') : tc('toast.archived'))
        callbacks?.onSuccess?.()
      },
      onError: () => {
        error(tc('toast.archiveFailed'))
        callbacks?.onError?.()
      },
    })
  }

  // D186(对齐竞品 nav.archiveChatTitle/archiveChatDoNotAskAgain):归档前二次确认;
  // 勾过「不再提示」(或取消归档)走原直达路径,确认弹层只拦归档方向。
  const handleArchiveToggle = (item: ConversationItem) => {
    if (!item.archivedAt && !useArchivePrefsStore.getState().skipArchiveConfirm) {
      setPendingArchive(item)
      return
    }
    runArchiveToggle(item)
  }

  // D186:确认归档(勾选「不再提示」则成功后才持久化偏好;确认钮在途时由弹层显示「正在归档...」)
  const confirmArchive = () => {
    if (!pendingArchive) return
    setArchiveConfirmPending(true)
    const target = pendingArchive
    runArchiveToggle(target, {
      onSuccess: () => {
        // 2026-12-30:归档失败时保留确认弹层供直接重试,也不提前把「不再提示」写死;
        // 成功后才收口弹层并落偏好。
        if (archiveNoAsk) useArchivePrefsStore.getState().setSkipArchiveConfirm(true)
        setArchiveConfirmPending(false)
        setPendingArchive(null)
        setArchiveNoAsk(false)
      },
      onError: () => {
        setArchiveConfirmPending(false)
      },
    })
  }

  // D20 置顶切换(G-11):成功文案区分 pinned/unpinned
  const handlePinToggle = (item: ConversationItem) => {
    setBusyId(item.id)
    pinMutation.mutate(
      { id: item.id, pinned: !item.pinned },
      {
        onSettled: () => setBusyId(null),
        onSuccess: () => success(item.pinned ? tc('toast.unpinned') : tc('toast.pinned')),
      },
    )
  }

  // 2026-12-30:收藏/取消收藏(共享 favMutation 已改为按目标态 POST/DELETE,失败自动回滚)
  const handleFavoriteToggle = (item: ConversationItem) => {
    setBusyId(item.id)
    favMutation.mutate(
      { id: item.id, favorite: !item.favorite },
      { onSettled: () => setBusyId(null) },
    )
  }

  // D187:侧栏「标记为未读」入口(成功 toast 文案即竞品 nav.markUnreadSuccess 对齐串)
  const handleMarkUnread = (item: ConversationItem) => {
    if (!userId) return
    markUnread(userId, item.id)
    success(t('markUnreadSuccess'))
  }

  // D20 文件夹/标签提交(G-11):写客户端元数据 store(v1),关对话框 + toast
  const handleOrgSubmit = (next: ConversationOrgSubmitValue) => {
    if (!pendingOrgItem || !userId) return
    setOrgFolder(userId, pendingOrgItem.id, next.folder)
    setOrgTags(userId, pendingOrgItem.id, next.tags)
    setPendingOrgItem(null)
    success(tc('toast.orgSaved'))
  }

  // 2026-12-30:拖拽会话 A 放到会话 B 的文件夹徽章上 → 直接把 A 归入 B 所在分组
  const handleFolderBadgeDrop = (
    e: React.DragEvent<HTMLSpanElement>,
    targetItem: ConversationItem,
    folderName: string,
  ) => {
    const types = Array.from(e.dataTransfer?.types ?? [])
    if (!types.includes('application/x-ihui-conversation')) return
    e.preventDefault()
    e.stopPropagation()
    setFolderDropTargetId(null)
    if (!userId) return
    const raw = e.dataTransfer.getData('application/x-ihui-conversation')
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as { id?: unknown }
      const draggedId = typeof parsed?.id === 'string' ? parsed.id : ''
      if (!draggedId || draggedId === targetItem.id) return
      const currentFolder = getOrgMeta(orgMap, draggedId).folder ?? null
      if (currentFolder === folderName) return
      setOrgFolder(userId, draggedId, folderName)
      success(tc('toast.orgSaved'))
    } catch {
      // 非本应用拖拽载荷：忽略
    }
  }

  // D165:打开移动对话框(单选与批量共用)。进入多选态不清选中集 ——
  // 「打开对话框」不是「改主意」,用户可能想移完继续挑下一批。
  const openMoveToGroup = (ids: string[]) => {
    setPendingMoveIds(ids)
  }

  /**
   * D165:移动提交。判据一律交给 resolveMoveToGroup(纯函数),本函数只做三件事:
   * 取提交那一刻的现势、写入 store、按四态给点名文案。
   * 失败三态(folderMissing / unauthorized / conflict)一律**保留弹层** ——
   * 用户改一个目标就能重试,关掉弹层等于把"重试"变成"从头再来一遍"。
   */
  const submitMoveToGroup = (target: string | null) => {
    if (!userId || pendingMoveIds.length === 0) return
    const currentFolderByConv: Record<string, string | null> = {}
    for (const id of pendingMoveIds) currentFolderByConv[id] = getOrgMeta(orgMap, id).folder ?? null
    const result = resolveMoveToGroup({
      authorized: true,
      target,
      knownFolders: orgFolders,
      currentFolderByConv,
    })
    if (result.status === 'unauthorized') {
      error(t('moveFailUnauthorized'))
      return
    }
    if (result.status === 'folderMissing') {
      error(t('moveFailFolderMissing', { folder: result.folder }))
      return
    }
    if (result.status === 'conflict') {
      error(
        t('moveFailConflict', {
          folder: result.folder ?? t('moveDialog.none'),
        }),
      )
      return
    }
    for (const id of pendingMoveIds) setOrgFolder(userId, id, result.folder)
    // 「未分组」在文案层要有个名字,否则成功提示会留下一个空引号「」
    success(
      t('moveSuccess', {
        count: result.moved,
        folder: result.folder ?? t('moveDialog.none'),
      }),
    )
    setPendingMoveIds([])
    // 移动完成后清单已变(分组徽章/筛选计数),留着旧选中集等于让下一次批量动作打到已移走的行
    selection.clear()
  }

  const closeMoveToGroup = () => {
    setPendingMoveIds([])
  }

  // D165:分组置顶切换(客户端偏好,持久化到 localStorage;服务端就绪时另走 togglePinFolder)
  const handleGroupPinToggle = (folder: string) => {
    if (!userId) return
    toggleGroupPin(userId, folder)
  }

  const exportRoleLabel: ExportRoleLabel = {
    user: te('roleUser'),
    assistant: te('roleAssistant'),
  }

  // 导出/分享动作:按会话 ID 拉全量消息后本地生成,不依赖面板当前加载的会话
  const runExportAction = (id: string, successMsg: string, action: () => Promise<boolean>) => {
    setBusyId(id)
    void action()
      .then((done) => {
        if (done) success(successMsg)
      })
      .catch((err: unknown) => {
        error(
          err instanceof Error && toUserFriendlyMessage(err)
            ? toUserFriendlyMessage(err)
            : tc('toast.exportFailed'),
        )
      })
      .finally(() => setBusyId(null))
  }

  const handleExportJson = (item: ConversationItem) => {
    runExportAction(item.id, te('exportStarted'), () =>
      downloadConversationJson(item.id, item.title),
    )
  }

  const handleCopyMarkdown = (item: ConversationItem) => {
    runExportAction(item.id, te('copyMarkdownCopied'), () =>
      copyConversationMarkdown(item.id, item.title, exportRoleLabel),
    )
  }

  const handleExportZip = (item: ConversationItem) => {
    runExportAction(item.id, te('exportStarted'), () =>
      downloadConversationZip(item.id, item.title),
    )
  }

  const handleSnapshot = (item: ConversationItem) => {
    runExportAction(item.id, te('exportStarted'), () =>
      downloadConversationSnapshot(item.id, item.title, exportRoleLabel),
    )
  }

  const handleShareCard = (item: ConversationItem) => {
    runExportAction(item.id, te('exportStarted'), () =>
      downloadConversationShareCard(item.id, item.title, te('shareCardUser')),
    )
  }

  const handleShareLink = (item: ConversationItem) => {
    runExportAction(item.id, te('shareLinkCopied'), () =>
      shareConversationLink(item.id, item.title, {
        copiedMessage: te('shareLinkCopied'),
        failedMessage: te('shareFailed'),
      }).then(() => false),
    )
  }

  // D20(G-11):导出 PDF —— 打印通道(隐藏 iframe 调起系统打印,用户选"另存为 PDF")
  const handleExportPdf = (item: ConversationItem) => {
    runExportAction(item.id, te('exportStarted'), () =>
      printConversationPdf(item.id, item.title, exportRoleLabel),
    )
  }

  const renderItem = (item: ConversationItem) => {
    const active = item.id === currentConversationId
    // D20 会话组织(G-11):行内展示所属文件夹与标签(最多 2 枚,余量计 +N)
    const orgMeta = getOrgMeta(orgMap, item.id)
    const orgTags = orgMeta.tags ?? []
    // D179:该行绑定的 Issue(业务元数据 metadata.issueBinding;未绑定 = null 不渲染)
    const issueBinding = resolveIssueBinding(item.metadata)
    // 2026-11-16 立:创建时标题(后端在首次命名/首次改名时留档到 metadata.originalTitle)。
    // 历史会话没有留档时回退为当前标题,保证悬停始终能看到「创建时 / 当前」两行对比。
    const originalTitle = resolveOriginalTitle(item.metadata)
    const createdTitle = originalTitle ?? item.title
    // 2026-11-23 立:标题显示兜底(历史脏数据)。落库侧已净化,但早先自动生成的标题可能
    // 把模型开口的 `1. **分析用户的请求:**`、`<think>` 残留存进了 title / originalTitle ——
    // 侧栏按纯文本渲染,`**` 与编号会原样露在用户眼前。这里再过一遍同一份净化规则,
    // 保证老会话也不再出现星号与思考标记(净化实现只留 @ihui/shared 一份)。
    // 净化后为空(整条都是思考残渣)⇒ 回落默认标题,绝不把原脏串再显示出来。
    const displayTitle = plainTitleText(item.title) ?? DEFAULT_CONVERSATION_TITLE
    const displayCreatedTitle = plainTitleText(createdTitle) ?? displayTitle
    const itemRemark = resolveConversationRemark(item.metadata)
    // D53:每行注意力态独立派生,pendingQuestion 只联动当前会话行
    const unreadRaw = attentionById?.[item.id]?.unread ?? item.unreadCount ?? 0
    const unread = Number.isFinite(unreadRaw) && unreadRaw > 0 ? Math.floor(unreadRaw) : 0
    const waiting = isWaitingForConversation({
      conversationId: item.id,
      currentConversationId,
      hasPendingQuestion: pendingQuestion !== null,
      explicitWaiting: attentionById?.[item.id]?.waiting ?? item.hasPendingQuestion,
    })
    const attentionState = resolveConversationAttention({
      hasPendingQuestion: waiting,
      unreadCount: unread,
    })
    // D187:手动标记未读(真实未读计数在位时让位给既有计数徽章,避免双占)
    const markedUnread = !!unreadMarks[item.id] && unread === 0
    // D188:运行中(单流架构,仅当前打开的会话可能处于流式运行态)
    const running = item.id === currentConversationId && isStreaming
    return (
      <li key={item.id} className="group relative">
        {/* V3 #62:多选态下行内复选框。aria-label 带会话标题 —— 只写"选择"的无障碍名称
            脱离上下文不成立(读屏器逐个念过一遍时分不清勾的是哪一行)。 */}
        {selection.selectionMode && (
          <Checkbox
            checked={selection.isSelected(item.id)}
            onCheckedChange={(checked) => selection.toggleSelected(item.id, checked === true)}
            aria-label={`${t('select')} ${displayTitle}`}
            data-testid={`conversation-checkbox-${item.id}`}
            className="absolute left-0.5 top-2 z-10 h-3.5 w-3.5"
          />
        )}
        <TapTarget
          type="button"
          // 多选态下点击整行 = 勾选/取消,不再跳转对话(否则"批量勾选"会一路换页)
          onClick={() =>
            selection.selectionMode ? selection.toggleSelected(item.id) : handleSelect(item)
          }
          // 2026-12-30:行右键直接打开同一份「⋯」菜单(与工作台会话栏同一交互口径)
          onContextMenu={(e) => {
            if (selection.selectionMode) return
            e.preventDefault()
            setMenuOpenId(item.id)
          }}
          aria-current={active ? 'true' : undefined}
          // D22 会话拖入输入框引用(2026-09-19 立,遵循统一工程规范):会话行可拖拽,
          // dataTransfer 携带会话 JSON,输入框 handleDropWithConversation 消费
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(
              'application/x-ihui-conversation',
              JSON.stringify({ id: item.id, title: item.title }),
            )
            e.dataTransfer.effectAllowed = 'copy'
          }}
          className={cn(
            'relative block w-full rounded-md px-2.5 py-1.5 pr-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] text-left transition-colors',
            'before:absolute before:inset-x-2 before:inset-y-0 before:rounded-md before:transition-colors',
            'before:content-[""] before:-z-10',
            // 多选态给左侧复选框让出 20px,否则行首文字被压在框下
            selection.selectionMode && 'pl-[calc(var(--spacing-2xl)_+_var(--spacing-xs))]',
            active ? 'text-cta before:bg-primary/10' : 'hover:text-cta hover:before:bg-muted',
          )}
        >
          {active && (
            <span
              aria-hidden
              className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 bg-primary"
            />
          )}
          <span className="relative flex min-w-0 items-center gap-1">
            <Tooltip
              content={
                <span className="flex flex-col gap-0.5 text-left">
                  <span>
                    {t('titleHistoryOriginal')} · {displayCreatedTitle}
                  </span>
                  <span>
                    {t('titleHistoryCurrent')} · {displayTitle}
                  </span>
                </span>
              }
            >
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-size-label font-medium',
                  // 2026-11-23 机主令:侧栏所有按钮文字亮色纯黑 / 暗色纯白(cta 对 = 0%/100%);
                  // 2026-11-24 选中态也归纯黑白 —— 选中感由底块 + 左端竖条承担,不再用墨色字区分
                  !active && 'text-cta',
                )}
              >
                {displayTitle}
              </span>
            </Tooltip>
            {item.pinned && (
              <Pin className="h-3 w-3 shrink-0 fill-current text-primary" aria-hidden />
            )}
            {item.favorite && (
              // 2026-12-30:收藏行内星标(与 /chat/history 收藏页星标同色;无文字不占宽)
              <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" aria-hidden />
            )}
            {/* D179:已绑定 Issue 的行内徽章(竞品 highlights.linkedIssue;跳转挂载在监控区条与对话框) */}
            {issueBinding && <LinkedIssueBadge binding={issueBinding} />}
            {orgMeta.folder && (
              <span
                data-testid={`conversation-folder-badge-${item.id}`}
                onDragOver={(e) => {
                  if (selection.selectionMode || !orgMeta.folder) return
                  const types = Array.from(e.dataTransfer?.types ?? [])
                  if (!types.includes('application/x-ihui-conversation')) return
                  e.preventDefault()
                  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
                  if (folderDropTargetId !== item.id) setFolderDropTargetId(item.id)
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                  if (folderDropTargetId === item.id) setFolderDropTargetId(null)
                }}
                onDrop={(e) => {
                  if (!orgMeta.folder) return
                  handleFolderBadgeDrop(e, item, orgMeta.folder)
                }}
                className={cn(
                  'inline-flex min-w-0 max-w-[72px] shrink-0 items-center gap-0.5 rounded-md bg-muted px-1 text-size-badge leading-4 text-muted-foreground',
                  folderDropTargetId === item.id && 'bg-primary/10 ring-2 ring-primary',
                )}
              >
                <FolderOpen className="h-2.5 w-2.5 shrink-0" />
                <span className="min-w-0 truncate">{orgMeta.folder}</span>
              </span>
            )}
            {/* 2026-11-24:来源端徽章 —— 本端(web)录入不标,只标手机/小程序录入的会话,
                让「这条从哪个端操作来的」一眼可分,又不给全 web 的侧栏添噪声 */}
            {item.source === 'rn' && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-1 text-size-badge leading-4 text-muted-foreground">
                <Smartphone className="h-2.5 w-2.5 shrink-0" aria-hidden />
                <span>{t('sourceApp')}</span>
              </span>
            )}
            {item.source === 'miniapp' && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-1 text-size-badge leading-4 text-muted-foreground">
                <AppWindow className="h-2.5 w-2.5 shrink-0" aria-hidden />
                <span>{t('sourceMiniApp')}</span>
              </span>
            )}
            {orgTags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="inline-flex min-w-0 max-w-[64px] shrink-0 items-center rounded-md bg-primary/10 px-1 text-size-badge leading-4 text-primary"
              >
                <span className="min-w-0 truncate">{tag}</span>
              </span>
            ))}
            {orgTags.length > 2 && (
              <span className="shrink-0 whitespace-nowrap text-size-badge leading-4 tabular-nums text-muted-foreground">
                +{orgTags.length - 2}
              </span>
            )}
          </span>
          <span className="relative mt-0.5 flex items-center gap-1.5 text-size-badge text-muted-foreground">
            <span className="min-w-0 shrink truncate">{item.model}</span>
            {itemRemark && (
              <span className="min-w-0 truncate text-muted-foreground">· {itemRemark}</span>
            )}
            {item.lastMessageAt && (
              <span className="shrink-0 whitespace-nowrap tabular-nums">
                {formatMonthDayTime(item.lastMessageAt, { locale })}
              </span>
            )}
            {/* D187:手动标记未读 —— 圆点标记,悬停出项目 Tooltip(§4 禁原生提示窗) */}
            {markedUnread && (
              <Tooltip content={t('markUnreadSuccess')}>
                <span
                  data-testid="conversation-marked-unread"
                  role="status"
                  aria-label={t('markUnreadSuccess')}
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center"
                >
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary" />
                </span>
              </Tooltip>
            )}
            {/* D188:运行中徽标(绿点脉冲 + 复用 shared「执行中」词汇) */}
            {running && (
              <span
                data-testid="attention-badge-running"
                role="status"
                aria-label={tTask('activityRunning')}
                className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-md bg-emerald-500/10 px-1 pt-[calc(var(--spacing-2xs)_-_1px)] text-size-badge font-medium leading-none text-emerald-700 dark:text-emerald-400"
              >
                <span
                  aria-hidden
                  /* 2026-11-21 定档:运行中圆点只动 scale,颜色恒定(不用 opacity 呼吸) */
                  className="h-1.5 w-1.5 animate-status-breathe rounded-full bg-emerald-500"
                />
                {tTask('activityRunning')}
              </span>
            )}
            <ConversationAttentionBadges state={attentionState} unreadCount={unread} />
          </span>
        </TapTarget>
        <DropdownMenu
          open={menuOpenId === item.id}
          onOpenChange={(open) => setMenuOpenId(open ? item.id : null)}
        >
          <DropdownMenuTrigger asChild>
            <Button
              variant="bare"
              size="icon-xs"
              type="button"
              onClick={(e) => e.stopPropagation()}
              disabled={busyId === item.id}
              aria-label={tc('actions.menu')}
              data-testid="conversation-more-menu"
              className={cn(
                'absolute right-0.5 top-1.5 flex shrink-0 transition-all',
                'text-muted-foreground opacity-0 group-hover:opacity-100 touch-reveal',
                'hover:bg-accent hover:text-accent-foreground',
                'focus-visible:opacity-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                'data-[state=open]:opacity-100 data-[state=open]:bg-accent',
              )}
            >
              {busyId === item.id ? <Loading iconOnly size="md" /> : <MoreVertical />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className={cn('w-44', SIDEBAR_MENU_POPUP_LIST_CLASS)}>
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                handleRename(item)
              }}
              disabled={busyId === item.id}
            >
              <Pencil />
              <span>{tc('actions.rename')}</span>
            </DropdownMenuItem>
            {/* D20(G-11):置顶/取消置顶 —— 与会话历史页同款语义,复用既有 toast 键 */}
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                handlePinToggle(item)
              }}
              disabled={busyId === item.id}
              data-testid="conversation-pin-action"
            >
              {item.pinned ? (
                <>
                  <PinOff />
                  <span>{tc('actions.unpin')}</span>
                </>
              ) : (
                <>
                  <Pin />
                  <span>{tc('actions.pin')}</span>
                </>
              )}
            </DropdownMenuItem>
            {/* 2026-12-30:收藏/取消收藏(共享行级动作出口 favMutation;行内星标同步展示) */}
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                handleFavoriteToggle(item)
              }}
              disabled={busyId === item.id}
              data-testid="conversation-favorite-action"
            >
              <Star className={item.favorite ? 'fill-amber-400 text-amber-400' : undefined} />
              <span>{item.favorite ? t('unfavorite') : t('favorite')}</span>
            </DropdownMenuItem>
            {/* D187:标记为未读(客户端标记,打开该会话即清除) */}
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                handleMarkUnread(item)
              }}
              disabled={busyId === item.id || !userId}
              data-testid="conversation-mark-unread-action"
            >
              <Mail />
              <span>{t('markUnread')}</span>
            </DropdownMenuItem>
            {/* D20(G-11):文件夹/标签编辑(客户端元数据 v1) */}
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                setPendingOrgItem(item)
              }}
              disabled={busyId === item.id || !userId}
              data-testid="conversation-org-action"
            >
              <Tags />
              <span>{tc('org.title')}</span>
            </DropdownMenuItem>
            {/* D165:移动到分组(单选入口;批量入口在多选态动作条上) */}
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                openMoveToGroup([item.id])
              }}
              disabled={busyId === item.id || !userId}
              data-testid="conversation-move-to-group-action"
            >
              <FolderInput />
              <span>{t('moveToGroup')}</span>
            </DropdownMenuItem>
            {/* D179:「绑定 Issue」(竞品 bindIssue;已绑定时同入口可换绑,解绑在对话框内) */}
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                setIssueDialogFor(item)
              }}
              disabled={busyId === item.id}
              data-testid="conversation-issue-bind-action"
            >
              <Link2 />
              <span>{tc('bindIssue')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              onClick={(e) => {
                e.stopPropagation()
                handleArchiveToggle(item)
              }}
              disabled={busyId === item.id}
              data-testid="conversation-archive-action"
            >
              {item.archivedAt ? (
                <>
                  <ArchiveRestore />
                  <span>{tc('actions.unarchive')}</span>
                </>
              ) : (
                <>
                  <Archive />
                  <span>{tc('actions.archive')}</span>
                </>
              )}
            </DropdownMenuItem>
            {/* 按钮层级重构(2026-10-26):原来 9 枚导出/压缩项全部平铺在一线，菜单长达 16 行。
                现按用户口径收级——导出/分享各格式归入「导出 / 分享会话」二级子菜单，
                压缩两档归入「压缩会话」二级子菜单；一线只留高频动作。 */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger
                className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                data-testid="conversation-export-submenu"
              >
                <Download />
                <span>{te('label')}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className={cn('w-44', SIDEBAR_MENU_POPUP_LIST_CLASS)}>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleExport(item, 'md')
                  }}
                  disabled={busyId === item.id}
                >
                  <FileCode />
                  <span>{tc('actions.exportMd')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCopyMarkdown(item)
                  }}
                  disabled={busyId === item.id}
                  data-testid="conversation-copy-markdown"
                >
                  <Copy />
                  <span>{te('copyMarkdown')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleExportZip(item)
                  }}
                  disabled={busyId === item.id}
                  data-testid="conversation-export-zip"
                >
                  <FileArchive />
                  <span>{te('exportZip')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleExport(item, 'txt')
                  }}
                  disabled={busyId === item.id}
                >
                  <FileText />
                  <span>{tc('actions.exportTxt')}</span>
                </DropdownMenuItem>
                {/* D20(G-11):导出 PDF(打印通道,用户侧"另存为 PDF") */}
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleExportPdf(item)
                  }}
                  disabled={busyId === item.id}
                  data-testid="conversation-export-pdf"
                >
                  <FileDown />
                  <span>{te('exportPdf')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleExportJson(item)
                  }}
                  disabled={busyId === item.id}
                >
                  <FileJson />
                  <span>{te('exportJson')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSnapshot(item)
                  }}
                  disabled={busyId === item.id}
                >
                  <Camera />
                  <span>{te('snapshot')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleShareCard(item)
                  }}
                  disabled={busyId === item.id}
                >
                  <ImageIcon />
                  <span>{te('exportCard')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleShareLink(item)
                  }}
                  disabled={busyId === item.id}
                >
                  <Link2 />
                  <span>{te('share')}</span>
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger
                className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                data-testid="conversation-compress-submenu"
              >
                <Shrink />
                <span>{te('compression')}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className={cn('w-44', SIDEBAR_MENU_POPUP_LIST_CLASS)}>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCompress(item, 200000)
                  }}
                  disabled={busyId === item.id}
                >
                  <Shrink />
                  <span>{tc('actions.compressTo200k')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCompress(item, 1000000)
                  }}
                  disabled={busyId === item.id}
                >
                  <Shrink />
                  <span>{tc('actions.compressTo1m')}</span>
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation()
                handleDeleteClick(e, item.id)
              }}
              disabled={busyId === item.id}
              className={cn(
                SIDEBAR_MENU_POPUP_ITEM_CLASS,
                'text-destructive focus:bg-destructive/10 focus:text-destructive',
              )}
              data-testid="conversation-delete-action"
            >
              <Trash2 />
              <span>{tc('actions.delete')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    )
  }

  return (
    <>
      <div
        role="region"
        data-sidebar-expanded-only
        aria-label={t('title')}
        className="w-full rounded-lg bg-card p-1.5"
      >
        {/* 2026-12-30 实测补：160px 窄侧栏里任务卡内宽仅 132px，头部固定只放四枚 28px 图标
            （搜索/归档/多选/更多），124px 正好一行排下；分组筛选与排序收进「更多」菜单，
            不再出现第五枚按钮把图标挤出侧栏。计数徽章单独留在标题行，图标簇保留折行兜底，
            间距只认 4px（gap-1），头部左右内边距取 4px。 */}
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 px-1 pb-1 text-label font-semibold uppercase tracking-wider text-muted-foreground/70">
          <span className="min-w-0 truncate" data-testid="conversation-list-title">
            {showArchived ? tChat('archiveTitle') : tc('history')}
          </span>
          {total > 0 && (
            <span
              data-testid="conversation-total-badge"
              className="shrink-0 rounded-md bg-muted px-2 py-1 text-size-badge font-medium whitespace-nowrap tabular-nums leading-none text-muted-foreground"
            >
              {total}
            </span>
          )}
          <span className="ml-auto flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-end gap-1">
            {/* V3 #62:搜索开关(收起态放大镜,激活态 X + 高亮;展开的输入框渲染在标题行下方) */}
            <Button
              variant="bare"
              size="icon-xs"
              type="button"
              aria-label={t2('searchAriaLabel')}
              aria-expanded={searchOpen}
              data-testid="conversation-search-toggle"
              onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
              className={cn('flex hover:bg-accent', searchOpen && 'bg-muted text-primary')}
            >
              {searchOpen ? <X /> : <Search />}
            </Button>
            {/* 2026-12-31:归档视图开关（点击查看已归档任务,再点回到进行中任务列表） */}
            <Button
              variant="bare"
              size="icon-xs"
              type="button"
              aria-label={tChat('viewArchived')}
              aria-pressed={showArchived}
              data-testid="conversation-archive-toggle"
              onClick={() => {
                if (selection.selectionMode) selection.toggleSelectionMode()
                setShowArchived((v) => !v)
              }}
              className={cn('flex hover:bg-accent', showArchived && 'bg-muted text-primary')}
            >
              <Archive />
            </Button>
            {/* V3 #62:多选态开关(与搜索开关同档 20x20)。aria-pressed 而非 aria-expanded ——
                它开的是一条动作条而不是输入框,且再点一次是"退出并清空选中"。 */}
            <Button
              variant="bare"
              size="icon-xs"
              type="button"
              aria-label={t('selectModeAriaLabel')}
              aria-pressed={selection.selectionMode}
              data-testid="conversation-select-toggle"
              onClick={selection.toggleSelectionMode}
              className={cn(
                'flex hover:bg-accent',
                selection.selectionMode && 'bg-muted text-primary',
              )}
            >
              <ListChecks />
            </Button>
            {/* 2026-12-30:头部固定四枚按钮，分组筛选与排序收进「更多」菜单。
                这样无论是否已建分组，头部都不会冒出第五枚图标被窄侧栏裁切。 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="bare"
                  size="icon-xs"
                  type="button"
                  aria-label={tCommon('more')}
                  data-testid="conversation-more-actions"
                  className={cn(
                    'flex hover:bg-accent',
                    (folderFilter !== undefined || sortMode !== 'pinnedFirst') &&
                      'bg-muted text-primary',
                  )}
                >
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={cn('min-w-[11rem]', SIDEBAR_MENU_POPUP_LIST_CLASS)}
              >
                {/* D20(G-11):文件夹筛选器(仅在已建文件夹时出现,undefined=不过滤) */}
                {orgFolders.length > 0 && (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger
                      className={cn(
                        SIDEBAR_MENU_POPUP_ITEM_CLASS,
                        folderFilter !== undefined && 'text-primary',
                      )}
                      data-testid="conversation-folder-filter"
                    >
                      <ListFilter />
                      <span>{tc('org.filterLabel')}</span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent
                      className={cn('min-w-[11rem]', SIDEBAR_MENU_POPUP_LIST_CLASS)}
                    >
                      <DropdownMenuItem
                        className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                        onClick={() => setFolderFilter(undefined)}
                        data-testid="conversation-folder-filter-all"
                      >
                        <span>{tc('org.filterAll')}</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                        onClick={() => setFolderFilter(null)}
                      >
                        <span className="min-w-0 truncate">{tc('org.folderNone')}</span>
                      </DropdownMenuItem>
                      {/* D165:分组行 = 「筛到这一组」+「置顶/取消置顶」两枚独立控件。
                          置顶钮刻意**不**做成 DropdownMenuItem:菜单项一点即收菜单,
                          而置顶是可反复切换的开关,收掉菜单等于逼用户每改一次重开一次。 */}
                      {orderedFolders.map((f) => {
                        const pinned = pinnedFolders.includes(f)
                        return (
                          <div key={f} className="flex items-center gap-1">
                            <DropdownMenuItem
                              onClick={() => setFolderFilter(f)}
                              className={cn(SIDEBAR_MENU_POPUP_ITEM_CLASS, 'min-w-0 flex-1')}
                            >
                              {pinned && <Pin className="shrink-0 fill-current text-primary" />}
                              <span className="min-w-0 truncate">{f}</span>
                            </DropdownMenuItem>
                            <Button
                              variant="bare"
                              size="icon-xs"
                              type="button"
                              onClick={() => handleGroupPinToggle(f)}
                              aria-label={pinned ? t('groupUnpin') : t('groupPin')}
                              aria-pressed={pinned}
                              data-state={pinned ? 'on' : 'off'}
                              data-testid={`conversation-group-pin-toggle-${f}`}
                              className={cn(
                                'flex shrink-0 hover:bg-accent hover:text-accent-foreground',
                                pinned ? 'text-primary' : 'text-muted-foreground',
                              )}
                            >
                              {/** 状态式图标:已置顶=实心图钉,未置顶=划掉图钉(2026-11-21) */}
                              <PinToggleIcon pressed={pinned} />
                            </Button>
                          </div>
                        )
                      })}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )}
                {/* D189:排序方式切换器(置顶优先=既有默认;按时间=后端返回序) */}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger
                    className={cn(
                      SIDEBAR_MENU_POPUP_ITEM_CLASS,
                      sortMode !== 'pinnedFirst' && 'text-primary',
                    )}
                    data-testid="conversation-sort-toggle"
                  >
                    <ArrowUpDown />
                    <span>{t('sorting.label')}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent
                    className={cn('min-w-[11rem]', SIDEBAR_MENU_POPUP_LIST_CLASS)}
                  >
                    <DropdownMenuItem
                      className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                      onClick={() => setSortMode('pinnedFirst')}
                      data-testid="conversation-sort-pinned-first"
                    >
                      <span>{t('sorting.pinnedFirst')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className={SIDEBAR_MENU_POPUP_ITEM_CLASS}
                      onClick={() => setSortMode('byTime')}
                      data-testid="conversation-sort-by-time"
                    >
                      <span>{t('sorting.byTime')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        </div>

        {/* V3 #62:搜索输入框(仅展开态渲染;Esc 收起并清空,恢复完整列表) */}
        {searchOpen && (
          <div className="px-1 pb-1">
            <SearchInput
              ref={searchInputRef}
              size="sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') closeSearch()
              }}
              placeholder={t('searchPlaceholder')}
              aria-label={t2('searchAriaLabel')}
              data-testid="conversation-search-input"
            />
          </div>
        )}

        {/* V3 #62:多选态动作条。选中集只从 selection 读(唯一持有者),本组件不另存一份 */}
        {selection.selectionMode && (
          <ConversationBatchBar
            selectedCount={selection.selectedCount}
            totalCount={items.length}
            allSelected={selection.allSelected}
            someSelected={selection.someSelected}
            busy={batchBusy || batchMutation.isPending}
            busyAction={batchBusy || batchMutation.isPending ? lastBatchAction : null}
            onToggleAll={(checked) => selection.selectAll(checked, visibleIds)}
            onInvert={() => selection.invert(visibleIds)}
            onMove={() => openMoveToGroup([...selection.orderedSelectedIds])}
            onBatch={runBatch}
            onCancel={selection.clear}
          />
        )}

        {isLoading ? (
          <div className="font-[weight:inherit] flex items-center gap-2 px-2 py-3 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            <span>{t('loading')}</span>
          </div>
        ) : queryError && items.length === 0 ? (
          // D190:仅首屏失败(无任何已加载数据)才整块显示加载失败;
          // 翻页失败时 data 仍在(react-query v5 置 error 但保留 data),列表保持 + 底部重试入口
          <div className="font-[weight:inherit] px-2 py-3 text-label text-muted-foreground">
            {tCommon('loadFailed')}
          </div>
        ) : filteredOut ? (
          // D20(G-11)+V3 #62:有会话、但被文件夹筛选或关键词筛到空 —— 必须走"未找到匹配"
          // 而不是"暂无任务记录"。此前判据顺序是 items.length===0 在前,所以搜不到时
          // 界面喊的是"你没有任何任务",清空关键词后文案又变回来 —— 两个完全不同的事实
          // 被同一句文案覆盖(判据 1 的"空态有明确文案"要求正是这一格)。
          <div className="font-[weight:inherit] px-2 py-4 text-center text-label text-muted-foreground">
            {t('noResults')}
          </div>
        ) : items.length === 0 ? (
          // 真的一条会话都没有(首屏空库 / 归档视图空库),给新建引导或归档空态而不是"未找到"
          <div className="flex flex-col items-center gap-1.5 px-2 py-4 text-center">
            <MessageCirclePlus className="h-5 w-5 text-muted-foreground/50" />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              {showArchived ? tChat('archiveEmpty') : tc('noHistory')}
            </span>
          </div>
        ) : (
          <div className="flex flex-col">
            <div
              className="thin-scroll max-h-44 overflow-y-auto pr-0.5 pb-2"
              onScroll={(e) => {
                const el = e.currentTarget
                if (
                  el.scrollTop + el.clientHeight >= el.scrollHeight - 24 &&
                  hasNextPage &&
                  !isFetchingNextPage
                ) {
                  fetchNextPage()
                }
              }}
            >
              {/* V3 #62:搜索态平铺(自然降级) —— 时间分组(今天/本周/本月)是浏览型导航,
                  搜索时用户目标是快速定位匹配项,分组头反而稀释结果、增加扫视成本,
                  故搜索中平铺展示全部匹配项(置顶优先仍保留),清空关键词即恢复分组 */}
              {searching ? (
                <ul>{items.map(renderItem)}</ul>
              ) : (
                groupedItems.map((group) => (
                  <div key={group.key} className="mb-0.5 last:mb-0">
                    <div className="px-2 py-1 text-label font-medium uppercase tracking-wide text-muted-foreground/60">
                      {tc(group.key)}
                    </div>
                    <ul>{group.items.map(renderItem)}</ul>
                  </div>
                ))
              )}
              {isFetchingNextPage ? (
                // D190:翻页加载态补文案(此前仅 Loader 图标,对齐竞品 sidebarView.loadingMore)
                <div className="flex items-center justify-center gap-1.5 py-1.5 text-size-badge text-muted-foreground">
                  <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                  <span>{t('loadingMore')}</span>
                </div>
              ) : queryError && hasNextPage ? (
                // D190:翻页失败重试入口(react-query v5:fetchNextPage 失败置 error 且保留 data)
                <div className="flex justify-center py-1.5">
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    onClick={() => fetchNextPage()}
                    data-testid="conversation-load-more-retry"
                    className="text-size-caption text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    {t('retryLoadMore')}
                  </Button>
                </div>
              ) : null}
            </div>
            <Link
              href={showArchived ? '/chat/history?archived=1' : '/chat/history'}
              data-testid="conversation-view-all-link"
              className="mt-1 flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <span>{t('viewAll')}</span>
              {total > 0 && <span className="tabular-nums">{total}</span>}
            </Link>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDeleteId !== null}
        title={tc('deleteConversation')}
        content={tc('confirmDeleteConversation')}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        variant="danger"
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDeleteId(null)}
      />

      {/* D186:归档二次确认(对齐竞品 nav.archiveChatTitle「归档“{title}”?」+「不再提示」+ 在途「正在归档...」) */}
      <ConfirmDialog
        open={pendingArchive !== null}
        title={t('archiveChatTitle', {
          title: plainTitleText(pendingArchive?.title ?? '') ?? '',
        })}
        content={
          <label
            className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground"
            data-testid="archive-confirm-no-ask"
          >
            <Checkbox
              checked={archiveNoAsk}
              onCheckedChange={(v) => setArchiveNoAsk(v === true)}
              data-testid="archive-confirm-no-ask-checkbox"
            />
            <span>{t('archiveChatDoNotAskAgain')}</span>
          </label>
        }
        confirmText={tc('actions.archive')}
        cancelText={tCommon('cancel')}
        loading={archiveConfirmPending}
        loadingText={t('archivingChat')}
        onConfirm={confirmArchive}
        onCancel={() => setPendingArchive(null)}
      />

      <Dialog
        open={pendingRenameId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRenameId(null)
        }}
      >
        <DialogContent className="min-[640px]:max-w-sm">
          <DialogHeader>
            <DialogTitle>{tc('renameDialog.title')}</DialogTitle>
            {/* D191:helper 描述行(对齐竞品 nav.renameChatDescription"保持简短且易于识别") */}
            <DialogDescription>{tc('renameDialog.description')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-body font-medium text-muted-foreground">
              {tc('renameDialog.label')}
            </label>
            <Input
              ref={renameInputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder={tc('renameDialog.placeholder')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmRename()
              }}
            />
          </div>
          <div className="space-y-2">
            <label className="text-body font-medium text-muted-foreground">
              {tc('renameDialog.remarkLabel')}
            </label>
            <Input
              value={remarkValue}
              maxLength={200}
              onChange={(e) => setRemarkValue(e.target.value)}
              placeholder={tc('renameDialog.remarkPlaceholder')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmRename()
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="bg-muted" onClick={() => setPendingRenameId(null)}>
              {tc('renameDialog.cancel')}
            </Button>
            <Button onClick={confirmRename} disabled={renamePending}>
              {tc('renameDialog.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* D165:移动到分组对话框(单选/批量共用;受控组件,判据与写入都在宿主侧)。
          失败三态下弹层刻意不关:改一个目标就能原地重试。 */}
      <MoveToGroupDialog
        open={pendingMoveIds.length > 0}
        onOpenChange={(open) => {
          if (!open) closeMoveToGroup()
        }}
        folders={orderedFolders}
        pinnedFolders={pinnedFolders}
        onTogglePin={handleGroupPinToggle}
        onSubmit={submitMoveToGroup}
      />

      {/* D20(G-11):文件夹/标签编辑对话框(受控组件,读写客户端元数据 store) */}
      <ConversationOrgDialog
        open={pendingOrgItem !== null}
        onOpenChange={(open) => {
          if (!open) setPendingOrgItem(null)
        }}
        conversationTitle={pendingOrgItem?.title ?? ''}
        meta={pendingOrgItem ? getOrgMeta(orgMap, pendingOrgItem.id) : {}}
        folders={orgFolders}
        onSubmit={handleOrgSubmit}
      />

      {/* D179:「绑定 Issue」对话框(搜索→选中绑定/换绑;已绑定时展示+解绑「改为独立任务」) */}
      <IssueBindDialog
        conversationId={issueDialogFor?.id ?? null}
        open={issueDialogFor !== null}
        onOpenChange={(open) => {
          if (!open) setIssueDialogFor(null)
        }}
        binding={issueDialogFor ? resolveIssueBinding(issueDialogFor.metadata) : null}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
