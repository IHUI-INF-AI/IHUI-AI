// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Boxes, Layers, Plus, Sparkles, Workflow } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { Button, CloseButton, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  CANVAS_CAPABILITY_KIND_LABELS,
  groupCanvasNodeSpecs,
  searchCanvasCapabilities,
  type CanvasProjectSummary,
} from '@ihui/shared/canvas'
import { CanvasNodeTypeIcon } from './canvas-node-icon'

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
  /** 宽屏停靠态:作为画布左侧固定栏,不再悬浮遮挡节点 */
  docked?: boolean
}

/** 无限画布左侧栏:我的画布 + 节点物料库(含全部 AI 面板组件与全域能力检索) */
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
  docked = false,
}: CanvasSidebarProps) {
  const t = useTranslations('canvasUi')
  const [query, setQuery] = React.useState('')
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>({})
  const keyword = query.trim().toLowerCase()
  const capabilities = React.useMemo(() => {
    if (!query.trim()) return []
    return searchCanvasCapabilities(query, { limit: 24 })
  }, [query])
  const groups = React.useMemo(() => {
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
  }, [keyword])

  return (
    <aside
      data-testid="canvas-sidebar"
      className={`flex flex-col bg-card ${
        docked
          ? 'relative h-full w-[248px] shrink-0 rounded-xl border border-line-container shadow-elevation-sm'
          : 'absolute bottom-3 left-3 top-3 z-30 w-[min(248px,calc(100%-24px))] rounded-xl border border-line-container shadow-elevation-lg'
      }`}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-divider px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2 text-label font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted-soft text-foreground"
            >
              <Layers className="h-3.5 w-3.5" />
            </span>
            <span className="truncate">{t('sidebarTitle')}</span>
          </span>
          <CloseButton
            size="xs"
            className="shrink-0"
            aria-label={t('collapseSidebar')}
            onClick={onClose}
          />
        </div>

        <div className="shrink-0 space-y-2 border-b border-line-divider px-3 py-2.5">
          <Button
            type="button"
            size="sm"
            className="w-full text-size-caption shadow-elevation-sm"
            onClick={onCreateStarter}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('newCanvas')}</span>
          </Button>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-card text-size-caption hover:border-line-container-strong"
              onClick={onCreateWorkflow}
            >
              <Workflow className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('workflowCanvas')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="bg-card text-size-caption hover:border-line-container-strong"
              onClick={onCreateAiBoard}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('aiBoardCanvas')}</span>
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
          <div className="shrink-0 px-3 pb-2.5 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-size-caption font-medium text-muted-foreground">
                {t('myCanvases')}
              </span>
              <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge tabular-nums text-muted-foreground">
                {projects.length}
              </span>
            </div>
            <div className="max-h-32 space-y-1 overflow-y-auto">
              {projects.map((project) => {
                const active = project.id === currentProjectId
                return (
                  <div
                    key={project.id}
                    className={`flex items-center gap-1 rounded-lg border p-0.5 transition-colors ${
                      active
                        ? 'border-line-focus bg-muted-soft'
                        : 'border-transparent hover:border-line-container hover:bg-muted-soft/60'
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
                      <div className="mt-0.5 pl-3 text-size-badge text-muted-foreground">
                        {t('projectMeta', { count: project.nodeCount, version: project.version })}
                      </div>
                    </TapTarget>
                    <RowDeleteButton
                      type="button"
                      size="icon"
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

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-2">
          {capabilities.length > 0 && (
            <div data-testid="canvas-capability-results" className="mb-3">
              <div className="sticky top-0 z-10 -mx-1 mb-1 flex items-center justify-between bg-card px-2 py-1">
                <span className="text-size-caption font-medium text-muted-foreground">
                  {`全部能力 · ${capabilities.length}`}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                {capabilities.map((capability) => (
                  <Button
                    key={capability.id}
                    type="button"
                    size="auto"
                    variant="outline"
                    data-testid={`canvas-add-capability-${capability.id}`}
                    aria-label={`${capability.label}：${capability.description}`}
                    onClick={() => onAddCapability?.(capability.id)}
                    className="group/cap w-full flex-col items-start gap-0.5 overflow-hidden border-transparent bg-transparent px-2 py-1.5 text-left font-normal hover:border-line-container hover:bg-muted-soft"
                  >
                    <span className="flex w-full items-center gap-1.5">
                      <span className="shrink-0 rounded-md bg-muted-soft px-1 py-0.5 text-size-badge text-muted-foreground">
                        {CANVAS_CAPABILITY_KIND_LABELS[capability.kind]}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-size-caption font-medium text-foreground">
                        {capability.label}
                      </span>
                      <Plus className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/cap:opacity-100" />
                    </span>
                    {capability.description ? (
                      <span className="line-clamp-1 w-full pl-0.5 text-size-badge text-muted-foreground">
                        {capability.description}
                      </span>
                    ) : null}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {groups.length === 0 ? (
            capabilities.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 py-8 text-center text-muted-foreground">
                <Boxes className="h-5 w-5 opacity-50" />
                <p className="text-size-caption">{t('noMaterials')}</p>
              </div>
            ) : null
          ) : (
            groups.map(({ group, specs }) => {
              const expanded = Boolean(keyword) || Boolean(expandedGroups[group])
              return (
                <div key={group} className="mb-1.5 last:mb-0">
                  <div className="flex items-center gap-1 px-1">
                    <Button
                      type="button"
                      variant="bare"
                      size="auto"
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedGroups((current) => ({ ...current, [group]: !expanded }))
                      }
                      className="flex min-w-0 flex-1 gap-1.5 px-1 py-1.5 text-left text-size-caption font-medium text-muted-foreground hover:bg-muted-soft hover:text-foreground [&_svg]:size-3"
                    >
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-3 w-3 shrink-0 transition-transform ${expanded ? '' : '-rotate-90'}`}
                      />
                      <span className="truncate">{group}</span>
                      <span className="tabular-nums text-size-badge opacity-70">
                        {specs.length}
                      </span>
                    </Button>
                    {group === '对话' && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        className="shrink-0 bg-card text-size-badge hover:border-line-container-strong"
                        onClick={onImportAiPanels}
                      >
                        {t('importAll')}
                      </Button>
                    )}
                  </div>
                  {expanded && (
                    <div className="mt-0.5 flex flex-col gap-0.5">
                      {specs.map((spec) => (
                        <Button
                          key={spec.type}
                          type="button"
                          size="sm"
                          variant="outline"
                          data-testid={`canvas-add-${spec.type}`}
                          aria-label={`${spec.label}：${spec.description}`}
                          onClick={() => onAddNode(spec.type)}
                          className="group/tile w-full justify-start overflow-hidden border-transparent bg-transparent text-left text-size-caption font-normal hover:border-line-container hover:bg-muted-soft"
                        >
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted-soft text-muted-foreground">
                            <CanvasNodeTypeIcon type={spec.type} className="h-3 w-3" />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{spec.label}</span>
                          <Plus className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/tile:opacity-100" />
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
