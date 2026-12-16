// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Layers, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { Button, TapTarget } from '@ihui/ui-react'
import { groupCanvasNodeSpecs, type CanvasProjectSummary } from '@ihui/shared/canvas'

export interface CanvasSidebarProps {
  projects: CanvasProjectSummary[]
  currentProjectId: string | null
  onOpenProject: (id: string) => void
  onCreateStarter: () => void
  onCreateAiBoard: () => void
  onDeleteProject: (id: string) => void
  onImportAiPanels: () => void
  onAddNode: (type: string) => void
  onClose: () => void
}

/** 无限画布左侧浮动侧栏:我的画布 + 节点物料库(含全部 AI 面板组件) */
export function CanvasSidebar({
  projects,
  currentProjectId,
  onOpenProject,
  onCreateStarter,
  onCreateAiBoard,
  onDeleteProject,
  onImportAiPanels,
  onAddNode,
  onClose,
}: CanvasSidebarProps) {
  const groups = React.useMemo(() => groupCanvasNodeSpecs(), [])
  return (
    <aside
      data-testid="canvas-sidebar"
      className="absolute bottom-3 left-3 top-3 z-10 flex w-[252px] flex-col overflow-hidden rounded-lg border border-stroke-default bg-card shadow-elevation-md"
    >
      <div className="flex shrink-0 items-center justify-between px-3 py-2">
        <span className="flex items-center gap-1.5 text-label font-medium">
          <Layers className="h-3.5 w-3.5" />
          无限画布
        </span>
        <Button
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label="收起侧栏"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="shrink-0 space-y-2 bg-muted/20 px-3 py-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <Button type="button" size="sm" onClick={onCreateStarter}>
            <Plus className="h-3.5 w-3.5" />
            <span>新画布</span>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onCreateAiBoard}>
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI 面板画布</span>
          </Button>
        </div>
      </div>

      {projects.length > 0 && (
        <div className="shrink-0 bg-muted/10 px-2 py-2">
          <div className="px-1 pb-1 text-size-caption text-muted-foreground">我的画布</div>
          <div className="max-h-36 space-y-0.5 overflow-y-auto">
            {projects.map((project) => {
              const active = project.id === currentProjectId
              return (
                <div
                  key={project.id}
                  className={`flex items-center gap-1 rounded-md px-1 ${active ? 'bg-accent' : 'hover:bg-accent/50'}`}
                >
                  <TapTarget
                    type="button"
                    data-testid={`canvas-project-${project.id}`}
                    onClick={() => onOpenProject(project.id)}
                    className="min-w-0 flex-1 rounded-md px-1.5 py-1 text-left"
                  >
                    <div className="truncate text-label">{project.title}</div>
                    <div className="text-size-caption text-muted-foreground">
                      {project.nodeCount} 节点 · v{project.version}
                    </div>
                  </TapTarget>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="icon-muted"
                    aria-label={`删除画布 ${project.title}`}
                    onClick={() => onDeleteProject(project.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
        {groups.map(({ group, specs }) => (
          <div key={group} className="mb-3 last:mb-0">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-size-caption text-muted-foreground">{group}</span>
              {group === '对话' && (
                <Button type="button" size="2xs" variant="outline" onClick={onImportAiPanels}>
                  全部导入
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {specs.map((spec) => (
                <Button
                  key={spec.type}
                  type="button"
                  size="2xs"
                  variant="outline"
                  data-testid={`canvas-add-${spec.type}`}
                  onClick={() => onAddNode(spec.type)}
                  className="w-full justify-start overflow-hidden"
                >
                  <span className="truncate">{spec.label}</span>
                </Button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
