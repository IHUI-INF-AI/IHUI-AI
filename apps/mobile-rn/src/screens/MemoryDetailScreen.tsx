// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MemoryDetailScreen 单条记忆详情(mobile-rn 端 wrapper)
 *
 * 共享屏 @ihui/rn-app MemoryDetailScreen 只负责渲染;本 wrapper 保留平台职责:
 * 取数(GET /api/memory 全量后按 id 筛条)、保存(delete + create 重建,后端无 PATCH)、
 * 删除、导航返回与 i18n / 主题注入。
 */
import { errorMessageOr, toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useState } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { createMemoryEntry, deleteMemoryEntry, listMemoryEntries } from '@ihui/api-client'
import type { MemoryEntry, MemoryEntryType, MemoryListResponse } from '@ihui/types'
import { MemoryDetailScreen as SharedMemoryDetailScreen } from '@ihui/rn-app'
import type { MemoryDetailRow, MemoryTypeTone } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'MemoryDetail'>

/** 类型/作用域标签(与 Web 端 MEMORY_TYPE_OPTIONS / MEMORY_SCOPE_OPTIONS 同一套中文口径) */
const TYPE_LABELS: Record<string, string> = {
  preference: '偏好',
  convention: '约定',
  decision: '决策',
  fact: '事实',
  feedback: '反馈',
  skill_ref: '技能引用',
}
const SCOPE_LABELS: Record<string, string> = {
  global: '全局',
  project: '项目',
  session: '会话',
  user: '用户',
}
const TONE_OF_TYPE: Record<MemoryEntryType, MemoryTypeTone> = {
  preference: 'blue',
  convention: 'violet',
  decision: 'amber',
  fact: 'emerald',
  feedback: 'rose',
  skill_ref: 'cyan',
}

const timeFmt = createDateFormatter('zh-CN', 'yearMonthDayTime')
function fmtTime(iso: string): string {
  try {
    return timeFmt.format(new Date(iso))
  } catch {
    return iso
  }
}

function toRow(entry: MemoryEntry): MemoryDetailRow {
  return {
    id: entry.id,
    typeLabel: TYPE_LABELS[entry.type] ?? entry.type,
    typeTone: TONE_OF_TYPE[entry.type] ?? 'gray',
    scopeLabel: SCOPE_LABELS[entry.scope] ?? entry.scope,
    source: entry.source,
    category: entry.category,
    text: entry.text,
    createdAtText: fmtTime(entry.createdAt),
    updatedAtText: fmtTime(entry.updatedAt),
  }
}

export function MemoryDetailScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<RootStackParamList, 'MemoryDetail'>>()
  const id = route.params.id

  const [entry, setEntry] = useState<MemoryEntry | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await listMemoryEntries<MemoryListResponse>({})
      if (!res.success) throw new Error(res.error)
      const found = res.data.entries.find((e) => e.id === id) ?? null
      setEntry(found)
      if (!found) setError(t('memoryDetail.notFound'))
    } catch (err) {
      setError(errorMessageOr(err, t('memoryDetail.notFound')))
    } finally {
      setLoading(false)
    }
  }, [id, t])

  useEffect(() => {
    void load()
  }, [load])

  const handleSave = async (input: { category: string; text: string }): Promise<string | null> => {
    if (!entry) return t('memoryDetail.notFound')
    try {
      // 后端无 PATCH:沿用 Web 端「删除后按原 scope/type/source 重建」的保存口径
      const del = await deleteMemoryEntry(entry.id)
      if (!del.success) throw new Error(del.error)
      const created = await createMemoryEntry({
        scope: entry.scope,
        type: entry.type,
        category: input.category || '未分类',
        text: input.text,
        source: entry.source,
      })
      if (!created.success) throw new Error(created.error)
      navigation.goBack()
      return null
    } catch (err) {
      return toUserFriendlyMessage(err)
    }
  }

  const handleDelete = async (): Promise<string | null> => {
    if (!entry) return t('memoryDetail.notFound')
    try {
      const del = await deleteMemoryEntry(entry.id)
      if (!del.success) throw new Error(del.error)
      navigation.goBack()
      return null
    } catch (err) {
      return toUserFriendlyMessage(err)
    }
  }

  return (
    <SharedMemoryDetailScreen
      t={t}
      colorScheme={resolvedTheme}
      loading={loading}
      error={error}
      entry={entry ? toRow(entry) : null}
      onSave={handleSave}
      onDelete={handleDelete}
      onBack={() => navigation.goBack()}
      onRetry={() => {
        setLoading(true)
        void load()
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
