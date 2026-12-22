// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import {
  Download,
  History,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Sparkles,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { cn } from '@/lib/utils'
import { previewExtOf } from '@/lib/file-preview-kind'
import { fetchRaw } from '@/lib/api'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useFileHandoffStore } from '@/stores/file-handoff'
import { AiDocumentPanel, canAnalyzeWithAi } from './ai-document-panel'
import { AiRevisionPanel } from './ai-revision-panel'
import { FileVersionHistory } from './file-version-history'
import { UniversalFilePreview } from './universal-file-preview'
import type { PreviewAnnotationPin } from '@/lib/document-annotations'
import { formatFileSize } from '@ihui/shared/utils/format'
import { Tooltip } from '@/components/feedback'
const MagicIcon = semanticIconComponent('aiMagic')

/**
 * 统一文件查看器弹窗(2026-11-26 立,文档中心 / 项目文件 / IDE 共用)。
 *
 * 立因:仓库文件、项目上传文件、工作区文件三条链路都要"带鉴权取字节 → 全格式预览",
 * 各自写一遍 blob 生命周期与工具栏必然漂移。这里收成一份:
 *  - `load` 缺省走 `fetchRaw(src)`;IDE 传 POST `/fs/raw` 的读取函数,不必伪造 URL;
 *  - 工具栏提供原文件下载与全屏切换,尺寸信息取实际 blob;
 *  - 渲染仍交 `UniversalFilePreview`,本组件不管格式。
 */

export interface FileViewerTarget {
  /** 必须带扩展名:判型靠它(blob URL 自身没有后缀) */
  readonly name: string
  /** 同源取件地址;给了 `load` 时可省略 */
  readonly src?: string
  /** 覆盖取件方式(如 IDE 的 POST /fs/raw) */
  readonly load?: () => Promise<Blob>
  /** 标题下的附加说明(项目名 / 相对路径) */
  readonly subtitle?: string
  /** 该文件所属项目(项目文件才有):修订稿「保存回文档中心」按此上传,未知则不显示。 */
  readonly projectId?: string
  /** 工作区文件 id(项目文件才有):有值时可看版本历史、修订稿存为新版本。 */
  readonly fileId?: string
}

/**
 * 批注是查看器的附加层,不参与取件身份。
 * 与 `target` 分开,避免批注 pin 刷新导致 blob 重新拉取。
 */
interface FileViewerAnnotations {
  readonly documentId: string
  readonly pins?: readonly PreviewAnnotationPin[]
  readonly focusedId?: string | null
  readonly onSelect?: (id: string) => void
  readonly onMutated?: () => void
  /** 文档中心:打开批注侧栏,仍由本弹窗统一承接入口。 */
  readonly onOpen?: () => void
  /** 批注加载失败说明;非空时在预览区顶部展示,不遮挡文档本体。 */
  readonly error?: string
  readonly onRetry?: () => void
}

interface Props {
  target: FileViewerTarget | null
  onClose: () => void
  annotations?: FileViewerAnnotations
  /**
   * dialog(默认):文档中心/项目文件共用的居中弹窗；
   * workspace:系统文件关联/外部文件唤起时铺满主窗工作区，不再是浮层小弹窗。
   */
  variant?: 'dialog' | 'workspace'
}

const formatBytes = formatFileSize

export function FileViewerDialog({ target, onClose, annotations, variant = 'dialog' }: Props) {
  const isWorkspace = variant === 'workspace'
  const t = useTranslations('docs.projectFiles')
  const [url, setUrl] = React.useState<string | null>(null)
  const [blob, setBlob] = React.useState<Blob | null>(null)
  const [size, setSize] = React.useState(0)
  const [loading, setLoading] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [expanded, setExpanded] = React.useState(false)
  /** 右侧面板:AI 解读 / AI 修订稿 / 版本历史。三者互斥,避免同一份文件出现两套请求。 */
  const [panel, setPanel] = React.useState<'ai' | 'revision' | 'versions' | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)
  const [workspaceBounds, setWorkspaceBounds] = React.useState<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)

  // workspace 形态铺在主工作区卡片（[data-workspace-card]）内：
  // 保留卡片四周 8px 外边距、圆角与 bg-shell-panel 底色，而不是覆盖整个 work-area 容器。
  // 面板收合/窗口缩放时跟随实际工作区卡片矩形更新。
  React.useEffect(() => {
    if (!isWorkspace) return
    const findHost = () =>
      document.querySelector<HTMLElement>('[data-workspace-card]') ??
      document.querySelector<HTMLElement>('[data-work-area-content]') ??
      document.getElementById('work-area-portal-root')
    const measure = () => {
      const host = findHost()
      if (!host) return
      const r = host.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return
      setWorkspaceBounds((prev) =>
        prev &&
        Math.abs(prev.left - r.left) < 0.5 &&
        Math.abs(prev.top - r.top) < 0.5 &&
        Math.abs(prev.width - r.width) < 0.5 &&
        Math.abs(prev.height - r.height) < 0.5
          ? prev
          : { left: r.left, top: r.top, width: r.width, height: r.height },
      )
    }
    measure()
    const host = findHost()
    const ro = host ? new ResizeObserver(measure) : null
    if (host && ro) ro.observe(host)
    const content = document.querySelector<HTMLElement>('[data-work-area-content]')
    if (content && ro && content !== host) ro.observe(content)
    const root = document.getElementById('work-area-portal-root')
    if (root && ro) ro.observe(root)
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [isWorkspace])

  React.useEffect(() => {
    setExpanded(false)
    setPanel(null)
    if (!target) {
      setUrl(null)
      setBlob(null)
      setSize(0)
      setLoading(false)
      setFailed(false)
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setUrl(null)
    setBlob(null)
    setSize(0)
    setFailed(false)
    setLoading(true)
    const load = target.load ?? (() => fetchRaw(target.src ?? ''))
    void load()
      .then((loaded) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(loaded)
        setBlob(loaded)
        setSize(loaded.size)
        setUrl(objectUrl)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [target, reloadKey])

  const download = () => {
    if (!url || !target) return
    const a = document.createElement('a')
    a.href = url
    a.download = target.name
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  /**
   * 查看器 → 主 AI 对话(2026-11-27 立):
   * 不再让用户“关掉查看器 → 去聊天页 → 手动再上传一遍”,而是把当前已取到的字节
   * 直接排进跨组件交接队列,打开 AISidePanel 后由根输入区消费成附件 chip。
   * 预填一句 prompt,用户仍可改写;不自动发送(上传是异步的,自动发送会在附件未 ready
   * 时被 canSendReferences 拦下,反而像“点了没反应”)。
   */
  const continueInChat = () => {
    if (!target || !blob) return
    // 与 /api/office/analyze、主对话附件上下文统一 20MB 闸:超限就别先上传再等报错。
    if (blob.size > 20 * 1024 * 1024) {
      toast.error(t('aiTooLarge'))
      return
    }
    // HTML/HTM 可预览、可 AI 解读,但上传白名单出于 XSS 风险明确拒收(见
    // apps/api/src/utils/file-type-validator.ts 顶部注释)。交接时改挂 .txt 文本载体:
    // 内容仍是原 HTML 源码,主聊天正文提取照读,既不破上传安全闸,也不弹“类型不支持”。
    const ext = previewExtOf(target.name)
    const textCarrier = ext === 'html' || ext === 'htm'
    const handoffName = textCarrier ? `${target.name}.txt` : target.name
    const file = new File([blob], handoffName, {
      type: textCarrier ? 'text/plain' : blob.type || 'application/octet-stream',
      lastModified: Date.now(),
    })
    useFileHandoffStore.getState().enqueue({ file, prompt: t('aiContinuePrompt') })
    useAiPanelStore.getState().openPanel()
    onClose()
  }

  const aiAvailable = !!target && canAnalyzeWithAi(target.name)

  return (
    <Dialog
      open={!!target}
      modal={!isWorkspace}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        overlayClassName={isWorkspace ? '!hidden' : undefined}
        data-testid={isWorkspace ? 'desktop-file-workspace' : undefined}
        style={
          isWorkspace
            ? {
                position: 'fixed',
                ...(workspaceBounds
                  ? {
                      left: workspaceBounds.left,
                      top: workspaceBounds.top,
                      width: workspaceBounds.width,
                      height: workspaceBounds.height,
                      maxWidth: workspaceBounds.width,
                      maxHeight: workspaceBounds.height,
                      right: 'auto',
                      bottom: 'auto',
                    }
                  : {
                      left: 'var(--sidebar-width, 160px)',
                      right: 0,
                      top: 50,
                      bottom: 0,
                      width: 'auto',
                      height: 'auto',
                      maxWidth: 'none',
                      maxHeight: 'none',
                    }),
                transform: 'none',
                translate: 'none',
                zIndex: 70,
                display: 'grid',
                gridTemplateRows: 'auto minmax(0, 1fr)',
                gap: 0,
                border: 'none',
                padding: 0,
                boxShadow: 'none',
                overflow: 'hidden',
              }
            : undefined
        }
        className={cn(
          isWorkspace
            ? '!z-[70] !gap-0 !rounded-xl !border-0 !bg-shell-panel !p-0 !shadow-none min-[640px]:!gap-0 min-[640px]:!rounded-xl'
            : panel === 'revision'
              ? 'h-[92vh] max-w-[min(96vw,112rem)] grid-rows-[auto_minmax(0,1fr)]'
              : expanded
                ? 'h-[92vh] max-w-[96vw]'
                : panel === 'ai'
                  ? 'h-[88vh] max-w-[min(96vw,78rem)]'
                  : 'max-w-3xl',
        )}
      >
        <DialogHeader className={isWorkspace ? 'border-b border-border px-4 py-2 pr-12' : 'pr-8'}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <DialogTitle className="break-words">{target?.name ?? ''}</DialogTitle>
              {target ? (
                <div className="font-[weight:inherit] flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
                  <span className="rounded bg-muted px-1.5 py-0.5 font-medium">
                    {previewExtOf(target.name).toUpperCase() || 'FILE'}
                  </span>
                  {size > 0 ? <span className="tabular-nums">{formatBytes(size)}</span> : null}
                  {target.subtitle ? (
                    <Tooltip content={target.subtitle}>
                      <span className="max-w-[40ch] truncate">{target.subtitle}</span>
                    </Tooltip>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {aiAvailable ? (
                <Tooltip content={t('aiAnalyze')}>
                  <span className="inline-flex">
                    <Button
                      variant={panel === 'ai' ? 'secondary' : 'ghost'}
                      size="sm"
                      disabled={!blob}
                      onClick={() => setPanel((value) => (value === 'ai' ? null : 'ai'))}
                      aria-label={t('aiAnalyze')}
                      className="gap-1.5"
                    >
                      <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <span className="font-[weight:inherit] hidden text-label sm:inline">
                        {t('aiAnalyze')}
                      </span>
                    </Button>
                  </span>
                </Tooltip>
              ) : null}
              {aiAvailable ? (
                <Tooltip content={t('aiRevise')}>
                  <span className="inline-flex">
                    <Button
                      variant={panel === 'revision' ? 'secondary' : 'ghost'}
                      size="sm"
                      disabled={!blob}
                      onClick={() =>
                        setPanel((value) => (value === 'revision' ? null : 'revision'))
                      }
                      aria-label={t('aiRevise')}
                      className="gap-1.5"
                    >
                      <MagicIcon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <span className="font-[weight:inherit] hidden text-label sm:inline">
                        {t('aiRevise')}
                      </span>
                    </Button>
                  </span>
                </Tooltip>
              ) : null}
              {target?.fileId ? (
                <Tooltip content={t('versionHistory')}>
                  <Button
                    variant={panel === 'versions' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setPanel((value) => (value === 'versions' ? null : 'versions'))}
                    aria-label={t('versionHistory')}
                    className="gap-1.5"
                  >
                    <History className="h-4 w-4" />
                    <span className="font-[weight:inherit] hidden text-label sm:inline">
                      {t('versionHistory')}
                    </span>
                  </Button>
                </Tooltip>
              ) : null}
              {aiAvailable ? (
                <Tooltip content={t('aiContinueChat')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!blob}
                      onClick={continueInChat}
                      aria-label={t('aiContinueChat')}
                      className="gap-1.5"
                    >
                      <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      <span className="font-[weight:inherit] hidden text-label sm:inline">
                        {t('aiContinueChat')}
                      </span>
                    </Button>
                  </span>
                </Tooltip>
              ) : null}
              {annotations?.onOpen ? (
                <Tooltip content={'文档批注'}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={annotations.onOpen}
                    aria-label="文档批注"
                    className="gap-1.5"
                  >
                    <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span className="font-[weight:inherit] hidden text-label sm:inline">批注</span>
                  </Button>
                </Tooltip>
              ) : null}
              <Tooltip content={t('download')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!url}
                    onClick={download}
                    aria-label={t('download')}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </span>
              </Tooltip>
              <Tooltip content={expanded ? t('exitFullscreen') : t('fullscreen')}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpanded((v) => !v)}
                  aria-label={expanded ? t('exitFullscreen') : t('fullscreen')}
                >
                  {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </Button>
              </Tooltip>
            </div>
          </div>
        </DialogHeader>
        {panel === 'versions' && target?.fileId ? (
          <div className="min-h-0 overflow-y-auto">
            <FileVersionHistory fileId={target.fileId} name={target.name} />
          </div>
        ) : panel === 'revision' && blob && target ? (
          <AiRevisionPanel
            file={blob}
            name={target.name}
            projectId={target.projectId}
            fileId={target.fileId}
            onClose={() => setPanel(null)}
            className="min-h-0"
          />
        ) : (
          <div
            className={cn(
              'min-h-0 overflow-y-auto',
              isWorkspace && 'px-4 pt-3 pb-6',
              panel === 'ai' && 'grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]',
            )}
          >
            <div className={cn('min-w-0', isWorkspace ? 'min-h-0' : 'min-h-[300px]')}>
              {annotations?.error ? (
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive/5 px-3 py-2 text-label text-destructive">
                  <span className="min-w-0 break-words">批注加载失败：{annotations.error}</span>
                  {annotations.onRetry ? (
                    <Button variant="outline" size="sm" onClick={annotations.onRetry}>
                      重试
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {loading ? (
                <div className="empty-state-center">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {t('loading')}
                </div>
              ) : failed ? (
                <div className="flex flex-col items-center justify-center gap-3 py-8">
                  <p className="text-center text-body text-muted-foreground">
                    {t('previewFailed')}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setReloadKey((v) => v + 1)}>
                    {t('retry')}
                  </Button>
                </div>
              ) : url && target ? (
                <UniversalFilePreview
                  src={url}
                  name={target.name}
                  className={
                    isWorkspace
                      ? 'mx-auto w-full max-w-4xl [&_[data-testid=docx-body]]:!max-h-none [&_[data-testid=docx-body]]:!min-h-[560px] [&_[data-testid=docx-body]]:!overflow-visible [&_[data-testid=docx-body]]:!p-8 [&_[data-testid=docx-body]]:!text-base [&_[data-testid=docx-body]]:!leading-7 [&_[data-testid=docx-body]]:shadow-sm'
                      : expanded
                        ? 'max-h-[72vh]'
                        : 'max-h-[60vh]'
                  }
                  annotationPins={annotations?.pins}
                  focusedAnnotationId={annotations?.focusedId}
                  onAnnotationSelect={annotations?.onSelect}
                  documentId={annotations?.documentId}
                  documentName={target.name}
                  onAnnotationsMutated={annotations?.onMutated}
                />
              ) : null}
            </div>
            {panel === 'ai' && blob && target ? (
              <AiDocumentPanel
                file={blob}
                name={target.name}
                onClose={() => setPanel(null)}
                className="min-h-[360px]"
              />
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠