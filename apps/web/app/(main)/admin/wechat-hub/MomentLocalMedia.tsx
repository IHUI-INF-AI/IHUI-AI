// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 朋友圈本地媒体面板：只在动态有真实本地目录时显示，按需拉列表和二进制；
 * 不自动加载全部动态，图片加载失败只显示文件名，不补占位图。
 * 视频按需单独加载，避免点开面板就把整段视频拉进内存。
 */

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Image as ImageIcon, Play } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import type { WechatMomentMediaFileView } from '@ihui/types'
import { formatBytes } from '@/lib/format'
import { wechatHubApi } from './wechat-hub-api'
type TFn = (key: string, values?: Record<string, string | number>) => string

export default function MomentLocalMedia({
  accountId,
  momentId,
}: {
  accountId: string
  momentId: string
}) {
  const t = useTranslations('admin.wechatMomentMedia') as unknown as TFn
  const [files, setFiles] = React.useState<WechatMomentMediaFileView[] | null>(null)
  const [urls, setUrls] = React.useState<Record<string, string>>({})
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [loadingName, setLoadingName] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const objectUrls = React.useRef<string[]>([])
  const generation = React.useRef(0)

  React.useEffect(() => {
    return () => {
      generation.current += 1
      for (const url of objectUrls.current) URL.revokeObjectURL(url)
    }
  }, [])

  function clearObjectUrls(): void {
    for (const url of objectUrls.current) URL.revokeObjectURL(url)
    objectUrls.current = []
    setUrls({})
  }

  function close(): void {
    generation.current += 1
    setOpen(false)
    setLoadingName(null)
    clearObjectUrls()
  }

  async function loadFile(file: WechatMomentMediaFileView): Promise<void> {
    const current = generation.current
    setLoadingName(file.name)
    try {
      const blob = await wechatHubApi.fetchMomentMediaBlob(accountId, momentId, file.name)
      if (current !== generation.current) return
      const url = URL.createObjectURL(blob)
      objectUrls.current.push(url)
      setUrls((previous) => ({ ...previous, [file.name]: url }))
    } catch {
      // 单个文件读不到就保留文件名和大小，不拿别的图或占位图顶替。
    } finally {
      if (current === generation.current) setLoadingName(null)
    }
  }

  async function load(): Promise<void> {
    const current = generation.current + 1
    generation.current = current
    setOpen(true)
    setLoading(true)
    setLoadingName(null)
    setError(null)
    clearObjectUrls()
    try {
      const list = await wechatHubApi.fetchMomentMediaList(accountId, momentId)
      if (current !== generation.current) return
      setFiles(list)
      const next: Record<string, string> = {}
      for (const file of list) {
        if (!file.contentType.startsWith('image/')) continue
        try {
          const blob = await wechatHubApi.fetchMomentMediaBlob(accountId, momentId, file.name)
          if (current !== generation.current) return
          const url = URL.createObjectURL(blob)
          objectUrls.current.push(url)
          next[file.name] = url
        } catch {
          // 单张图读不到就保留文件名，不拿别的图或占位图顶替。
        }
      }
      setUrls(next)
    } catch (e) {
      if (current !== generation.current) return
      setFiles(null)
      clearObjectUrls()
      setError(toFriendlyOr(e, t('readFailed')))
    } finally {
      if (current === generation.current) setLoading(false)
    }
  }

  return (
    <div className="mt-2">
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          if (open) {
            close()
            return
          }
          void load()
        }}
        disabled={loading}
      >
        {loading ? (
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
        ) : (
          <ImageIcon className="mr-2 h-4 w-4" />
        )}
        <span>{t('title')}</span>
      </Button>
      {open ? (
        <div className="mt-2 space-y-2 p-2">
          {error ? <p className="font-[weight:inherit] text-label text-danger">{error}</p> : null}
          {!loading && files?.length === 0 ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">{t('empty')}</p>
          ) : null}
          {files && files.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {files.map((file) => {
                const url = urls[file.name]
                const isVideo = file.contentType.startsWith('video/')
                if (url && isVideo) {
                  return (
                    <div key={file.name} className="col-span-3">
                      {/* 本地缓存视频没有字幕轨，不放空的假字幕文件。 */}
                      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                      <video
                        src={url}
                        aria-label={file.name}
                        controls
                        preload="metadata"
                        className="max-h-80 w-full rounded-md bg-black"
                      />
                    </div>
                  )
                }
                if (url) {
                  return (
                    <a
                      aria-label={t('viewImage', { name: file.name })}
                      key={file.name}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-md"
                    >
                      <img
                        src={url}
                        alt={file.name}
                        loading="lazy"
                        className="h-20 w-full object-cover"
                      />
                    </a>
                  )
                }
                return (
                  <div
                    key={file.name}
                    className="font-[weight:inherit] flex min-h-20 flex-col justify-center rounded-md p-1 text-label"
                  >
                    <span className="break-all text-muted-foreground">{file.name}</span>
                    <span className="mt-1 text-muted-foreground">
                      {Number.isFinite(file.size) && file.size > 0
                        ? formatBytes(file.size, { group: false, digits: 1 })
                        : t('unknownSize')}
                    </span>
                    {isVideo ? (
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        className="mt-1 inline-flex items-center gap-1 self-start text-primary hover:underline disabled:opacity-50"
                        onClick={() => void loadFile(file)}
                        disabled={loadingName === file.name}
                      >
                        {loadingName === file.name ? (
                          <Loading iconOnly size="md" className="h-3 w-3" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                        <span>{loadingName === file.name ? t('loading') : t('loadVideo')}</span>
                      </Button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
