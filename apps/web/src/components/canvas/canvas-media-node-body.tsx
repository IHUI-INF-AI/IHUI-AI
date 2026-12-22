// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Download, Image as ImageIcon, Loader2, Music, Sparkles, Upload, Video } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Textarea } from '@ihui/ui-react'
import {
  fetchMediaDownload,
  generateAgnesVideo,
  generateImage,
  getAgnesVideoTask,
  resolveFileUrl,
  uploadFileMultipart,
} from '@ihui/api-client'
import type { CanvasNode } from '@ihui/shared/canvas'
import { toMediaStreamUrl } from '@/lib/media-proxy'
import { useCanvasWorkbench } from './canvas-context'

const MAX_MEDIA_UPLOAD_BYTES = 100 * 1024 * 1024

type MediaNodeType = 'image' | 'video' | 'audio'
type MediaBusy = 'upload' | 'generate' | 'download' | null

const MEDIA_ACCEPT: Record<MediaNodeType, string> = {
  image: 'image/*',
  video: 'video/*',
  audio: 'audio/*',
}

const MEDIA_FALLBACK_EXT: Record<MediaNodeType, string> = {
  image: 'png',
  video: 'mp4',
  audio: 'mp3',
}

/**
 * 上传结果可能带 CDN 绝对域名(file.aizhs.top)，但同一份上传文件在 web 快臂上只有
 * 同源 `/uploads/*` 代理可达（next.config.ts rewrite → API 静态目录）。统一收成站内路径，
 * 外链地址保持原样。
 */
function normalizeMediaUrl(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  if (value.startsWith('/uploads/')) return value
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value)
      if (parsed.pathname.startsWith('/uploads/')) return `${parsed.pathname}${parsed.search}`
    } catch {
      // 非法 URL 原样交给渲染层/下载层报错
    }
  }
  return value
}

const VIDEO_POLL_INTERVAL_MS = 4000
const VIDEO_POLL_MAX_MS = 15 * 60 * 1000

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

function sleepWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError())
      return
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0 ? `${minutes}分${String(seconds).padStart(2, '0')}秒` : `${seconds}秒`
}

function pickAgnesVideoUrl(result: unknown): string {
  if (!result || typeof result !== 'object') return ''
  const record = result as Record<string, unknown>
  const metadata =
    record.metadata && typeof record.metadata === 'object'
      ? (record.metadata as Record<string, unknown>)
      : null
  const nested =
    record.result && typeof record.result === 'object'
      ? (record.result as Record<string, unknown>)
      : null
  const candidates = [
    record.video_url,
    record.videoUrl,
    record.url,
    record.output_url,
    metadata?.url,
    nested?.video_url,
  ]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate)) return candidate
  }
  return ''
}

/** 轮询 Agnes 异步视频任务直到出片;返回真实成片地址。 */
async function waitForAgnesVideoUrl(
  taskId: string,
  signal: AbortSignal,
  onProgress: (status: string, elapsedMs: number) => void,
): Promise<string> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < VIDEO_POLL_MAX_MS) {
    if (signal.aborted) throw abortError()
    const res = await getAgnesVideoTask(taskId)
    if (!res.success) throw new Error(res.error || '视频任务查询失败')
    const task = res.data
    if (task.status === 'failed') throw new Error(task.error || '视频生成失败')
    const videoUrl = pickAgnesVideoUrl(task.result)
    if (videoUrl) return videoUrl
    onProgress(task.status, Date.now() - startedAt)
    await sleepWithSignal(VIDEO_POLL_INTERVAL_MS, signal)
  }
  throw new Error('视频生成超时，请稍后再试')
}

function useNodeField(node: CanvasNode, field: 'text' | 'prompt' | 'url') {
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const value = String(node.data[field] ?? '')
  const onChange = React.useCallback(
    (next: string) => store.setNodeData(node.id, { [field]: next }, { history: false }),
    [store, node.id, field],
  )
  return { value, onChange, beginEdit, endEdit }
}

function MediaPlaceholder({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-md bg-muted/50 px-2 text-center text-size-caption text-muted-foreground">
      {icon}
      <span>{text}</span>
    </div>
  )
}

/** 媒体节点正文:文本/脚本/图片/视频/音频的跨端同构编辑面,支持真实上传、AI 生图与下载 */
export function CanvasMediaNodeBody({ node }: { node: CanvasNode }) {
  const { store } = useCanvasWorkbench()
  const text = useNodeField(node, 'text')
  const prompt = useNodeField(node, 'prompt')
  const url = useNodeField(node, 'url')
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const videoAbortRef = React.useRef<AbortController | null>(null)
  const [busy, setBusy] = React.useState<MediaBusy>(null)
  const [generateNote, setGenerateNote] = React.useState('')
  const displayUrl = normalizeMediaUrl(url.value)
  const remoteStatus = typeof node.data.status === 'string' ? node.data.status : ''
  const remoteError = typeof node.data.error === 'string' ? node.data.error : ''
  const remoteStartedAt =
    typeof node.data.startedAt === 'number' && Number.isFinite(node.data.startedAt)
      ? node.data.startedAt
      : null
  const [elapsedNow, setElapsedNow] = React.useState(() => Date.now())

  React.useEffect(() => {
    if (remoteStatus !== 'generating') return
    setElapsedNow(Date.now())
    const timer = window.setInterval(() => setElapsedNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [remoteStatus])

  React.useEffect(
    () => () => {
      videoAbortRef.current?.abort()
    },
    [],
  )

  if (node.type === 'text' || node.type === 'script') {
    return (
      <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col">
        <Textarea
          value={text.value}
          onChange={(e) => text.onChange(e.target.value)}
          onFocus={text.beginEdit}
          onBlur={text.endEdit}
          placeholder={node.type === 'script' ? '写下剧本、分镜提纲…' : '写下文字内容或提示词…'}
          className="h-full min-h-0 flex-1 resize-none border-0 bg-transparent p-0 text-label leading-relaxed shadow-none focus-visible:ring-0"
        />
      </div>
    )
  }

  const mediaType: MediaNodeType =
    node.type === 'video' ? 'video' : node.type === 'audio' ? 'audio' : 'image'
  const isImage = mediaType === 'image'
  const isVideo = mediaType === 'video'
  const remoteGenerating = remoteStatus === 'generating'
  const remoteFailed = remoteStatus === 'failed'
  const remoteElapsed = formatElapsed(Math.max(0, elapsedNow - (remoteStartedAt ?? elapsedNow)))
  // CSP media-src 只放行同源与 blob:,外部音视频直链必须走 /api/media/stream(支持 Range/seek)。
  const streamUrl = isVideo || mediaType === 'audio' ? toMediaStreamUrl(displayUrl) : displayUrl

  const handleUploadClick = () => {
    if (busy) return
    fileInputRef.current?.click()
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > MAX_MEDIA_UPLOAD_BYTES) {
      toast.error('素材超过 100MB,请压缩后再上传')
      return
    }
    setBusy('upload')
    try {
      const res = await uploadFileMultipart(file, { maxSize: MAX_MEDIA_UPLOAD_BYTES })
      if (!res.success) throw new Error(res.error ?? '上传失败')
      store.setNodeData(node.id, {
        url: normalizeMediaUrl(resolveFileUrl(res.data.path)),
        filename: res.data.name,
        mimeType: res.data.mimeType,
        source: 'upload',
      })
      toast.success(`已上传 ${res.data.name}`)
    } catch (error) {
      toast.error(errorMessageOr(error, '素材上传失败'))
    } finally {
      setBusy(null)
    }
  }

  const handleGenerateImage = async () => {
    const trimmed = prompt.value.trim()
    if (!trimmed) {
      toast.error('先写下想生成的画面描述')
      return
    }
    if (busy) return
    setBusy('generate')
    try {
      const res = await generateImage({ prompt: trimmed, size: '1024x1024' })
      if (!res.success) throw new Error(res.error ?? '生成失败')
      store.setNodeData(node.id, {
        url: normalizeMediaUrl(res.data.imageUrl),
        prompt: trimmed,
        filename: `ai-image-${Date.now()}.png`,
        mimeType: 'image/png',
        source: 'ai',
      })
      toast.success('图片已生成并填入节点')
    } catch (error) {
      toast.error(errorMessageOr(error, 'AI 生图失败'))
    } finally {
      setBusy(null)
    }
  }

  const handleGenerateVideo = async () => {
    const trimmed = prompt.value.trim()
    if (!trimmed) {
      toast.error('先写下想生成的视频描述')
      return
    }
    if (busy) return
    setBusy('generate')
    setGenerateNote('AI 正在提交视频任务…')
    const controller = new AbortController()
    videoAbortRef.current = controller
    try {
      const res = await generateAgnesVideo({
        prompt: trimmed,
        model: 'agnes-video-2.5-flash',
        mode: 'text',
        size: '720P',
      })
      if (!res.success) throw new Error(res.error ?? '视频任务创建失败')
      const taskId = res.data?.taskId
      if (!taskId) throw new Error('视频任务创建失败: 未返回任务编号')
      const videoUrl = await waitForAgnesVideoUrl(
        taskId,
        controller.signal,
        (status, elapsedMs) => {
          if (!controller.signal.aborted) {
            const phase = status === 'pending' ? '排队中' : '生成中'
            setGenerateNote(`AI 正在生成视频 · ${phase} ${formatElapsed(elapsedMs)}`)
          }
        },
      )
      store.setNodeData(node.id, {
        url: normalizeMediaUrl(videoUrl),
        prompt: trimmed,
        filename: `ai-video-${Date.now()}.mp4`,
        mimeType: 'video/mp4',
        source: 'ai',
      })
      toast.success('视频已生成并填入节点')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      toast.error(errorMessageOr(error, 'AI 生视频失败'))
    } finally {
      videoAbortRef.current = null
      setGenerateNote('')
      setBusy(null)
    }
  }

  const handleGeneratePrompt = () => {
    void (isVideo ? handleGenerateVideo() : handleGenerateImage())
  }

  const handleDownload = async () => {
    if (!displayUrl || busy) return
    setBusy('download')
    try {
      let blob: Blob
      if (displayUrl.startsWith('/')) {
        const resp = await fetch(displayUrl)
        if (!resp.ok) throw new Error(`下载失败(${resp.status})`)
        blob = await resp.blob()
      } else {
        blob = await fetchMediaDownload(displayUrl)
      }
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const storedName = String(node.data.filename ?? '').trim()
      link.href = objectUrl
      link.download = storedName || `${node.title}.${MEDIA_FALLBACK_EXT[mediaType]}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (error) {
      toast.error(errorMessageOr(error, '下载失败'))
    } finally {
      setBusy(null)
    }
  }

  const busyLabel =
    busy === 'generate'
      ? isVideo
        ? 'AI 正在生成视频…'
        : 'AI 正在生成图片…'
      : busy === 'upload'
        ? '正在上传素材…'
        : ''

  return (
    <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col gap-1.5">
      <div className="relative flex min-h-16 flex-1 overflow-hidden rounded-md bg-muted/40">
        {isImage &&
          (displayUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={displayUrl}
              alt={node.title}
              draggable={false}
              className="h-full w-full bg-muted/40 object-contain"
            />
          ) : (
            <MediaPlaceholder
              icon={<ImageIcon className="h-5 w-5" />}
              text="AI 生图或上传图片即预览"
            />
          ))}
        {isVideo &&
          (displayUrl ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video
              src={streamUrl}
              controls
              preload="metadata"
              className="h-full w-full bg-black object-contain"
              onLoadedMetadata={(e) => {
                const el = e.currentTarget
                if (el.duration > 0 && el.currentTime === 0) {
                  try {
                    el.currentTime = Math.min(0.2, el.duration * 0.05)
                  } catch {
                    // 个别浏览器在元数据阶段禁止 seek，保持首帧即可
                  }
                }
              }}
            />
          ) : (
            <MediaPlaceholder
              icon={<Video className="h-5 w-5" />}
              text="AI 生视频或上传视频即预览"
            />
          ))}
        {mediaType === 'audio' && (
          <div className="flex w-full items-center gap-2 p-2">
            <Music className="h-4 w-4 shrink-0 text-muted-foreground" />
            {displayUrl ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <audio src={streamUrl} controls className="w-full" />
            ) : (
              <span className="text-size-caption text-muted-foreground">
                上传音频或粘贴地址即播放
              </span>
            )}
          </div>
        )}
        {busy && busy !== 'download' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/80 text-size-caption text-muted-foreground">
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
            <span className="px-3 text-center">{generateNote || busyLabel}</span>
          </div>
        )}
        {!busy && remoteGenerating && (
          <div
            data-testid="canvas-media-generating"
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 bg-background/85 px-3 text-center text-size-caption text-muted-foreground backdrop-blur-[1px]"
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
              {isVideo ? 'AI 正在生成视频…' : 'AI 正在生成图片…'}
            </span>
            <span>已用时 {remoteElapsed} · 画布实时同步</span>
          </div>
        )}
        {!busy && remoteFailed && !displayUrl && (
          <div
            data-testid="canvas-media-failed"
            role="status"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-background/90 px-3 text-center text-size-caption"
          >
            <span className="font-medium text-destructive">生成失败</span>
            <span className="line-clamp-3 break-words text-muted-foreground">
              {remoteError || '可重新输入描述后再试一次'}
            </span>
          </div>
        )}
      </div>

      {isImage || isVideo ? (
        <div className="flex items-center gap-1.5">
          <Input
            value={prompt.value}
            onChange={(e) => prompt.onChange(e.target.value)}
            onFocus={prompt.beginEdit}
            onBlur={prompt.endEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleGeneratePrompt()
              }
            }}
            placeholder={isVideo ? '描述镜头，点右侧 AI 生视频' : '描述画面，点右侧 AI 生图'}
            className="h-7 min-w-0 flex-1 text-size-caption"
          />
          <Button
            type="button"
            size="xs"
            variant="secondary"
            disabled={busy !== null || remoteGenerating}
            onClick={handleGeneratePrompt}
            className="shrink-0"
          >
            {busy === 'generate' ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isVideo ? 'AI 生视频' : 'AI 生图'}
          </Button>
        </div>
      ) : (
        <Input
          value={prompt.value}
          onChange={(e) => prompt.onChange(e.target.value)}
          onFocus={prompt.beginEdit}
          onBlur={prompt.endEdit}
          placeholder={isVideo ? '镜头 / 画面描述' : '声音 / 配乐描述'}
          className="h-7 text-size-caption"
        />
      )}

      <div className="flex items-center gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept={MEDIA_ACCEPT[mediaType]}
          className="hidden"
          onChange={(e) => void handleFileChange(e)}
        />
        <Button
          type="button"
          size="xs"
          variant="secondary"
          disabled={busy !== null}
          onClick={handleUploadClick}
          className="min-w-0 flex-1"
        >
          {busy === 'upload' ? (
            <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          {displayUrl
            ? isImage
              ? '上传新图'
              : isVideo
                ? '上传新视频'
                : '上传新音频'
            : isImage
              ? '上传图片'
              : isVideo
                ? '上传视频'
                : '上传音频'}
        </Button>
        {displayUrl && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={busy !== null}
            onClick={() => void handleDownload()}
            className="shrink-0"
          >
            {busy === 'download' ? (
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            下载
          </Button>
        )}
      </div>

      <Input
        value={url.value}
        onChange={(e) => url.onChange(e.target.value)}
        onFocus={url.beginEdit}
        onBlur={url.endEdit}
        placeholder="或粘贴素材地址 https://…"
        className="h-7 text-size-caption"
      />
    </div>
  )
}
