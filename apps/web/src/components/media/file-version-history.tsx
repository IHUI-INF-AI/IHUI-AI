// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Download, FileDiff, RotateCcw, X } from 'lucide-react'
import { fetchApi, fetchRaw } from '@/lib/api'
import { downloadBlob } from '@/lib/download'
import { formatDateTimeWithSeconds } from '@/lib/format'
import { Loading, TapTarget, Button } from '@ihui/ui-react'
import { formatFileSize } from '@ihui/shared/utils/format'
import { toast } from '@/components/common'
import { compareDocxDocuments } from '@/lib/docx-track-changes'
import { previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import { diffVersionLines, type VersionTextChange } from '@/lib/version-diff'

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

interface VersionCompareView {
  fromVersion: number
  toVersion: number
  inserted: number
  deleted: number
  unchanged: number
  changes: VersionTextChange[]
  download?: { blob: Blob; name: string }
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
  const [comparing, setComparing] = React.useState<number | null>(null)
  const [compareError, setCompareError] = React.useState('')
  const [compareView, setCompareView] = React.useState<VersionCompareView | null>(null)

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

  const compare = async (row: VersionRow) => {
    const latest = rows?.[0]
    if (!latest || latest.version === row.version || comparing !== null) return
    setComparing(row.version)
    setCompareError('')
    setCompareView(null)
    try {
      const [oldBlob, latestBlob] = await Promise.all([
        fetchRaw(`/api/workspace/files/${encodeURIComponent(fileId)}/versions/${row.version}/content`),
        fetchRaw(
          `/api/workspace/files/${encodeURIComponent(fileId)}/versions/${latest.version}/content`,
        ),
      ])
      const ext = previewExtOf(name || '')
      if (ext === 'docx') {
        const result = await compareDocxDocuments(
          new Uint8Array(await oldBlob.arrayBuffer()),
          new Uint8Array(await latestBlob.arrayBuffer()),
          { author: t('versionCompareAuthor') },
        )
        if (result.reason || !result.bytes) {
          setCompareError(
            result.reason ? t('versionCompareUnsupported') : t('versionCompareFailed'),
          )
          return
        }
        const bytes = new Uint8Array(result.bytes.byteLength)
        bytes.set(result.bytes)
        setCompareView({
          fromVersion: row.version,
          toVersion: latest.version,
          inserted: result.inserted,
          deleted: result.deleted,
          unchanged: result.unchanged,
          changes: result.changes.map((change) => ({
            id: change.id,
            kind: change.kind,
            text: change.text,
          })),
          download: {
            blob: new Blob([bytes], {
              type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            }),
            name: `${(name || '文档').replace(/\.docx$/i, '')}-v${row.version}对比v${latest.version}.docx`,
          },
        })
        return
      }
      const kind = previewKindOf(ext)
      if (kind === 'text' || kind === 'delimited' || ext === 'ibase') {
        const [beforeText, afterText] = await Promise.all([oldBlob.text(), latestBlob.text()])
        const diff = diffVersionLines(beforeText, afterText)
        setCompareView({
          fromVersion: row.version,
          toVersion: latest.version,
          ...diff,
        })
        return
      }
      setCompareError(t('versionCompareUnsupported'))
    } catch {
      setCompareError(t('versionCompareFailed'))
    } finally {
      setComparing(null)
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
        <Loading iconOnly size="md" className="h-4 w-4" />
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
    <div className="space-y-2">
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
            <Button
              variant="bare"
              size="icon-2xs"
              type="button"
              onClick={() => void compare(row)}
              disabled={comparing !== null || restoring !== null || downloading !== null}
              aria-label={`${t('versionCompareButton')} v${row.version}`}
              data-testid={`file-version-compare-${row.version}`}
              data-tooltip={
                comparing === row.version ? t('versionCompareLoading') : t('versionCompareButton')
              }
              className="shrink-0 text-muted-foreground hover:bg-muted disabled:opacity-50"
            >
              {comparing === row.version ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <FileDiff className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          {index > 0 ? (
            <Button
              variant="bare"
              size="icon-2xs"
              type="button"
              onClick={() => void restore(row)}
              disabled={restoring !== null || downloading !== null}
              aria-label={`${t('versionRestore')} v${row.version}`}
              data-testid={`file-version-restore-${row.version}`}
              data-tooltip={restoring === row.version ? t('versionRestoring') : t('versionRestore')}
              className="shrink-0 text-muted-foreground hover:bg-muted disabled:opacity-50"
            >
              {restoring === row.version ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
            </Button>
          ) : null}
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={() => void download(row)}
            disabled={downloading === row.version || restoring !== null}
            aria-label={`${t('versionDownload')} v${row.version}`}
            data-tooltip={t('versionDownload')}
            className="shrink-0 text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            {downloading === row.version ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </Button>
        </li>
      ))}
      </ul>
      {compareError ? (
        <p
          className="rounded-md bg-destructive/5 px-3 py-2 text-label text-destructive"
          data-testid="file-version-compare-error"
        >
          {compareError}
        </p>
      ) : null}
      {compareView ? (
        <section
          className="rounded-lg border border-line-container p-3"
          data-testid="file-version-compare-panel"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-label font-medium text-foreground">
                {t('versionCompareTitle')}
              </div>
              <p className="mt-0.5 text-size-badge text-muted-foreground">
                {t('versionCompareSubtitle', {
                  from: compareView.fromVersion,
                  to: compareView.toVersion,
                })}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {compareView.download ? (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => {
                    if (!compareView.download) return
                    downloadBlob(compareView.download.blob, compareView.download.name)
                  }}
                  data-testid="file-version-compare-download"
                  className="gap-1"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('versionCompareDownload')}
                </Button>
              ) : null}
              <Button
                variant="bare"
                size="icon-3xs"
                type="button"
                onClick={() => setCompareView(null)}
                aria-label={t('versionCompareClose')}
                data-testid="file-version-compare-close"
                data-tooltip={t('versionCompareClose')}
                className="text-muted-foreground hover:bg-muted"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <p
            className="mt-2 text-size-badge text-muted-foreground"
            data-testid="file-version-compare-summary"
          >
            {t('versionCompareSummary', {
              inserted: compareView.inserted,
              deleted: compareView.deleted,
              unchanged: compareView.unchanged,
            })}
          </p>
          {compareView.changes.length === 0 ? (
            <p
              className="mt-2 rounded-md bg-muted/30 px-2 py-2 text-label text-muted-foreground"
              data-testid="file-version-compare-empty"
            >
              {t('versionCompareNoChanges')}
            </p>
          ) : (
            <ul
              className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-md bg-muted/20 p-2"
              data-testid="file-version-compare-list"
            >
              {compareView.changes.map((change) => (
                <li
                  key={change.id}
                  className="flex items-start gap-2 text-label"
                  data-testid={`file-version-compare-change-${change.id}`}
                >
                  <span
                    className={
                      change.kind === 'insert'
                        ? 'shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-size-badge text-emerald-700'
                        : 'shrink-0 rounded bg-destructive/10 px-1.5 py-0.5 text-size-badge text-destructive'
                    }
                  >
                    {t(
                      change.kind === 'insert'
                        ? 'versionCompareChangeInsert'
                        : 'versionCompareChangeDelete',
                    )}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-foreground">
                    {change.text || ' '}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
