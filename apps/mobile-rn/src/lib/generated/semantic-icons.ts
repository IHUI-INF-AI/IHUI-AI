// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// GENERATED FILE — 由 scripts/gen-semantic-icons.mjs 生成,请勿手改。
// 真相源: packages/shared/src/icons/semantic-icons.ts (改这里后跑 --write 再生六端)。

/**
 * 语义图标 → lucide-react-native 组件适配表。
 * 本文件由脚本生成,勿手改。语义 key 与字形名的唯一真相在 shared/icons/semantic-icons.ts。
 */
import {
  Ban,
  Bot,
  Brain,
  Check,
  Circle,
  CircleX,
  FileCode,
  FileDiff,
  FilePen,
  FileSearch,
  FileText,
  FileX,
  Flag,
  Globe,
  Image,
  ListTodo,
  LoaderCircle,
  MessageCircleQuestion,
  MessageSquareText,
  Monitor,
  Pause,
  Plug,
  RotateCcw,
  RotateCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Terminal,
  TriangleAlert,
  Video,
  WandSparkles,
  Workflow,
  Wrench,
} from 'lucide-react-native'
import type { LucideIcon } from 'lucide-react-native'
import type { SemanticIconKey } from '@ihui/shared/icons'

/** 全端唯一的语义→组件映射(生成物)。 */
export const SEMANTIC_ICON_COMPONENTS: Readonly<Record<SemanticIconKey, LucideIcon>> = {
  thinking: Brain,
  narration: MessageSquareText,
  steps: Workflow,
  plan: ListTodo,
  tool: Wrench,
  fileRead: FileText,
  fileWrite: FilePen,
  fileDelete: FileX,
  search: FileSearch,
  web: Globe,
  terminal: Terminal,
  preview: Monitor,
  mcp: Plug,
  skill: WandSparkles,
  image: Image,
  video: Video,
  question: MessageCircleQuestion,
  env: Server,
  end: Flag,
  subagent: Bot,
  diff: FileDiff,
  replay: RotateCcw,
  code: FileCode,
  aiMagic: WandSparkles,
  aiAccent: Sparkles,
  loading: LoaderCircle,
  success: Check,
  error: CircleX,
  warning: TriangleAlert,
  pending: Circle,
  canceled: Ban,
  paused: Pause,
  retry: RotateCw,
  rollback: RotateCcw,
  approved: ShieldCheck,
  needApproval: ShieldAlert,
  denied: ShieldX,
}

/** 按语义 key 取组件。 */
export function semanticIconComponent(key: SemanticIconKey): LucideIcon {
  return SEMANTIC_ICON_COMPONENTS[key]
}

/**
 * 语义 → lucide 组件 PascalCase 名(生成物)。
 * 供「只能传字符串图标名」的调用点(如工作流 STEP_ICONS 这类 Record<T, string>)使用,
 * 避免这些点再本地硬编码一份字形名而绕过真相源。
 */
export const SEMANTIC_ICON_PASCAL_NAMES: Readonly<Record<SemanticIconKey, string>> = {
  thinking: 'Brain',
  narration: 'MessageSquareText',
  steps: 'Workflow',
  plan: 'ListTodo',
  tool: 'Wrench',
  fileRead: 'FileText',
  fileWrite: 'FilePen',
  fileDelete: 'FileX',
  search: 'FileSearch',
  web: 'Globe',
  terminal: 'Terminal',
  preview: 'Monitor',
  mcp: 'Plug',
  skill: 'WandSparkles',
  image: 'Image',
  video: 'Video',
  question: 'MessageCircleQuestion',
  env: 'Server',
  end: 'Flag',
  subagent: 'Bot',
  diff: 'FileDiff',
  replay: 'RotateCcw',
  code: 'FileCode',
  aiMagic: 'WandSparkles',
  aiAccent: 'Sparkles',
  loading: 'LoaderCircle',
  success: 'Check',
  error: 'CircleX',
  warning: 'TriangleAlert',
  pending: 'Circle',
  canceled: 'Ban',
  paused: 'Pause',
  retry: 'RotateCw',
  rollback: 'RotateCcw',
  approved: 'ShieldCheck',
  needApproval: 'ShieldAlert',
  denied: 'ShieldX',
}

/** 按语义 key 取组件 PascalCase 名。 */
export function semanticIconPascalName(key: SemanticIconKey): string {
  return SEMANTIC_ICON_PASCAL_NAMES[key]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
