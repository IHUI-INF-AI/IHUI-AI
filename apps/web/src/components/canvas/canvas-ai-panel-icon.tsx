// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { LucideIcon } from 'lucide-react'
import {
  Bot,
  BookOpen,
  Brain,
  ClipboardList,
  Coins,
  Database,
  FileText,
  FolderOpen,
  Gauge,
  GitFork,
  History,
  Layers,
  ListChecks,
  ListTodo,
  MessageSquare,
  Network,
  PlayCircle,
  Plug,
  Repeat,
  Rewind,
  Route,
  ScanLine,
  Sparkles,
  SquareKanban,
  Target,
  Trophy,
  Users,
  Webhook,
  Workflow,
} from 'lucide-react'

/** AI 面板每个组件专属线性图标:同一紫色调下靠形状区分,比清一色 Sparkles 更好认 */
const AI_PANEL_TAB_ICON: Record<string, LucideIcon> = {
  chat: MessageSquare,
  goal: Target,
  memory: Brain,
  plan: ClipboardList,
  tasks: ListChecks,
  progress: Gauge,
  agents: Users,
  agentPlatform: Bot,
  background: Layers,
  swarm: Network,
  orchestration: Workflow,
  routines: Repeat,
  trace: Route,
  checkpoints: History,
  tokens: Coins,
  spec: FileText,
  runtime: PlayCircle,
  bestof: Trophy,
  memorygraph: Database,
  atomicrollback: Rewind,
  worlds: GitFork,
  unified: ListTodo,
  kanban: SquareKanban,
  hooks: Webhook,
  wiki: BookOpen,
  integrations: Plug,
  workspace: FolderOpen,
  inspector: ScanLine,
}

export function CanvasAiPanelTabIcon({ type, className }: { type: string; className?: string }) {
  const tab = type.startsWith('ai-panel:') ? type.slice('ai-panel:'.length) : ''
  const Icon = AI_PANEL_TAB_ICON[tab] ?? Sparkles
  return <Icon aria-hidden="true" className={className} />
}
