// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Archive, Download, Upload } from 'lucide-react'
import {
  NEWS_FAVORITE_IDS_STORAGE_KEY,
  NEWS_READ_IDS_STORAGE_KEY,
  NEWS_READING_BACKUP_MAX_BYTES,
  NEWS_SEARCH_RECENT_STORAGE_KEY,
  parseNewsFavoriteIds,
  parseNewsReadIds,
  parseNewsSearchRecent,
  serializeNewsReadingBackup,
  parseNewsReadingBackup,
  mergeNewsReadingSnapshots,
  type NewsReadingBackup,
  type NewsReadingMergeDelta,
  type NewsReadingSnapshot,
  type NewsReadingBackupSummary,
} from '@ihui/shared/news'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'

interface ImportPreview {
  backup: NewsReadingBackup
  summary: NewsReadingBackupSummary
  merged: NewsReadingSnapshot
  added: NewsReadingMergeDelta
}

interface StatusMessage {
  tone: 'success' | 'error'
  text: string
}

function readSnapshot(): NewsReadingSnapshot {
  if (typeof window === 'undefined') {
    return { readIds: [], favoriteIds: [], recentSearches: [] }
  }
  try {
    return {
      readIds: parseNewsReadIds(window.localStorage.getItem(NEWS_READ_IDS_STORAGE_KEY)),
      favoriteIds: parseNewsFavoriteIds(
        window.localStorage.getItem(NEWS_FAVORITE_IDS_STORAGE_KEY),
      ),
      recentSearches: parseNewsSearchRecent(
        window.localStorage.getItem(NEWS_SEARCH_RECENT_STORAGE_KEY),
      ),
    }
  } catch {
    return { readIds: [], favoriteIds: [], recentSearches: [] }
  }
}

function writeSnapshot(snapshot: NewsReadingSnapshot): void {
  window.localStorage.setItem(NEWS_READ_IDS_STORAGE_KEY, JSON.stringify(snapshot.readIds))
  window.localStorage.setItem(
    NEWS_FAVORITE_IDS_STORAGE_KEY,
    JSON.stringify(snapshot.favoriteIds),
  )
  window.localStorage.setItem(
    NEWS_SEARCH_RECENT_STORAGE_KEY,
    JSON.stringify(snapshot.recentSearches),
  )
}

function dateStamp(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}${m}${d}`
}

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-muted px-3 py-2.5">
      <div className="text-title font-semibold tabular-nums text-foreground">{value}</div>
      <div className="mt-0.5 text-caption text-muted-foreground">{label}</div>
    </div>
  )
}

export function NewsReadingBackupDialog() {
  const t = useTranslations('aiNews')
  const [open, setOpen] = React.useState(false)
  const [snapshot, setSnapshot] = React.useState<NewsReadingSnapshot>({
    readIds: [],
    favoriteIds: [],
    recentSearches: [],
  })
  const [preview, setPreview] = React.useState<ImportPreview | null>(null)
  const [status, setStatus] = React.useState<StatusMessage | null>(null)
  const fileRef = React.useRef<HTMLInputElement>(null)

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setSnapshot(readSnapshot())
      setPreview(null)
      setStatus(null)
    }
    setOpen(next)
  }

  const handleExport = () => {
    const current = readSnapshot()
    setSnapshot(current)
    try {
      const text = serializeNewsReadingBackup(current)
      const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `ihui-news-reading-${dateStamp(new Date())}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      setStatus({ tone: 'success', text: '备份 JSON 已生成并开始下载' })
    } catch {
      setStatus({ tone: 'error', text: '导出失败，请检查浏览器下载权限' })
    }
  }

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setStatus(null)
    setPreview(null)
    if (file.size > NEWS_READING_BACKUP_MAX_BYTES) {
      setStatus({ tone: 'error', text: '备份文件过大（上限约 1MB），已拒绝导入' })
      return
    }
    try {
      const text = await file.text()
      const parsed = parseNewsReadingBackup(text)
      if (!parsed.ok) {
        setStatus({ tone: 'error', text: parsed.error })
        return
      }
      const current = readSnapshot()
      const { merged, added } = mergeNewsReadingSnapshots(current, parsed.backup)
      setPreview({ backup: parsed.backup, summary: parsed.summary, merged, added })
    } catch {
      setStatus({ tone: 'error', text: '读取备份文件失败，请重试' })
    }
  }

  const handleImport = () => {
    if (!preview) return
    try {
      writeSnapshot(preview.merged)
      setSnapshot(preview.merged)
      setStatus({
        tone: 'success',
        text: `已合并导入：新增已读 ${preview.added.readIds}、收藏 ${preview.added.favoriteIds}、搜索词 ${preview.added.recentSearches}`,
      })
      setPreview(null)
      window.setTimeout(() => window.location.reload(), 700)
    } catch {
      setStatus({ tone: 'error', text: '写入本地阅读档案失败，请检查浏览器存储权限' })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        aria-label={t('newsDeskTools.backupAria')}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-body-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Archive className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden sm:inline">{t('newsDeskTools.backup')}</span>
      </button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>阅读档案</DialogTitle>
            <DialogDescription>
              导出已读文章、收藏与最近搜索；导入只合并不删除现有记录。
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2">
            <CountTile label="已读" value={snapshot.readIds.length} />
            <CountTile label="收藏" value={snapshot.favoriteIds.length} />
            <CountTile label="最近搜索" value={snapshot.recentSearches.length} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" aria-hidden />
              导出备份 JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" aria-hidden />
              选择备份文件导入
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="选择阅读档案备份文件"
              onChange={(event) => void handleFile(event)}
            />
          </div>

          {preview ? (
            <div className="space-y-3 rounded-xl bg-muted p-3">
              <div className="text-body-sm font-medium text-foreground">
                备份文件包含：已读 {preview.summary.readCount} · 收藏{' '}
                {preview.summary.favoriteCount} · 搜索词 {preview.summary.recentCount}
              </div>
              <div className="text-caption text-muted-foreground">
                合并后新增：已读 {preview.added.readIds} · 收藏 {preview.added.favoriteIds} ·
                搜索词 {preview.added.recentSearches}；不会删除现有记录。
              </div>
              <Button size="sm" onClick={handleImport}>
                确认合并导入
              </Button>
            </div>
          ) : null}

          {status ? (
            <p
              role={status.tone === 'error' ? 'alert' : 'status'}
              className={
                status.tone === 'error'
                  ? 'text-caption text-destructive'
                  : 'text-caption text-emerald-700 dark:text-emerald-300'
              }
            >
              {status.text}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
