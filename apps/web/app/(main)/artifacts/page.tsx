// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * WATERMARK-PLACEHOLDER(本行由 scripts/watermark.mjs inject 替换为横幅)
 */

'use client'

/**
 * 产物中心（唯一入口，2026-12-27 产物统一 P6）。
 *
 * 同一个页面展示两类产物：
 *  - AI 交付物（G3）：保留原有表格/预览/下载/查看会话；
 *  - 网页制品（Magpie）：列表、筛选、分页与用户自助动作（打开/分享/改名/移动/置顶/
 *    归档/复制/清理存储/模板新建/导入分享）。
 * 全部走用户态 `/api/artifacts` 与 `/api/artifacts/magpie/**`，普通用户页不调用任何
 * `/api/admin/relay/**` 管理接口；旧 G3 行缺少统一字段时由归一化函数补齐。
 */

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Archive,
  ArrowUpToLine,
  Copy,
  Download,
  FolderInput,
  Import,
  MessageSquare,
  PackageOpen,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'

import {
  Loading,
  Badge,
  StatusPill,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  NativeSelect,
  SearchInput,
  ShareGlyph,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ihui/ui-react'
import { fetchAiServiceJson, fetchApi } from '@ihui/api-client'
import {
  artifactShareHref,
  isUnifiedArtifactKind,
  unifiedArtifactActions,
  unifiedArtifactText,
  unifiedKindLabelKey,
  type UnifiedArtifactAction,
  type UnifiedArtifactFilter,
  type UnifiedArtifactItem,
  type UnifiedArtifactSort,
} from '@ihui/shared/artifact'

import { PageShell, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'
import {
  buildArtifactsApiUrl,
  buildArtifactsLocationQuery,
  formatBytes,
  normalizeUnifiedArtifact,
  readInitialArtifactsQuery,
} from '@/components/artifacts/artifacts-unified-view'

interface UnifiedListResponse {
  list?: unknown[]
  total?: number
  counts?: { all: number; g3: number; magpie: number }
  folders?: string[]
}

/** kind → 徽标配色（沿用 G3 既有配色；网页制品用中性语义色）。 */
const KIND_CLASS: Record<string, string> = {
  html_report: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  slides: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  sheet: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  doc: 'bg-muted text-muted-foreground',
  video_ref: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  web: 'bg-secondary text-secondary-foreground',
}

const KIND_LABEL_KEY: Record<string, string> = {
  html_report: 'kindHtmlReport',
  slides: 'kindSlides',
  sheet: 'kindSheet',
  doc: 'kindDoc',
  video_ref: 'kindVideoRef',
}

const FILTER_KINDS = ['all', 'html_report', 'slides', 'sheet', 'doc', 'video_ref', 'web'] as const
const FILTER_STATUSES = ['all', 'pinned', 'archived', 'draft', 'final', 'active'] as const
const SORTS = ['updated_desc', 'updated_asc', 'created_desc', 'created_asc', 'title_asc'] as const

type DialogState =
  | { type: 'rename'; item: UnifiedArtifactItem }
  | { type: 'move'; item: UnifiedArtifactItem }
  | { type: 'clear'; item: UnifiedArtifactItem }
  | { type: 'new' }
  | { type: 'import' }
  | { type: 'guide' }
  | null

interface MagpieTypeInfo {
  id: string
  name: string
  description: string
  icon?: string
  designNotes?: string
}

/** 浏览器当前文档语言（Next 根布局写入 <html lang>），用于统一五语文案；测试环境缺省回落中文。 */
function currentLocale(): string {
  if (typeof document !== 'undefined' && document.documentElement.lang) {
    return document.documentElement.lang
  }
  return 'zh-CN'
}

/** created_at → 相对时间文案（沿用 G3 既有 i18n 键，旧测试逐字断言）。 */
function formatCreated(
  iso: string,
  t: (key: string, values?: Record<string, string | number>) => string,
): string {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  const diff = Date.now() - ms
  if (diff < 10_000) return t('justNow')
  if (diff < 60_000) return t('secondsAgo', { n: Math.floor(diff / 1000) })
  if (diff < 3_600_000) return t('minutesAgo', { n: Math.floor(diff / 60_000) })
  if (diff < 86_400_000) return t('hoursAgo', { n: Math.floor(diff / 3_600_000) })
  return t('daysAgo', { n: Math.floor(diff / 86_400_000) })
}

export default function ArtifactsPage() {
  const t = useTranslations('artifacts')
  const { ready, allow } = useAuthGate()
  const copy = React.useCallback(
    (key: Parameters<typeof unifiedArtifactText>[1], values?: Record<string, string | number>) =>
      unifiedArtifactText(currentLocale(), key, values),
    [],
  )

  const initial = React.useMemo(() => readInitialArtifactsQuery(), [])
  const [items, setItems] = React.useState<UnifiedArtifactItem[]>([])
  const [total, setTotal] = React.useState(0)
  const [counts, setCounts] = React.useState({ all: 0, g3: 0, magpie: 0 })
  const [folders, setFolders] = React.useState<string[]>([])
  const [page, setPage] = React.useState(1)
  const [filter, setFilter] = React.useState<UnifiedArtifactFilter>(initial.filter)
  const [sort, setSort] = React.useState<UnifiedArtifactSort>(initial.sort)
  const [qInput, setQInput] = React.useState(initial.filter.q)
  const [loading, setLoading] = React.useState(true)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState('')
  const [notice, setNotice] = React.useState('')
  const [actionError, setActionError] = React.useState('')
  const [previewError, setPreviewError] = React.useState('')
  const [dialog, setDialog] = React.useState<DialogState>(null)
  const [dialogValue, setDialogValue] = React.useState('')
  const [dialogSecond, setDialogSecond] = React.useState('')
  const [clearWhat, setClearWhat] = React.useState<'db' | 'assets'>('db')
  const [types, setTypes] = React.useState<MagpieTypeInfo[]>([])
  const [guideText, setGuideText] = React.useState('')
  const [newType, setNewType] = React.useState('docs')
  const [newTitle, setNewTitle] = React.useState('')
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true)
      else setLoading(true)
      setError('')
      try {
        const res = await fetchApi<UnifiedListResponse>(
          buildArtifactsApiUrl(targetPage, filter, sort),
        )
        if (res.success && res.data) {
          const list = (res.data.list ?? []).map((raw, i) => normalizeUnifiedArtifact(raw, i))
          setItems((prev) => (append ? [...prev, ...list] : list))
          setTotal(res.data.total ?? list.length)
          setCounts(
            res.data.counts ?? {
              all: res.data.total ?? list.length,
              g3: list.filter((x) => x.source === 'g3').length,
              magpie: list.filter((x) => x.source === 'magpie').length,
            },
          )
          setFolders(Array.isArray(res.data.folders) ? res.data.folders : [])
          setPage(targetPage)
        } else {
          setError(res.error || t('loadFailed'))
        }
      } catch {
        setError(t('loadFailed'))
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [filter, sort, t],
  )

  React.useEffect(() => {
    if (!allow) return
    void load(1, false)
  }, [allow, load])

  // 筛选/排序变化同步到地址栏（不使用 next/navigation hook，避免测试替身缺 hook）。
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.history?.replaceState) return
    const qs = buildArtifactsLocationQuery(filter, sort)
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${qs}`)
    } catch {
      // 测试/受限环境忽略地址栏同步失败
    }
  }, [filter, sort])

  // 搜索输入 300ms 防抖写入 filter.q（值为空/未变不触发重载）。
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setFilter((prev) => (prev.q === qInput.trim() ? prev : { ...prev, q: qInput.trim() }))
    }, 300)
    return () => clearTimeout(timer)
  }, [qInput])

  const refresh = React.useCallback(() => {
    setNotice('')
    setActionError('')
    void load(1, false)
  }, [load])

  /** html_report 预览：换签名 token 后新窗口直读（保留原 G3 链路）。 */
  const handlePreview = React.useCallback(
    async (item: UnifiedArtifactItem) => {
      setPreviewError('')
      if (!item.payload_ref) {
        setPreviewError(t('previewFailed'))
        return
      }
      try {
        const res = await fetchAiServiceJson<{ token: string; url: string; expires_in: number }>(
          '/api/artifacts/token',
          { params: { file: item.payload_ref } },
        )
        if (res.success && res.data?.url) {
          window.open(res.data.url, '_blank', 'noopener')
        } else {
          setPreviewError(t('previewFailed'))
        }
      } catch {
        setPreviewError(t('previewFailed'))
      }
    },
    [t],
  )

  const postMagic = React.useCallback(
    async <T,>(url: string, body: Record<string, unknown>): Promise<T> => {
      const res = await fetchApi<T>(url, { method: 'POST', body: JSON.stringify(body) })
      if (!res.success || !res.data) throw new Error(res.error || copy('actionFailed'))
      return res.data
    },
    [copy],
  )

  const runAction = React.useCallback(
    async (item: UnifiedArtifactItem, action: UnifiedArtifactAction) => {
      setActionError('')
      setNotice('')
      if (action === 'preview') return handlePreview(item)
      if (action === 'open') {
        const href = item.open_url
        if (href) window.open(href, '_blank', 'noopener')
        return
      }
      if (action === 'copy_share_link') {
        const href = artifactShareHref(item)
        if (!href) return
        const abs = href.startsWith('http') ? href : `${window.location.origin}${href}`
        try {
          await navigator.clipboard?.writeText(abs)
          setNotice(copy('copied'))
        } catch {
          setNotice(abs)
        }
        return
      }
      if (action === 'rename') {
        setDialogValue(item.title)
        setDialog({ type: 'rename', item })
        return
      }
      if (action === 'move_folder') {
        setDialogValue(item.folder)
        setDialog({ type: 'move', item })
        return
      }
      if (action === 'clear_storage') {
        setClearWhat('db')
        setDialog({ type: 'clear', item })
        return
      }
      try {
        if (action === 'pin' || action === 'unpin') {
          await postMagic('/api/artifacts/magpie/meta', {
            id: item.id,
            pinned: action === 'pin',
          })
          setNotice(copy('updatedToast'))
        } else if (action === 'archive' || action === 'unarchive') {
          await postMagic('/api/artifacts/magpie/meta', {
            id: item.id,
            archived: action === 'archive',
          })
          setNotice(copy('updatedToast'))
        } else if (action === 'duplicate') {
          await postMagic('/api/artifacts/magpie/duplicate', { id: item.id })
          setNotice(copy('duplicatedToast'))
        } else if (action === 'share') {
          const shared = await postMagic<{ url?: string; version?: number }>(
            '/api/artifacts/magpie/share',
            { id: item.id, action: 'share' },
          )
          setItems((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? {
                    ...x,
                    ...(shared.url ? { shared_url: shared.url } : {}),
                    ...(typeof shared.version === 'number'
                      ? { shared_version: shared.version }
                      : {}),
                    actions: unifiedArtifactActions({
                      source: 'magpie',
                      kind: 'web',
                      archived: x.archived,
                      pinned: x.pinned,
                      shared_url: shared.url ?? x.shared_url,
                    }),
                  }
                : x,
            ),
          )
          setNotice(shared.url ? `${copy('shareUrlLabel')}: ${shared.url}` : copy('updatedToast'))
          return
        } else if (action === 'unshare') {
          await postMagic('/api/artifacts/magpie/share', { id: item.id, action: 'unshare' })
          setNotice(copy('updatedToast'))
        }
        await load(1, false)
      } catch (e) {
        setActionError(e instanceof Error ? e.message : copy('actionFailed'))
      }
    },
    [copy, handlePreview, load, postMagic],
  )

  const openNewDialog = React.useCallback(async () => {
    setNewTitle('')
    setDialog({ type: 'new' })
    try {
      const res = await fetchApi<{ types?: MagpieTypeInfo[]; guide?: string }>(
        '/api/artifacts/magpie/types',
      )
      if (res.success && res.data) {
        setTypes(res.data.types ?? [])
        setGuideText(res.data.guide ?? '')
        if (res.data.types?.[0]?.id) setNewType(res.data.types[0].id)
      }
    } catch {
      setTypes([])
    }
  }, [])

  const openGuideDialog = React.useCallback(async () => {
    setDialog({ type: 'guide' })
    try {
      const res = await fetchApi<{ types?: MagpieTypeInfo[]; guide?: string }>(
        '/api/artifacts/magpie/types',
      )
      if (res.success && res.data) {
        setTypes(res.data.types ?? [])
        setGuideText(res.data.guide ?? '')
      }
    } catch {
      setTypes([])
    }
  }, [])

  const submitDialog = React.useCallback(async () => {
    if (!dialog || busy) return
    setBusy(true)
    setActionError('')
    try {
      if (dialog.type === 'rename') {
        await postMagic('/api/artifacts/magpie/meta', {
          id: dialog.item.id,
          title: dialogValue.trim(),
        })
        setNotice(copy('updatedToast'))
      } else if (dialog.type === 'move') {
        await postMagic('/api/artifacts/magpie/meta', {
          id: dialog.item.id,
          folder: dialogValue.trim(),
        })
        setNotice(copy('updatedToast'))
      } else if (dialog.type === 'clear') {
        await postMagic('/api/artifacts/magpie/clear', {
          id: dialog.item.id,
          what: clearWhat,
          confirm: true,
        })
        setNotice(copy('clearedToast'))
      } else if (dialog.type === 'new') {
        await postMagic('/api/artifacts/magpie/new', {
          type: newType,
          title: newTitle.trim(),
        })
        setNotice(copy('createdToast'))
      } else if (dialog.type === 'import') {
        await postMagic('/api/artifacts/magpie/import', {
          url: dialogValue.trim(),
          invite: dialogSecond.trim(),
        })
        setNotice(copy('importedToast'))
      }
      setDialog(null)
      await load(1, false)
    } catch (e) {
      setActionError(e instanceof Error ? e.message : copy('actionFailed'))
    } finally {
      setBusy(false)
    }
  }, [busy, clearWhat, copy, dialog, dialogSecond, dialogValue, load, newTitle, newType, postMagic])

  if (!ready) {
    return (
      <PageShell>
        <p className="py-8 text-center text-body text-muted-foreground">{t('loading')}</p>
      </PageShell>
    )
  }
  if (!allow) {
    return (
      <PageShell>
        <AuthGatePrompt message={t('loginRequired')} />
      </PageShell>
    )
  }

  const hasMore = items.length < total
  const hasActiveFilter =
    filter.source !== 'all' ||
    filter.kind !== 'all' ||
    filter.status !== 'all' ||
    Boolean(filter.q) ||
    Boolean(filter.folder)
  const isLegacyG3 = (item: UnifiedArtifactItem): boolean => item.source === 'g3'

  return (
    <PageShell>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <PackageOpen className="h-4 w-4" />
              {t('title')}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                data-testid="artifacts-new"
                onClick={() => void openNewDialog()}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                {copy('newArtifact')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                data-testid="artifacts-import"
                onClick={() => {
                  setDialogValue('')
                  setDialogSecond('')
                  setDialog({ type: 'import' })
                }}
              >
                <Import className="mr-1 h-3.5 w-3.5" />
                {copy('importArtifact')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                data-testid="artifacts-guide"
                onClick={() => void openGuideDialog()}
              >
                <Sparkles className="mr-1 h-3.5 w-3.5" />
                {copy('typesGuide')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                data-testid="artifacts-refresh"
                disabled={loading}
                onClick={refresh}
              >
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
                {t('refresh')}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-label text-muted-foreground">{t('desc')}</p>

          {/* 来源切换 + 筛选/排序：全部复用统一模型 */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1 rounded-md border border-border p-1"
              role="tablist"
              aria-label={copy('sourceAll')}
            >
              {(
                [
                  ['all', copy('sourceAll'), counts.all],
                  ['g3', copy('sourceG3'), counts.g3],
                  ['magpie', copy('sourceMagpie'), counts.magpie],
                ] as Array<[UnifiedArtifactFilter['source'], string, number]>
              ).map(([value, label, count]) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={filter.source === value ? 'default' : 'ghost'}
                  data-testid={`artifacts-source-${value}`}
                  onClick={() => setFilter((prev) => ({ ...prev, source: value }))}
                >
                  {label} ({count})
                </Button>
              ))}
            </div>
            <SearchInput
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder={copy('searchPlaceholder')}
              aria-label={copy('searchPlaceholder')}
              wrapperClassName="w-48"
              clearAriaLabel={copy('cancel')}
              data-testid="artifacts-search"
            />
            <NativeSelect
              value={filter.kind}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  kind: e.target.value as UnifiedArtifactFilter['kind'],
                }))
              }
              aria-label={copy('kindAll')}
              data-testid="artifacts-filter-kind"
              className="h-8 w-32"
            >
              <option value="all">{copy('kindAll')}</option>
              {FILTER_KINDS.slice(1).map((kind) => (
                <option key={kind} value={kind}>
                  {isUnifiedArtifactKind(kind) ? copy(unifiedKindLabelKey(kind)) : copy('kindAll')}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={filter.status}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  status: e.target.value as UnifiedArtifactFilter['status'],
                }))
              }
              aria-label={copy('statusAll')}
              data-testid="artifacts-filter-status"
              className="h-8 w-32"
            >
              {FILTER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'all'
                    ? copy('statusAll')
                    : status === 'pinned'
                      ? copy('statusPinned')
                      : status === 'archived'
                        ? copy('statusArchived')
                        : status === 'draft'
                          ? copy('statusDraft')
                          : status === 'final'
                            ? copy('statusFinal')
                            : copy('statusActive')}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={filter.folder}
              onChange={(e) => setFilter((prev) => ({ ...prev, folder: e.target.value }))}
              aria-label={copy('filterFolder')}
              data-testid="artifacts-filter-folder"
              className="h-8 w-32"
            >
              <option value="">{copy('allFolders')}</option>
              {folders.map((folder) => (
                <option key={folder} value={folder}>
                  {folder}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={sort}
              onChange={(e) => setSort(e.target.value as UnifiedArtifactSort)}
              aria-label={copy('sortUpdatedDesc')}
              data-testid="artifacts-sort"
              className="h-8 w-36"
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {s === 'updated_desc'
                    ? copy('sortUpdatedDesc')
                    : s === 'updated_asc'
                      ? copy('sortCreatedAsc')
                      : s === 'created_desc'
                        ? copy('sortCreatedDesc')
                        : s === 'created_asc'
                          ? copy('sortCreatedAsc')
                          : copy('sortTitleAsc')}
                </option>
              ))}
            </NativeSelect>
          </div>

          {error && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.artifacts.error' }}
              variant="danger"
              title={error}
              closable
              className="mb-3"
            />
          )}
          {previewError && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.artifacts.error' }}
              variant="danger"
              title={previewError}
              closable
              className="mb-3"
            />
          )}
          {actionError && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.artifacts.error' }}
              variant="danger"
              title={actionError}
              closable
              className="mb-3"
            />
          )}
          {notice && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.artifacts.info' }}
              variant="info"
              title={notice}
              closable
              className="mb-3"
            />
          )}

          {loading ? (
            <p className="py-8 text-center text-body text-muted-foreground">{t('loading')}</p>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-body text-muted-foreground">
              {hasActiveFilter ? copy('empty') : t('empty')}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('colName')}</TableHead>
                      <TableHead>{t('colKind')}</TableHead>
                      <TableHead>{t('colVersion')}</TableHead>
                      <TableHead>{t('colCreated')}</TableHead>
                      <TableHead>{t('colSession')}</TableHead>
                      <TableHead>{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => {
                      const shareHref = artifactShareHref(item)
                      return (
                        <TableRow key={item.id} data-testid={`artifact-row-${item.id}`}>
                          <TableCell className="max-w-[280px]">
                            <div className="truncate text-label font-medium">{item.title}</div>
                            {item.description && (
                              <div className="truncate text-caption text-muted-foreground">
                                {item.description}
                              </div>
                            )}
                            <div className="mt-0.5 flex flex-wrap items-center gap-1">
                              {item.pinned && (
                                <StatusPill tone="info" className="text-caption">
                                  {copy('statusPinned')}
                                </StatusPill>
                              )}
                              {item.archived && (
                                <StatusPill className="text-caption">
                                  {copy('statusArchived')}
                                </StatusPill>
                              )}
                              {item.folder && (
                                <span className="text-caption text-muted-foreground">
                                  {item.folder}
                                </span>
                              )}
                              {item.source === 'magpie' && item.storage_bytes > 0 && (
                                <span className="text-caption text-muted-foreground">
                                  {formatBytes(item.storage_bytes)}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                'border-transparent',
                                KIND_CLASS[item.kind] ?? KIND_CLASS.doc,
                              )}
                            >
                              {isLegacyG3(item) && KIND_LABEL_KEY[item.kind]
                                ? t(KIND_LABEL_KEY[item.kind] as 'kindHtmlReport')
                                : copy(
                                    isUnifiedArtifactKind(item.kind)
                                      ? unifiedKindLabelKey(item.kind)
                                      : 'kindAll',
                                  )}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-label tabular-nums">v{item.version}</TableCell>
                          <TableCell className="whitespace-nowrap text-label text-muted-foreground">
                            {formatCreated(item.updated_at ?? item.created_at, t)}
                          </TableCell>
                          <TableCell>
                            {item.session_id ? (
                              <Link
                                href={`/chat?conversationId=${encodeURIComponent(item.session_id)}`}
                                data-testid={`session-link-${item.id}`}
                                className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                                {t('viewSession')}
                              </Link>
                            ) : item.open_url ? (
                              <a
                                href={item.open_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-testid={`open-artifact-${item.id}`}
                                className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                {copy('open')}
                              </a>
                            ) : (
                              <span className="text-label text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* G3：保留原有下载与签名预览按钮（旧测试依赖 testid/样式） */}
                              {isLegacyG3(item) && (
                                <>
                                  <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    disabled={item.kind === 'video_ref'}
                                  >
                                    <a
                                      href={
                                        item.download_url ?? `/api/artifacts/${item.id}/download`
                                      }
                                      data-testid={`download-artifact-${item.id}`}
                                      rel="noopener"
                                      className={cn(
                                        item.kind === 'video_ref' &&
                                          'pointer-events-none opacity-50',
                                      )}
                                    >
                                      <Download className="mr-1 h-3.5 w-3.5" />
                                      {t('download')}
                                    </a>
                                  </Button>
                                  {item.kind === 'html_report' && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      data-testid={`preview-artifact-${item.id}`}
                                      onClick={() => void handlePreview(item)}
                                    >
                                      <Eye className="mr-1 h-3.5 w-3.5" />
                                      {t('preview')}
                                    </Button>
                                  )}
                                </>
                              )}
                              {/* Magpie：按统一动作能力表逐项渲染，不在页面另写一套判断 */}
                              {!isLegacyG3(item) &&
                                item.actions.map((action) => {
                                  if (action === 'open') {
                                    return item.open_url ? (
                                      <Button key={action} asChild variant="outline" size="sm">
                                        <a
                                          href={item.open_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          data-testid={`magpie-open-${item.id}`}
                                        >
                                          <Eye className="mr-1 h-3.5 w-3.5" />
                                          {copy('open')}
                                        </a>
                                      </Button>
                                    ) : null
                                  }
                                  if (action === 'copy_share_link') {
                                    return (
                                      <Button
                                        key={action}
                                        variant="outline"
                                        size="sm"
                                        data-testid={`magpie-copy-share-${item.id}`}
                                        onClick={() => void runAction(item, action)}
                                      >
                                        <Copy className="mr-1 h-3.5 w-3.5" />
                                        {copy('copyShareLink')}
                                      </Button>
                                    )
                                  }
                                  if (action === 'share' && shareHref) {
                                    return (
                                      <Button key={action} asChild variant="outline" size="sm">
                                        <a
                                          href={shareHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          data-testid={`magpie-share-link-${item.id}`}
                                        >
                                          <ShareGlyph className="mr-1 h-3.5 w-3.5" />
                                          {copy('shareUrlLabel')}
                                        </a>
                                      </Button>
                                    )
                                  }
                                  const icon =
                                    action === 'rename' ? (
                                      <Pencil className="mr-1 h-3.5 w-3.5" />
                                    ) : action === 'move_folder' ? (
                                      <FolderInput className="mr-1 h-3.5 w-3.5" />
                                    ) : action === 'pin' || action === 'unpin' ? (
                                      <ArrowUpToLine className="mr-1 h-3.5 w-3.5" />
                                    ) : action === 'archive' || action === 'unarchive' ? (
                                      <Archive className="mr-1 h-3.5 w-3.5" />
                                    ) : action === 'duplicate' ? (
                                      <Copy className="mr-1 h-3.5 w-3.5" />
                                    ) : action === 'clear_storage' ? (
                                      <Trash2 className="mr-1 h-3.5 w-3.5" />
                                    ) : action === 'unshare' ? (
                                      <X className="mr-1 h-3.5 w-3.5" />
                                    ) : (
                                      <ShareGlyph className="mr-1 h-3.5 w-3.5" />
                                    )
                                  const label =
                                    action === 'rename'
                                      ? copy('rename')
                                      : action === 'move_folder'
                                        ? copy('moveFolder')
                                        : action === 'pin'
                                          ? copy('pin')
                                          : action === 'unpin'
                                            ? copy('unpin')
                                            : action === 'archive'
                                              ? copy('archive')
                                              : action === 'unarchive'
                                                ? copy('unarchive')
                                                : action === 'duplicate'
                                                  ? copy('duplicate')
                                                  : action === 'clear_storage'
                                                    ? copy('clearStorage')
                                                    : action === 'unshare'
                                                      ? copy('unshare')
                                                      : copy('share')
                                  return (
                                    <Button
                                      key={action}
                                      variant={action === 'clear_storage' ? 'ghost' : 'outline'}
                                      size="sm"
                                      data-testid={`magpie-action-${action}-${item.id}`}
                                      onClick={() => void runAction(item, action)}
                                    >
                                      {icon}
                                      {label}
                                    </Button>
                                  )
                                })}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-label text-muted-foreground">
                  {t('countSummary', { loaded: items.length, total })}
                </span>
                <div className="flex items-center gap-2">
                  {hasMore && (
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="artifacts-load-more"
                      disabled={loadingMore}
                      onClick={() => void load(page + 1, true)}
                    >
                      {loadingMore ? (
                        <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                      ) : null}
                      {t('loadMore')}
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && !busy && setDialog(null)}>
        <DialogContent data-testid="artifacts-dialog">
          {dialog?.type === 'rename' && (
            <>
              <DialogHeader>
                <DialogTitle>{copy('renameTitle')}</DialogTitle>
                <DialogDescription>{dialog.item.title}</DialogDescription>
              </DialogHeader>
              <Input
                value={dialogValue}
                onChange={(e) => setDialogValue(e.target.value)}
                aria-label={copy('nameLabel')}
                data-testid="artifacts-dialog-title"
              />
            </>
          )}
          {dialog?.type === 'move' && (
            <>
              <DialogHeader>
                <DialogTitle>{copy('moveTitle')}</DialogTitle>
                <DialogDescription>{dialog.item.title}</DialogDescription>
              </DialogHeader>
              <Input
                value={dialogValue}
                onChange={(e) => setDialogValue(e.target.value)}
                placeholder={copy('folderLabel')}
                aria-label={copy('folderLabel')}
                data-testid="artifacts-dialog-folder"
              />
            </>
          )}
          {dialog?.type === 'clear' && (
            <>
              <DialogHeader>
                <DialogTitle>{copy('clearTitle')}</DialogTitle>
                <DialogDescription>{copy('clearStorageHint')}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-label">
                  <input
                    type="radio"
                    name="clear-what"
                    checked={clearWhat === 'db'}
                    onChange={() => setClearWhat('db')}
                  />
                  {copy('clearDb')}
                </label>
                <label className="flex items-center gap-2 text-label">
                  <input
                    type="radio"
                    name="clear-what"
                    checked={clearWhat === 'assets'}
                    onChange={() => setClearWhat('assets')}
                  />
                  {copy('clearAssets')}
                </label>
              </div>
            </>
          )}
          {dialog?.type === 'new' && (
            <>
              <DialogHeader>
                <DialogTitle>{copy('createTitle')}</DialogTitle>
                <DialogDescription>{copy('createDesc')}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <NativeSelect
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  aria-label={copy('typeLabel')}
                  data-testid="artifacts-dialog-type"
                >
                  {(types.length > 0
                    ? types
                    : [{ id: 'docs', name: 'Document', description: '' }]
                  ).map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.name}（{tp.id}）
                    </option>
                  ))}
                </NativeSelect>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={copy('nameLabel')}
                  aria-label={copy('nameLabel')}
                  data-testid="artifacts-dialog-new-title"
                />
              </div>
            </>
          )}
          {dialog?.type === 'import' && (
            <>
              <DialogHeader>
                <DialogTitle>{copy('importTitle')}</DialogTitle>
                <DialogDescription>{copy('importDesc')}</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Input
                  value={dialogValue}
                  onChange={(e) => setDialogValue(e.target.value)}
                  placeholder={copy('urlLabel')}
                  aria-label={copy('urlLabel')}
                  data-testid="artifacts-dialog-import-url"
                />
                <Input
                  value={dialogSecond}
                  onChange={(e) => setDialogSecond(e.target.value)}
                  placeholder={copy('inviteLabel')}
                  aria-label={copy('inviteLabel')}
                  data-testid="artifacts-dialog-import-invite"
                />
              </div>
            </>
          )}
          {dialog?.type === 'guide' && (
            <>
              <DialogHeader>
                <DialogTitle>{copy('guideTitle')}</DialogTitle>
                <DialogDescription>{copy('desc')}</DialogDescription>
              </DialogHeader>
              <div className="max-h-80 space-y-2 overflow-y-auto text-label">
                {types.map((tp) => (
                  <div key={tp.id} className="rounded-md border border-border p-2">
                    <div className="font-medium">
                      {tp.name}（{tp.id}）
                    </div>
                    <div className="text-muted-foreground">{tp.description}</div>
                  </div>
                ))}
                {guideText && (
                  <pre className="whitespace-pre-wrap text-caption text-muted-foreground">
                    {guideText}
                  </pre>
                )}
              </div>
            </>
          )}
          {dialog && dialog.type !== 'guide' && (
            <DialogFooter>
              <Button variant="tertiary" size="sm" disabled={busy} onClick={() => setDialog(null)}>
                {copy('cancel')}
              </Button>
              <Button
                size="sm"
                data-testid="artifacts-dialog-confirm"
                disabled={
                  busy ||
                  (dialog.type === 'new' && !newType) ||
                  (dialog.type === 'import' && !dialogValue.trim())
                }
                onClick={() => void submitDialog()}
              >
                {busy && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
                {dialog.type === 'clear' ? copy('confirmClear') : copy('save')}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
