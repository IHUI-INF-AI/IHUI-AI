// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, Switch } from '@ihui/ui-react'
import { MemoryScreen } from '@ihui/rn-app/pilot'
import LongTermMemoryPanel from '@/components/memory/LongTermMemoryPanel'
import { MemoryModeTabs, type MemoryMode } from '@/components/memory/MemoryModeTabs'
import { fetchMemory, deleteMemory } from '@/lib/memory-api'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { AiAssistButton } from '@/components/ai/ai-assist'
import type { MemoryEntry, MemoryScope, MemoryEntryType } from '@ihui/types'


import { resolveAutoMemoryEnabled } from '@/lib/auto-memory'


export default function MemoryListPage() {
  const t = useTranslations()
  const router = useRouter()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const [mode, setMode] = useState<MemoryMode>('agent')
  const [entries, setEntries] = useState<MemoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [keyword, setKeyword] = useState('')
  const [scope, setScope] = useState<'all' | MemoryScope>('all')
  const [type, setType] = useState<'all' | MemoryEntryType>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [autoMemory, setAutoMemory] = useState(true)
  const [autoMemoryGlobal, setAutoMemoryGlobal] = useState(true)
  const [autoMemoryLoading, setAutoMemoryLoading] = useState(true)
  const [autoMemoryToast, setAutoMemoryToast] = useState<{
    type: 'success' | 'error'
    msg: string
  } | null>(null)

  useEffect(() => {
    if (!allow) return
    let cancelled = false
    // 两个请求并行:per-user 偏好 + 部署方全局 env 镜像(只读一个布尔)。
    // 用 allSettled:env 端点是后加的,不可用时不吞掉用户的隐私偏好。
    void Promise.allSettled([
      fetchApi<{ settings: Record<string, string> }>('/settings/privacy'),
      fetchApi<{ autoMemoryGloballyEnabled?: boolean }>('/settings/runtime-flags'),
    ]).then(([prefsSettled, flagsSettled]) => {
      if (cancelled) return
      const flagsOff =
        flagsSettled.status === 'fulfilled' &&
        flagsSettled.value?.success === true &&
        flagsSettled.value.data?.autoMemoryGloballyEnabled === false
      const globalEnabled = !flagsOff
      setAutoMemoryGlobal(globalEnabled)

      const prefsRes = prefsSettled.status === 'fulfilled' ? prefsSettled.value : undefined
      if (prefsRes?.success) {
        setAutoMemory(resolveAutoMemoryEnabled(prefsRes.data.settings ?? {}, globalEnabled))
      } else {
        setAutoMemory(resolveAutoMemoryEnabled({}, globalEnabled))
      }
      setAutoMemoryLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [allow])

  useEffect(() => {
    if (!autoMemoryToast) return
    const timer = setTimeout(() => setAutoMemoryToast(null), 3000)
    return () => clearTimeout(timer)
  }, [autoMemoryToast])

  async function handleAutoMemoryChange(value: boolean) {
    // 全局闸关闭时界面不能拨回"开启"(会造成界面亮着、后端不提取的假开关)
    if (!autoMemoryGlobal) {
      setAutoMemory(false)
      return
    }
    setAutoMemory(value)
    try {
      const res = await fetchApi('/settings/privacy', {
        method: 'PUT',
        // 界面是 opt-in,落库键是 opt-out ⇒ 必须取反
        body: JSON.stringify({ autoMemoryOptOut: String(!value) }),
      })
      setAutoMemoryToast({
        type: res.success ? 'success' : 'error',
        msg: res.success ? t('memory.autoMemorySaveSuccess') : t('memory.autoMemorySaveFailed'),
      })
    } catch {
      setAutoMemoryToast({ type: 'error', msg: t('memory.autoMemorySaveFailed') })
    }
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const query = scope === 'all' ? {} : { scope: scope as MemoryScope }
      const res = await fetchMemory(query)
      setEntries(res.entries)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [scope])

  useEffect(() => {
    if (!allow) {
      setLoading(false)
      return
    }
    void load()
  }, [load, allow])

  // 屏契约:entries 传"已按 type/关键词过滤后的条目",scope 由服务端参数处理
  const filtered = entries.filter((e) => {
    if (type !== 'all' && e.type !== type) return false
    const k = keyword.trim().toLowerCase()
    if (!k) return true
    return e.text.toLowerCase().includes(k) || e.category.toLowerCase().includes(k)
  })

  async function handleDelete(id: string) {
    setDeletingId(id)
    try {
      const query = scope === 'all' ? {} : { scope: scope as MemoryScope }
      await deleteMemory(id, query)
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败')
    } finally {
      setDeletingId(null)
    }
  }

  const banner = (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4" />
            {t('memory.autoMemory')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 flex-1 text-body text-muted-foreground">
              {t('memory.autoMemoryDesc')}
            </span>
            <Switch
              checked={autoMemory}
              disabled={autoMemoryLoading || !autoMemoryGlobal}
              onCheckedChange={handleAutoMemoryChange}
              className="shrink-0"
            />
          </div>
        </CardContent>
      </Card>
      {autoMemoryToast && (
        <div
          className={`fixed right-4 top-4 z-modal rounded-md px-4 py-2 text-body text-white shadow-elevation-lg ${autoMemoryToast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}
        >
          {autoMemoryToast.msg}
        </div>
      )}
    </>
  )

  return (
    <div className="w-full">
      <MemoryModeTabs mode={mode} onChange={setMode} />
      {mode === 'agent' ? (
        <MemoryScreen
      t={t}
      loggedIn={allow}
      entries={filtered}
      loading={loading}
      refreshing={false}
      error={error ?? ''}
      deleting={deletingId !== null}
      saving={false}
      search={keyword}
      onSearchChange={setKeyword}
      scopeFilter={scope === 'all' ? null : scope}
      onScopeFilterChange={(next) => setScope(next ?? 'all')}
      typeFilter={type === 'all' ? null : type}
      onTypeFilterChange={(next) => setType(next ?? 'all')}
      expandedId={expandedId}
      onToggleExpand={(id) => setExpandedId((prev) => (prev === id ? null : id))}
      createVisible={false}
      onOpenCreate={() => router.push('/memory/new')}
      onCloseCreate={() => undefined}
      newText=""
      onNewTextChange={() => undefined}
      newCategory=""
      onNewCategoryChange={() => undefined}
      newType="preference"
      onNewTypeChange={() => undefined}
      newScope="global"
      onNewScopeChange={() => undefined}
      onCreateSubmit={() => undefined}
      onDelete={(entry) => void handleDelete(entry.id)}
      onOpenDetail={(id) => router.push(`/memory/${id}`)}
      onRefresh={() => void load()}
      onRetry={() => void load()}
      onBack={() => router.back()}
      renderBanner={() => banner}
      renderEmptyExtra={() => <AiAssistButton ctx={{ channel: 'list', errorCode: 'memory.empty' }} />}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
      ) : (
        <LongTermMemoryPanel />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
