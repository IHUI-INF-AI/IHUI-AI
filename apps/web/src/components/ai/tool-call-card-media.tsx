// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import {
  Loader2,
  Check,
  ExternalLink,
  Copy,
  BarChart3,
  Download,
  Link2,
  Share2,
  FileText,
} from 'lucide-react'
import { getArtifactToken, fetchMediaDownload } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { toMediaImageUrl, toMediaStreamUrl } from '@/lib/media-proxy'
import { Tooltip } from '@/components/feedback'
import { useClipboard } from '@/hooks/use-clipboard'
import { openWorkspaceFileInIde } from '@/lib/workspace-file-open'
import { fileMentionBasename } from '@/lib/file-mention'
import { detectPastedUrl } from '@/hooks/use-link-preview'
import { ActivitySourcesButton } from './tool-activity-line'
import { StreamLabel } from '@/components/chat/stream/stream-ui'
import { type ImagePreviewItem } from '@/components/media'
import type { InlineDiffInfo } from './types'
import { Button, TapTarget } from '@ihui/ui-react'
import {
  COMMAND_TOOL_NAMES,
  DELETE_TOOL_NAMES,
  DELETE_PATH_KEYS,
  MAX_CITATIONS,
} from './tool-call-card-core'

// 工具结果里的统一文件预览按需分包，避免随消息首屏加载整套预览栈。
const UniversalFilePreview = dynamic(
  () => import('@/components/media/universal-file-preview').then((m) => m.UniversalFilePreview),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-48 items-center justify-center rounded-md bg-muted/30">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    ),
  },
)

export const CITATION_URL_RE = /https?:\/\/[^\s<>"')\]]+/

/** 引用溯源标签组:展示 knowledge_lookup 等返回的图谱实体/关系来源 */
export function CitationsBlock({ citations }: { citations: string[] }) {
  const t = useTranslations('ai.toolCall')
  // D81 第⑤项 sourcesButton:超过折叠上限时用「来源 (N)」按钮把余量展开,
  // 而不是像此前那样在 extractCitations 里直接丢掉(截断即丢)。
  const [showAll, setShowAll] = React.useState(false)
  const hasMore = citations.length > MAX_CITATIONS
  const shown = hasMore && !showAll ? citations.slice(0, MAX_CITATIONS) : citations
  if (citations.length === 0) return null
  return (
    <div>
      <div className="mb-0.5 flex items-center gap-1">
        <p className="text-size-badge font-medium text-muted-foreground/70">
          {t('citationsTitle')}
        </p>
        {hasMore && (
          <ActivitySourcesButton count={citations.length} onClick={() => setShowAll(true)} />
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        {shown.map((c) => {
          const url = c.match(CITATION_URL_RE)?.[0]
          const chipCls =
            'rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge leading-4 text-amber-700 dark:text-amber-400'
          return url ? (
            <Tooltip key={c} content={url}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="tool-call-citation"
                className={cn(chipCls, 'cursor-pointer transition-colors hover:bg-amber-500/20')}
              >
                {c}
              </a>
            </Tooltip>
          ) : (
            <span key={c} data-testid="tool-call-citation" className={chipCls}>
              {c}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** 图表 Artifact 路径卡片:文件名 + 路径(一键复制)+ 打开说明,引导用户本机浏览器打开。
 *  iframe 预览不可用(无 relative_path / 换 token 失败)时的降级视图(P1-1)。 */
export function ArtifactPathCard({
  filePath,
  fileName,
  failed,
}: {
  filePath: string
  fileName: string
  /** 换 token 失败:提示改用复制路径兜底 */
  failed?: boolean
}) {
  const t = useTranslations('ai.toolCall')
  const { copy, copied } = useClipboard()

  return (
    <div>
      <p className="mb-0.5 text-size-badge font-medium text-muted-foreground/70">
        {t('chartGenerated')}
      </p>
      <div className="rounded-md bg-muted/30 p-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-size-badge font-medium text-foreground/80">
            <BarChart3 className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{fileName}</span>
          </span>
          <Button
            variant="outline"
            type="button"
            onClick={() => void copy(filePath)}
            data-testid="tool-call-copy-path"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line-divider bg-background px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
          >
            {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? t('pathCopied') : t('copyPath')}</span>
          </Button>
        </div>
        <p className="mt-1 truncate font-mono text-size-badge text-muted-foreground/70">
          <span className="mr-1 text-muted-foreground/50">{t('filePathLabel')}:</span>
          {filePath}
        </p>
        <p className="mt-1 text-size-badge leading-4 text-muted-foreground/60">
          {failed ? t('chartPreviewFailed') : t('chartPreviewHint')}
        </p>
      </div>
    </div>
  )
}

/** 图表 Artifact 卡片:P1-1(2026-09-01)起支持在聊天卡片内直接 iframe 预览。
 *  挂载时用 relative_path 换取 30 分钟签名访问 token(签发端点走 JWT 保护),
 *  iframe 以 sandbox="allow-scripts" 加载产物(禁 allow-same-origin,防越权读任意文件)。
 *  无 relative_path / 换 token 失败 → 降级为 ArtifactPathCard(复制路径 + 本机打开)。 */
export function ChartArtifactBlock({
  filePath,
  fileName,
  relativePath,
}: {
  filePath: string
  fileName: string
  relativePath?: string
}) {
  const t = useTranslations('ai.toolCall')
  const [iframeSrc, setIframeSrc] = React.useState<string | null>(null)
  const [previewFailed, setPreviewFailed] = React.useState(false)
  const [tokenLoading, setTokenLoading] = React.useState(false)

  React.useEffect(() => {
    if (!relativePath) return
    let cancelled = false
    setTokenLoading(true)
    setPreviewFailed(false)
    void getArtifactToken(relativePath).then((res) => {
      if (cancelled) return
      setTokenLoading(false)
      if (res.success && res.data?.url) {
        setIframeSrc(res.data.url)
      } else {
        // 未登录(token 端点 401)/ 相对路径被拒(400)→ 降级为路径卡片
        setPreviewFailed(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [relativePath])

  // 无相对路径 / 换 token 失败:降级为纯路径卡片
  if (!relativePath || previewFailed) {
    return <ArtifactPathCard filePath={filePath} fileName={fileName} failed={previewFailed} />
  }

  return (
    <div>
      <p className="mb-0.5 text-size-badge font-medium text-muted-foreground/70">
        {t('chartGenerated')}
      </p>
      <div className="overflow-hidden rounded-md bg-white">
        {tokenLoading || !iframeSrc ? (
          <div className="flex h-[280px] w-full items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <iframe
            src={iframeSrc}
            title={fileName}
            /* iframe-sandbox-relax: 加载的是模型生成的图表产物文件(签名 URL 换来的静态 HTML),
               不给 allow-scripts 图表渲染不出。档值 = MODEL_CONTENT_SANDBOX
               (packages/ui-react/src/components/webview-frame.tsx 的唯一实现),
               刻意**不含** allow-same-origin ⇒ 与本站 DOM/存储隔离(见上方 406 行同一条理由)。 */
            sandbox="allow-scripts"
            className="h-[280px] w-full"
          />
        )}
      </div>
    </div>
  )
}

/** 从 args 中提取字符串字段(兼容 camelCase / snake_case 多种命名) */
/**
 * args 可能整体缺失:无参工具(如 `web_ui_describe` / `web_ui_read`)的 toolCall 落库后
 * args 字段会被丢掉,前端再 `args[k]` 就是 `Cannot read properties of undefined` —— 它发生在
 * message-list 的渲染路径上,会把整个聊天页打成"应用发生严重错误"(2026-09-21 实测)。
 * 因此一律在入口归一,而不是让每个调用方去记这个坑。
 */
export function pickStr(args: Record<string, unknown> | undefined, keys: string[]): string {
  if (!args) return ''
  for (const k of keys) {
    const v = args[k]
    if (typeof v === 'string') return v
  }
  return ''
}

/** D134 两族结构化摘要视图模型:kind 区分命令族 / 删除族 */
export type ToolEffectSummary =
  { kind: 'command'; command: string } | { kind: 'delete'; paths: string[]; recursive: boolean }

/**
 * D134(2026-09-29):按副作用分类的结构化摘要 —— 命令族取将执行的命令文本,
 * 删除族取目标路径;两族之外(或取材键取不到值)返回 null,调用方照旧走 JSON 裸 dump。
 * 纯函数,导出供测试对拍。
 */
export function extractEffectSummary(
  toolName: string,
  args: Record<string, unknown> | undefined,
): ToolEffectSummary | null {
  if (!args) return null
  if (COMMAND_TOOL_NAMES.has(toolName)) {
    const command = pickStr(args, ['command'])
    return command.trim() ? { kind: 'command', command } : null
  }
  if (DELETE_TOOL_NAMES.has(toolName)) {
    const paths: string[] = []
    const seen = new Set<string>()
    for (const key of DELETE_PATH_KEYS) {
      const value = args[key]
      if (typeof value === 'string' && value.trim() && !seen.has(value.trim())) {
        seen.add(value.trim())
        paths.push(value.trim())
      }
    }
    if (paths.length === 0) return null
    return { kind: 'delete', paths, recursive: args.recursive === true }
  }
  return null
}

/** 从 tool args 推导 InlineDiffInfo(edit_file/write_file 专用)
 *  导出供 message-list.tsx 在绑定 onApply 回调时构造 diffInfo 用。
 *  取不到路径时用调用方传入的本地化占位,函数自身不产文案(避免硬编码中文进界面) */
export function deriveDiffInfo(
  toolName: string,
  args: Record<string, unknown> | undefined,
  unknownFilePath: string,
): InlineDiffInfo | null {
  const filePath = pickStr(args, ['path', 'file_path', 'filePath', 'filename']) || unknownFilePath

  if (toolName === 'edit_file') {
    // dryRun 是"只预览不写盘"的承诺：绝不能给它渲染可 Apply 的 diff 卡
    // （否则用户点一下 Apply 就真的落了盘，与工具语义相反）。多编辑 edits[] 同理由：
    // 无单一 old/new 可呈现，交给原始参数视图，不给 Apply 入口。
    if (args?.['dryRun'] === true) return null
    if (Array.isArray(args?.['edits'])) return null
    const oldContent = pickStr(args, ['oldText', 'old_text', 'oldContent', 'old_content'])
    const newContent = pickStr(args, ['newText', 'new_text', 'newContent', 'new_content'])
    if (!oldContent && !newContent) return null
    return { file_path: filePath, old_content: oldContent, new_content: newContent }
  }

  if (toolName === 'write_file') {
    const content = pickStr(args, ['content', 'fileContent', 'file_content', 'text'])
    if (!content) return null
    // write_file 无旧内容(新建或全量覆盖),old_content 留空 → diff 全绿色新增
    return {
      file_path: filePath,
      old_content: '',
      new_content: content,
      is_new_file: true,
    }
  }

  return null
}

/** present_files 的交付条目(服务端已去重/裁剪;前端只做展示与打开)。 */
export interface PresentedFileEntry {
  path: string
  description?: string
}

/**
 * 2026-11-14(遵循统一工程规范):
 * 解析 present_files 的成功结果。优先 `result.presented`(服务端权威),结果缺失
 * (流未收尾/旧会话回放)时退回 `args.files`;路径大小写去重、上限 8,与工具契约一致。
 */
export function parsePresentedFiles(
  args: Record<string, unknown> | undefined,
  result: unknown,
): PresentedFileEntry[] {
  const out: PresentedFileEntry[] = []
  const seen = new Set<string>()
  const push = (rawPath: unknown, rawDesc: unknown) => {
    if (typeof rawPath !== 'string') return
    const path = rawPath.trim()
    if (!path || path.length > 500) return
    const key = path.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    const description = typeof rawDesc === 'string' ? rawDesc.trim() : ''
    out.push(description ? { path, description } : { path })
  }
  const source = typeof result === 'string' ? safeJsonParse(result) : result
  const presented =
    source && typeof source === 'object' ? (source as { presented?: unknown }).presented : undefined
  if (Array.isArray(presented)) {
    for (const item of presented) {
      if (item && typeof item === 'object') {
        push((item as { path?: unknown }).path, (item as { description?: unknown }).description)
      } else {
        push(item, undefined)
      }
    }
  }
  if (out.length === 0 && Array.isArray(args?.files)) {
    for (const item of args.files) {
      if (item && typeof item === 'object') {
        push((item as { path?: unknown }).path, (item as { description?: unknown }).description)
      } else {
        push(item, undefined)
      }
    }
  }
  return out.slice(0, 8)
}

export function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** 交付卡:文件名 + 说明,点击在当前 IDE 打开(本地路径没有 HTTP 句柄,不冒充预览)。 */
export function PresentedFilesBlock({ files }: { files: PresentedFileEntry[] }) {
  const t = useTranslations('ai.toolCall')
  return (
    <div data-testid="tool-call-presented-files" className="space-y-1.5">
      <StreamLabel>{t('presentedTitle', { count: files.length })}</StreamLabel>
      <div className="overflow-hidden rounded-md space-y-2">
        {files.map((file) => (
          <TapTarget
            key={file.path}
            type="button"
            title={file.path}
            data-testid="presented-file-row"
            className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-muted/40"
            onClick={() => openWorkspaceFileInIde(file.path)}
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-mono text-size-caption">
                {fileMentionBasename(file.path)}
              </span>
              {file.description ? (
                <span className="block truncate text-size-badge text-muted-foreground">
                  {file.description}
                </span>
              ) : null}
            </span>
          </TapTarget>
        ))}
      </div>
    </div>
  )
}

/** 从 args/result 中提取 URL */
export function extractUrl(
  toolName: string,
  args: Record<string, unknown> | undefined,
  result?: unknown,
): string | null {
  // 同 pickStr:无参工具的 args 可能是 undefined
  const a = args ?? {}
  // args 中常见字段:url / href / link / target
  const fromArgs =
    (a.url as string) || (a.href as string) || (a.link as string) || (a.target as string)
  if (typeof fromArgs === 'string' && /^https?:\/\//i.test(fromArgs)) return fromArgs

  // result 中提取(可能是字符串或对象)
  if (typeof result === 'string') {
    // 与链接预览同一判据:结果文本常是"标题+URL+中文正文"连写,正则式提前截断会吞正文
    const url = detectPastedUrl(result)
    if (url) return url
  } else if (result && typeof result === 'object') {
    const obj = result as Record<string, unknown>
    const fromResult = (obj.url as string) || (obj.href as string) || (obj.link as string)
    if (typeof fromResult === 'string' && /^https?:\/\//i.test(fromResult)) return fromResult
  }

  // web_search 工具可能返回多个结果,提取第一个 URL
  if (toolName === 'web_search' && Array.isArray(result)) {
    const first = result.find((r) => {
      if (typeof r === 'object' && r !== null) {
        const u = (r as Record<string, unknown>).url
        return typeof u === 'string' && /^https?:\/\//i.test(u)
      }
      return false
    })
    if (first) return (first as Record<string, unknown>).url as string
  }

  return null
}

/** image_generation 工具结果渲染:图片预览 + 提示词 + 新窗口打开链接 */
export function ImageResultBlock({
  imageUrl,
  prompt,
  gallery,
  galleryIndex,
  onGalleryIndexChange,
}: {
  imageUrl: string
  prompt?: string
  gallery?: readonly ImagePreviewItem[]
  galleryIndex?: number
  onGalleryIndexChange?: (index: number) => void
}) {
  const t = useTranslations('ai.toolCall')
  const [loaded, setLoaded] = React.useState(false)
  const [errored, setErrored] = React.useState(false)
  const { copy, copied } = useClipboard()
  const [saving, setSaving] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const [shareCopied, setShareCopied] = React.useState(false)
  // 从直链取文件名(agnes 返回 task_xxx.png);取不到给通用名
  const fileName = React.useMemo(() => {
    try {
      const seg = new URL(imageUrl).pathname.split('/').filter(Boolean).pop()
      return seg && /\.png$|\.jpe?g$|\.webp$|\.gif$/i.test(seg) ? seg : 'image.png'
    } catch {
      return 'image.png'
    }
  }, [imageUrl])

  // 跨域直链的 download 属性会被浏览器忽略,用 blob 落盘;先走同源代理 /api/media/download
  // (后端转发并带 Content-Disposition,浏览器全程只碰同源,无 CORS 问题),代理不可用再回退直连。
  const handleDownload = React.useCallback(async () => {
    if (saving) return
    setSaving(true)
    const saveBlob = (blob: Blob) => {
      const objUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objUrl
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(objUrl)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
    try {
      // 同源代理(主路径):走共享层 @ihui/api-client.fetchMediaDownload(自动带 Bearer / 30s 超时 /
      // 401 续期),满足「端内必须走 @ihui/api-client」守门 73,不再被端内直连后端判据命中。
      const blob = await fetchMediaDownload(imageUrl)
      saveBlob(blob)
      return
    } catch {
      /* 代理不可用,走回退 */
    }
    try {
      const res = await fetch(imageUrl)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      saveBlob(await res.blob())
    } catch {
      window.open(imageUrl, '_blank', 'noopener')
    } finally {
      setSaving(false)
    }
  }, [imageUrl, fileName, saving])

  // 分享:支持系统分享面板则调用;否则降级为复制链接 + 提示。
  const handleShare = React.useCallback(async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: fileName, url: imageUrl })
      } catch {
        /* 用户取消分享面板,不算错误 */
      }
      return
    }
    await copy(imageUrl)
    setShareCopied(true)
    setTimeout(() => setShareCopied(false), 2000)
  }, [imageUrl, fileName, copy])

  const actionBtn =
    'inline-flex items-center gap-1 rounded-md border border-line-divider bg-background px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground'

  // D64 ②:画廊只在「多图 ∧ 当前图确在画廊内」时启用 —— 轮询取件的图片可能不在
  // 宿主画廊里(宿主只收集 tc.image_url),那时退回单图模式,绝不显示成别张图。
  const activeGallery = React.useMemo<readonly ImagePreviewItem[] | undefined>(() => {
    if (!gallery || gallery.length <= 1) return undefined
    return gallery.some((g) => g.url === imageUrl) ? gallery : undefined
  }, [gallery, imageUrl])
  const activeGalleryIndex = activeGallery
    ? (galleryIndex ?? activeGallery.findIndex((g) => g.url === imageUrl))
    : undefined

  return (
    <div className="space-y-2">
      {prompt && <p className="mb-1 font-medium text-muted-foreground">{t('prompt')}</p>}
      {prompt && <p className="text-label italic text-muted-foreground">{prompt}</p>}
      {activeGallery ? (
        <UniversalFilePreview
          src={imageUrl}
          // 工具图片结果已由 imageUrl 确认是图片;URL 常无后缀,显式给图片档。
          ext="png"
          name={imageUrl.split('?')[0]?.split('/').pop() || 'image.png'}
          gallery={activeGallery}
          galleryIndex={activeGalleryIndex}
          onGalleryIndexChange={onGalleryIndexChange}
        />
      ) : (
        <div className="relative overflow-hidden rounded-md bg-muted/30">
          {!loaded && !errored && (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {errored && (
            <div className="flex h-48 items-center justify-center text-label text-red-500">
              {t('imageLoadFailed')}
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- 工具结果缩略图来源不定,保留原图比例 */}
          <img
            src={toMediaImageUrl(imageUrl)}
            alt={prompt || t('imageAltDefault')}
            className={cn(
              'w-full object-contain transition-opacity',
              loaded ? 'opacity-100' : 'opacity-0',
              errored && 'hidden',
            )}
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2" data-testid="tool-media-image-actions">
        <button
          type="button"
          onClick={() => void copy(imageUrl)}
          data-testid="tool-media-image-copy"
          className={actionBtn}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          <span>{copied ? t('imageLinkCopied') : t('copyImageLink')}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={saving}
          data-testid="tool-media-image-download"
          className={actionBtn}
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : saved ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span>
            {saving ? t('imageDownloading') : saved ? t('imageDownloaded') : t('downloadImage')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          data-testid="tool-media-image-share"
          className={actionBtn}
        >
          {shareCopied ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Share2 className="h-3.5 w-3.5" />
          )}
          <span>{shareCopied ? t('imageLinkCopied') : t('shareImage')}</span>
        </button>
        <a
          href={imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-label text-primary hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{t('openInNewWindow')}</span>
        </a>
      </div>
    </div>
  )
}

/** music_generation 工具结果渲染:音频播放器 + 提示词 + 新窗口打开链接 */
export function AudioResultBlock({ audioUrl, prompt }: { audioUrl: string; prompt?: string }) {
  const t = useTranslations('ai.toolCall')
  return (
    <div className="space-y-2">
      {prompt && <p className="mb-1 font-medium text-muted-foreground">{t('prompt')}</p>}
      {prompt && <p className="text-label italic text-muted-foreground">{prompt}</p>}
      <audio
        controls
        src={toMediaStreamUrl(audioUrl)}
        preload="metadata"
        className="w-full"
        data-testid="tool-media-audio"
      >
        {/* AI 生成音频无字幕轨,空 track 满足 jsx-a11y/media-has-caption */}
        <track kind="captions" />
      </audio>
      <a
        href={audioUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-label text-primary hover:underline"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        <span>{t('openInNewWindow')}</span>
      </a>
    </div>
  )
}

/** video_generation 工具结果渲染:视频播放器 + 提示词 + 新窗口打开链接 */
export function VideoResultBlock({ videoUrl, prompt }: { videoUrl: string; prompt?: string }) {
  const t = useTranslations('ai.toolCall')
  const { copy, copied } = useClipboard()
  const [saving, setSaving] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  // 从直链取文件名(agnes 返回 task_xxx.mp4);取不到给通用名
  const fileName = React.useMemo(() => {
    try {
      const seg = new URL(videoUrl).pathname.split('/').filter(Boolean).pop()
      return seg && /\.mp4$|\.webm$|\.mov$/i.test(seg) ? seg : 'video.mp4'
    } catch {
      return 'video.mp4'
    }
  }, [videoUrl])

  // 视频经同源代理播放:web rewrites 把 /api/media/* 转发到 ai-service 8803,
  // 浏览器同源请求自动带 httpOnly auth cookie 鉴权,<video> 标签无需也不能带自定义 header。
  // 后端 /api/media/stream 复用下载代理的 SSRF 闸门并透传 Range。
  // 统一走 toMediaStreamUrl(与 AudioResultBlock 同源):手写拼接不区分 http(s) 与
  // data:/blob:,后者会被错误代理而后端 400(data: 不在 media-src 白名单,应原样返回)。
  const streamUrl = React.useMemo(() => toMediaStreamUrl(videoUrl), [videoUrl])

  // 跨域直链的 download 属性会被浏览器忽略,用 blob 落盘。
  // 2026-10-30 走查实证:直连 fetch 外部 CDN 会被 CORS 拒绝(agnes 源站不带 ACAO)
  // ⇒ blob 落盘这条路在跨域时不成立,下载按钮点了只退化成新窗口打开。
  // 改为**先走同源代理** /api/media/download(后端转发并带 Content-Disposition,
  // 浏览器全程只碰同源,无 CORS 问题);代理不可用(旧后端/未登记产物)时再回退直连。
  const handleDownload = React.useCallback(async () => {
    if (saving) return
    setSaving(true)
    const saveBlob = (blob: Blob) => {
      const objUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objUrl
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(objUrl)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
    try {
      // ① 同源代理(主路径)。走共享层 @ihui/api-client.fetchMediaDownload(自动带 Bearer /
      //    X-Requested-With / 设备指纹 / 30s 超时 / 401 续期),满足「端内必须走
      //    @ihui/api-client」守门 73,不再被端内直连后端判据命中。
      const blob = await fetchMediaDownload(videoUrl)
      saveBlob(blob)
      return
    } catch {
      /* 代理不可用,走 ② */
    }
    try {
      // ② 直连兜底(同源产物 / 源站带 CORS 头时才成立)
      const res = await fetch(videoUrl)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      saveBlob(await res.blob())
    } catch {
      // 两条都不通:至少让用户能拿到文件(新窗口由浏览器自行播放/下载)
      window.open(videoUrl, '_blank', 'noopener')
    } finally {
      setSaving(false)
    }
  }, [videoUrl, fileName, saving])

  // 分享:支持系统分享面板(navigator.share)则调用;否则降级为复制链接 + 提示,
  // 确保分享按钮在所有浏览器都可用,不留死按钮也不隐藏。
  const [shareMsg, setShareMsg] = React.useState(false)
  const handleShare = React.useCallback(async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: fileName, url: videoUrl })
      } catch {
        /* 用户取消分享面板,不算错误 */
      }
      return
    }
    // 降级:复制直链并提示已复制
    await copy(videoUrl)
    setShareMsg(true)
    setTimeout(() => setShareMsg(false), 2000)
  }, [videoUrl, fileName, copy])

  const actionBtn =
    'inline-flex items-center gap-1 rounded-md border border-line-divider bg-background px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground'

  return (
    <div className="space-y-2">
      {prompt && <p className="mb-1 font-medium text-muted-foreground">{t('prompt')}</p>}
      {prompt && <p className="text-label italic text-muted-foreground">{prompt}</p>}
      <video
        controls
        src={streamUrl}
        preload="metadata"
        className="w-full rounded-md bg-muted/30"
        data-testid="tool-media-video"
      >
        {/* AI 生成视频无字幕轨,空 track 满足 jsx-a11y/media-has-caption */}
        <track kind="captions" />
      </video>
      <div className="flex flex-wrap items-center gap-2" data-testid="tool-media-video-actions">
        <button
          type="button"
          onClick={() => void copy(videoUrl)}
          data-testid="tool-media-video-copy"
          className={actionBtn}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          <span>{copied ? t('videoLinkCopied') : t('copyVideoLink')}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={saving}
          data-testid="tool-media-video-download"
          className={actionBtn}
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : saved ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span>
            {saving ? t('videoDownloading') : saved ? t('videoDownloaded') : t('downloadVideo')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          data-testid="tool-media-video-share"
          className={actionBtn}
        >
          {shareMsg ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Share2 className="h-3.5 w-3.5" />
          )}
          <span>{shareMsg ? t('videoLinkCopied') : t('shareVideo')}</span>
        </button>
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-label text-primary hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{t('openInNewWindow')}</span>
        </a>
      </div>
    </div>
  )
}
