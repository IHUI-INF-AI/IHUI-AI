// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Layers, Plus, Sparkles, Workflow, X } from 'lucide-react'
import { Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  CANVAS_CAPABILITY_KIND_LABELS,
  groupCanvasNodeSpecs,
  searchCanvasCapabilities,
  type CanvasProjectSummary,
} from '@ihui/shared/canvas'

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
  /** 从全域能力目录(功能界面/样式/功能动作/面板/物料)一键落节点 */
  onAddCapability?: (capabilityId: string) => void
  onClose: () => void
}

/** 无限画布左侧浮动侧栏:我的画布 + 节点物料库(含全部 AI 面板组件与全域能力检索) */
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
  onAddCapability,
  onClose,
}: CanvasSidebarProps) {
  const t = useTranslations('canvasUi')
  const [query, setQuery] = React.useState('')
  const capabilities = React.useMemo(() => {
    if (!query.trim()) return []
    return searchCanvasCapabilities(query, { limit: 24 })
  }, [query])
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
      className="absolute bottom-3 left-3 top-3 z-10 flex w-[min(268px,calc(100%-24px))] flex-col overflow-hidden rounded-xl border border-line-container bg-card shadow-elevation-lg"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 pt-3">
        <span className="flex min-w-0 items-center gap-2 text-label font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
          >
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="truncate">{t('sidebarTitle')}</span>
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

      <div className="shrink-0 space-y-2 px-3 pb-3 pt-1">
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            size="sm"
            className="h-8 text-size-caption shadow-elevation-sm"
            onClick={onCreateStarter}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('newCanvas')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 bg-card text-size-caption hover:border-line-container-strong"
            onClick={onCreateWorkflow}
          >
            <Workflow className="h-3.5 w-3.5" />
            <span>{t('workflowCanvas')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="col-span-2 h-8 bg-card text-size-caption hover:border-line-container-strong"
            onClick={onCreateAiBoard}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('aiBoardCanvas')}</span>
          </Button>
        </div>
        <SearchInput
          value={query}
          aria-label={t('searchMaterialsAria')}
          placeholder={t('searchMaterialsPlaceholder')}
          onChange={(e) => setQuery(e.target.value)}
          wrapperClassName="w-full"
        />
      </div>

      {projects.length > 0 && (
        <div className="shrink-0 px-3 pb-2.5">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-size-caption font-medium text-muted-foreground">
              {t('myCanvases')}
            </span>
            <span className="text-size-caption tabular-nums text-muted-foreground">
              {projects.length}
            </span>
          </div>
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {projects.map((project) => {
              const active = project.id === currentProjectId
              return (
                <div
                  key={project.id}
                  className={`flex items-center gap-1 rounded-lg border p-0.5 transition-colors ${
                    active
                      ? 'border-line-focus bg-muted-soft'
                      : 'border-line-container bg-card hover:border-line-container-strong hover:bg-accent'
                  }`}
                >
                  <TapTarget
                    type="button"
                    data-testid={`canvas-project-${project.id}`}
                    onClick={() => onOpenProject(project.id)}
                    className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          active ? 'bg-foreground' : 'bg-line-container-strong'
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate text-label font-medium">
                        {project.title}
                      </span>
                    </div>
                    <div className="mt-0.5 pl-3 text-size-caption text-muted-foreground">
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

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-1">
        {capabilities.length > 0 && (
          <div data-testid="canvas-capability-results" className="mb-3">
            <div className="sticky top-0 z-10 -mx-1 mb-1.5 flex items-center justify-between bg-card px-1 py-1">
              <span className="text-size-caption font-medium text-muted-foreground">
                {`全部能力 · ${capabilities.length}`}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {capabilities.map((capability) => (
                <Button
                  key={capability.id}
                  type="button"
                  size="2xs"
                  variant="outline"
                  data-testid={`canvas-add-capability-${capability.id}`}
                  aria-label={`${capability.label}：${capability.description}`}
                  onClick={() => onAddCapability?.(capability.id)}
                  className="h-8 w-full justify-start gap-1.5 overflow-hidden border-line-container bg-card px-2 text-size-caption font-normal hover:border-line-container-strong"
                >
                  <span className="shrink-0 rounded-xs bg-muted px-1 py-0.5 text-size-badge text-muted-foreground">
                    {CANVAS_CAPABILITY_KIND_LABELS[capability.kind]}
                  </span>
                  <span className="truncate">{capability.label}</span>
                </Button>
              ))}
            </div>
          </div>
        )}
        {groups.length === 0 ? (
          capabilities.length === 0 ? (
            <p className="py-6 text-center text-size-caption text-muted-foreground">
              {t('noMaterials')}
            </p>
          ) : null
        ) : (
          groups.map(({ group, specs }) => (
            <div key={group} className="mb-3 last:mb-0">
              <div className="sticky top-0 z-10 -mx-1 mb-1.5 flex items-center justify-between gap-2 bg-card px-1 py-1">
                <span className="text-size-caption font-medium text-muted-foreground">{group}</span>
                {group === '对话' && (
                  <Button
                    type="button"
                    size="2xs"
                    variant="outline"
                    className="h-6 bg-card px-2 text-size-badge hover:border-line-container-strong"
                    onClick={onImportAiPanels}
                  >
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
                    className="group/tile h-8 w-full justify-between gap-1.5 overflow-hidden border-line-container bg-card px-2 text-size-caption font-normal hover:border-line-container-strong"
                  >
                    <span className="truncate">{spec.label}</span>
                    <Plus className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/tile:opacity-100" />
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
