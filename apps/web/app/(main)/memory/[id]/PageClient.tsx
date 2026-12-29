// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useEffect, useId, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useConfirm } from '@/hooks/use-confirm'
import Link from 'next/link'
import { ArrowLeft, Brain, Save, Pencil, X } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Loading, Button, Input, Textarea, StatusPill } from '@ihui/ui-react'
import {
  fetchMemory,
  deleteMemory,
  createMemory,
  formatMemoryTime,
  getMemoryTypeOption,
  getMemoryScopeOption,
} from '@/lib/memory-api'
import type { MemoryEntry } from '@ihui/types'
import { cn } from '@/lib/utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'

const textareaCls =
  'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus resize-y'

export default function MemoryDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params?.id
  const fid = useId()
  const tc = useTranslations('common')
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  const [entry, setEntry] = useState<MemoryEntry | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editCategory, setEditCategory] = useState('')
  const [editText, setEditText] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    void (async () => {
      setLoading(true)
      try {
        const res = await fetchMemory()
        const found = res.entries.find((e) => e.id === id)
        if (cancelled) return
        if (!found) {
          setError('记忆条目不存在')
        } else {
          setEntry(found)
          setEditCategory(found.category)
          setEditText(found.text)
        }
      } catch (err) {
        if (!cancelled) setError(toFriendlyOr(err, '加载失败'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSave() {
    if (!entry) return
    setSaving(true)
    setError(null)
    try {
      await deleteMemory(entry.id)
      await createMemory({
        scope: entry.scope,
        type: entry.type,
        category: editCategory.trim() || '未分类',
        text: editText.trim(),
        source: entry.source,
      })
      router.push('/memory')
    } catch (err) {
      setError(toFriendlyOr(err, '保存失败'))
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!entry) return
    const ok = await confirm({
      title: tc('delete'),
      description: tc('confirmIrreversibleDesc'),
      confirmText: tc('delete'),
      variant: 'destructive',
    })
    if (!ok) return
    setDeleting(true)
    try {
      await deleteMemory(entry.id)
      router.push('/memory')
    } catch (err) {
      setError(toFriendlyOr(err, '删除失败'))
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex items-center justify-center gap-2 py-12 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          加载中...
        </div>
      </div>
    )
  }

  const typeOpt = entry ? getMemoryTypeOption(entry.type) : undefined
  const scopeOpt = entry ? getMemoryScopeOption(entry.scope) : undefined

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-5">
      <header className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="返回记忆列表">
          <Link href="/memory">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary" />
          <h1 className="text-heading font-bold tracking-tight">记忆详情</h1>
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-body text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {entry && (
        <div className="space-y-4 rounded-lg border bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              className={cn(
                'rounded-md px-2 py-0.5 text-size-caption font-medium',
                typeOpt?.color ?? 'bg-muted text-muted-foreground',
              )}
            >
              {typeOpt?.label ?? entry.type}
            </StatusPill>
            <StatusPill className="rounded-md bg-muted px-2 py-0.5 text-size-caption text-muted-foreground">
              {scopeOpt?.label ?? entry.scope}
            </StatusPill>
            <span className="text-size-caption text-muted-foreground/70">来源:{entry.source}</span>
          </div>

          {editing ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${fid}-editCategory`}
                  className="text-label font-medium text-muted-foreground"
                >
                  分类
                </label>
                <Input
                  id={`${fid}-editCategory`}
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  placeholder="分类名称"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor={`${fid}-editText`}
                  className="text-label font-medium text-muted-foreground"
                >
                  内容
                </label>
                <Textarea
                  id={`${fid}-editText`}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={6}
                  className={textareaCls}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">{entry.category}</h2>
              <p className="whitespace-pre-wrap text-body leading-relaxed text-muted-foreground">
                {entry.text}
              </p>
            </div>
          )}

          <div className="flex items-center gap-4 text-size-caption text-muted-foreground/70">
            <span>创建:{formatMemoryTime(entry.createdAt)}</span>
            <span>更新:{formatMemoryTime(entry.updatedAt)}</span>
          </div>

          <div className="flex items-center justify-end gap-2">
            {editing ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(false)
                    setEditCategory(entry.category)
                    setEditText(entry.text)
                  }}
                  disabled={saving || deleting}
                >
                  <X className="h-4 w-4" />
                  取消
                </Button>
                <Button size="sm" onClick={handleSave} disabled={saving || deleting}>
                  {saving ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  保存
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(true)}
                  disabled={deleting}
                >
                  <Pencil className="h-4 w-4" />
                  编辑
                </Button>
                <RowDeleteButton
                  variant="ghost"
                  size="sm"
                  tone="default"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={handleDelete}
                  disabled={deleting}
                  loading={deleting}
                >
                  删除
                </RowDeleteButton>
              </>
            )}
          </div>
        </div>
      )}
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
