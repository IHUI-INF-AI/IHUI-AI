// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { MemoryDetailScreen } from '@ihui/rn-app'
import type { MemoryDetailRow, MemoryDetailSaveInput, MemoryTypeTone } from '@ihui/rn-app'
import type { MemoryEntry, MemoryEntryType } from '@ihui/types'
import {
  createMemory,
  deleteMemory,
  fetchMemory,
  formatMemoryTime,
  getMemoryScopeOption,
  getMemoryTypeOption,
} from '@/lib/memory-api'

const TONE_OF_TYPE: Record<MemoryEntryType, MemoryTypeTone> = {
  preference: 'blue',
  convention: 'violet',
  decision: 'amber',
  fact: 'emerald',
  feedback: 'rose',
  skill_ref: 'cyan',
}

function toRow(entry: MemoryEntry): MemoryDetailRow {
  const typeOpt = getMemoryTypeOption(entry.type)
  const scopeOpt = getMemoryScopeOption(entry.scope)
  return {
    id: entry.id,
    typeLabel: typeOpt?.label ?? entry.type,
    typeTone: TONE_OF_TYPE[entry.type] ?? 'gray',
    scopeLabel: scopeOpt?.label ?? entry.scope,
    source: entry.source,
    category: entry.category,
    text: entry.text,
    createdAtText: formatMemoryTime(entry.createdAt),
    updatedAtText: formatMemoryTime(entry.updatedAt),
  }
}

export default function MemoryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()
  const qc = useQueryClient()

  const q = useQuery({
    queryKey: ['memory', 'entries'],
    queryFn: () => fetchMemory(),
  })

  const entry: MemoryEntry | undefined = q.data?.entries.find((e) => e.id === id)
  const notFound = !q.isLoading && !q.error && q.data && !entry

  const handleSave = async (input: MemoryDetailSaveInput): Promise<string | null> => {
    if (!entry) return t('memoryDetail.notFound')
    try {
      // 后端无 PATCH:沿用原页「删除后按原 scope/type/source 重建」的保存口径
      await deleteMemory(entry.id)
      await createMemory({
        scope: entry.scope,
        type: entry.type,
        category: input.category || '未分类',
        text: input.text,
        source: entry.source,
      })
      await qc.invalidateQueries({ queryKey: ['memory'] })
      router.push('/memory')
      return null
    } catch (err) {
      return errorMessage(err)
    }
  }

  const handleDelete = async (): Promise<string | null> => {
    if (!entry) return t('memoryDetail.notFound')
    try {
      await deleteMemory(entry.id)
      await qc.invalidateQueries({ queryKey: ['memory'] })
      router.push('/memory')
      return null
    } catch (err) {
      return errorMessage(err)
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4">
      <MemoryDetailScreen
        t={t}
        loading={q.isLoading}
        error={
          q.error
            ? String((q.error as Error).message)
            : notFound
              ? t('memoryDetail.notFound')
              : null
        }
        entry={entry ? toRow(entry) : null}
        onSave={handleSave}
        onDelete={handleDelete}
        onBack={() => router.push('/memory')}
        onRetry={() => void q.refetch()}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
