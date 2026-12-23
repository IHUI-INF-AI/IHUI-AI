// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Layers, Plus, Search, Sparkles, Workflow, X } from 'lucide-react'
import { Button, Input, TapTarget } from '@ihui/ui-react'
import { groupCanvasNodeSpecs, type CanvasProjectSummary } from '@ihui/shared/canvas'

interface CanvasSidebarProps {
  projects: CanvasProjectSummary[]
  currentProjectId: string | null
  onOpenProject: (id: string) => void
  onCreateStarter: () => void
  onCreateWorkflow: () => void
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
  onCreateWorkflow,
  onCreateAiBoard,
  onDeleteProject,
  onImportAiPanels,
  onAddNode,
  onClose,
}: CanvasSidebarProps) {
  const t = useTranslations('canvasUi')
  const [query, setQuery] = React.useState('')
  const groups = React.useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return groupCanvasNodeSpecs()
    return groupCanvasNodeSpecs()
      .map(({ group, specs }) => ({
        group,
        specs: specs.filter((spec) =>
          [spec.label, spec.description, spec.group, spec.type]
            .join(' ')
            .toLowerCase()
            .includes(keyword),
        ),
      }))
      .filter(({ specs }) => specs.length > 0)
  }, [query])
  return (
    <aside
      data-testid="canvas-sidebar"
      className="absolute bottom-3 left-3 top-3 z-10 flex w-[252px] flex-col overflow-hidden rounded-lg border border-line-container bg-card shadow-elevation-md"
    >
      <div className="flex shrink-0 items-center justify-between px-3 py-2">
        <span className="flex items-center gap-1.5 text-label font-medium">
          <Layers className="h-3.5 w-3.5" />
          {t('sidebarTitle')}
        </span>
        <Button
          type="button"
          size="icon-sm"
          variant="icon-muted"
          aria-label={t('collapseSidebar')}
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="shrink-0 space-y-2 bg-muted/20 px-3 py-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <Button type="button" size="sm" onClick={onCreateStarter}>
            <Plus className="h-3.5 w-3.5" />
            <span>{t('newCanvas')}</span>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onCreateWorkflow}>
            <Workflow className="h-3.5 w-3.5" />
            <span>{t('workflowCanvas')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="col-span-2"
            onClick={onCreateAiBoard}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('aiBoardCanvas')}</span>
          </Button>
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            aria-label={t('searchMaterialsAria')}
            placeholder={t('searchMaterialsPlaceholder')}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 pl-7 text-size-caption"
          />
        </label>
      </div>

      {projects.length > 0 && (
        <div className="shrink-0 bg-muted/10 px-2 py-2">
          <div className="px-1 pb-1 text-size-caption text-muted-foreground">{t('myCanvases')}</div>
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
                      {t('projectMeta', { count: project.nodeCount, version: project.version })}
                    </div>
                  </TapTarget>
                  <RowDeleteButton
                    type="button"
                    size="icon-sm"
                    variant="icon-muted"
                    aria-label={t('deleteCanvas', { title: project.title })}
                    onClick={() => onDeleteProject(project.id)}
                    tone="default"
                    iconClassName="h-3.5 w-3.5"
                  />
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
        {groups.length === 0 ? (
          <p className="py-6 text-center text-size-caption text-muted-foreground">
            {t('noMaterials')}
          </p>
        ) : (
          groups.map(({ group, specs }) => (
            <div key={group} className="mb-3 last:mb-0">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-size-caption text-muted-foreground">{group}</span>
                {group === '对话' && (
                  <Button type="button" size="2xs" variant="outline" onClick={onImportAiPanels}>
                    {t('importAll')}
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
                    aria-label={`${spec.label}：${spec.description}`}
                    onClick={() => onAddNode(spec.type)}
                    className="w-full justify-start overflow-hidden"
                  >
                    <span className="truncate">{spec.label}</span>
                  </Button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠