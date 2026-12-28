// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { PreviewErrorCard } from '@/components/file-preview/preview-error-card'
import { isPcmAudioExt, pcmAudioBlobToWavBlob } from '@/lib/pcm-audio-preview'
import { decodedAudioBlobToWavBlob, isDecodeAudioExt } from '@/lib/audio-decode-preview'
import { rasterFailureOf, type RasterPreviewFailure } from '@/lib/raster-preview'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { cn } from '@/lib/utils'

interface DecodedAudioPlayerProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
  /** 父级已取到的原文件字节;传入后不再重复请求,供结构信息卡内嵌播放复用。 */
  readonly bytes?: Uint8Array
  /** 是否显示文件名(结构信息卡已有标题,传 false)。 */
  readonly showName?: boolean
}

function isEncodedAudioExt(ext: string): boolean {
  return isPcmAudioExt(ext) || isDecodeAudioExt(ext)
}

/**
 * 非浏览器原生 PCM / 压缩音频统一播放器:
 * 取字节 → 内存转 16-bit PCM WAV Blob → 交给同一个 `<audio>` 控件播放。
 */
export function DecodedAudioPlayer({
  src,
  name,
  ext,
  className,
  bytes,
  showName = true,
}: DecodedAudioPlayerProps) {
  const t = useTranslations('a11y')
  const [state, setState] = useState<{
    sourceKey: string
    status: 'loading' | 'ready' | 'error'
    url?: string
    failure?: RasterPreviewFailure
  }>({ sourceKey: '', status: 'loading' })
  const urlRef = useRef<string | null>(null)
  const normalizedExt = ext.replace(/^\./, '').toLowerCase()
  const sourceKey = `${src}|${normalizedExt}|${bytes?.byteLength ?? 0}`

  useEffect(() => {
    if (!isEncodedAudioExt(normalizedExt)) return
    let cancelled = false
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
    setState({ sourceKey, status: 'loading' })
    void (async () => {
      try {
        let source: Blob
        if (bytes) {
          const copy = new Uint8Array(bytes.byteLength)
          copy.set(bytes)
          source = new Blob([copy.buffer])
        } else {
          const fetched = await fetchPreviewBytes(src)
          const copy = new Uint8Array(fetched.byteLength)
          copy.set(fetched)
          source = new Blob([copy.buffer])
        }
        const wav = isPcmAudioExt(normalizedExt)
          ? await pcmAudioBlobToWavBlob(source, normalizedExt)
          : await decodedAudioBlobToWavBlob(source, normalizedExt)
        const objectUrl = URL.createObjectURL(wav)
        if (cancelled) {
          URL.revokeObjectURL(objectUrl)
          return
        }
        urlRef.current = objectUrl
        setState({ sourceKey, status: 'ready', url: objectUrl })
      } catch (error) {
        if (!cancelled) setState({ sourceKey, status: 'error', failure: rasterFailureOf(error) })
      }
    })()
    return () => {
      cancelled = true
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = null
      }
    }
  }, [src, normalizedExt, bytes, sourceKey])

  const stateForCurrent = state.sourceKey === sourceKey ? state : null
  if (stateForCurrent?.status === 'error') {
    return (
      <div className={cn('flex flex-col gap-2', showName && 'rounded-md bg-muted p-3', className)}>
        {showName ? <p className="truncate text-body">{name}</p> : null}
        <PreviewErrorCard
          failure={stateForCurrent.failure ?? 'failed'}
          ext={normalizedExt}
          href={src}
        />
      </div>
    )
  }
  if (stateForCurrent?.status !== 'ready') {
    return (
      <div className={cn('flex flex-col gap-2', showName && 'rounded-md bg-muted p-3', className)}>
        {showName ? <p className="truncate text-body">{name}</p> : null}
        <p role="status" className="text-body text-muted-foreground">
          正在解码音频…
        </p>
      </div>
    )
  }
  return (
    <div className={cn('flex flex-col gap-2', showName && 'rounded-md bg-muted p-3', className)}>
      {showName ? <p className="truncate text-body">{name}</p> : null}
      {/* 纯音频无字幕轨可挂(jsx-a11y 规则按 <audio> 一刀切);浏览器原生控件承担播放状态。 */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio controls preload="metadata" src={stateForCurrent.url} className="w-full">
        {t('videoLoadFailed')}
      </audio>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
