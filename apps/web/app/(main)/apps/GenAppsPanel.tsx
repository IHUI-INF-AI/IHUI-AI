// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArchiveRestore, Loader2, Plus, Settings2, Sparkles, Trash2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import { toast } from '@/components/common'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { deleteGenApp, listMyApps, listTrashApps, restoreGenApp } from '@/gen-app/client'
import type { GenAppDetail } from '@/gen-app/types'
import { TapTarget } from '@ihui/ui-react'

const STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  archived: '已归档',
}

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  archived: 'bg-muted text-muted-foreground',
}

function fmtDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function GenAppsPanel() {
  const [items, setItems] = React.useState<GenAppDetail[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [q, setQ] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [trashOpen, setTrashOpen] = React.useState(false)
  const [trash, setTrash] = React.useState<
    Array<{ id: string; name: string; deletedAt: string; purgeAt: string; expired: boolean }>
  >([])
  const [trashLoading, setTrashLoading] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const data = await listMyApps({ pageSize: 60, status, q })
      setItems(data.items ?? [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载应用失败')
    } finally {
      setLoading(false)
    }
  }, [q, status])

  React.useEffect(() => {
    void load()
  }, [load])

  const loadTrash = async () => {
    setTrashLoading(true)
    try {
      const data = await listTrashApps()
      setTrash(data.items ?? [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载回收站失败')
    } finally {
      setTrashLoading(false)
    }
  }

  const onDelete = async (app: GenAppDetail) => {
    if (!window.confirm(`把「${app.name}」放进回收站？7 天内可以恢复。`)) return
    setBusyId(app.id)
    try {
      await deleteGenApp(app.id)
      toast.success('已移入回收站')
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败')
    } finally {
      setBusyId(null)
    }
  }

  const onRestore = async (id: string) => {
    setBusyId(id)
    try {
      await restoreGenApp(id)
      toast.success('已恢复')
      await Promise.all([load(), loadTrash()])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '恢复失败')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-title font-semibold">生成式应用</h2>
          <p className="mt-1 text-caption text-muted-foreground">
            在对话里描述需求，AI 会在工作区生成多页面应用；点开即可继续编辑或分享。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTrashOpen((v) => !v)
              if (!trashOpen) void loadTrash()
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stroke-default px-3 text-caption hover:bg-accent"
          >
            <ArchiveRestore className="h-4 w-4" />
            回收站
          </button>
          <Link
            href="/chat"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            用对话创建
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索应用名称"
          className="h-9 w-56 rounded-md border bg-background px-3 text-caption outline-none focus:ring-2 focus:ring-ring"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-caption"
        >
          <option value="">全部状态</option>
          <option value="draft">草稿</option>
          <option value="published">已发布</option>
          <option value="archived">已归档</option>
        </select>
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
      </div>

      {trashOpen ? (
        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-caption font-medium">回收站（删除后保留 7 天）</p>
            {trashLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          </div>
          {trash.length === 0 ? (
            <p className="text-caption text-muted-foreground">回收站是空的。</p>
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
                      删除于 {fmtDate(item.deletedAt)} ·{' '}
                      {item.expired ? '已到期，等待清理' : `清理于 ${fmtDate(item.purgeAt)}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void onRestore(item.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-stroke-default px-2 text-caption hover:bg-accent disabled:opacity-50"
                  >
                    {busyId === item.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ArchiveRestore className="h-3.5 w-3.5" />
                    )}
                    恢复
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-caption text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 正在加载应用…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-body font-medium">还没有生成式应用</p>
          <p className="mt-1 text-caption text-muted-foreground">
            打开对话，描述你要的表单、报名页或数据看板，AI 会直接生成并放进这里。
          </p>
          <Link
            href="/chat"
            className="mt-4 inline-flex h-9 items-center rounded-md bg-cta px-4 text-caption font-medium text-cta-foreground"
          >
            去对话创建
          </Link>
          <div className="mt-3 flex justify-center">
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'gen_apps.empty' }} />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((app) => (
            <article
              key={app.id}
              className="flex flex-col rounded-lg border bg-card p-4 shadow-elevation-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-body font-semibold">{app.name}</h3>
                  <p className="mt-1 line-clamp-2 min-h-[2.4em] text-caption text-muted-foreground">
                    {app.description || '暂无简介'}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-caption font-medium',
                    STATUS_STYLE[app.status] ?? STATUS_STYLE.archived,
                  )}
                >
                  {STATUS_LABEL[app.status] ?? app.status}
                </span>
              </div>

              <p className="mt-2 text-caption text-muted-foreground">
                {app.pageCount} 个页面 · {app.collectionCount ?? 0} 个数据表 · v{app.version}
                {app.status === 'published' ? ` · 线上 v${app.publishedVersion}` : ''}
              </p>
              <p className="mt-0.5 text-caption text-muted-foreground">
                更新于 {fmtDate(app.updatedAt)}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  href={`/apps/${app.id}`}
                  className="inline-flex h-8 items-center rounded-md bg-cta px-3 text-caption font-medium text-cta-foreground hover:opacity-90"
                >
                  打开
                </Link>
                <Link
                  href={`/apps/${app.id}/settings`}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-stroke-default px-2 text-caption hover:bg-accent"
                >
                  <Settings2 className="h-3.5 w-3.5" /> 设置
                </Link>
                {app.status === 'published' ? (
                  <Link
                    href={`/s/${app.shortCode}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-stroke-default px-2 text-caption hover:bg-accent"
                  >
                    公开页
                  </Link>
                ) : null}
                <TapTarget
                  type="button"
                  aria-label={`删除应用 ${app.name}`}
                  disabled={busyId === app.id}
                  onClick={() => void onDelete(app)}
                  className="ml-auto inline-flex h-8 items-center gap-1 rounded-md px-2 text-caption text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                >
                  {busyId === app.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </TapTarget>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
