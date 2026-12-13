// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Repo Wiki：共享屏 RepoWikiScreen 的 Web 承载器。
 *
 * 2026-12-07 收编：原 495 行 Web 独占实现里，列表 / 详情 / 删除 / 搜索整段交给共享屏，
 * 本文件只留 **web 独有的“选文件夹 + 生成”**（File System Access API，RN 无等价能力，
 * 屏注释里已把这条边界写死），以及四个数据编排回调。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FolderOpen, Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { confirmDialog } from '@/components/feedback'
import { Input } from '@/components/form'
import { MarkdownStream } from '@/components/ai/markdown-stream'
import { AiAlert } from '@/components/ai/ai-assist'
import {
  RepoWikiScreen,
  type RepoWikiDocView,
} from '@ihui/rn-app/pilot'
import {
  generateRepoWiki,
  listRepoWiki,
  getRepoWikiDoc,
  deleteRepoWikiDoc,
  type RepoWikiFileInput,
} from '@ihui/api-client'
import { useTheme } from '@/hooks/use-theme'

// =============================================================================
// 本地文件收集(浏览器 File System Access API)
// =============================================================================

/** 跳过的目录名(与 workspace-context-loader 口径对齐,避免噪音) */
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  'dist',
  'build',
  'out',
  '.output',
  '.turbo',
  '.cache',
  'coverage',
  '.nyc_output',
  '__pycache__',
  '.pytest_cache',
  '.venv',
  'venv',
  'env',
  'target',
  '.cargo',
  '.idea',
  '.vscode',
])

/** 视为文本的扩展名(用于判断是否读取内容) */
const TEXT_EXTENSIONS = new Set([
  '.md',
  '.txt',
  '.json',
  '.yaml',
  '.yml',
  '.toml',
  '.ini',
  '.cfg',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.py',
  '.rb',
  '.go',
  '.rs',
  '.java',
  '.kt',
  '.swift',
  '.css',
  '.scss',
  '.less',
  '.html',
  '.vue',
  '.svelte',
  '.sh',
  '.bash',
  '.zsh',
  '.ps1',
  '.sql',
  '.graphql',
  '.proto',
  '.gitignore',
])

/** 无扩展名的文本文件名 */
const EXACT_TEXT_NAMES = new Set(['Dockerfile', 'Makefile', 'Procfile', '.env.example'])

/** 目录遍历最大深度 */
const MAX_DEPTH = 8
/** 最多收集文件数(后端 route 上限 400) */
const MAX_FILES = 400
/** 单文件前端截断(64KB,后端还有 8KB 二次截断) */
const MAX_FILE_CHARS = 64 * 1024
/** 前端收集总量上限(900KB,防浏览器卡顿;后端预算 120KB) */
const MAX_TOTAL_CHARS = 900 * 1024

function getExtension(path: string): string {
  const idx = path.lastIndexOf('.')
  if (idx < 0) return ''
  return path.slice(idx).toLowerCase()
}

function isTextFile(path: string): boolean {
  const baseName = path.slice(path.lastIndexOf('/') + 1)
  if (EXACT_TEXT_NAMES.has(baseName)) return true
  return TEXT_EXTENSIONS.has(getExtension(path))
}

/** 遍历目录收集文本文件内容(前端先做一层截断防卡) */
async function collectRepoFiles(handle: FileSystemDirectoryHandle): Promise<RepoWikiFileInput[]> {
  const files: RepoWikiFileInput[] = []
  let total = 0

  async function walk(
    dir: FileSystemDirectoryHandle,
    prefix: string,
    depth: number,
  ): Promise<void> {
    if (depth >= MAX_DEPTH || files.length >= MAX_FILES || total >= MAX_TOTAL_CHARS) return
    // TS lib.dom.d.ts 未声明 values(),用类型断言访问标准 API
    const iterable = dir as unknown as { values(): AsyncIterableIterator<FileSystemHandle> }
    for await (const entry of iterable.values()) {
      if (files.length >= MAX_FILES || total >= MAX_TOTAL_CHARS) return
      const path = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.kind === 'directory') {
        if (!SKIP_DIRS.has(entry.name)) {
          await walk(entry as FileSystemDirectoryHandle, path, depth + 1)
        }
      } else if (entry.kind === 'file' && isTextFile(path)) {
        try {
          const file = await (entry as FileSystemFileHandle).getFile()
          const text = await file.slice(0, MAX_FILE_CHARS).text()
          files.push({ path, content: text.slice(0, MAX_FILE_CHARS) })
          total += text.length
        } catch {
          // 读取失败,跳过
        }
      }
    }
  }

  await walk(handle, '', 0)
  return files
}

interface PickerWindow {
  showDirectoryPicker?: (opts?: {
    mode?: 'read' | 'readwrite'
  }) => Promise<FileSystemDirectoryHandle>
}

// =============================================================================
// 页面
// =============================================================================

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function RepoWikiPage() {
  const t = useTranslations()
  const { resolvedTheme } = useTheme()

  const [repoName, setRepoName] = React.useState('')
  const [folderName, setFolderName] = React.useState<string | null>(null)
  const [collectedFiles, setCollectedFiles] = React.useState<RepoWikiFileInput[]>([])
  const [collecting, setCollecting] = React.useState(false)
  const [generating, setGenerating] = React.useState(false)

  const [docs, setDocs] = React.useState<RepoWikiDocView[]>([])
  const [loadingDocs, setLoadingDocs] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const loadDocs = React.useCallback(async () => {
    const name = repoName.trim()
    if (!name) return
    setLoadingDocs(true)
    setError(null)
    try {
      const rows = await listRepoWiki(name)
      setDocs(rows)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoadingDocs(false)
    }
  }, [repoName])

  // 选择文件夹(showDirectoryPicker),自动把文件夹名填入仓库名
  const handlePickFolder = React.useCallback(async () => {
    setError(null)
    const w = window as unknown as PickerWindow
    if (typeof w.showDirectoryPicker !== 'function') {
      setError(t('repoWiki.pickerUnsupported'))
      return
    }
    setCollecting(true)
    try {
      const handle = await w.showDirectoryPicker({ mode: 'read' })
      const files = await collectRepoFiles(handle)
      if (files.length === 0) {
        setError(t('repoWiki.noTextFiles'))
        setFolderName(null)
        return
      }
      setFolderName(handle.name)
      setRepoName(handle.name)
      setCollectedFiles(files)
      setDocs([])
    } catch (e) {
      // 用户取消选择 AbortError,静默
      if ((e as Error).name !== 'AbortError') {
        setError((e as Error).message)
      }
    } finally {
      setCollecting(false)
    }
  }, [t])

  // 生成 Wiki
  const handleGenerate = React.useCallback(async () => {
    setError(null)
    const name = repoName.trim()
    if (!name) {
      setError(t('repoWiki.needRepoName'))
      return
    }
    if (collectedFiles.length === 0) {
      setError(t('repoWiki.needFolder'))
      return
    }
    setGenerating(true)
    try {
      await generateRepoWiki({ repoName: name, files: collectedFiles })
      const rows = await listRepoWiki(name)
      setDocs(rows)
    } catch (e) {
      setError(`${t('repoWiki.generateFailed')}:${(e as Error).message}`)
    } finally {
      setGenerating(false)
    }
  }, [repoName, collectedFiles, t])

  const generator = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FolderOpen className="h-4 w-4" aria-hidden />
          {t('repoWiki.generateSection')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="w-20 shrink-0 text-body font-medium" htmlFor="repo-wiki-repo-name">
            {t('repoWiki.repoNameLabel')}
          </label>
          <Input
            id="repo-wiki-repo-name"
            value={repoName}
            onChange={(e) => setRepoName(e.target.value)}
            placeholder={t('repoWiki.repoNamePlaceholder')}
            className="max-w-xs"
            disabled={generating}
          />
          <Button
            variant="outline"
            onClick={() => void handlePickFolder()}
            disabled={collecting || generating}
          >
            {collecting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <FolderOpen className="h-4 w-4" aria-hidden />
            )}
            {collecting ? t('repoWiki.collecting') : t('repoWiki.pickFolder')}
          </Button>
        </div>

        {folderName && (
          <p className="text-body text-muted-foreground">
            {t('repoWiki.folderSelected', { name: folderName, count: collectedFiles.length })}
          </p>
        )}

        <div>
          <Button
            onClick={() => void handleGenerate()}
            disabled={generating || collecting || !folderName}
          >
            {generating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {generating ? t('repoWiki.generating') : t('repoWiki.generate')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )

  const regenerate = (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void handleGenerate()}
      disabled={generating || collecting || !folderName || collectedFiles.length === 0}
    >
      {generating ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <RefreshCw className="h-4 w-4" aria-hidden />
      )}
      {generating ? t('repoWiki.generating') : t('repoWiki.regenerate')}
    </Button>
  )

  return (
    <>
      <div className="px-4 pt-4 mx-auto w-full max-w-5xl">
        <h1 className="text-display font-semibold">{t('repoWiki.title')}</h1>
        {error && (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.repo-wiki.error' }}
            variant="danger"
            description={error}
            className="mt-3 items-start"
          />
        )}
      </div>

      <RepoWikiScreen
        t={t}
        repoName={repoName}
        onChangeRepoName={setRepoName}
        docs={docs}
        loading={loadingDocs}
        error={error}
        formatDate={formatDate}
        onLoad={loadDocs}
        onLoadDoc={async (id) => {
          const detail: { content: string } = await getRepoWikiDoc(id)
          return detail.content
        }}
        onDelete={async (id) => {
          await deleteRepoWikiDoc(id)
          setDocs((prev) => prev.filter((d) => d.id !== id))
        }}
        onConfirm={async (options) =>
          confirmDialog({
            title: options.title,
            content: options.message,
            variant: options.destructive ? 'danger' : 'default',
          })
        }
        renderDetail={(content) => <MarkdownStream content={content} collapseLines={0} />}
        renderGenerator={() => generator}
        renderDetailActions={() => regenerate}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
