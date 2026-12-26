// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Download, Loader2, RotateCcw } from 'lucide-react'
import { fetchApi, fetchRaw } from '@/lib/api'
import { downloadBlob } from '@/lib/download'
import { formatDateTimeWithSeconds } from '@/lib/format'
import { TapTarget, Button } from '@ihui/ui-react'
import { formatFileSize } from '@ihui/shared/utils/format'
import { toast } from '@/components/common'

/**
 * 文件版本历史(2026-11-28 立)。
 *
 * 版本链的读侧:同一 fileId 下每次「保存 AI 修订稿」追加一行,旧 blob 不删,
 * 这里按 version 倒序列出并允许下载任一旧版本 —— 审稿人需要对照"改之前长什么样"。
 * 只展示服务端已剥掉 path 的元数据(serializeFileVersion 口径),不拼磁盘路径。
 */
interface VersionRow {
  id: string
  version: number
  size: number
  changeLog: string | null
  createdAt: string
}

const formatBytes = formatFileSize

export function FileVersionHistory({
  fileId,
  name,
  onRestored,
}: {
  fileId: string
  name?: string
  /** 恢复旧版本成功后把旧版本字节交给查看器，立即刷新当前预览。 */
  onRestored?: (blob: Blob, version: number) => void
}) {
  const t = useTranslations('docs.projectFiles')
  const [rows, setRows] = React.useState<VersionRow[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [downloading, setDownloading] = React.useState<number | null>(null)
  const [restoring, setRestoring] = React.useState<number | null>(null)

  const load = React.useCallback(async () => {
    setFailed(false)
    const res = await fetchApi<{ list?: VersionRow[] }>(
      `/api/workspace/files/${encodeURIComponent(fileId)}/versions`,
    )
    if (!res.success) throw new Error(res.error || 'VERSIONS_FAILED')
    return res.data?.list ?? []
  }, [fileId])

  React.useEffect(() => {
    let cancelled = false
    setRows(null)
    void load()
      .then((list) => {
        if (!cancelled) setRows(list)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [load])

  const download = async (row: VersionRow) => {
    setDownloading(row.version)
    try {
      const blob = await fetchRaw(
        `/api/workspace/files/${encodeURIComponent(fileId)}/versions/${row.version}/content`,
      )
      downloadBlob(blob, name ? `${name}-v${row.version}` : `v${row.version}`)
    } catch {
      // 下载失败不弹窗打断阅读:按钮回弹即可,用户可重试
    } finally {
      setDownloading(null)
    }
  }

  const restore = async (row: VersionRow) => {
    if (restoring !== null) return
    setRestoring(row.version)
    try {
      // 恢复不是覆盖历史：把旧版本字节追加成一条最新版本，旧版本仍完整保留。
      const oldBlob = await fetchRaw(
        `/api/workspace/files/${encodeURIComponent(fileId)}/versions/${row.version}/content`,
      )
      const mimeType = oldBlob.type || 'application/octet-stream'
      const fileName = name || `v${row.version}`
      let restoredVersion: number | null = null
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const form = new FormData()
          form.append('changeLog', t('versionRestoreLog', { version: row.version }))
          form.append('file', new File([oldBlob], fileName, { type: mimeType }))
          const result = await fetchApi<{ version?: { version: number } }>(
            `/api/workspace/files/${encodeURIComponent(fileId)}/versions`,
            { method: 'POST', body: form },
          )
          if (result.success) {
            restoredVersion = result.data?.version?.version ?? 0
            break
          }
        } catch {
          // 并发保存撞版本号或网络抖动时重试
        }
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
        }
      }
      if (restoredVersion === null) throw new Error('VERSION_RESTORE_FAILED')
      onRestored?.(oldBlob, restoredVersion)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ihui:project-files-changed'))
      }
      toast.success(t('versionRestoreSuccess', { version: restoredVersion }))
      try {
        setRows(await load())
      } catch {
        // 列表刷新失败不回滚已成功的恢复，用户可手动重试加载
      }
    } catch {
      toast.error(t('versionRestoreFailed'))
    } finally {
      setRestoring(null)
    }
  }

  if (failed) {
    return (
      <div className="font-[weight:inherit] flex flex-col items-center gap-3 py-10 text-body text-muted-foreground">
        <span>{t('versionLoadFailed')}</span>
        <Button
          variant="bare"
          type="button"
          onClick={() => {
            setRows(null)
            void load()
              .then(setRows)
              .catch(() => setFailed(true))
          }}
          className="h-auto rounded-md border border-line-divider px-3 py-1.5 hover:bg-muted"
        >
          {t('retry')}
        </Button>
      </div>
    )
  }

  if (rows === null) {
    return (
      <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-10 text-body text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <p className="font-[weight:inherit] py-10 text-center text-body text-muted-foreground">
        {t('versionEmpty')}
      </p>
    )
  }

  return (
    <ul
      className="rounded-lg border border-line-container space-y-2"
      data-testid="file-version-list"
    >
      {rows.map((row, index) => (
        <li
          key={row.id}
          className="font-[weight:inherit] flex items-center gap-3 px-4 py-3 text-body"
        >
          <span className="shrink-0 rounded bg-violet-100 px-2 py-0.5 text-label font-semibold text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
            v{row.version}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate">{row.changeLog || '—'}</p>
            <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground">
              {formatBytes(row.size)} · {formatDateTimeWithSeconds(row.createdAt, { locale: null })}
            </p>
          </div>
          {index > 0 ? (
            <TapTarget
              type="button"
              onClick={() => void restore(row)}
              disabled={restoring !== null || downloading !== null}
              aria-label={`${t('versionRestore')} v${row.version}`}
              data-testid={`file-version-restore-${row.version}`}
              data-tooltip={restoring === row.version ? t('versionRestoring') : t('versionRestore')}
              className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-50"
            >
              {restoring === row.version ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
            </TapTarget>
          ) : null}
          <TapTarget
            type="button"
            onClick={() => void download(row)}
            disabled={downloading === row.version || restoring !== null}
            aria-label={`${t('versionDownload')} v${row.version}`}
            data-tooltip={t('versionDownload')}
            className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            {downloading === row.version ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </TapTarget>
        </li>
      ))}
    </ul>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
