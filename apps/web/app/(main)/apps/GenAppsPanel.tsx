// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArchiveRestore, Plus, Settings2, Sparkles } from 'lucide-react'

import { useLocale, useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { toast } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'
import { deleteGenApp, listMyApps, listTrashApps, restoreGenApp } from '@/gen-app/client'
import type { GenAppDetail } from '@/gen-app/types'
import { Loading, Button, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { createDateFormatter } from '@/lib/date-format'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useAiPanelStore } from '@/stores/ai-panel'

/** AI 辅助按钮只在空态出现，按需分包，避免整包 AI 弹窗进入应用广场首屏。 */
const AiAssistButton = dynamic(
  () => import('@/components/ai/ai-assist').then((m) => m.AiAssistButton),
  { loading: () => null },
)
const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  archived: 'bg-muted text-muted-foreground',
}

function fmtDate(value: string | null | undefined, locale: string): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return createDateFormatter(locale, 'monthDayTime').format(d)
}

const PAGE_SIZE = 60

export function GenAppsPanel() {
  const t = useTranslations('apps')
  const tc = useTranslations('common')
  const locale = useLocale()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [items, setItems] = React.useState<GenAppDetail[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [q, setQ] = React.useState('')
  const [debouncedQ, setDebouncedQ] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [trashOpen, setTrashOpen] = React.useState(false)
  const [trash, setTrash] = React.useState<
    Array<{ id: string; name: string; deletedAt: string; purgeAt: string; expired: boolean }>
  >([])
  const [trashLoading, setTrashLoading] = React.useState(false)
  const requestSeq = React.useRef(0)
  const trashSeq = React.useRef(0)

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q.trim()), q ? 280 : 0)
    return () => window.clearTimeout(timer)
  }, [q])

  const load = React.useCallback(
    async (targetPage: number) => {
      const seq = ++requestSeq.current
      if (targetPage <= 1) {
        setLoading(true)
        setError(null)
      } else {
        setLoadingMore(true)
      }
      try {
        const data = await listMyApps({
          page: targetPage,
          pageSize: PAGE_SIZE,
          status,
          q: debouncedQ,
        })
        if (seq !== requestSeq.current) return
        const nextItems = data.items ?? []
        setTotal(data.total ?? 0)
        setPage(data.page || targetPage)
        setItems((current) => {
          if (targetPage <= 1) return nextItems
          const next = [...current]
          for (const entry of nextItems) {
            if (!next.some((item) => item.id === entry.id)) next.push(entry)
          }
          return next
        })
      } catch (err) {
        if (seq !== requestSeq.current) return
        if (targetPage <= 1) setError(toFriendlyOr(err, t('loadAppsFailed')))
        else toast.error(toFriendlyOr(err, t('loadAppsFailed')))
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [debouncedQ, status, t],
  )

  React.useEffect(() => {
    void load(1)
  }, [load])

  const loadTrash = React.useCallback(async () => {
    const seq = ++trashSeq.current
    setTrashLoading(true)
    try {
      const data = await listTrashApps()
      if (seq !== trashSeq.current) return
      setTrash(data.items ?? [])
    } catch {
      if (seq === trashSeq.current) toast.error(t('loadTrashFailed'))
    } finally {
      if (seq === trashSeq.current) setTrashLoading(false)
    }
  }, [t])

  const onDelete = async (app: GenAppDetail) => {
    const confirmed = await confirm({
      title: t('moveToTrashTitle'),
      description: t('moveToTrashConfirm', { name: app.name }),
      variant: 'destructive',
    })
    if (!confirmed) return
    setBusyId(app.id)
    try {
      await deleteGenApp(app.id)
      toast.success(t('movedToTrash'))
      await load(1)
    } catch {
      toast.error(t('deleteFailed'))
    } finally {
      setBusyId(null)
    }
  }

  const onRestore = async (id: string) => {
    setBusyId(id)
    try {
      await restoreGenApp(id)
      toast.success(t('restored'))
      await Promise.all([load(1), loadTrash()])
    } catch {
      toast.error(t('restoreFailed'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-4">
      <ConfirmDialogRenderer />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-title font-semibold">{t('genTitle')}</h2>
          <p className="mt-1 text-caption text-muted-foreground">{t('genSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={() => {
              const next = !trashOpen
              setTrashOpen(next)
              if (next) void loadTrash()
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-line-container px-3 text-caption hover:bg-accent"
          >
            <ArchiveRestore className="h-4 w-4" />
            {t('trash')}
          </Button>
          <Link
            href="/"
            onClick={() => useAiPanelStore.getState().openPanel()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            {t('createByChat')}
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('searchApps')}
          wrapperClassName="w-56"
        />
        <NativeSelect
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-9 rounded-md border border-line-container bg-background px-2 text-caption"
        >
          <option value="">{t('allStatus')}</option>
          <option value="draft">{t('statusDraft')}</option>
          <option value="published">{t('statusPublished')}</option>
          <option value="archived">{t('statusArchived')}</option>
        </NativeSelect>
        {loading ? <Loading iconOnly size="md" className="h-4 w-4 text-muted-foreground" /> : null}
      </div>

      {trashOpen ? (
        <div className="rounded-lg bg-muted/30 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-caption font-medium">{t('trashTitle')}</p>
            {trashLoading ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
          </div>
          {trashLoading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-caption text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {tc('loading')}
            </div>
          ) : trash.length === 0 ? (
            <p className="text-caption text-muted-foreground">{t('trashEmpty')}</p>
          ) : (
            <ul className="space-y-2">
              {trash.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background px-3 py-2"
                >
                  <div>
                    <p className="text-caption font-medium">{item.name}</p>
                    <p className="text-caption text-muted-foreground">
                      {t('deletedAt', { date: fmtDate(item.deletedAt, locale) })} ·{' '}
                      {item.expired
                        ? t('expiredPending')
                        : t('purgeAt', { date: fmtDate(item.purgeAt, locale) })}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void onRestore(item.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 text-caption hover:bg-accent disabled:opacity-50"
                  >
                    {busyId === item.id ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    )}
                    {t('restore')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-line-danger bg-destructive/10 px-4 py-3 text-body text-destructive"
        >
          <p>{error}</p>
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="mt-2"
            onClick={() => void load(1)}
          >
            {tc('retry')}
          </Button>
        </div>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-caption text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> {t('loadingApps')}
        </div>
      ) : items.length === 0 ? (
        error ? null : (
          <div className="rounded-lg p-8 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-body font-medium">{t('noGenApps')}</p>
            <p className="mt-1 text-caption text-muted-foreground">{t('noGenAppsHint')}</p>
            <Link
              href="/"
              onClick={() => useAiPanelStore.getState().openPanel()}
              className="mt-4 inline-flex h-9 items-center rounded-md bg-cta px-4 text-caption font-medium text-cta-foreground"
            >
              {t('goCreate')}
            </Link>
            <div className="mt-3 flex justify-center">
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'gen_apps.empty' }} />
            </div>
          </div>
        )
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((app) => (
              <article
                key={app.id}
                className="flex flex-col rounded-lg bg-card p-4 shadow-elevation-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate section-title-sm">{app.name}</h3>
                    <p className="mt-1 line-clamp-2 min-h-[2.4em] text-caption text-muted-foreground">
                      {app.description || t('noDesc')}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-2 py-0.5 text-caption font-medium',
                      STATUS_STYLE[app.status] ?? STATUS_STYLE.archived,
                    )}
                  >
                    {app.status === 'draft'
                      ? t('statusDraft')
                      : app.status === 'published'
                        ? t('statusPublished')
                        : app.status === 'archived'
                          ? t('statusArchived')
                          : app.status}
                  </span>
                </div>

                <p className="mt-2 text-caption text-muted-foreground">
                  {t('pagesAndTables', {
                    pages: app.pageCount,
                    tables: app.collectionCount ?? 0,
                    version: app.version,
                  })}
                  {app.status === 'published'
                    ? ' · ' + t('onlineVersion', { version: app.publishedVersion ?? '' })
                    : ''}
                </p>
                <p className="mt-0.5 text-caption text-muted-foreground">
                  {t('updatedAt', { date: fmtDate(app.updatedAt, locale) })}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/apps/${app.id}`}
                    className="inline-flex h-8 items-center rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground hover:opacity-90"
                  >
                    {t('openApp')}
                  </Link>
                  <Link
                    href={`/apps/${app.id}/settings`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-line-container px-2 text-caption hover:bg-accent"
                  >
                    <Settings2 className="h-3.5 w-3.5" /> {t('settings')}
                  </Link>
                  {app.status === 'published' ? (
                    <Link
                      href={`/s/${app.shortCode}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-line-container px-2 text-caption hover:bg-accent"
                    >
                      {t('publicPage')}
                    </Link>
                  ) : null}
                  <RowDeleteButton
                    variant="bare"
                    size="sm"
                    type="button"
                    tone="default"
                    aria-label={t('deleteAppAria', { name: app.name })}
                    disabled={busyId === app.id}
                    loading={busyId === app.id}
                    onClick={() => void onDelete(app)}
                    className=" ml-auto inline-flex items-center gap-1 rounded-md px-2 text-caption text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                    iconClassName="h-3.5 w-3.5"
                  />
                </div>
              </article>
            ))}
          </div>
          {items.length < total ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="sm"
                type="button"
                disabled={loadingMore}
                onClick={() => void load(page + 1)}
                className="inline-flex items-center gap-1.5"
              >
                {loadingMore ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
                {loadingMore ? tc('loading') : t('loadMore')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
