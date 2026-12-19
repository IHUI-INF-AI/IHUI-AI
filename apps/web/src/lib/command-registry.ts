// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { LucideIcon } from 'lucide-react'
import {
  Search,
  MessageSquare,
  Sparkles,
  Globe,
  User,
  Settings,
  FileText,
  Terminal,
  Code2,
  GitCompare,
  Bot,
  BookOpen,
  Plug,
  Store,
  Library,
  Boxes,
  ListPlus,
  Navigation,
  Cpu,
  FileDiff,
  Info,
  Minimize2,
  Clock,
  Image as ImageIcon,
  ListChecks,
  ShieldCheck,
  UserPlus,
  Coins,
  HeartPulse,
  FolderOpen,
  FolderGit2,
  Users,
} from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import type { IDETabType } from '@ihui/types'

/**
 * 统一命令注册表(1-6 键盘优先交互核心)
 *
 * 设计原则(2026-09-09 立):
 * - 纯数据声明:命令 = id + 分组 + 图标 + 声明式 action,不含 React 依赖
 *   (组件层解析 action 决定 navigate/ideTab/workPanel/mode 副作用)
 * - 单一事实源:原 CommandPalette 6 项路由命令 + GlobalTopBar Plus 菜单 11 项
 *   + ChatMode 4 项模式切换,全部收编到本注册表,消除双面板割裂
 * - i18n 静态映射:label/description/keywords 用 `commandPalette.commands.<id>.*`
 *   Record 映射(next-intl 禁动态 key 拼接,与旧 CommandPalette 模式一致)
 * - MRU 持久化:最近使用命令记入 localStorage,统一面板空查询时置顶展示
 */

// ============================================================================
// 类型定义
// ============================================================================

export type CommandGroup = 'navigate' | 'view' | 'tools' | 'settings'

export type CommandAction =
  | { type: 'navigate'; href: string }
  | { type: 'ideTab'; tab: IDETabType; href: string }
  | { type: 'workPanel' }

export interface CommandDef {
  /** 唯一 id,i18n 用 `commandPalette.commands.<id>.*` 解析 */
  id: string
  group: CommandGroup
  icon: LucideIcon
  action: CommandAction
  /** 快捷键提示(展示用,如 "Ctrl+,"),实际监听在 use-global-shortcuts */
  shortcut?: string
}

// ============================================================================
// 内置命令(单一事实源)
// ============================================================================

export const BUILTIN_COMMANDS: CommandDef[] = [
  // ---- navigate:路由跳转(原 CommandPalette 6 项) ----
  {
    id: 'chat',
    group: 'navigate',
    icon: MessageSquare,
    action: { type: 'navigate', href: '/chat' },
  },
  { id: 'drama', group: 'navigate', icon: Sparkles, action: { type: 'navigate', href: '/drama' } },
  // 用户侧 Agent 定时自动化(/automations):此前仅 URL 可达,借命令面板提供明确入口
  {
    id: 'automations',
    group: 'navigate',
    icon: Clock,
    action: { type: 'navigate', href: '/automations' },
  },
  // AI 图片生成(/image-gen):此前仅有域页内链,借命令面板提供全局入口
  {
    id: 'imageGen',
    group: 'navigate',
    icon: ImageIcon,
    action: { type: 'navigate', href: '/image-gen' },
  },
  // AI 总管(2026-12-16 挂进 Ctrl+K):此前只有侧栏按钮 / Ctrl+U / 直接输 URL 三条路,
  // 命令面板搜不到「总管 / 智能体 / 待确认」。三条 route 各自对准一个真实落点:
  // 驾驶舱(我的智能体+动态) / 我的任务 / 待你确认。
  {
    id: 'aiMaster',
    group: 'navigate',
    icon: Bot,
    action: { type: 'navigate', href: '/master' },
  },
  {
    id: 'masterTasks',
    group: 'navigate',
    icon: ListChecks,
    action: { type: 'navigate', href: '/master?view=tasks' },
  },
  {
    id: 'masterApprovals',
    group: 'navigate',
    icon: ShieldCheck,
    action: { type: 'navigate', href: '/master/approvals' },
  },
  // 2026-12-17 补「定时任务」：此前只在驾驶舱右栏「待办」弹窗里，桌面端没有
  // 直接落点；补上深链（/master?view=schedule）并挂进命令面板，搜「定时/提醒/派活」
  // 都能一步到位。
  {
    id: 'masterSchedule',
    group: 'navigate',
    icon: Clock,
    action: { type: 'navigate', href: '/master?view=schedule' },
  },
  // 2026-12-17 补「经营账本」：产出与成本一屏（/master?view=ledger），
  // 搜「账本 / 成本 / 积分 / 花费」都能一步到位。
  {
    id: 'masterLedger',
    group: 'navigate',
    icon: BookOpen,
    action: { type: 'navigate', href: '/master?view=ledger' },
  },
  // 2026-12-17 补「扩编团队」：现成班组套件一键补岗（/master?view=expand），
  // 搜「扩编 / 招聘 / 岗位 / 班组 / 员工」都能一步到位。
  {
    id: 'masterExpand',
    group: 'navigate',
    icon: UserPlus,
    action: { type: 'navigate', href: '/master?view=expand' },
  },
  // 2026-12-17 补「变现路径」：盘点产出 → 让总管写变现方案 → 去页面落地（/master?view=monetize），
  // 搜「变现 / 赚钱 / 上架 / 报价 / 收款 / 收入」都能一步到位。
  {
    id: 'masterMonetize',
    group: 'navigate',
    icon: Coins,
    action: { type: 'navigate', href: '/master?view=monetize' },
  },
  // 2026-12-19 补齐总管深链三屏：体检 / 产物 / 协作团队此前只能从动态栏进，
  // 命令面板搜「体检 / 爆红 / 产物 / 协作 / 团队」搜不到，补上与上面同档的直达命令。
  {
    id: 'masterHealth',
    group: 'navigate',
    icon: HeartPulse,
    action: { type: 'navigate', href: '/master?view=health' },
  },
  {
    id: 'masterArtifacts',
    group: 'navigate',
    icon: FolderOpen,
    action: { type: 'navigate', href: '/master?view=artifacts' },
  },
  {
    id: 'masterTeams',
    group: 'navigate',
    icon: Users,
    action: { type: 'navigate', href: '/master?view=collab' },
  },
  // 2026-12-19 补「项目档案」：总管能读哪些项目、Git 与计划摘要、一键交给总管
  // （/master?view=project），搜「项目 / 档案 / 切换项目 / project」都能一步到位。
  {
    id: 'masterProject',
    group: 'navigate',
    icon: FolderGit2,
    action: { type: 'navigate', href: '/master?view=project' },
  },
  {
    id: 'search',
    group: 'navigate',
    icon: Search,
    action: { type: 'navigate', href: '/search' },
    shortcut: 'Ctrl+P',
  },
  {
    id: 'ai-world',
    group: 'navigate',
    icon: Globe,
    action: { type: 'navigate', href: '/news/ai-world' },
  },
  {
    id: 'profile',
    group: 'navigate',
    icon: User,
    action: { type: 'navigate', href: '/user/profile' },
  },
  {
    id: 'settings',
    group: 'navigate',
    icon: Settings,
    action: { type: 'navigate', href: '/settings' },
    shortcut: 'Ctrl+Shift+,',
  },

  // ---- view:视图(原 Plus 菜单 groupView 2 项) ----
  { id: 'document', group: 'view', icon: FileText, action: { type: 'navigate', href: '/docs' } },
  { id: 'browser', group: 'view', icon: Globe, action: { type: 'workPanel' } },

  // ---- tools:IDE 工具(原 Plus 菜单 groupTools 5 项) ----
  {
    id: 'editor',
    group: 'tools',
    icon: Code2,
    action: { type: 'ideTab', tab: 'editor', href: '/developer/ide' },
  },
  {
    id: 'terminal',
    group: 'tools',
    icon: Terminal,
    action: { type: 'ideTab', tab: 'terminal', href: '/developer/ide' },
  },
  {
    id: 'codeChanges',
    group: 'tools',
    icon: GitCompare,
    action: { type: 'ideTab', tab: 'code-changes', href: '/developer/ide' },
  },
  {
    id: 'agent',
    group: 'tools',
    icon: Bot,
    action: { type: 'ideTab', tab: 'agent', href: '/developer/ide' },
  },
  {
    id: 'mcp',
    group: 'tools',
    icon: Plug,
    action: { type: 'ideTab', tab: 'mcp', href: '/developer/ide' },
  },

  // ---- settings:生态入口(原 Plus 菜单 groupSettings 4 项) ----
  {
    id: 'skill',
    group: 'settings',
    icon: semanticIconComponent('skill'),
    action: { type: 'navigate', href: '/ai-skills' },
  },
  {
    id: 'mcpStore',
    group: 'settings',
    icon: Store,
    action: { type: 'navigate', href: '/mcp-store' },
  },
  {
    id: 'capabilityMarket',
    group: 'settings',
    icon: Boxes,
    action: { type: 'navigate', href: '/capability-market' },
  },
  {
    id: 'skillsMarket',
    group: 'settings',
    icon: semanticIconComponent('skill'),
    action: { type: 'navigate', href: '/skills/market' },
  },
  {
    id: 'connectors',
    group: 'settings',
    icon: Library,
    action: { type: 'navigate', href: '/connectors' },
  },

  // 2026-11-16 用户定档:ChatMode 手动切换全部移除(命令面板不再暴露 mode* 命令,
  // 快捷键 Ctrl+1-5 同步下线)。发送链固定全工具开放,由 AI 自主决定用不用工具。
]

/** 分组展示顺序(与 i18n `commandPalette.groups.<group>` 对应) */
export const COMMAND_GROUP_ORDER: CommandGroup[] = ['navigate', 'view', 'tools', 'settings']

// ============================================================================
// D89 ② 队列与引导命令化(2026-09-24 立,G-121)
// ============================================================================

/**
 * 排队语义命令(将提示加入队列 / 引导提示)。
 *
 * **为何不在 BUILTIN_COMMANDS 里**:`CommandAction` 是闭联合约,被
 * `lib/ui-action-registry.ts` 三处穷尽 switch 消费(`commandTarget` 的 TS2366
 * 返回路径检查、`COMMAND_GROUP_BY_ACTION` 的 Record 完整性检查、`invoke` 分发),
 * 该文件不在 D89 写域内——扩联合类型必在其文件域产生编译错误。
 * 接入 BUILTIN_COMMANDS 的前置(接线点,届时按既有排队语义分发、不得建第二套排队):
 * - `queuePrompt` → W27 预备消息 FIFO(`use-message-send.ts` setPendingMessages /
 *   `message-input.tsx` 流结束出队 effect:423-438);
 * - `steerPrompt` → steer 中途引导既有通道(`send-message.ts:467` 闪电按钮 → steer 端点,
 *   conversationId+messageId 反查 upstreamSessionId)。
 * 前置改动:ui-action-registry 三处 switch 同步扩档 + CommandPalette.execute 扩档
 * + composer 文本经 chat store draftInput 到达命令层。
 * i18n:`commandPalette.commands.queuePrompt|steerPrompt.{label,description,keywords}`
 * 已五语言落词表(经下方 ALL_IDS 纳入 COMMAND_*_KEY 映射)。
 */
export type ChatQueueCommandId = 'queuePrompt' | 'steerPrompt'

export interface ChatQueueCommandDef {
  id: ChatQueueCommandId
  icon: LucideIcon
  /** 既有排队语义归属:queuePrompt=W27 预备消息 FIFO;steerPrompt=steer 中途引导 */
  semantic: 'w27-pending' | 'steer'
}

export const CHAT_QUEUE_COMMANDS: ChatQueueCommandDef[] = [
  { id: 'queuePrompt', icon: ListPlus, semantic: 'w27-pending' },
  { id: 'steerPrompt', icon: Navigation, semantic: 'steer' },
]

// ============================================================================
// D117 工具型斜杠命令(G-231,2026-09-27 立,遵循统一工程规范)
// ============================================================================

/**
 * 工具型斜杠命令 id 清单(单一登记处)。
 *
 * 与 CHAT_QUEUE_COMMANDS 同一形态(不进 BUILTIN_COMMANDS —— CommandAction 闭联合约
 * 由 ui-action-registry 穷尽消费,扩档成本见上方注释);本清单是斜杠命令体系
 * (use-slash-commands.tsx 展示 + slash-commands.ts tryHandleToolSlash 执行)共用的
 * id 唯一来源,id 带 slash 前缀避开 BUILTIN 已有的 'mcp'(IDE tab 导航)。
 * i18n:label/description/keywords 键随 ALL_IDS 生成(commandPalette.commands.*)。
 */
export type ChatToolCommandId =
  'slashDiff' | 'slashStatus' | 'slashModel' | 'slashMcp' | 'slashCompact'

export interface ChatToolCommandDef {
  id: ChatToolCommandId
  icon: LucideIcon
  /** 输入框里敲的斜杠字面量(执行分发用,tryHandleToolSlash 的正则与其一一对应) */
  slash: string
}

export const CHAT_TOOL_COMMANDS: ChatToolCommandDef[] = [
  { id: 'slashDiff', icon: FileDiff, slash: '/diff' },
  { id: 'slashStatus', icon: Info, slash: '/status' },
  { id: 'slashModel', icon: Cpu, slash: '/model' },
  { id: 'slashMcp', icon: Plug, slash: '/mcp' },
  { id: 'slashCompact', icon: Minimize2, slash: '/compact' },
]

// ============================================================================
// i18n 静态映射(消除动态 key 拼接,next-intl 约束)
// D89 ②:排队语义命令一并纳入映射(词表键已五语言落地)
// ============================================================================

const ALL_IDS = [
  ...BUILTIN_COMMANDS.map((c) => c.id),
  ...CHAT_QUEUE_COMMANDS.map((c) => c.id),
  ...CHAT_TOOL_COMMANDS.map((c) => c.id),
]

export const COMMAND_LABEL_KEY: Record<string, string> = Object.fromEntries(
  ALL_IDS.map((id) => [id, `commands.${id}.label`]),
)
export const COMMAND_DESC_KEY: Record<string, string> = Object.fromEntries(
  ALL_IDS.map((id) => [id, `commands.${id}.description`]),
)
export const COMMAND_KEYWORDS_KEY: Record<string, string> = Object.fromEntries(
  ALL_IDS.map((id) => [id, `commands.${id}.keywords`]),
)

export const UNKNOWN_LABEL_KEY = 'commands.unknown.label'
export const UNKNOWN_DESC_KEY = 'commands.unknown.description'

export const COMMAND_GROUP_LABEL_KEY: Record<CommandGroup, string> = {
  navigate: 'groups.navigate',
  view: 'groups.view',
  tools: 'groups.tools',
  settings: 'groups.settings',
}

// ============================================================================
// MRU(Most Recently Used)持久化
// ============================================================================

const MRU_STORAGE_KEY = 'ihui-command-mru'
const MRU_LIMIT = 8

interface MruEntry {
  id: string
  lastUsedAt: number
}

function readMruMap(): Map<string, number> {
  if (typeof window === 'undefined') return new Map()
  try {
    const raw = window.localStorage.getItem(MRU_STORAGE_KEY)
    if (!raw) return new Map()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Map()
    const map = new Map<string, number>()
    for (const item of parsed) {
      if (
        typeof item === 'object' &&
        item !== null &&
        typeof (item as MruEntry).id === 'string' &&
        typeof (item as MruEntry).lastUsedAt === 'number'
      ) {
        map.set((item as MruEntry).id, (item as MruEntry).lastUsedAt)
      }
    }
    return map
  } catch {
    // localStorage 禁用/损坏时静默降级为无 MRU
    return new Map()
  }
}

function writeMruMap(map: Map<string, number>) {
  if (typeof window === 'undefined') return
  try {
    const entries: MruEntry[] = Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, MRU_LIMIT)
      .map(([id, lastUsedAt]) => ({ id, lastUsedAt }))
    window.localStorage.setItem(MRU_STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // 写入失败静默(隐私模式等)
  }
}

/** 读取 MRU 命令 id 列表(按最近使用降序,只含注册表中存在的 id) */
export function getMruCommandIds(): string[] {
  const known = new Set(ALL_IDS)
  const map = readMruMap()
  return Array.from(map.entries())
    .filter(([id]) => known.has(id))
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
}

/** 记录一次命令使用(更新 lastUsedAt,超过上限淘汰最旧) */
export function recordCommandUse(id: string): void {
  if (!ALL_IDS.includes(id)) return
  const map = readMruMap()
  // 时间戳严格递增:同一毫秒内多次记录时避免并列导致降序排序不稳定(淘汰错条目)
  const maxTs = Array.from(map.values()).reduce((m, v) => Math.max(m, v), 0)
  map.set(id, Math.max(Date.now(), maxTs + 1))
  writeMruMap(map)
}

/** 清空 MRU(测试/重置用) */
export function clearMru(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(MRU_STORAGE_KEY)
  } catch {
    // 静默
  }
}

// ============================================================================
// 过滤与排序(纯函数,可单测)
// ============================================================================

/** 文本获取器(组件注入 i18n 解析,registry 保持纯数据) */
export interface CommandTextGetter {
  getLabel: (id: string) => string
  getDescription: (id: string) => string
  getKeywords: (id: string) => string[]
}

/** 按查询词过滤命令(label/description/keywords 子串匹配,大小写不敏感) */
export function filterCommands(
  defs: CommandDef[],
  query: string,
  text: CommandTextGetter,
): CommandDef[] {
  const q = query.trim().toLowerCase()
  if (!q) return defs
  return defs.filter((c) => {
    const keywords = text.getKeywords(c.id)
    const haystack =
      `${text.getLabel(c.id)} ${text.getDescription(c.id)} ${keywords.join(' ')}`.toLowerCase()
    return haystack.includes(q)
  })
}

/** 按 MRU 降序稳定排序(MRU 命中者优先,未命中保持原顺序) */
export function sortByMru(defs: CommandDef[], mruIds: string[]): CommandDef[] {
  const rank = new Map(mruIds.map((id, idx) => [id, idx]))
  return [...defs].sort((a, b) => {
    const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER
    const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER
    return ra - rb
  })
}

/** 按分组顺序分组(保持组内原顺序) */
export function groupCommands(
  defs: CommandDef[],
): Array<{ group: CommandGroup; items: CommandDef[] }> {
  return COMMAND_GROUP_ORDER.map((group) => ({
    group,
    items: defs.filter((c) => c.group === group),
  })).filter((g) => g.items.length > 0)
}
