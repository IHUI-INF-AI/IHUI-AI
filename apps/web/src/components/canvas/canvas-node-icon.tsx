// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import type { ComponentType } from 'react'
import {
  AppWindow,
  BarChart3,
  BookOpen,
  Bot,
  Clock,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Music,
  Paperclip,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Type,
  Video,
  Wrench,
} from 'lucide-react'
import {
  CANVAS_FILE_NODE_TYPE,
  getCanvasNodeSpec,
  type CanvasNode,
  type CanvasNodeCategory,
} from '@ihui/shared/canvas'
import { CanvasAiPanelTabIcon } from './canvas-ai-panel-icon'

const CATEGORY_ICON: Record<CanvasNodeCategory, ComponentType<{ className?: string }>> = {
  media: Type,
  'ai-panel': Sparkles,
  control: GitBranch,
  context: SlidersHorizontal,
  knowledge: BookOpen,
  document: FileText,
  data: BarChart3,
  tool: Wrench,
  environment: Terminal,
  app: AppWindow,
  agent: Bot,
  structure: Clock,
}

/** 画布节点统一图标(节点卡片头、物料栏、属性面板共用同一套映射) */
export function CanvasNodeTypeIcon({ type, className }: { type: string; className?: string }) {
  const cls = className ?? 'h-4 w-4 shrink-0'
  if (type.startsWith('ai-panel:')) return <CanvasAiPanelTabIcon type={type} className={cls} />
  if (type === 'image') return <ImageIcon className={cls} />
  if (type === 'video') return <Video className={cls} />
  if (type === 'audio') return <Music className={cls} />
  if (type === CANVAS_FILE_NODE_TYPE) return <Paperclip className={cls} />
  if (type === 'script') return <FileText className={cls} />
  const spec = getCanvasNodeSpec(type)
  const Icon = CATEGORY_ICON[spec.category] ?? Type
  return <Icon className={cls} />
}

export function CanvasNodeTypeIconForNode({
  node,
  className,
}: {
  node: CanvasNode
  className?: string
}) {
  return <CanvasNodeTypeIcon type={node.type} className={className} />
}
