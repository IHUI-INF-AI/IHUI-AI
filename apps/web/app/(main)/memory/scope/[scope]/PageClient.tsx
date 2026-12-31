// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useConfirm } from '@/hooks/use-confirm'
import Link from 'next/link'
import { Plus, Brain, ArrowLeft } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchMemory, deleteMemory, getMemoryScopeOption } from '@/lib/memory-api'
import {
  MEMORY_SCOPES,
  type MemoryEntry,
  type MemoryScope,
  type MemoryEntryType,
} from '@ihui/types'
import { MemoryCard } from '@/components/memory/MemoryCard'
import { MemoryTypeFilter, type TypeFilter } from '@/components/memory/MemoryTypeFilter'
import { AiAssistButton } from '@/components/ai/ai-assist'

const VALID_SCOPES: readonly MemoryScope[] = MEMORY_SCOPES

export default function MemoryScopePage() {
  const params = useParams<{ scope: string }>()
  const router = useRouter()
  const t = useTranslations('memory')
  const tc = useTranslations('common')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const rawScope = params?.scope
  const isValidScope = rawScope ? (VALID_SCOPES as readonly string[]).includes(rawScope) : false
  const scope = isValidScope ? (rawScope as MemoryScope) : undefined
  const scopeOpt = scope ? getMemoryScopeOption(scope) : undefined

  const [type, setType] = useState<TypeFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [entries, setEntries] = useState<MemoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!scope) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetchMemory({ scope })
      setEntries(res.entries)
    } catch (err) {
      setError(toFriendlyOr(err, '加载失败'))
    } finally {
      setLoading(false)
    }
  }, [scope])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = entries.filter((e) => {
    if (type !== 'all' && e.type !== (type as MemoryEntryType)) return false
    const k = keyword.trim().toLowerCase()
    if (!k) return true
    return e.text.toLowerCase().includes(k) || e.category.toLowerCase().includes(k)
  })

  async function handleDelete(id: string) {
    if (!scope) return
    const ok = await confirm({
      title: t('delete'),
      description: tc('confirmIrreversibleDesc'),
      confirmText: t('delete'),
      variant: 'destructive',
    })
    if (!ok) return
    setDeletingId(id)
    try {
      await deleteMemory(id, { scope })
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch (err) {
      setError(toFriendlyOr(err, '删除失败'))
    } finally {
      setDeletingId(null)
    }
  }

  if (!isValidScope) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="flex items-center gap-3">
          <Button aria-label="返回记忆列表" asChild variant="ghost" size="icon">
            <Link href="/memory">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-heading font-bold">无效的作用域</h1>
        </div>
        <div className="flex items-center gap-2 rounded-md bg-destructive-soft p-3 text-body text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          作用域 &ldquo;{rawScope}&rdquo; 不存在,有效值:global / project / session / user
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-5">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button aria-label="返回记忆列表" asChild variant="ghost" size="icon">
            <Link href="/memory">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            <h1 className="text-heading font-bold tracking-tight">
              {scopeOpt?.label ?? scope} 记忆
            </h1>
            <span className="text-body text-muted-foreground">({entries.length})</span>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/memory/new">
            <Plus className="h-4 w-4" />
            新建
          </Link>
        </Button>
      </header>

      <div className="flex flex-col gap-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
        <MemoryTypeFilter active={type} onChange={setType} />
        <SearchInput
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索分类或内容..."
          wrapperClassName="w-full min-[640px]:max-w-xs"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md bg-destructive-soft p-3 text-body text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          加载中...
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg bg-card py-8 text-center">
          <Brain className="h-10 w-10 text-muted-foreground/50" />
          <p className="text-label text-muted-foreground">该作用域下还没有记忆条目</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/memory/new">
                <Plus className="h-4 w-4" />
                创建记忆
              </Link>
            </Button>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'memory.scope_empty' }} />
          </div>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {filtered.map((entry) => (
            <MemoryCard
              key={entry.id}
              entry={entry}
              onDelete={handleDelete}
              onEdit={(e) => {
                router.push(`/memory/${e.id}`)
              }}
              deleting={deletingId === entry.id}
            />
          ))}
        </div>
      )}
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
