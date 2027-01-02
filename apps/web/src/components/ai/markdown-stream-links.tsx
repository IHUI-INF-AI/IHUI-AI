// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Download, FileText, ImageOff, Play } from 'lucide-react'
import { TapTarget, Button, buttonVariants, Loading } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { useWorkPanelStore } from '@/stores/work-panel'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { parseMarkdownFileLink } from '@/lib/markdown-file-link'
import { previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import { openWorkspaceFileInIde } from '@/lib/workspace-file-open'
import { openImageSource } from '@/lib/open-image-source'
import { toMediaImageUrl, toMediaStreamUrl } from '@/lib/media-proxy'
import { tryFocusArtifactFromLink } from '@/components/media/artifact-turn-badge'
import { Tooltip } from '@/components/feedback'
import { UniversalFilePreview } from './markdown-stream-primitives'

// 图片放大容器:点击图片在 WorkPanel 打开(同源);外链在新标签页打开
// G-738(2026-09-28 立,吸收上游 ui/ai-elements/markdown-image.tsx 的三态纪律):
// 此前内联 <img> 裸挂载——加载失败只剩空白区域且零状态;而流式中同位置图片改写
// (src 变化)时 React 会复用旧 img 节点,旧资源的异步事件可能命中新 src 的处理器。
// 两条写法纪律:① **状态↔src 配对**——状态只在属于它的 source 与当前 src 等值时可信,
// src 换了旧状态一律作废;该判据语义与本仓 `use-preview-staleness.ts` 的 `case 'reset'`
// ("url 变了:上一文件的记录必须作废")同源。那台状态机服务的是 fetch 文本内容身份
// (content/version/pending 维度),内联图的事件源是 DOM img 的 onLoad/onError,不能直接
// 复用其 reducer,但"资源变更 ⇒ 旧记录不得续用"只此一条判据,不造第二种语义。
// ② **key 按资源重建**——<img key={srcStr}>,换 src 即换节点,load/error 只更新
// 触发该事件的那张图的状态。
type MarkdownImageStatus = 'loading' | 'loaded' | 'error'

export function MarkdownImage({ src, alt }: { src?: string; alt?: string }) {
  const tA11y = useTranslations('a11y')
  // 复用既有键(ai.toolCall.imageLoadFailed = "图片加载失败",五语言已在位),
  // 不新增语言包键;加载中文案同理复用 a11y.loading。
  const tImage = useTranslations('ai.toolCall')
  const srcStr = typeof src === 'string' ? src : undefined
  const [imageState, setImageState] = React.useState<{
    source: string
    status: MarkdownImageStatus
  }>(() => ({ source: srcStr ?? '', status: 'loading' }))
  if (!srcStr) return null

  // 纪律①:状态↔src 配对。state.source !== 当前 src ⇒ 旧状态不可信,视为 loading。
  const effectiveStatus = imageState.source === srcStr ? imageState.status : 'loading'

  const isDataUri = srcStr.startsWith('data:')
  const isImage = /\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)(\?|$)/i.test(srcStr) || isDataUri
  if (!isImage) return null

  const handleOpen = () => {
    // D129:点开图片的行为抽到唯一出口 `openImageSource`(外链 window.open / 其余进工作面板)——
    // 用户自己上传的图现在要走同一套行为,在组件里再抄一份判断就会漂开
    // (漂开的表现是"助手发的图能点开、用户传的图点不开",最难归因的那一型)。
    openImageSource(srcStr, 'markdown-image')
  }

  return (
    <Button
      variant="ghost"
      size="auto"
      type="button"
      onClick={handleOpen}
      className="my-0 block max-w-full overflow-hidden bg-streamed-container-bg hover:bg-streamed-container-bg-hover focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
      aria-label={alt ? tA11y('imageWithAlt', { alt }) : tA11y('clickEnlargeImage')}
    >
      {effectiveStatus === 'error' ? (
        // G-738:失败态独立容器 role="img" + aria-label(上游 markdown-image.tsx 同构),
        // 与加载中的 role="status" **分开**——两种 aria 语义不共用一个承载元素。
        <span
          role="img"
          aria-label={tImage('imageLoadFailed')}
          data-markdown-image-state="error"
          className="flex min-h-24 w-full items-center justify-center px-3 py-2 text-muted-foreground"
        >
          <ImageOff className="h-6 w-6" aria-hidden />
        </span>
      ) : (
        <>
          {effectiveStatus === 'loading' && (
            <span
              role="status"
              data-markdown-image-state="loading"
              className="flex min-h-24 w-full items-center justify-center gap-1.5 px-3 py-2 text-label text-muted-foreground"
            >
              <Loading iconOnly size="md" className="h-4 w-4" />
              {tA11y('loading')}
            </span>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- AI 返回的图片 URL 可能是任意来源,不走 next/image 优化 */}
          <img
            // G-738 纪律②:按资源重建节点(上游 key={displaySrc} 同判据)——React 复用
            // 同一 img 时,旧资源的异步事件可能命中新 src 的处理器;换 key 即换节点。
            key={srcStr}
            src={toMediaImageUrl(srcStr)}
            alt={alt ?? ''}
            className={cn(
              'max-h-[400px] max-w-full object-contain',
              effectiveStatus === 'loading' && 'invisible',
            )}
            loading="lazy"
            onLoad={() => setImageState({ source: srcStr, status: 'loaded' })}
            onError={() => setImageState({ source: srcStr, status: 'error' })}
          />
        </>
      )}
    </Button>
  )
}

// 视频内嵌播放:判型走 lib/file-preview-kind.ts
export function MarkdownVideo({ src }: { src?: string }) {
  const srcStr = typeof src === 'string' ? src : undefined
  if (!srcStr) return null
  const isVideo = previewKindOf(previewExtOf(srcStr)) === 'video'
  if (!isVideo) return null
  return (
    <video
      src={toMediaStreamUrl(srcStr)}
      controls
      className="my-0 max-w-full rounded-md"
      preload="metadata"
    >
      <track kind="captions" />
    </video>
  )
}

// Office 文件链接卡片:Word/Excel/PPT/PDF/表格/纯文本文档。
// 判型仍走 lib/file-preview-kind.ts;md/txt 只是"按文档卡片展示"的呈现策略,不是第二张能力表。
function isOfficeLink(href: string): boolean {
  const ext = previewExtOf(href)
  const kind = previewKindOf(ext)
  return (
    kind === 'pdf' ||
    kind === 'office' ||
    kind === 'delimited' ||
    ext === 'md' ||
    ext === 'markdown' ||
    ext === 'txt'
  )
}

/** 目标末段含扩展名才算"像文件"的链接(站内路由 / 锚点 / 目录链接不接管)。 */
const FILE_LIKE_TARGET = /[^/?#]+\.[^/?#]+$/

/**
 * 2026-11-14(遵循统一工程规范):
 * 相对路径 / Windows 绝对路径 / file:// 由 workspace 语境解析成磁盘路径;
 * http(s)/mailto/# 不接管;解析失败(逃逸、非法、无法归一)保持原文不可点。
 */
function resolveWorkspaceFileTarget(
  href: string,
  workspacePath: string,
): ReturnType<typeof parseMarkdownFileLink> {
  if (!FILE_LIKE_TARGET.test(href)) return null
  if (/^(https?:|mailto:|#)/i.test(href)) return null
  // IHUI 的 `/files/...`、`/uploads/...` 是应用已提供的 HTTP 路由(产物下载/预览),
  // 不是本地工作区文件:必须保持原有 anchor 语义(含产物卡反向聚焦/WorkPanel)。
  if (href.startsWith('/')) return null
  try {
    return parseMarkdownFileLink(href, { workspacePath: workspacePath || undefined })
  } catch {
    return null
  }
}

export function MarkdownLink({
  href,
  children,
  isStreaming,
}: {
  href?: string
  children?: React.ReactNode
  /** P3 #32:流式中 PDF/CSV 仍渲染下载卡,完成后升级为富预览(避免 iframe 抖动) */
  isStreaming?: boolean
}) {
  const hrefStr = typeof href === 'string' ? href : undefined
  const workspacePath = useIDEWorkspace((s) => s.workspacePath)
  if (!hrefStr) {
    // 无 href 的链接:渲染为 span(避免 a11y 警告)
    return <span>{children}</span>
  }

  // 工作区文件引用:相对/绝对磁盘路径落到 IDE;有对应产物卡时仍优先反向聚焦产物卡。
  const fileTarget = resolveWorkspaceFileTarget(hrefStr, workspacePath)
  if (fileTarget) {
    return (
      <Tooltip content={fileTarget.path}>
        <Button
          variant="link"
          size="auto"
          type="button"
          data-testid="markdown-workspace-file-link"
          className="mx-0.5 items-baseline gap-0.5 decoration-primary/40"
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
            if (tryFocusArtifactFromLink(hrefStr)) return
            openWorkspaceFileInIde(fileTarget.path, fileTarget.line, fileTarget.column)
          }}
        >
          {children}
        </Button>
      </Tooltip>
    )
  }

  const isSafeUrl = /^(https?:|mailto:|\/|#)/.test(hrefStr)
  if (!isSafeUrl) {
    return <span>{children}</span>
  }

  // Office/数据/图片/音视频文件:统一按 lib/file-preview-kind 判型后交富预览或下载卡片,
  // 不再只认 pdf/csv/tsv/docx/xlsx/pptx 六档(那会让 png/mp4/mp3 在 AI 面板里一路落到普通链接)。
  const fileExt = (
    hrefStr
      .split('/')
      .pop()
      ?.split('?')[0]
      ?.match(/\.([^.]+)$/)?.[1] ?? ''
  ).toLowerCase()
  const fileKind = previewKindOf(fileExt)
  const previewable =
    fileKind === 'pdf' ||
    fileKind === 'delimited' ||
    fileKind === 'image' ||
    fileKind === 'video' ||
    fileKind === 'audio' ||
    fileKind === 'three' ||
    (fileKind === 'office' && isOfficeLink(hrefStr))
  if (!isStreaming && previewable && fileExt !== '') {
    return <UniversalFilePreview src={hrefStr} ext={fileExt} />
  }

  // Office/数据文件:渲染为下载卡片
  if (isOfficeLink(hrefStr)) {
    const fileName = hrefStr.split('/').pop()?.split('?')[0] ?? 'file'
    const ext = (fileName.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase()

    return (
      <Button
        asChild
        variant="outline"
        size="auto"
        padX="3"
        padY="2"
        className="my-0 flex justify-start gap-2 bg-streamed-container-bg text-body shadow-none hover:bg-streamed-container-bg-hover hover:text-foreground"
      >
        <a
          href={hrefStr}
          target="_blank"
          rel="noopener noreferrer"
          download={fileName}
          onClick={(e) => {
            // D76 残余②:正文产物链接反向聚焦。仅当消息流里有同锚点产物卡时接管
            // (preventDefault + ihui:focus-artifact);无卡保持原下载行为不改语义。
            // 修饰键/中键点击交还浏览器(与新标签页/另存为惯例一致)。
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
            if (tryFocusArtifactFromLink(hrefStr)) e.preventDefault()
          }}
        >
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{fileName}</span>
          <span className="ml-auto shrink-0 rounded bg-muted px-1.5 py-0.5 text-size-badge uppercase text-muted-foreground">
            {ext}
          </span>
          <Download className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        </a>
      </Button>
    )
  }

  // 视频链接(非内嵌):渲染为带 Play 图标的链接
  if (fileKind === 'video') {
    return (
      <a
        href={hrefStr}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ variant: 'outline', size: 'xs' }), 'my-0 bg-streamed-container-bg shadow-none hover:bg-streamed-container-bg-hover')}
      >
        <Play className="h-3.5 w-3.5" aria-hidden />
        <span>{children}</span>
      </a>
    )
  }

  // 普通链接:左键无修饰键在 WorkPanel 打开
  return (
    <TapTarget asChild><a
      href={hrefStr}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-2 hover:text-primary/80"
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        // D76 残余②:命中产物卡的链接优先反向聚焦卡片(与下载卡分支同一判据),
        // 无卡再走 WorkPanel 打开原行为。
        if (tryFocusArtifactFromLink(hrefStr)) return
        useWorkPanelStore.getState().openPanel({ url: hrefStr, source: 'markdown-link' })
      }}
    >
      {children}
    </a></TapTarget>
  )
}
