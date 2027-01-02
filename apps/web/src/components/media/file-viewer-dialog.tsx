// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown, ChevronUp, Eye, Maximize2, Minimize2 } from '@/components/icons/lucide-safe'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import {
  Code,
  Download,
  FileText,
  History,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Printer,
  Sparkles,
  X,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  ShareGlyph,
} from '@ihui/ui-react'
import { toast } from '@/components/common'
import { Input } from '@/components/form'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import {
  isMeetingMinutesSource,
  isPrintableExt,
  isSpreadsheetEditExt,
  OFFICE_CONVERT_EXTS,
  OFFICE_RENDER_EXTS,
  previewExtOf,
} from '@/lib/file-preview-kind'
import { fetchApi, fetchRaw } from '@/lib/api'
import {
  buildSpreadsheetPrintInput,
  readSpreadsheetModel,
  spreadsheetExtOf,
} from '@/lib/spreadsheet-workbook'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useFileHandoffStore } from '@/stores/file-handoff'
import { AiDocumentPanel, canAnalyzeWithAi } from './ai-document-panel'
import { AiRevisionPanel } from './ai-revision-panel'
import { FileVersionHistory } from './file-version-history'
import { FileSharePanel } from './file-share-panel'
import { UniversalFilePreview } from './universal-file-preview'
import {
  DocxZoomBar,
  DOCX_ZOOM_STEP,
  clampDocxZoom,
  computeDocxPresetZoom,
  type DocxZoomPreset,
} from './docx-zoom-bar'
import { OfficePrintDialog, type OfficePrintSource } from './office-print-dialog'
import type { PreviewAnnotationPin } from '@/lib/document-annotations'
import { formatFileSize } from '@ihui/shared/utils/format'
import {
  officePreviewScrollStorageKey,
  officePreviewZoomStorageKey,
} from '@ihui/shared/utils/office-preview-zoom'
import { Tooltip, confirmDialog } from '@/components/feedback'
const MagicIcon = semanticIconComponent('aiMagic')
const DocEditPanel = dynamic(() => import('./doc-edit-panel').then((m) => m.DocEditPanel), {
  ssr: false,
})
const XlsxEditPanel = dynamic(() => import('./xlsx-edit-panel').then((m) => m.XlsxEditPanel), {
  ssr: false,
})
const PptxEditPanel = dynamic(() => import('./pptx-edit-panel').then((m) => m.PptxEditPanel), {
  ssr: false,
})
const BitableEditPanel = dynamic(
  () => import('./bitable-edit-panel').then((m) => m.BitableEditPanel),
  { ssr: false },
)
const MindNoteEditPanel = dynamic(
  () => import('./mindnote-edit-panel').then((m) => m.MindNoteEditPanel),
  { ssr: false },
)
const BoardEditPanel = dynamic(() => import('./board-edit-panel').then((m) => m.BoardEditPanel), {
  ssr: false,
})
const MeetingMinutesPanel = dynamic(
  () => import('./meeting-minutes-panel').then((m) => m.MeetingMinutesPanel),
  { ssr: false },
)

/**
 * 统一文件查看器弹窗(2026-11-26 立,文档中心 / 项目文件 / IDE 共用)。
 *
 * 立因:仓库文件、项目上传文件、工作区文件三条链路都要"带鉴权取字节 → 全格式预览",
 * 各自写一遍 blob 生命周期与工具栏必然漂移。这里收成一份:
 *  - `load` 缺省走 `fetchRaw(src)`;IDE 传 POST `/fs/raw` 的读取函数,不必伪造 URL;
 *  - 工具栏提供原文件下载与全屏切换,尺寸信息取实际 blob;
 *  - 渲染仍交 `UniversalFilePreview`,本组件不管格式。
 */

/** 收集 DOCX 正文中的文本匹配区间（只在渲染出的正文里找，不搜源码/脚本）。 */
function collectDocxMatches(root: HTMLElement, query: string): Range[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const ranges: Range[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const parent = node.parentElement
    if (parent && !parent.closest('style,script,[hidden]')) {
      const text = (node.textContent ?? '').toLowerCase()
      let at = text.indexOf(needle)
      while (at >= 0) {
        const range = document.createRange()
        range.setStart(node, at)
        range.setEnd(node, at + needle.length)
        ranges.push(range)
        at = text.indexOf(needle, at + needle.length)
      }
    }
    node = walker.nextNode()
  }
  return ranges
}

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
  /** 打开工作区文件时的版本号(可选):保存时作为基线版本上传，他人已保存新版本时拒绝静默覆盖。 */
  readonly version?: number
  /** 系统文件关联双击打开的本地文件:编辑保存后写回原文件(不显示路径)。 */
  readonly saveLocal?: (blob: Blob) => Promise<void>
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
  /**
   * 系统文件关联双击打开时，可编辑格式（Word/Excel/PPT/多维表格/思维笔记/画板）
   * 加载完成后直接进入编辑面板；不可编辑格式仍停在预览。
   */
  autoEdit?: boolean
  /** 供系统文件关联宿主在切换新文件前查询当前是否有未保存修改。 */
  registerDirtyChecker?: (checker: (() => boolean) | null) => void
}

const formatBytes = formatFileSize

/**
 * 查看器(workspace 形态,非模态 Radix Dialog)会把「焦点/交互落到查看器 DOM 之外」判成外部交互并自动关闭。
 * 从查看器里打开的浮层（打印弹窗、Word 审阅对比弹窗等）都被 Portal 挂在 document.body 上、位于查看器 DOM 之外：
 * 焦点移进浮层、或点浮层里的按钮，都会被误判成"点到外面"把查看器连同刚打开的浮层一起关掉
 * （用户看到点「打印」直接退回工作区首页）。落在查看器之外的浮层里的交互，一律拦下不关闭查看器。
 */
const FLOATING_OVERLAY_SELECTOR = [
  '[data-ihui-print-dialog]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[data-radix-popper-content-wrapper]',
].join(',')

function isInsideFloatingOverlay(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  const overlay = target.closest(FLOATING_OVERLAY_SELECTOR)
  if (!overlay) return false
  // 查看器自身也是 role=dialog（在 [data-file-viewer-dialog] 内），只认查看器之外的浮层。
  const viewer = document.querySelector('[data-file-viewer-dialog]')
  return !viewer || !viewer.contains(overlay)
}

interface ViewerHeaderActionProps {
  readonly icon: React.ReactNode
  /** 悬停提示与无障碍名(业务中文文案) */
  readonly label: string
  /** 宽档才显示的按钮文字;省略则始终只显示图标 */
  readonly text?: string
  /** 文字显隐阈值(容器查询;标题栏自身是 @container) */
  readonly textClassName?: string
  readonly active?: boolean
  readonly disabled?: boolean
  readonly onClick?: () => void
  readonly testId?: string
}

/**
 * 查看器标题栏动作:统一「幽灵底 + 悬停提示」形态。
 * 宽档带文字、窄档收成图标(文字节点 display:none,aria-label 仍可读),
 * 保证标题栏永远只有一行,不会被一串带文字的按钮挤成三层(2026-12-31 李总指出)。
 */
function ViewerHeaderAction({
  icon,
  label,
  text,
  textClassName,
  active,
  disabled,
  onClick,
  testId,
}: ViewerHeaderActionProps) {
  return (
    <Tooltip content={label}>
      <span className="inline-flex shrink-0">
        <Button
          variant={active ? 'secondary' : 'ghost'}
          size={text ? 'xs' : 'icon-xs'}
          disabled={disabled}
          onClick={onClick}
          aria-label={label}
          data-testid={testId}
        >
          {icon}
          {text ? (
            <span className={cn('font-[weight:inherit] hidden', textClassName)}>{text}</span>
          ) : null}
        </Button>
      </span>
    </Tooltip>
  )
}

export function FileViewerDialog({
  target,
  onClose,
  annotations,
  variant = 'dialog',
  autoEdit = false,
  registerDirtyChecker,
}: Props) {
  const isWorkspace = variant === 'workspace'
  const t = useTranslations('docs.projectFiles')
  const collabT = useTranslations('officeCollab')
  const printT = useTranslations('officePrint')
  const commonT = useTranslations('common')
  const a11yT = useTranslations('a11y')
  /** 复用既有「预览 / 源码」词条(与 PreviewViewSwitch 同一份五语言文案)。 */
  const chatT = useTranslations('chat')
  const [url, setUrl] = React.useState<string | null>(null)
  const [blob, setBlob] = React.useState<Blob | null>(null)
  const [size, setSize] = React.useState(0)
  const [loading, setLoading] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [expanded, setExpanded] = React.useState(false)
  /** 右侧面板:文档编辑 / AI 解读 / AI 修订稿 / 版本历史。同一时刻只开一个。 */
  const [panel, setPanel] = React.useState<
    'edit' | 'ai' | 'revision' | 'versions' | 'minutes' | 'share' | null
  >(null)
  // 未显式传 version 的入口：进入编辑面板时先读取版本链最新版本号，作为本次保存的基线版本。
  const [openedVersion, setOpenedVersion] = React.useState<number | undefined>(undefined)
  React.useEffect(() => {
    setOpenedVersion(target?.version)
  }, [target?.fileId, target?.version])
  React.useEffect(() => {
    if (panel !== 'edit') return
    const fileId = target?.fileId
    if (!fileId || typeof target.version === 'number') return
    let cancelled = false
    void fetchApi<{ list?: Array<{ version?: number }> }>(
      `/api/workspace/files/${encodeURIComponent(fileId)}/versions`,
    )
      .then((result) => {
        if (cancelled || !result.success) return
        const latest = (result.data?.list ?? []).reduce((max, item) => {
          const value = Number(item.version)
          return Number.isFinite(value) && value > max ? value : max
        }, 0)
        if (latest > 0) setOpenedVersion(latest)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [panel, target?.fileId, target?.version])
  const [reloadKey, setReloadKey] = React.useState(0)
  const [workspaceHost, setWorkspaceHost] = React.useState<HTMLElement | null>(null)
  const [printOpen, setPrintOpen] = React.useState(false)
  const [printPreparing, setPrintPreparing] = React.useState(false)
  const [printSource, setPrintSource] = React.useState<OfficePrintSource | null>(null)
  /**
   * Office 预览的「渲染视图 ↔ 源码视图」开关上移到标题栏(2026-12-31)：
   * OfficePreview 自带的工具条不再单独占一行(李总：绝不允许)，同款能力以标题栏图标按钮承载。
   */
  const [officeSourceView, setOfficeSourceView] = React.useState(false)
  const [officeChromeHost, setOfficeChromeHost] = React.useState<HTMLElement | null>(null)
  /** DOCX 纸张整体缩放倍数(1 = 适应宽度)，工作区与弹窗共用，支持拖动、加减按钮与 Ctrl/⌘+滚轮。 */
  const [docxZoom, setDocxZoomState] = React.useState(1)
  const docxZoomRef = React.useRef(1)
  const docxStorageKey = target
    ? officePreviewZoomStorageKey('docx', target.fileId || target.name)
    : ''
  const docxScrollKey = target ? officePreviewScrollStorageKey(target.fileId || target.name) : ''
  const docxScrollRestoredKeyRef = React.useRef('')
  const setDocxZoom = React.useCallback(
    (value: number | ((current: number) => number)) => {
      setDocxZoomState((current) => {
        const next = clampDocxZoom(typeof value === 'function' ? value(current) : value)
        docxZoomRef.current = next
        try {
          if (docxStorageKey) window.localStorage.setItem(docxStorageKey, String(next))
        } catch {
          /* 隐私模式禁用本地存储时不影响缩放 */
        }
        return next
      })
    },
    [docxStorageKey],
  )
  React.useEffect(() => {
    let next = 1
    try {
      const raw = docxStorageKey ? window.localStorage.getItem(docxStorageKey) : null
      const saved = raw === null ? Number.NaN : Number(raw)
      if (Number.isFinite(saved)) next = clampDocxZoom(saved)
    } catch {
      next = 1
    }
    docxZoomRef.current = next
    setDocxZoomState(next)
  }, [docxStorageKey])
  React.useEffect(() => {
    docxZoomRef.current = docxZoom
  }, [docxZoom])
  const [docxPageCount, setDocxPageCount] = React.useState(0)
  const [docxCurrentPage, setDocxCurrentPage] = React.useState(1)
  /** PPTX / XLSX 预览整体缩放：与 DOCX 共用规范缩放档位与记忆能力。 */
  const isOfficeZoomable = (() => {
    if (!target || officeSourceView) return false
    const ext = previewExtOf(target.name)
    return ext === 'pptx' || isSpreadsheetEditExt(ext)
  })()
  const officeZoomKey = target
    ? officePreviewZoomStorageKey('office', target.fileId || target.name)
    : ''
  const [officeZoom, setOfficeZoomState] = React.useState(1)
  const officeZoomRef = React.useRef(1)
  const setOfficeZoom = React.useCallback(
    (value: number | ((current: number) => number)) => {
      setOfficeZoomState((current) => {
        const next = clampDocxZoom(typeof value === 'function' ? value(current) : value)
        officeZoomRef.current = next
        try {
          if (officeZoomKey) window.localStorage.setItem(officeZoomKey, String(next))
        } catch {
          /* 隐私模式忽略 */
        }
        return next
      })
    },
    [officeZoomKey],
  )
  React.useEffect(() => {
    let next = 1
    try {
      const raw = officeZoomKey ? window.localStorage.getItem(officeZoomKey) : null
      const saved = raw === null ? Number.NaN : Number(raw)
      if (Number.isFinite(saved)) next = clampDocxZoom(saved)
    } catch {
      next = 1
    }
    officeZoomRef.current = next
    setOfficeZoomState(next)
  }, [officeZoomKey])
  React.useEffect(() => {
    officeZoomRef.current = officeZoom
  }, [officeZoom])
  React.useEffect(() => {
    const node = contentRef.current
    if (!node || !isOfficeZoomable || panel || loading || failed || printOpen) return
    const onWheel = (event: WheelEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      event.preventDefault()
      const current = officeZoomRef.current
      setOfficeZoom(clampDocxZoom(current + (event.deltaY < 0 ? DOCX_ZOOM_STEP : -DOCX_ZOOM_STEP)))
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [isOfficeZoomable, panel, loading, failed, url, printOpen, setOfficeZoom])
  const [findOpen, setFindOpen] = React.useState(false)
  const [findQuery, setFindQuery] = React.useState('')
  const [findCount, setFindCount] = React.useState(0)
  const [findIndex, setFindIndex] = React.useState(0)
  const findRangesRef = React.useRef<Range[]>([])
  const findInputRef = React.useRef<HTMLInputElement | null>(null)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const dialogContentRef = React.useRef<HTMLDivElement | null>(null)
  const [compactHeader, setCompactHeader] = React.useState(false)
  React.useEffect(() => {
    const node = dialogContentRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const update = (width: number): void => setCompactHeader(width > 0 && width < 680)
    update(node.getBoundingClientRect().width)
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) update(entry.contentRect.width)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  /** 工作区与弹窗 DOCX 快捷缩放：整页=完整显示整张纸，适宽=适应预览列宽度，实际大小=按 A4 原始尺寸显示。 */
  const applyDocxZoomPreset = React.useCallback(
    (preset: DocxZoomPreset) => {
      if (preset === 'width') {
        setDocxZoom(1)
        return
      }
      const node = contentRef.current
      const page = node?.querySelector<HTMLElement>('section.docx')
      const host = page?.parentElement
      if (!node || !page || !host) return
      const naturalWidth = page.scrollWidth
      const naturalHeight = page.scrollHeight
      const renderedWidth = Number.parseFloat(host.style.width)
      if (!(naturalWidth > 0 && naturalHeight > 0 && renderedWidth > 0)) return
      setDocxZoom((current) =>
        computeDocxPresetZoom(preset, {
          naturalWidth,
          naturalHeight,
          renderedWidth,
          currentZoom: current,
          availableWidth: Math.max(1, node.clientWidth - 24),
          // 预留顶部 12px、底部 64px 缩放条避让与 16px 呼吸空间，整页完整落在可视区内。
          availableHeight: Math.max(1, node.clientHeight - 12 - 64 - 16),
        }),
      )
    },
    [setDocxZoom],
  )
  // 工作区全屏阅读时按 Esc 先退出全屏，不直接关闭整个文件查看器；打印弹窗打开时让打印弹窗优先处理 Esc。
  React.useEffect(() => {
    if (!expanded) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || printOpen) return
      event.preventDefault()
      event.stopPropagation()
      setExpanded(false)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [expanded, printOpen])
  const handleOfficeViewChange = React.useCallback((mode: 'preview' | 'source') => {
    setOfficeSourceView(mode === 'source')
  }, [])
  /** 最近一次预览字节(含编辑稿保存后同步替换的那份):刚 setBlob 后立刻读取也能拿到新字节。 */
  const latestBlobRef = React.useRef<Blob | null>(null)
  /** 编辑面板注册的「是否有未保存修改 / 保存」句柄:点打印前先自动保存改稿再切回预览。 */
  const editSaveHandleRef = React.useRef<{
    isDirty: () => boolean
    save: () => Promise<boolean>
  } | null>(null)
  /** 自动进入编辑面板只对当前 target 生效一次，用户退出编辑后不再强行拉回。 */
  const autoEditAppliedRef = React.useRef<FileViewerTarget | null>(null)
  const registerEditSaveHandle = React.useCallback(
    (handle: { isDirty: () => boolean; save: () => Promise<boolean> } | null) => {
      editSaveHandleRef.current = handle
    },
    [],
  )
  /** 编辑面板有未保存修改时：退出编辑或关闭查看器前统一弹确认框，避免误关丢改稿。 */
  const confirmDiscardEditIfDirty = React.useCallback(
    (onDiscard: () => void) => {
      if (panel !== 'edit' || !(editSaveHandleRef.current?.isDirty() ?? false)) {
        onDiscard()
        return
      }
      void confirmDialog({
        title: commonT('unsavedTitle'),
        description: commonT('unsavedDescription'),
        confirmText: commonT('unsavedDiscard'),
        cancelText: commonT('unsavedKeepEditing'),
        variant: 'danger',
      }).then((confirmed) => {
        if (confirmed) onDiscard()
      })
    },
    [panel, commonT],
  )
  const exitEditPanel = React.useCallback(() => {
    confirmDiscardEditIfDirty(() => setPanel(null))
  }, [confirmDiscardEditIfDirty])
  React.useEffect(() => {
    if (!registerDirtyChecker) return
    registerDirtyChecker(() => panel === 'edit' && (editSaveHandleRef.current?.isDirty() ?? false))
    return () => registerDirtyChecker(null)
  }, [registerDirtyChecker, panel])
  const toggleSidePanel = React.useCallback(
    (next: 'ai' | 'minutes' | 'revision' | 'share' | 'versions') => {
      confirmDiscardEditIfDirty(() => setPanel((value) => (value === next ? null : next)))
    },
    [confirmDiscardEditIfDirty],
  )

  // workspace 形态直接挂进主工作区卡片（[data-workspace-card]）内绝对定位：
  // 自动继承卡片圆角、bg-shell-panel 底色和四周 8px 外边距，不覆盖整个 work-area。
  React.useLayoutEffect(() => {
    if (!isWorkspace) {
      setWorkspaceHost(null)
      return
    }
    setWorkspaceHost(document.querySelector<HTMLElement>('[data-workspace-card]'))
  }, [isWorkspace, target])

  // 原生系统打印（如 Ctrl+P）时只保留当前文档预览，不把应用侧边栏与 AI 面板带上纸。
  React.useEffect(() => {
    if (!target) return
    const root = document.documentElement
    root.setAttribute('data-file-viewer-open', 'true')
    return () => root.removeAttribute('data-file-viewer-open')
  }, [target])

  React.useEffect(() => {
    setExpanded(false)
    setPanel(null)
    autoEditAppliedRef.current = null
    setPrintOpen(false)
    setPrintSource(null)
    setPrintPreparing(false)
    setOfficeSourceView(false)
    setDocxZoom(1)
    if (!target) {
      setUrl(null)
      setBlob(null)
      latestBlobRef.current = null
      setSize(0)
      setLoading(false)
      setFailed(false)
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setUrl(null)
    setBlob(null)
    latestBlobRef.current = null
    setSize(0)
    setFailed(false)
    setLoading(true)
    const load = target.load ?? (() => fetchRaw(target.src ?? ''))
    void load()
      .then((loaded) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(loaded)
        setBlob(loaded)
        latestBlobRef.current = loaded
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

  /** 用新字节替换当前预览，不必关掉重开查看器。 */
  const replacePreviewBlob = (nextBlob: Blob) => {
    const nextUrl = URL.createObjectURL(nextBlob)
    setUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return nextUrl
    })
    setBlob(nextBlob)
    latestBlobRef.current = nextBlob
    setSize(nextBlob.size)
  }

  /** 编辑稿保存后立即替换预览字节，用户不用关掉重开才能看到改后的内容。 */
  const handleEditedSaved = (nextBlob: Blob) => {
    replacePreviewBlob(nextBlob)
    setPanel(null)
    const saveLocal = target?.saveLocal
    if (saveLocal) {
      void saveLocal(nextBlob)
        .then(() => {
          toast.success(collabT('savedToLocal'))
        })
        .catch((error: unknown) => {
          if (error instanceof Error && error.name === 'LocalFileChangedError') {
            toast.error(collabT('saveToLocalConflict'))
          } else {
            toast.error(collabT('saveToLocalFailed'))
          }
        })
      return
    }
    // 工作区文件:编辑稿同时保存为服务端新版本;并发保存撞版本号时自动重取最新版本号重试,
    // 旧版本 blob 全部保留,不覆盖他人已保存的版本。
    const fileId = target?.fileId
    if (!fileId || !target) return
    const originalName = target.name
    const type = nextBlob.type || 'application/octet-stream'
    const baseVersion =
      typeof target.version === 'number' && target.version > 0
        ? target.version
        : typeof openedVersion === 'number' && openedVersion > 0
          ? openedVersion
          : undefined
    void (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const form = new FormData()
          form.append('changeLog', collabT('savedToWorkspaceLog'))
          if (baseVersion !== undefined) form.append('baseVersion', String(baseVersion))
          form.append('file', new File([nextBlob], originalName, { type }))
          const result = await fetchApi<{ version?: { version: number } }>(
            `/api/workspace/files/${encodeURIComponent(fileId)}/versions`,
            { method: 'POST', body: form },
          )
          if (result.success) {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('ihui:project-files-changed'))
            }
            toast.success(
              collabT('savedToWorkspace', { version: result.data?.version?.version ?? '?' }),
            )
            return
          }
          if (baseVersion !== undefined && result && typeof result === 'object') {
            const failed = result as {
              status?: number
              errorCode?: string
              error?: unknown
            }
            const nestedCode =
              failed.error && typeof failed.error === 'object'
                ? (failed.error as { code?: unknown }).code
                : undefined
            const conflict =
              failed.status === 409 ||
              failed.errorCode === 'CONFLICT' ||
              failed.errorCode === 'VERSION_CONFLICT' ||
              failed.error === 'CONFLICT' ||
              nestedCode === 409 ||
              nestedCode === 'CONFLICT'
            if (conflict) {
              // 携带基线版本时服务端明确报冲突：他人已保存新版本，不能静默重试顶掉对方改动。
              toast.error(collabT('saveToWorkspaceConflict'))
              return
            }
          }
        } catch {
          // 网络抖动同样进入重试
        }
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
        }
      }
      toast.error(collabT('saveToWorkspaceFailed'))
    })()
  }

  /** 历史版本恢复为新版本后，预览同步切换到恢复出的字节。 */
  const handleVersionRestored = (nextBlob: Blob) => {
    replacePreviewBlob(nextBlob)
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
  const minutesAvailable = !!target && isMeetingMinutesSource(target.name)
  /** 统一办公系统的正文编辑入口：Word(.docx) 走段落级写回，PPT(.pptx) 走幻灯片文本写回，表格(xlsx/xls/csv/tsv/ods)走表格编辑面板，多维表格(.ibase)走网格编辑面板。 */
  const editableExt = target ? previewExtOf(target.name) : ''
  const canEditDocument =
    editableExt === 'docx' ||
    editableExt === 'pptx' ||
    editableExt === 'ibase' ||
    editableExt === 'imind' ||
    editableExt === 'iboard' ||
    isSpreadsheetEditExt(editableExt)
  const isSpreadsheetEdit = isSpreadsheetEditExt(editableExt)
  // 双击关联文档打开时，可编辑格式直接进编辑；同一 target 只自动进一次，退出编辑后不再拉回。
  React.useEffect(() => {
    if (!autoEdit || !blob || !target || !canEditDocument) return
    if (autoEditAppliedRef.current === target) return
    autoEditAppliedRef.current = target
    setPanel('edit')
  }, [autoEdit, blob, target, canEditDocument])
  /** Office 真渲染档(不含转 PDF 的旧格式)：预览工具条由标题栏接管，不再自带一行。 */
  const isOfficeRenderFile = OFFICE_RENDER_EXTS.has(editableExt)
  /** 工作区与弹窗 DOCX：按文档纸张尺寸（如 A4）呈现，支持整页同比例缩放。 */
  const isDocxFile = editableExt === 'docx'
  const isDocxPaper = isDocxFile && !officeSourceView
  const docxPaperPreviewClass = cn(
    'w-full !overflow-visible [&_[data-testid=docx-body]]:!flex [&_[data-testid=docx-body]]:!max-h-[none] [&_[data-testid=docx-body]]:!flex-col [&_[data-testid=docx-body]]:!justify-center [&_[data-testid=docx-body]]:!overflow-visible [&_[data-testid=docx-body]]:!bg-muted [&_[data-testid=docx-body]]:!px-3 [&_[data-testid=docx-body]]:!pt-3 [&_[data-testid=docx-body]]:!pb-16 [&_[data-testid=docx-body]]:!text-base [&_[data-testid=docx-body]]:!leading-7 [&_[data-testid=docx-body]]:!shadow-none [&_section.docx]:!bg-white [&_section.docx]:!rounded-md [&_section.docx]:!shadow-elevation-xl [&_section.docx]:!ring-1 [&_section.docx]:!ring-line-inverse',
    isWorkspace
      ? '[&_[data-testid=docx-body]]:!min-h-[calc(100dvh_-_102px)]'
      : '[&_[data-testid=docx-body]]:!min-h-[60vh]',
  )
  const goToDocxPage = React.useCallback((pageNumber: number) => {
    const node = contentRef.current
    const pages = node?.querySelectorAll<HTMLElement>('section.docx')
    if (!node || !pages?.length) return
    const index = Math.min(pages.length, Math.max(1, pageNumber))
    const page = pages[index - 1]
    if (!page) return
    const top =
      page.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop - 16
    node.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    setDocxCurrentPage(index)
  }, [])
  // DOCX 支持 Ctrl/⌘ + 滚轮同比例缩放纸张（以鼠标指针为锚点）；普通滚轮仍走内容区纵向滚动。打印弹窗打开时不响应背景缩放。
  React.useEffect(() => {
    const node = contentRef.current
    if (!node || !isDocxPaper || panel || loading || failed || printOpen) return
    const handleWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey && !event.metaKey) return
      if (event.altKey) return
      event.preventDefault()
      const current = docxZoomRef.current
      const next = clampDocxZoom(current + (event.deltaY < 0 ? DOCX_ZOOM_STEP : -DOCX_ZOOM_STEP))
      if (next === current) return
      const rect = node.getBoundingClientRect()
      const pointerX = event.clientX - rect.left
      const pointerY = event.clientY - rect.top
      const anchorX = node.scrollLeft + pointerX
      const anchorY = node.scrollTop + pointerY
      const ratio = next / current
      setDocxZoom(next)
      requestAnimationFrame(() => {
        node.scrollLeft = Math.max(0, anchorX * ratio - pointerX)
        node.scrollTop = Math.max(0, anchorY * ratio - pointerY)
      })
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      )
        return
      if (event.key === '=' || event.key === '+') {
        event.preventDefault()
        setDocxZoom((current) => clampDocxZoom(current + DOCX_ZOOM_STEP))
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        setDocxZoom((current) => clampDocxZoom(current - DOCX_ZOOM_STEP))
      } else if (event.key === '0') {
        event.preventDefault()
        setDocxZoom(1)
      }
    }
    node.addEventListener('wheel', handleWheel, { passive: false })
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      node.removeEventListener('wheel', handleWheel)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isDocxPaper, panel, loading, failed, url, printOpen, setDocxZoom])
  // 多页 DOCX 当前页码统计与翻页目标测量。
  React.useEffect(() => {
    if (!isDocxPaper || panel || loading || failed) {
      setDocxPageCount(0)
      setDocxCurrentPage(1)
      return
    }
    const node = contentRef.current
    if (!node) return
    let raf = 0
    const measure = (): void => {
      raf = 0
      const pages = Array.from(node.querySelectorAll<HTMLElement>('section.docx'))
      setDocxPageCount(pages.length)
      if (!pages.length) {
        setDocxCurrentPage(1)
        return
      }
      if (docxScrollKey && docxScrollRestoredKeyRef.current !== docxScrollKey) {
        docxScrollRestoredKeyRef.current = docxScrollKey
        try {
          const saved = Number(window.localStorage.getItem(docxScrollKey))
          if (Number.isFinite(saved) && saved > 0) node.scrollTop = saved
        } catch {
          /* 本地存储不可用时忽略 */
        }
      }
      const nodeRect = node.getBoundingClientRect()
      const probe = nodeRect.top + Math.min(120, node.clientHeight * 0.35)
      let current = 1
      pages.forEach((page, index) => {
        if (page.getBoundingClientRect().top <= probe) current = index + 1
      })
      setDocxCurrentPage(current)
    }
    const schedule = (): void => {
      if (!raf) raf = requestAnimationFrame(measure)
    }
    const timer = window.setTimeout(measure, 350)
    measure()
    node.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.clearTimeout(timer)
      if (raf) cancelAnimationFrame(raf)
      node.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      try {
        if (docxScrollKey && node.scrollTop > 0) {
          window.localStorage.setItem(docxScrollKey, String(node.scrollTop))
        }
      } catch {
        /* 忽略存储异常 */
      }
    }
  }, [isDocxPaper, panel, loading, failed, url, docxZoom, docxScrollKey])
  // 预览内查找：在渲染正文里收集匹配区间，当前项用浏览器选区高亮并滚动到可视区。
  React.useEffect(() => {
    if (!isDocxPaper || panel) {
      setFindOpen(false)
      setFindQuery('')
      setFindCount(0)
      findRangesRef.current = []
    }
  }, [isDocxPaper, panel])
  React.useEffect(() => {
    if (!findOpen || !isDocxPaper) {
      setFindCount(0)
      findRangesRef.current = []
      return
    }
    const root =
      contentRef.current?.querySelector<HTMLElement>('.docx-wrapper') ?? contentRef.current
    if (!root) {
      setFindCount(0)
      findRangesRef.current = []
      return
    }
    const ranges = collectDocxMatches(root, findQuery)
    findRangesRef.current = ranges
    setFindCount(ranges.length)
    setFindIndex((current) => (ranges.length ? Math.min(current, ranges.length - 1) : 0))
  }, [findOpen, findQuery, isDocxPaper, panel, loading, failed, url])
  React.useEffect(() => {
    if (!findOpen || findCount === 0) return
    const range = findRangesRef.current[findIndex]
    if (!range) return
    const selection = window.getSelection()
    try {
      selection?.removeAllRanges()
      selection?.addRange(range)
    } catch {
      /* 选区不可用时只保留下方滚动定位 */
    }
    const node = contentRef.current
    if (!node) return
    let rect: DOMRect | null = null
    try {
      rect = range.getBoundingClientRect()
    } catch {
      rect = null
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) return
    const nodeRect = node.getBoundingClientRect()
    if (rect.top < nodeRect.top + 60 || rect.bottom > nodeRect.bottom - 80) {
      const delta = rect.top - nodeRect.top - node.clientHeight / 2
      node.scrollTo({ top: Math.max(0, node.scrollTop + delta), behavior: 'smooth' })
    }
  }, [findIndex, findCount, findOpen])
  React.useEffect(() => {
    if (!isDocxPaper || printOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'f') {
        if (panel || loading || failed) return
        event.preventDefault()
        setFindOpen(true)
        requestAnimationFrame(() => {
          findInputRef.current?.focus()
          findInputRef.current?.select()
        })
      } else if (event.key === 'Escape' && findOpen) {
        event.preventDefault()
        setFindOpen(false)
        setFindQuery('')
        setFindCount(0)
        findRangesRef.current = []
        try {
          window.getSelection()?.removeAllRanges()
        } catch {}
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDocxPaper, panel, loading, failed, printOpen, findOpen])
  const moveFindMatch = (delta: number): void => {
    if (findCount <= 0) return
    setFindIndex((current) => (current + delta + findCount) % findCount)
  }
  const closeFind = (): void => {
    setFindOpen(false)
    setFindQuery('')
    setFindCount(0)
    findRangesRef.current = []
    try {
      window.getSelection()?.removeAllRanges()
    } catch {}
  }
  const isPptxEdit = editableExt === 'pptx'
  const isBitableEdit = editableExt === 'ibase'
  const isMindNoteEdit = editableExt === 'imind'
  const isBoardEdit = editableExt === 'iboard'
  const editLabel = isBoardEdit
    ? t('editBoard')
    : isMindNoteEdit
      ? t('editMindNote')
      : isBitableEdit
        ? t('editBitable')
        : isSpreadsheetEdit
          ? t('editSpreadsheet')
          : isPptxEdit
            ? t('editPresentation')
            : t('editDocument')

  /**
   * docx / pptx 打印要截取页面上真实渲染的预览 DOM；编辑 / 分享 / 版本 / 修订面板会把预览区整块替换掉，
   * 这时直接开打印弹窗，点打印只会报「文档尚未准备好」。先切回预览并等真实内容就位再开弹窗。
   * 编辑面板里有未保存的改稿时先走一次自动保存（与点「保存」同一条链路）；保存没成功就留在编辑面板，
   * 不能悄悄把用户没保存的修改丢掉。
   */
  const ensurePrintPreviewReady = async (
    kind: 'docx' | 'pptx',
  ): Promise<'ready' | 'save-failed' | 'timeout'> => {
    const ready = (): boolean => {
      if (kind === 'docx') {
        const body = document.querySelector<HTMLElement>('[data-testid="docx-body"]')
        return !!body && body.childElementCount > 0
      }
      return !!document.querySelector('[data-testid="pptx-visual-slide"]')
    }
    if (ready()) return 'ready'
    if (panel === 'edit') {
      const handle = editSaveHandleRef.current
      if (handle?.isDirty()) {
        let saved = false
        try {
          saved = await handle.save()
        } catch {
          saved = false
        }
        // 保存失败/空文档时编辑面板自己已经 toast 了原因，这里只负责不往下走。
        if (!saved) return 'save-failed'
      }
    }
    setPanel(null)
    const deadline = Date.now() + 8000
    while (Date.now() < deadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 60))
      if (ready()) return 'ready'
    }
    return 'timeout'
  }

  const openPrint = async () => {
    if (!blob || !target) return
    const ext = previewExtOf(target.name)
    // xlsb 不在在线编辑面(isSpreadsheetEditExt=false)，但同样是 SheetJS 能读的工作簿，
    // 打印走同一套表格打印稿；漏掉这一支会掉进下方分支直接 return，点「打印」毫无反应。
    const spreadsheetPrintExt =
      ext === 'xlsb' ? 'xlsb' : isSpreadsheetEditExt(ext) ? spreadsheetExtOf(target.name) : null
    if (spreadsheetPrintExt) {
      setPrintPreparing(true)
      try {
        // 表格编辑面板里有未保存的改稿:先自动保存再取新字节出表格打印稿,不能打印旧文件。
        let printBlob: Blob = blob
        if (panel === 'edit') {
          const handle = editSaveHandleRef.current
          if (handle?.isDirty()) {
            let saved = false
            try {
              saved = await handle.save()
            } catch {
              saved = false
            }
            // 保存失败时表格编辑面板自己已经提示原因，留在编辑面板不打印。
            if (!saved) return
            printBlob = latestBlobRef.current ?? blob
          }
        }
        const bytes = new Uint8Array(await printBlob.arrayBuffer())
        const { sheets } = await readSpreadsheetModel(bytes, spreadsheetPrintExt)
        const input = buildSpreadsheetPrintInput(target.name, sheets, sheets[0]?.name)
        setPrintSource({ kind: 'spreadsheet', fileName: target.name, input })
        setPrintOpen(true)
      } catch {
        toast.error(t('printSpreadsheetFailed'))
      } finally {
        setPrintPreparing(false)
      }
      return
    }
    if (ext === 'pdf') {
      setPrintSource({ kind: 'pdf', fileName: target.name, blob })
    } else if (ext === 'docx' || ext === 'pptx') {
      setPrintPreparing(true)
      let previewState: 'ready' | 'save-failed' | 'timeout' = 'ready'
      try {
        previewState = await ensurePrintPreviewReady(ext)
      } finally {
        setPrintPreparing(false)
      }
      if (previewState === 'save-failed') return
      if (previewState === 'timeout') {
        toast.error(ext === 'docx' ? printT('docNotReady') : printT('slidesNotReady'))
        return
      }
      setPrintSource({ kind: ext, fileName: target.name, blob })
    } else if (OFFICE_CONVERT_EXTS.has(ext)) {
      setPrintSource({ kind: 'converted', fileName: target.name, blob })
    } else {
      return
    }
    setPrintOpen(true)
  }

  return (
    <>
      <Dialog
        open={!!target}
        modal={!isWorkspace}
        onOpenChange={(open) => {
          if (!open) confirmDiscardEditIfDirty(onClose)
        }}
      >
        <DialogContent
          overlayClassName={isWorkspace ? '!hidden' : undefined}
          portalContainer={isWorkspace && !expanded ? workspaceHost : undefined}
          onFocusOutside={(event) => {
            if (isInsideFloatingOverlay(event.target)) event.preventDefault()
          }}
          onInteractOutside={(event) => {
            if (isInsideFloatingOverlay(event.target)) event.preventDefault()
          }}
          data-file-viewer-dialog=""
          data-testid={isWorkspace ? 'desktop-file-workspace' : undefined}
          ref={dialogContentRef}
          data-workspace-portaled={isWorkspace && !expanded && workspaceHost ? '1' : undefined}
          data-workspace-fullscreen={isWorkspace && expanded ? '1' : undefined}
          // 层级：工作区文件预览必须压过工作区页面里的 fixed 浮层（如首页分页圆点 PageIndicator 用
          // z-sticky=990）。旧值 70 比 z-sticky 低 → 那些浮层会压在预览上面（实测「层级不对」）。
          // 取 z-overlay=1000：> z-sticky(990) 且 < z-modal(2000)；仍被 [data-workspace-card] 的
          // overflow-hidden 裁在工作区内，不会盖到 AI 面板/标签栏。
          style={
            isWorkspace
              ? expanded
                ? {
                    // 工作区非全屏时挂在 [data-workspace-card](封闭画框)内；全屏改为挂到 body 并铺满整个窗口。
                    position: 'fixed',
                    inset: 0,
                    width: 'auto',
                    height: 'auto',
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: 'none',
                    translate: 'none',
                    zIndex: 1200,
                    display: 'grid',
                    gridTemplateRows: 'auto minmax(0, 1fr)',
                    gap: 0,
                    border: 'none',
                    padding: 0,
                    boxShadow: 'none',
                    overflow: 'hidden',
                  }
                : workspaceHost
                  ? {
                      position: 'absolute',
                      inset: 0,
                      width: 'auto',
                      height: 'auto',
                      maxWidth: 'none',
                      maxHeight: 'none',
                      transform: 'none',
                      translate: 'none',
                      zIndex: 1000,
                      display: 'grid',
                      gridTemplateRows: 'auto minmax(0, 1fr)',
                      gap: 0,
                      border: 'none',
                      padding: 0,
                      boxShadow: 'none',
                      overflow: 'hidden',
                    }
                  : {
                      position: 'fixed',
                      left: 'var(--sidebar-width)',
                      // 与侧栏折叠/展开 200ms 动画同步（Sidebar 同步写入 --sidebar-transition-duration；
                      // 拖拽中/减少动效为 0s，避免浮层滞后于拖拽）。
                      transition:
                        'left var(--sidebar-transition-duration, 0s) cubic-bezier(0.4,0,0.2,1)',
                      right: 0,
                      top: 50,
                      bottom: 0,
                      width: 'auto',
                      height: 'auto',
                      maxWidth: 'none',
                      maxHeight: 'none',
                      transform: 'none',
                      translate: 'none',
                      zIndex: 1000,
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
            'grid-cols-[minmax(0,1fr)]',
            isWorkspace
              ? (expanded
                  ? '!fixed !inset-0 !z-[1200]'
                  : workspaceHost
                    ? '!absolute !inset-0 !z-[1000]'
                    : '!fixed !z-[1000]') +
                  ' !gap-0 !rounded-none !border-0 !bg-shell-panel !p-0 !shadow-none min-[640px]:!gap-0 min-[640px]:!rounded-none'
              : panel === 'revision'
                ? 'h-[92vh] max-w-[min(96vw,112rem)] grid-rows-[auto_minmax(0,1fr)]'
                : panel === 'edit'
                  ? 'h-[90vh] max-w-[min(96vw,88rem)] grid-rows-[auto_minmax(0,1fr)]'
                  : expanded
                    ? 'h-[92vh] max-w-[96vw]'
                    : panel === 'ai' || panel === 'minutes'
                      ? 'h-[88vh] max-w-[min(96vw,78rem)]'
                      : isDocxFile
                        ? 'h-[90vh] max-w-[min(96vw,64rem)]'
                        : 'max-w-3xl',
          )}
        >
          <DialogHeader
            data-file-viewer-header=""
            className={cn(
              'flex h-11 flex-row items-center gap-3 space-y-0 text-left @container',
              isWorkspace ? 'border-b border-line-divider pl-4 pr-12' : 'pr-10',
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <FileText
                aria-hidden
                strokeWidth={1.75}
                className="h-[18px] w-[18px] shrink-0 text-muted-foreground"
              />
              <DialogTitle className="truncate text-body font-semibold leading-5">
                {target?.name ?? ''}
              </DialogTitle>
              {target ? (
                <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-label text-muted-foreground">
                  <span className="shrink-0">
                    {previewExtOf(target.name).toUpperCase() || 'FILE'}
                  </span>
                  {size > 0 ? (
                    <>
                      <span aria-hidden className="shrink-0">
                        ·
                      </span>
                      <span className="shrink-0 tabular-nums">{formatBytes(size)}</span>
                    </>
                  ) : null}
                  {target.subtitle ? (
                    <>
                      <span aria-hidden className="shrink-0">
                        ·
                      </span>
                      <Tooltip content={target.subtitle}>
                        <span className="min-w-0 truncate">{target.subtitle}</span>
                      </Tooltip>
                    </>
                  ) : null}
                </span>
              ) : null}
              {target && isPrintableExt(editableExt) && !canEditDocument ? (
                <Tooltip content={t('readOnlyPreviewHint')}>
                  <span
                    className="shrink-0 rounded-md border border-line-container px-1.5 py-0.5 text-caption text-muted-foreground"
                    data-testid="file-viewer-readonly-badge"
                  >
                    {t('readOnlyPreview')}
                  </span>
                </Tooltip>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              {canEditDocument ? (
                <ViewerHeaderAction
                  icon={<Pencil className="h-4 w-4" />}
                  label={editLabel}
                  text={t('edit')}
                  textClassName="@[560px]:inline"
                  active={panel === 'edit'}
                  disabled={!blob}
                  onClick={() => {
                    if (panel === 'edit') exitEditPanel()
                    else setPanel('edit')
                  }}
                />
              ) : null}
              {isPrintableExt(editableExt) ? (
                <ViewerHeaderAction
                  icon={
                    printPreparing ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : (
                      <Printer className="h-4 w-4" />
                    )
                  }
                  label={t('print')}
                  text={t('print')}
                  textClassName="@[560px]:inline"
                  disabled={!blob || printPreparing}
                  onClick={() => void openPrint()}
                  testId="file-viewer-print"
                />
              ) : null}
              {compactHeader ? (
                <DropdownMenu>
                  <Tooltip content={commonT('more')}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={commonT('more')}
                        data-testid="file-viewer-more"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                  </Tooltip>
                  <DropdownMenuContent align="end" className="min-w-44">
                    {aiAvailable ? (
                      <DropdownMenuItem
                        disabled={!blob}
                        onSelect={() => toggleSidePanel('ai')}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        {t('aiAnalyze')}
                      </DropdownMenuItem>
                    ) : null}
                    {minutesAvailable ? (
                      <DropdownMenuItem
                        disabled={!blob}
                        onSelect={() => toggleSidePanel('minutes')}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <FileText className="h-4 w-4" />
                        {t('minutesEntry')}
                      </DropdownMenuItem>
                    ) : null}
                    {aiAvailable ? (
                      <DropdownMenuItem
                        disabled={!blob}
                        onSelect={() => toggleSidePanel('revision')}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <MagicIcon className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        {t('aiRevise')}
                      </DropdownMenuItem>
                    ) : null}
                    {aiAvailable ? (
                      <DropdownMenuItem
                        disabled={!blob}
                        onSelect={continueInChat}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        {t('aiContinueChat')}
                      </DropdownMenuItem>
                    ) : null}
                    {isOfficeRenderFile ? (
                      <DropdownMenuItem
                        disabled={!blob}
                        onSelect={() => setOfficeSourceView((v) => !v)}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        {officeSourceView ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <Code className="h-4 w-4" />
                        )}
                        {officeSourceView
                          ? chatT('previewViewPreview')
                          : chatT('previewViewSource')}
                      </DropdownMenuItem>
                    ) : null}
                    {target?.fileId ? (
                      <DropdownMenuItem
                        onSelect={() => toggleSidePanel('share')}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <ShareGlyph className="h-4 w-4" aria-hidden />
                        {t('shareFile')}
                      </DropdownMenuItem>
                    ) : null}
                    {target?.fileId ? (
                      <DropdownMenuItem
                        onSelect={() => toggleSidePanel('versions')}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <History className="h-4 w-4" />
                        {t('versionHistory')}
                      </DropdownMenuItem>
                    ) : null}
                    {annotations?.onOpen ? (
                      <DropdownMenuItem
                        onSelect={annotations.onOpen}
                        className="flex cursor-pointer items-center gap-2 text-label"
                      >
                        <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                        {t('annotations')}
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      disabled={!url}
                      onSelect={download}
                      className="flex cursor-pointer items-center gap-2 text-label"
                    >
                      <Download className="h-4 w-4" />
                      {t('download')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
              {!compactHeader &&
              (canEditDocument || isPrintableExt(editableExt)) &&
              (aiAvailable || minutesAvailable) ? (
                <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-line-divider" />
              ) : null}
              {!compactHeader && aiAvailable ? (
                <ViewerHeaderAction
                  icon={<Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />}
                  label={t('aiAnalyze')}
                  text={t('aiAnalyze')}
                  textClassName="@[860px]:inline"
                  active={panel === 'ai'}
                  disabled={!blob}
                  onClick={() => toggleSidePanel('ai')}
                />
              ) : null}
              {!compactHeader && minutesAvailable ? (
                <ViewerHeaderAction
                  icon={<FileText className="h-4 w-4" />}
                  label={t('minutesEntry')}
                  text={t('minutesEntry')}
                  textClassName="@[860px]:inline"
                  active={panel === 'minutes'}
                  disabled={!blob}
                  onClick={() => toggleSidePanel('minutes')}
                  testId="file-viewer-minutes"
                />
              ) : null}
              {!compactHeader && aiAvailable ? (
                <ViewerHeaderAction
                  icon={<MagicIcon className="h-4 w-4 text-violet-600 dark:text-violet-400" />}
                  label={t('aiRevise')}
                  text={t('aiRevise')}
                  textClassName="@[860px]:inline"
                  active={panel === 'revision'}
                  disabled={!blob}
                  onClick={() => toggleSidePanel('revision')}
                />
              ) : null}
              {!compactHeader && aiAvailable ? (
                <ViewerHeaderAction
                  icon={<MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />}
                  label={t('aiContinueChat')}
                  text={t('aiContinueChat')}
                  textClassName="@[860px]:inline"
                  disabled={!blob}
                  onClick={continueInChat}
                />
              ) : null}
              {!compactHeader ? (
                <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-line-divider" />
              ) : null}
              {!compactHeader && isOfficeRenderFile ? (
                <span ref={setOfficeChromeHost} className="inline-flex shrink-0 items-center" />
              ) : null}
              {!compactHeader && isOfficeRenderFile ? (
                <ViewerHeaderAction
                  icon={
                    officeSourceView ? <Eye className="h-4 w-4" /> : <Code className="h-4 w-4" />
                  }
                  label={
                    officeSourceView ? chatT('previewViewPreview') : chatT('previewViewSource')
                  }
                  text={officeSourceView ? chatT('previewViewPreview') : chatT('previewViewSource')}
                  textClassName="@[560px]:inline"
                  active={officeSourceView}
                  disabled={!blob}
                  onClick={() => setOfficeSourceView((v) => !v)}
                  testId="file-viewer-source-toggle"
                />
              ) : null}
              {!compactHeader && target?.fileId ? (
                <ViewerHeaderAction
                  icon={<ShareGlyph className="h-4 w-4" aria-hidden />}
                  label={t('shareFile')}
                  active={panel === 'share'}
                  onClick={() => toggleSidePanel('share')}
                  testId="file-viewer-share"
                />
              ) : null}
              {!compactHeader && target?.fileId ? (
                <ViewerHeaderAction
                  icon={<History className="h-4 w-4" />}
                  label={t('versionHistory')}
                  active={panel === 'versions'}
                  onClick={() => toggleSidePanel('versions')}
                />
              ) : null}
              {!compactHeader && annotations?.onOpen ? (
                <ViewerHeaderAction
                  icon={<MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />}
                  label={t('annotations')}
                  onClick={annotations.onOpen}
                />
              ) : null}
              {!compactHeader ? (
                <ViewerHeaderAction
                  icon={<Download className="h-4 w-4" />}
                  label={t('download')}
                  disabled={!url}
                  onClick={download}
                />
              ) : null}
              <ViewerHeaderAction
                icon={
                  expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />
                }
                label={expanded ? t('exitFullscreen') : t('fullscreen')}
                active={expanded}
                onClick={() => setExpanded((v) => !v)}
                testId="file-viewer-fullscreen"
              />
            </div>
          </DialogHeader>
          {panel === 'share' && target?.fileId ? (
            <FileSharePanel fileId={target.fileId} />
          ) : panel === 'versions' && target?.fileId ? (
            <div className="min-h-0 overflow-y-auto">
              <FileVersionHistory
                fileId={target.fileId}
                name={target.name}
                onRestored={handleVersionRestored}
              />
            </div>
          ) : panel === 'edit' && blob && target ? (
            isBitableEdit ? (
              <BitableEditPanel
                file={blob}
                name={target.name}
                collabFileId={target.fileId}
                onClose={exitEditPanel}
                onSaved={handleEditedSaved}
                registerSaveHandle={registerEditSaveHandle}
              />
            ) : isMindNoteEdit ? (
              <MindNoteEditPanel
                file={blob}
                name={target.name}
                collabFileId={target.fileId}
                onClose={exitEditPanel}
                onSaved={handleEditedSaved}
                registerSaveHandle={registerEditSaveHandle}
              />
            ) : isBoardEdit ? (
              <BoardEditPanel
                file={blob}
                name={target.name}
                collabFileId={target.fileId}
                onClose={exitEditPanel}
                onSaved={handleEditedSaved}
                registerSaveHandle={registerEditSaveHandle}
              />
            ) : isSpreadsheetEditExt(editableExt) ? (
              <XlsxEditPanel
                file={blob}
                name={target.name}
                collabFileId={target.fileId}
                skipDownloadOnSave={!!target.saveLocal}
                onClose={exitEditPanel}
                onSaved={handleEditedSaved}
                registerSaveHandle={registerEditSaveHandle}
              />
            ) : isPptxEdit ? (
              <PptxEditPanel
                file={blob}
                name={target.name}
                collabFileId={target.fileId}
                skipDownloadOnSave={!!target.saveLocal}
                onClose={exitEditPanel}
                onSaved={handleEditedSaved}
                registerSaveHandle={registerEditSaveHandle}
              />
            ) : (
              <DocEditPanel
                file={blob}
                name={target.name}
                collabFileId={target.fileId}
                skipDownloadOnSave={!!target.saveLocal}
                onClose={exitEditPanel}
                onSaved={handleEditedSaved}
                registerSaveHandle={registerEditSaveHandle}
              />
            )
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
            <>
              {findOpen && isDocxPaper ? (
                <div
                  role="search"
                  data-testid="docx-find-bar"
                  className="absolute right-4 top-12 z-30 flex items-center gap-1 rounded-md border border-line-container-strong bg-popover px-2 py-1 text-popover-foreground shadow-elevation-md"
                >
                  <Input
                    ref={findInputRef}
                    value={findQuery}
                    onChange={(event) => setFindQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        moveFindMatch(event.shiftKey ? -1 : 1)
                      } else if (event.key === 'Escape') {
                        event.preventDefault()
                        closeFind()
                      }
                    }}
                    placeholder={a11yT('docxFindPlaceholder')}
                    aria-label={a11yT('docxFindPlaceholder')}
                    data-testid="docx-find-input"
                    className="!h-7 w-40 text-label"
                  />
                  <span className="min-w-10 text-center text-label tabular-nums text-muted-foreground">
                    {findQuery.trim()
                      ? findCount > 0
                        ? `${findIndex + 1}/${findCount}`
                        : a11yT('docxFindEmpty')
                      : ''}
                  </span>
                  <Tooltip content={a11yT('docxFindPrev')}>
                    <span className="inline-flex">
                      <Button
                        variant="icon-muted"
                        size="icon-xs"
                        aria-label={a11yT('docxFindPrev')}
                        disabled={findCount <= 0}
                        onClick={() => moveFindMatch(-1)}
                      >
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                    </span>
                  </Tooltip>
                  <Tooltip content={a11yT('docxFindNext')}>
                    <span className="inline-flex">
                      <Button
                        variant="icon-muted"
                        size="icon-xs"
                        aria-label={a11yT('docxFindNext')}
                        disabled={findCount <= 0}
                        onClick={() => moveFindMatch(1)}
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </span>
                  </Tooltip>
                  <Tooltip content={a11yT('docxFindClose')}>
                    <Button
                      variant="icon-muted"
                      size="icon-xs"
                      aria-label={a11yT('docxFindClose')}
                      onClick={closeFind}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </Tooltip>
                </div>
              ) : null}
              <div
                ref={contentRef}
                data-file-viewer-content=""
                className={cn(
                  'min-h-0 overflow-auto',
                  isWorkspace && (isDocxFile ? 'p-0' : 'px-3 pt-3 pb-16 !bg-muted'),
                  (panel === 'ai' || panel === 'minutes') &&
                    'grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]',
                )}
              >
                <div
                  data-file-viewer-preview=""
                  className={cn('min-w-0', isWorkspace ? 'min-h-0' : 'min-h-[300px]')}
                  style={isOfficeZoomable ? { zoom: officeZoom } : undefined}
                >
                  {annotations?.error ? (
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-soft px-3 py-2 text-label text-destructive">
                      <span className="min-w-0 break-words">
                        {t('annotationLoadFailed', { error: annotations.error })}
                      </span>
                      {annotations.onRetry ? (
                        <Button variant="outline" size="sm" onClick={annotations.onRetry}>
                          {t('retry')}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                  {loading ? (
                    <div className="empty-state-center">
                      <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                      {t('loading')}
                    </div>
                  ) : failed ? (
                    <div className="flex flex-col items-center justify-center gap-3 py-8">
                      <p className="text-center text-body text-muted-foreground">
                        {t('previewFailed')}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReloadKey((v) => v + 1)}
                      >
                        {t('retry')}
                      </Button>
                    </div>
                  ) : url && target ? (
                    <UniversalFilePreview
                      src={url}
                      name={target.name}
                      className={
                        isWorkspace
                          ? isDocxFile
                            ? docxPaperPreviewClass
                            : 'mx-auto w-full [&_[data-testid=docx-body]]:!max-h-none [&_[data-testid=docx-body]]:!min-h-[560px] [&_[data-testid=docx-body]]:!overflow-visible [&_[data-testid=docx-body]]:!p-8 [&_[data-testid=docx-body]]:!text-base [&_[data-testid=docx-body]]:!leading-7 [&_[data-testid=docx-body]]:shadow-elevation-sm'
                          : isDocxFile
                            ? docxPaperPreviewClass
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
                      officeChrome={isOfficeRenderFile ? 'none' : undefined}
                      officeView={
                        isOfficeRenderFile ? (officeSourceView ? 'source' : 'preview') : undefined
                      }
                      onOfficeViewChange={handleOfficeViewChange}
                      officeChromeHost={officeChromeHost}
                      docxZoom={isDocxPaper ? docxZoom : undefined}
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
                {panel === 'minutes' && blob && target ? (
                  <MeetingMinutesPanel
                    file={blob}
                    name={target.name}
                    onClose={() => setPanel(null)}
                    className="min-h-[360px]"
                  />
                ) : null}
              </div>
            </>
          )}
          {isDocxPaper &&
          !loading &&
          !failed &&
          (!panel || panel === 'ai' || panel === 'minutes') &&
          url &&
          target ? (
            <DocxZoomBar
              zoom={docxZoom}
              onZoomChange={setDocxZoom}
              onFitPage={() => applyDocxZoomPreset('page')}
              onFitWidth={() => applyDocxZoomPreset('width')}
              onActualSize={() => applyDocxZoomPreset('actual')}
              pageCount={docxPageCount}
              currentPage={docxCurrentPage}
              onPageChange={goToDocxPage}
              onFind={() => {
                setFindOpen(true)
                requestAnimationFrame(() => {
                  findInputRef.current?.focus()
                  findInputRef.current?.select()
                })
              }}
              className={
                panel === 'ai' || panel === 'minutes'
                  ? 'max-lg:right-4 lg:right-[368px]'
                  : undefined
              }
            />
          ) : isOfficeZoomable &&
            !loading &&
            !failed &&
            (!panel || panel === 'ai' || panel === 'minutes') &&
            url &&
            target ? (
            <DocxZoomBar
              zoom={officeZoom}
              onZoomChange={setOfficeZoom}
              className={
                panel === 'ai' || panel === 'minutes'
                  ? 'max-lg:right-4 lg:right-[368px]'
                  : undefined
              }
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <OfficePrintDialog
        open={printOpen}
        source={printSource}
        onClose={() => {
          setPrintOpen(false)
          setPrintSource(null)
        }}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
