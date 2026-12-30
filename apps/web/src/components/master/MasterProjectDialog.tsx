// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-static-element-interactions -- 总管弹层沿用「点遮罩关闭」写法，Esc 已在 MasterCockpit 用 useMasterLayerEscape 统一接住，右上角也有原生关闭按钮 */

/**
 * 总管驾驶舱 · 项目档案弹层（2026-12-19 立）。
 *
 * Trae 宝式的「项目档案 / 项目切换」：项目此前只藏在总管的 project_brief 工具里，
 * 用户看不到总管到底能读哪些项目、每个项目的 Git / 计划 / 说明长什么样。
 * 这里把 `/api/master/projects`（白名单根下的项目列表）与 `/api/master/projects/brief`
 * （只读档案，和工具面同一份摘要实现）接成一个可切换、可复制、可一键交给总管的弹层；
 * 选中的项目路径记在本地，下次打开直接回到上次看的那个项目。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Copy, FolderGit2, LogIn, RefreshCw, Sparkles, X } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { useClipboard } from '@/hooks/use-clipboard'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'
import { masterApi } from './master-api'
import { askMaster } from './MasterQuickAsk'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

/** 弹层在浮层层栈里的身份；与 MasterCockpit 里其余弹层互斥，Esc 只退栈顶这一层。 */
const PROJECT_OVERLAY_ID = 'master-cockpit-project'

const MASTER_PROJECT_PATH_KEY = 'master.project-path'

interface MasterProjectItem {
  path: string
  name: string
  git?: { branch?: string; head?: string }
  package?: { name?: string; version?: string }
  plan?: { openCount?: number; closedCount?: number }
}

interface MasterProjectCatalog {
  items?: MasterProjectItem[]
  roots?: string[]
  truncated?: boolean
}

interface MasterProjectBrief {
  project: string
  name: string
  git?: { branch?: string; head?: string }
  package?: { name?: string; version?: string; scripts?: string[] }
  plan?: { openCount?: number; closedCount?: number; openTasks?: string[] }
  brief?: string
  sources?: string[]
}

const SHELL = 'fixed inset-0 z-modal flex items-center justify-center bg-black/25 p-4'
const PANEL =
  'flex max-h-full w-full max-w-[560px] flex-col rounded-xl bg-master-canvas p-3 shadow-elevation-lg'
const CLOSE = 'text-master-ink-muted hover:bg-master-soft'
const SOFT_BLOCK = 'rounded-lg bg-master-soft px-3 py-2.5 text-size-label leading-5'

function readSavedPath(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(MASTER_PROJECT_PATH_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeSavedPath(path: string) {
  try {
    window.localStorage.setItem(MASTER_PROJECT_PATH_KEY, path)
  } catch {
    /* 本地存储不可用时只是不记住上次选择，不影响本次读取 */
  }
}

function sourceName(path: string): string {
  const parts = path.split(/[\\/]/)
  return parts[parts.length - 1] || path
}

interface MasterProjectDialogProps {
  open: boolean
  onClose: () => void
  guest?: boolean
}

export function MasterProjectDialog({ open, onClose, guest = false }: MasterProjectDialogProps) {
  if (!open) return null
  // 真正打开时才挂载内部体：焦点圈定 / Esc 退栈 / 关闭后焦点归还都由 useMasterOverlayTrap 负责，
  // 不打开时一个浮层都不登记。
  return <MasterProjectDialogBody onClose={onClose} guest={guest} />
}

function MasterProjectDialogBody({ onClose, guest }: { onClose: () => void; guest: boolean }) {
  const t = useTranslations('masterCockpit')
  const panelRef = React.useRef<HTMLDivElement>(null)
  useMasterOverlayTrap(PROJECT_OVERLAY_ID, panelRef, onClose)
  const [catalog, setCatalog] = React.useState<MasterProjectCatalog | null>(null)
  const [catalogLoading, setCatalogLoading] = React.useState(false)
  const [catalogError, setCatalogError] = React.useState('')
  const [selectedPath, setSelectedPath] = React.useState('')
  const [brief, setBrief] = React.useState<MasterProjectBrief | null>(null)
  const [briefLoading, setBriefLoading] = React.useState(false)
  const [briefError, setBriefError] = React.useState('')
  const [reloadTick, setReloadTick] = React.useState(0)
  const { copy, copied } = useClipboard()

  React.useEffect(() => {
    if (guest) return
    let cancelled = false
    setCatalogLoading(true)
    setCatalogError('')
    masterApi<MasterProjectCatalog>('/api/master/projects')
      .then((data) => {
        if (cancelled) return
        const items = data.items ?? []
        setCatalog({ ...data, items })
        setSelectedPath((prev) => {
          const wanted = prev || readSavedPath()
          if (wanted && items.some((item) => item.path === wanted)) return wanted
          return items[0]?.path ?? ''
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setCatalogError(toFriendlyOr(error, t('projectCatalogLoadFailed')))
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guest, reloadTick, t])

  React.useEffect(() => {
    setBrief(null)
    setBriefError('')
    if (guest || !selectedPath) return
    let cancelled = false
    setBriefLoading(true)
    masterApi<MasterProjectBrief>(
      `/api/master/projects/brief?projectPath=${encodeURIComponent(selectedPath)}`,
    )
      .then((data) => {
        if (!cancelled) setBrief(data)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setBriefError(toFriendlyOr(error, t('projectBriefLoadFailed')))
      })
      .finally(() => {
        if (!cancelled) setBriefLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guest, selectedPath, reloadTick, t])

  const items = catalog?.items ?? []
  const refresh = () => setReloadTick((tick) => tick + 1)
  const selectProject = (path: string) => {
    if (path === selectedPath) return
    setSelectedPath(path)
    writeSavedPath(path)
  }
  const askAboutProject = (target: MasterProjectBrief) => {
    askMaster(t('projectAskPrompt', { name: target.name, project: target.project }), { guest })
    onClose()
  }

  return (
    <div
      className={SHELL}
      role="dialog"
      aria-modal="true"
      aria-label={t('projectTitle')}
      data-testid="master-project-dialog"
      onClick={onClose}
    >
      <div ref={panelRef} className={PANEL} onClick={(event) => event.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-body font-medium text-master-ink">{t('projectTitle')}</span>
          <Button
            variant="bare"
            size="icon-xs"
            type="button"
            onClick={onClose}
            aria-label={t('projectCloseAria')}
            className={CLOSE}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        {guest ? (
          <div className={SOFT_BLOCK}>
            <p className="text-master-ink-muted">{t('projectGuestHint')}</p>
            <Button
              size="xs"
              type="button"
              onClick={() => openLoginDialogOnce('/master')}
              className="mt-2"
            >
              <LogIn className="h-3 w-3" aria-hidden />
              {t('projectLogin')}
            </Button>
          </div>
        ) : catalogLoading && !catalog ? (
          <p role="status" className="py-4 text-center text-size-label text-master-ink-muted">
            {t('projectCatalogLoading')}
          </p>
        ) : catalogError && !catalog ? (
          <div className={SOFT_BLOCK}>
            <p className="text-master-ink-muted">{catalogError}</p>
            <Button size="xs" variant="tertiary" type="button" onClick={refresh} className="mt-2">
              {t('projectCatalogRetry')}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className={SOFT_BLOCK}>
            <p className="text-master-ink-muted">{t('projectEmpty')}</p>
          </div>
        ) : (
          <>
            <div
              role="group"
              aria-label={t('projectSwitchGroupAria')}
              className="flex flex-wrap gap-1.5"
            >
              {items.map((item) => {
                const active = item.path === selectedPath
                return (
                  <Button
                    variant="bare"
                    key={item.path}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectProject(item.path)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-caption transition',
                      active
                        ? 'bg-master-ink text-master-ink-foreground'
                        : 'bg-master-soft text-master-ink-muted hover:text-master-ink',
                      MASTER_FOCUS_RING,
                    )}
                  >
                    <FolderGit2 className="h-3.5 w-3.5" aria-hidden />
                    <span>{item.name}</span>
                    {item.git?.branch ? (
                      <span className="text-size-badge opacity-75">{item.git.branch}</span>
                    ) : null}
                  </Button>
                )
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <Tooltip content={selectedPath}>
                <p className="min-w-0 truncate text-size-caption text-master-ink-subtle">
                  {selectedPath}
                </p>
              </Tooltip>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="tertiary"
                  size="xs"
                  type="button"
                  onClick={refresh}
                  aria-label={t('projectRefreshAria')}

                >
                  <RefreshCw
                    className={cn('h-3 w-3', (catalogLoading || briefLoading) && 'animate-spin')}
                    aria-hidden
                  />
                  {t('projectRefresh')}
                </Button>
                <Button
                  variant="tertiary"
                  size="xs"
                  type="button"
                  onClick={() => {
                    if (brief?.brief) void copy(brief.brief)
                  }}
                  disabled={!brief?.brief}
                  aria-label={t('projectCopyAria')}

                >
                  {copied ? (
                    <Check className="h-3 w-3" aria-hidden />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden />
                  )}
                  {copied ? t('projectCopied') : t('projectCopy')}
                </Button>
              </div>
            </div>

            <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
              {briefLoading ? (
                <p role="status" className="py-4 text-center text-size-label text-master-ink-muted">
                  {t('projectBriefLoading')}
                </p>
              ) : briefError ? (
                <div className={SOFT_BLOCK}>
                  <p className="break-words text-master-ink-muted">{briefError}</p>
                  <Button
                    size="xs"
                    variant="tertiary"
                    type="button"
                    onClick={refresh}
                    className="mt-2"
                  >
                    {t('projectCatalogRetry')}
                  </Button>
                </div>
              ) : brief ? (
                <div data-testid="master-project-brief">
                  <div className="flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-muted">
                    {brief.git?.branch ? (
                      <span className="rounded-md bg-master-soft px-1.5 py-0.5">
                        Git {brief.git.branch}
                        {brief.git.head ? ` @ ${brief.git.head.slice(0, 12)}` : ''}
                      </span>
                    ) : null}
                    {brief.package?.name ? (
                      <span className="rounded-md bg-master-soft px-1.5 py-0.5">
                        {brief.package.name}
                        {brief.package.version ? ` v${brief.package.version}` : ''}
                      </span>
                    ) : null}
                    {brief.plan ? (
                      <span className="rounded-md bg-master-soft px-1.5 py-0.5">
                        {t('projectPlanSummary', {
                          open: brief.plan.openCount ?? 0,
                          closed: brief.plan.closedCount ?? 0,
                        })}
                      </span>
                    ) : null}
                  </div>

                  {brief.plan?.openTasks && brief.plan.openTasks.length > 0 ? (
                    <div className="mt-2.5">
                      <p className="text-size-caption font-medium text-master-ink-muted">
                        {t('projectOpenTasks')}
                      </p>
                      <ul className="mt-1 space-y-1 text-size-label text-master-ink">
                        {brief.plan.openTasks.slice(0, 6).map((task, index) => (
                          <li key={`${index}-${task.slice(0, 24)}`} className="flex gap-1.5">
                            <span aria-hidden className="text-master-ink-faint">
                              ·
                            </span>
                            <span className="min-w-0 break-words">{task}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {brief.brief ? (
                    <pre
                      data-testid="master-project-brief-text"
                      className="mt-2.5 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-master-soft p-2.5 font-sans text-size-caption leading-5 text-master-ink-muted"
                    >
                      {brief.brief}
                    </pre>
                  ) : null}

                  {brief.sources && brief.sources.length > 0 ? (
                    <p className="mt-2 break-words text-size-caption text-master-ink-faint">
                      {t('projectSources', {
                        sources: brief.sources.map(sourceName).join(t('projectSourceSep')),
                      })}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <Button variant="tertiary" size="xs" type="button" onClick={onClose}>
                {t('projectClose')}
              </Button>
              <Button
                size="xs"
                type="button"
                onClick={() => brief && askAboutProject(brief)}
                disabled={!brief || briefLoading}

              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                {t('projectAskButton')}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
