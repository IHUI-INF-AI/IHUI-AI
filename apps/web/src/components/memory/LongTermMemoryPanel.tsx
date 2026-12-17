// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 长期记忆管理(遵循统一工程规范;跨会话沉淀偏好/约定/教训)。
// 消费:
//   GET   /api/longterm-memory/entries                  → 列表 + type/importance 过滤
//   POST  /api/longterm-memory/entries                  → 手动新增
//   DELETE /api/longterm-memory/entries/{id}            → 删除
//   POST  /api/longterm-memory/entries/{id}/important   → 提升重要度(+1)
//   POST  /api/longterm-memory/extract                  → 归纳本会话(导入)
// 未登录(401)提示"请先登录"。后端:ai-service routers/agent_memory.py(prefix=/longterm-memory)。

'use client'

import * as React from 'react'
import { Button, Textarea, NativeSelect } from '@ihui/ui-react'
import { Brain, CircleX, Loader2, Plus, Search, Sparkles, Trash2, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { fetchApi } from '@/lib/api'
import {
  MEMORY_TYPE_LABELS,
  MEMORY_TYPES,
  createMemoryEntry,
  deleteMemoryEntry,
  extractMemoryFromMessages,
  markMemoryImportant,
} from '@/api/longterm-memory-api'
import type { LongTermMemoryListResult } from '@/api/longterm-memory-api'

// "归纳本会话"的示例消息(含强化标记,可被规则式抽取,空会话返回 0)
const SAMPLE_MESSAGES: Array<{ role: string; content: string }> = [
  { role: 'user', content: '以后统一用 pnpm 管理依赖,遵循 monorepo 规范' },
  { role: 'assistant', content: '记住了,下次避免再用 npm 直接安装依赖' },
]

export default function LongTermMemoryPanel() {
  const t = useTranslations('memoryManager')
  const [type, setType] = React.useState('')
  const [importanceMin, setImportanceMin] = React.useState(0)
  const [data, setData] = React.useState<LongTermMemoryListResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [needLogin, setNeedLogin] = React.useState(false)

  // 手动新增
  const [newOpen, setNewOpen] = React.useState(false)
  const [newType, setNewType] = React.useState('lesson_learned')
  const [newContent, setNewContent] = React.useState('')

  // 操作反馈
  const [busyId, setBusyId] = React.useState('')
  const [actionError, setActionError] = React.useState('')
  const [extracting, setExtracting] = React.useState(false)
  const [extractMsg, setExtractMsg] = React.useState('')

  const load = React.useCallback(
    async (typ: string, impMin: number) => {
      setLoading(true)
      setError('')
      setNeedLogin(false)
      const r = await fetchApi<LongTermMemoryListResult>(
        `/api/longterm-memory/entries?page=1&page_size=100${typ ? `&type=${encodeURIComponent(typ)}` : ''}${impMin ? `&importance_min=${impMin}` : ''}`,
      )
      setLoading(false)
      if (!r.success) {
        if (r.status === 401) setNeedLogin(true)
        else setError((r as { message?: string }).message || t('loadFailed'))
        setData(null)
        return
      }
      setData(r.data)
    },
    [t],
  )

  React.useEffect(() => {
    void load(type, importanceMin)
  }, [load, type, importanceMin])

  const refresh = () => void load(type, importanceMin)

  const runOp = async (op: () => Promise<unknown>, id: string) => {
    setBusyId(id)
    setActionError('')
    try {
      await op()
      setActionError('')
      refresh()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : t('opFailed'))
    } finally {
      setBusyId('')
    }
  }

  const handleCreate = async () => {
    if (!newContent.trim()) return
    setActionError('')
    try {
      await createMemoryEntry({ type: newType, content: newContent.trim() })
      setNewContent('')
      setNewOpen(false)
      refresh()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : t('addFailed'))
    }
  }

  const handleExtract = async () => {
    setExtracting(true)
    setExtractMsg('')
    setActionError('')
    try {
      const res = await extractMemoryFromMessages(SAMPLE_MESSAGES)
      setExtractMsg(
        t('extractDone', {
          imported: res.imported,
          added: res.stats.added,
          merged: res.stats.merged,
        }),
      )
      refresh()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : t('extractFailed'))
    } finally {
      setExtracting(false)
    }
  }

  const items = data?.items ?? []
  const empty = !loading && !needLogin && !error && data && data.total === 0

  return (
    <div className="py-4 mx-auto max-w-5xl px-4">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Brain className="h-5 w-5 text-primary" />
        <h1 className="text-display font-bold">{t('title')}</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void handleExtract()}
            disabled={extracting}
            className="gap-1.5 font-medium"
          >
            {extracting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {t('extract')}
          </Button>
          <Button
            onClick={() => setNewOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md bg-cta px-3 py-1.5 text-body font-medium text-cta-foreground transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> {t('add')}
          </Button>
        </div>
      </div>
      <p className="mb-4 text-body text-muted-foreground">{t('subtitle')}</p>

      {/* 过滤条 */}
      <div className="mb-4 flex flex-wrap items-center gap-3 text-body">
        <label className="flex items-center gap-1.5 text-muted-foreground">
          {t('type')}
          <NativeSelect
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-md border border-stroke-default bg-background px-2 py-1.5 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
          >
            <option value="">{t('all')}</option>
            {MEMORY_TYPES.map((mt) => (
              <option key={mt} value={mt}>
                {MEMORY_TYPE_LABELS[mt] ?? mt}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-1.5 text-muted-foreground">
          {t('importance')}
          <NativeSelect
            value={importanceMin}
            onChange={(e) => setImportanceMin(Number(e.target.value))}
            className="rounded-md border border-stroke-default bg-background px-2 py-1.5 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
          >
            <option value={0}>{t('all')}</option>
            <option value={3}>≥3</option>
            <option value={4}>≥4</option>
            <option value={5}>5</option>
          </NativeSelect>
        </label>
        <span className="ml-auto text-label text-muted-foreground">
          {data ? t('totalCount', { count: data.total }) : ''}
        </span>
      </div>

      {/* 手动新增 */}
      {newOpen && (
        <div className="mb-4 rounded-xl border border-stroke-default p-3">
          <label className="mb-2 flex items-center gap-1.5 text-body font-medium">
            {t('type')}
            <NativeSelect
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="rounded-md border border-stroke-default bg-background px-2 py-1 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
            >
              {MEMORY_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {MEMORY_TYPE_LABELS[mt] ?? mt}
                </option>
              ))}
            </NativeSelect>
          </label>
          <Textarea
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder={t('contentPlaceholder')}
            rows={2}
            className="w-full rounded-md border border-stroke-default bg-background px-3 py-2 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button
              variant="bare"
              onClick={() => setNewOpen(false)}
              className="h-auto rounded-md border border-stroke-default px-3 py-1.5 text-body transition hover:bg-muted"
            >
              {t('cancel')}
            </Button>
            <Button
              onClick={() => void handleCreate()}
              disabled={!newContent.trim()}
              className="rounded-md bg-cta px-3 py-1.5 text-body font-medium text-cta-foreground transition hover:opacity-90 disabled:opacity-40"
            >
              {t('save')}
            </Button>
          </div>
        </div>
      )}

      {extractMsg && (
        <p className="mb-4 flex items-center gap-1.5 rounded-lg bg-emerald-500/10 p-3 text-body text-emerald-600">
          <Sparkles className="h-4 w-4" /> {extractMsg}
        </p>
      )}
      {needLogin && (
        <p className="mb-4 flex items-center gap-1.5 rounded-lg bg-destructive/10 p-3 text-body text-destructive">
          <CircleX className="h-4 w-4" /> {t('needLogin')}
        </p>
      )}
      {(error || actionError) && (
        <p className="mb-4 flex items-center gap-1.5 rounded-lg bg-destructive/10 p-3 text-body text-destructive">
          <XCircle className="h-4 w-4" /> {error || actionError}
        </p>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-16 text-body text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> {t('loading')}
        </div>
      )}
      {empty && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-stroke-default py-16 text-body text-muted-foreground">
          <Search className="h-5 w-5" /> {t('empty')}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="space-y-2">
          {items.map((entry) => {
            const label = MEMORY_TYPE_LABELS[entry.type] ?? entry.type
            return (
              <div key={entry.memory_id} className="rounded-xl border border-stroke-default p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-cta/10 px-1.5 py-0.5 text-label font-medium text-primary">
                    {label}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                    <Sparkles className="h-3 w-3" />{' '}
                    {t('importanceValue', { value: entry.importance })}
                  </span>
                  {entry.created_at && (
                    <span className="text-label text-muted-foreground/70">{entry.created_at}</span>
                  )}
                  <span className="ml-auto flex items-center gap-2">
                    <Button
                      variant="bare"
                      onClick={() =>
                        void runOp(() => markMemoryImportant(entry.memory_id), entry.memory_id)
                      }
                      disabled={busyId === entry.memory_id || entry.importance >= 5}
                      className="h-auto inline-flex items-center gap-1 rounded-md border border-stroke-default px-2 py-1 text-label transition hover:bg-muted disabled:opacity-40"
                    >
                      {busyId === entry.memory_id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {t('boostImportance')}
                    </Button>
                    <Button
                      variant="bare"
                      onClick={() =>
                        void runOp(() => deleteMemoryEntry(entry.memory_id), entry.memory_id)
                      }
                      disabled={busyId === entry.memory_id}
                      className="h-auto inline-flex items-center gap-1 rounded-md border border-stroke-danger-soft px-2 py-1 text-label text-destructive transition hover:bg-destructive/10 disabled:opacity-40"
                    >
                      {busyId === entry.memory_id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      {t('delete')}
                    </Button>
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-body">{entry.content}</p>
                {(entry.keywords?.length > 0 || entry.tags?.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(entry.tags ?? []).map((tag) => (
                      <span
                        key={`t-${tag}`}
                        className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                      >
                        #{tag}
                      </span>
                    ))}
                    {(entry.keywords ?? []).map((kw) => (
                      <span
                        key={`k-${kw}`}
                        className="rounded bg-background px-1.5 py-0.5 text-label text-muted-foreground/70 ring-1 ring-stroke-default"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
