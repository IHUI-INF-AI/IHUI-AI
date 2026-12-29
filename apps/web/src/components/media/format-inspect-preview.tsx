// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { FileSearch } from 'lucide-react'
import { Loading, Button, Input } from '@ihui/ui-react'
import { rnRadius } from '@ihui/design-tokens'
import {
  inspectAdvancedFormat,
  type InspectImage,
  type InspectResult,
  type MidiInspectData,
} from '@/lib/format-inspect'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { isDecodeAudioExt } from '@/lib/audio-decode-preview'
import { DecodedAudioPlayer } from './decoded-audio-player'
import { cn } from '@/lib/utils'

interface FormatInspectPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

function MidiRoll({ midi }: { readonly midi: MidiInspectData }) {
  const notes = midi.notes.slice(0, 1200)
  if (notes.length === 0) {
    return (
      <p className="text-label text-muted-foreground">
        该 MIDI 文件没有音符事件，仅包含元数据或空轨道。
      </p>
    )
  }
  const minPitch = Math.max(0, Math.min(...notes.map((n) => n.pitch)) - 2)
  const maxPitch = Math.min(127, Math.max(...notes.map((n) => n.pitch)) + 2)
  const pitchSpan = Math.max(1, maxPitch - minPitch + 1)
  const height = 320
  const width = 1000
  const rowHeight = height / pitchSpan
  const tickSpan = Math.max(1, midi.durationTicks)
  const notesByTrack = new Map<number, typeof notes>()
  for (const note of notes) {
    const list = notesByTrack.get(note.track) ?? []
    list.push(note)
    notesByTrack.set(note.track, list)
  }
  const tracks = Array.from(notesByTrack.keys()).sort((a, b) => a - b)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
        <span className="font-medium text-foreground">钢琴卷帘</span>
        <span>
          横轴时间 · 纵轴音高 · 共 {notes.length} 个音符
          {midi.totalNotes > notes.length ? `（仅绘制前 ${notes.length} 个）` : ''}
        </span>
      </div>
      <div className="overflow-x-auto rounded-md border border-line-container bg-background p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[320px] min-w-[720px] w-full"
          role="img"
          aria-label="MIDI 钢琴卷帘"
        >
          {Array.from({ length: pitchSpan }, (_, i) => {
            const pitch = maxPitch - i
            const isBlack = [1, 3, 6, 8, 10].includes(pitch % 12)
            return (
              <rect
                key={`row:${pitch}`}
                x={0}
                y={i * rowHeight}
                width={width}
                height={rowHeight}
                className={isBlack ? 'fill-muted/50' : 'fill-transparent'}
              />
            )
          })}
          <g className="text-primary">
            {tracks.map((track, index) => {
              const trackNotes = notesByTrack.get(track) ?? []
              const perTrackOpacity = tracks.length > 1 ? 0.55 + (index % 3) * 0.15 : 0.9
              return trackNotes.map((note, noteIndex) => {
                const x = (note.start / tickSpan) * width
                const w = Math.max(2, (note.duration / tickSpan) * width)
                const y = (maxPitch - note.pitch) * rowHeight
                const h = Math.max(2, rowHeight - 1)
                const velocityOpacity =
                  Math.min(1, Math.max(0.35, note.velocity / 127)) * perTrackOpacity
                return (
                  <rect
                    key={`${track}:${noteIndex}`}
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={rnRadius.xs}
                    fill="currentColor"
                    opacity={velocityOpacity}
                  />
                )
              })
            })}
          </g>
        </svg>
      </div>
      <div className="flex flex-wrap gap-3 text-label text-muted-foreground">
        {tracks.map((track, index) => (
          <span key={track} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                'h-2 w-2 rounded-sm',
                index % 3 === 0
                  ? 'bg-primary'
                  : index % 3 === 1
                    ? 'bg-primary/70'
                    : 'bg-primary/50',
              )}
            />
            {midi.trackNames[track] ?? `轨道 ${track + 1}`}
          </span>
        ))}
      </div>
    </div>
  )
}

function InspectImageCanvas({ image }: { readonly image: InspectImage }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    if (!context) return
    const imageData = context.createImageData(image.width, image.height)
    imageData.data.set(image.pixels)
    context.putImageData(imageData, 0, 0)
  }, [image])
  return (
    <div className="flex flex-col gap-2 rounded-md border border-line-container bg-background p-3">
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span className="font-medium text-foreground">像素预览</span>
        <span>{image.note}</span>
      </div>
      <div className="flex justify-center overflow-auto rounded-md bg-muted/20 p-2">
        <canvas
          ref={canvasRef}
          className="mx-auto block h-auto max-h-[480px] w-auto max-w-full rounded-xs"
          role="img"
          aria-label={`图像像素预览 ${image.width} × ${image.height}`}
        />
      </div>
    </div>
  )
}

const NATIVE_AUDIO_MIME: Record<string, string> = {
  mka: 'audio/x-matroska',
  wma: 'audio/x-ms-wma',
  ape: 'audio/x-ape',
  wv: 'audio/wavpack',
}

/** 交给浏览器内核直接播放的容器音频（MKA 等），失败时降级提示。 */
function NativeInspectAudio({
  bytes,
  ext,
}: {
  readonly bytes: Uint8Array
  readonly ext: string
}) {
  const [url, setUrl] = React.useState<string | null>(null)
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => {
    setFailed(false)
    const copy = bytes.slice()
    const blob = new Blob([copy.buffer as ArrayBuffer], {
      type: NATIVE_AUDIO_MIME[ext] ?? 'application/octet-stream',
    })
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [bytes, ext])
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-line-container bg-background p-3">
      <p className="text-label font-medium text-foreground">直接播放（浏览器内核）</p>
      {url ? (
        <audio
          controls
          preload="metadata"
          src={url}
          className="w-full"
          onError={() => setFailed(true)}
        />
      ) : null}
      {failed ? (
        <p className="text-label text-muted-foreground">
          当前浏览器内核不支持该音频编码，可下载后使用本地播放器播放。
        </p>
      ) : null}
    </div>
  )
}

/** 高级格式信息卡/结构预览:EXR/JP2/JXL/CHM/DjVu/WPD/HWP/DMG/WMA/APE/AMR/MKA/MIDI/TORRENT 共用。 */
export function FormatInspectPreview({ src, name, ext, className }: FormatInspectPreviewProps) {
  const [result, setResult] = React.useState<InspectResult | null>(null)
  const [bytes, setBytes] = React.useState<Uint8Array | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [password, setPassword] = React.useState('')
  const [passwordInput, setPasswordInput] = React.useState('')

  React.useEffect(() => {
    setPassword('')
    setPasswordInput('')
  }, [src, ext])

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setResult(null)
    setBytes(null)
    setError(null)
    setLoading(true)
    void (async () => {
      try {
        const loaded = await fetchPreviewBytes(src, controller.signal)
        const parsed = await inspectAdvancedFormat(ext, loaded, password || undefined)
        if (disposed || controller.signal.aborted) return
        setBytes(loaded)
        setResult(parsed)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '文件结构解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src, ext, password])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在解析 {name}…</p>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">文件解析失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '文件可能已损坏或不是受支持的格式'}
        </p>
        <a
          className="text-label text-primary underline underline-offset-4"
          href={src}
          download={name}
        >
          下载原文件
        </a>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted/20 p-4', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <FileSearch className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
          {ext.toUpperCase()} 结构预览
        </span>
        <span className="font-medium text-foreground">{name}</span>
        <span className="ml-auto">只读解析 · 不执行任何脚本</span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-heading font-medium text-foreground">{result.title}</p>
        <p className="text-label text-muted-foreground">{result.subtitle}</p>
      </div>
      {result.needsPassword ? (
        <form
          className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-background p-3"
          onSubmit={(event) => {
            event.preventDefault()
            const candidate = passwordInput.trim()
            if (candidate) setPassword(candidate)
          }}
        >
          <Input
            type="password"
            value={passwordInput}
            onChange={(event) => setPasswordInput(event.target.value)}
            placeholder={result.wrongPassword ? '密码不正确，请重新输入' : '请输入文档密码'}
            aria-label="WordPerfect 文档密码"
            className="max-w-xs"
            autoComplete="off"
          />
          <Button type="submit" size="sm" disabled={!passwordInput.trim()}>
            解锁正文
          </Button>
        </form>
      ) : null}
      {isDecodeAudioExt(ext) && bytes ? (
        <div className="rounded-md border border-line-container bg-background p-3">
          <DecodedAudioPlayer src={src} name={name} ext={ext} bytes={bytes} showName={false} />
        </div>
      ) : null}
      {result.nativeAudioExt && bytes && !isDecodeAudioExt(ext) ? (
        <NativeInspectAudio bytes={bytes} ext={result.nativeAudioExt} />
      ) : null}
      {result.document ? (
        <div className="flex flex-col gap-3 rounded-md border border-line-container bg-background p-3">
          <p className="text-label font-medium text-foreground">文档正文</p>
          {result.document.paragraphs.length > 0 ? (
            <div className="whitespace-pre-wrap break-words text-body leading-relaxed text-foreground">
              {result.document.paragraphs.slice(0, 300).join('\n\n')}
            </div>
          ) : null}
          {result.document.tables.slice(0, 20).map((table, tableIndex) => (
            <div key={tableIndex} className="overflow-auto rounded-md border border-line-container">
              <table className="w-full border-collapse text-left text-label">
                <tbody>
                  {table.slice(0, 80).map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.slice(0, 20).map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="whitespace-pre-wrap border-b border-r border-line-container/60 px-2 py-1.5 align-top text-body"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ) : null}
      {result.fields.length > 0 ? (
        <dl className="grid gap-2 rounded-md border border-line-container bg-background p-3 sm:grid-cols-2 lg:grid-cols-3">
          {result.fields.map((field) => (
            <div key={field.label} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-label text-muted-foreground">{field.label}</dt>
              <dd className="break-words text-body text-foreground">{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {result.image ? <InspectImageCanvas image={result.image} /> : null}
      {result.midi ? (
        <div className="rounded-md border border-line-container bg-background p-3">
          <MidiRoll midi={result.midi} />
        </div>
      ) : null}
      {result.sections.map((section) => (
        <div
          key={section.title}
          className="flex flex-col gap-2 rounded-md border border-line-container bg-background p-3"
        >
          <p className="text-label font-medium text-foreground">{section.title}</p>
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full border-collapse text-left text-label">
              <thead className="sticky top-0 bg-muted/90">
                <tr>
                  {section.columns.map((column) => (
                    <th
                      key={column}
                      className="whitespace-nowrap border-b border-line-container px-2 py-1.5 font-medium text-foreground"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="border-b border-line-container/60 px-2 py-1.5 align-top text-body"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
