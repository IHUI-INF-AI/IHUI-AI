// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MemoryScreen 我的记忆(mobile-rn 端 wrapper)
 *
 * 2026-09-15 迁移:UI 与展示逻辑已下沉共享层 @ihui/rn-app MemoryScreen,
 * 本 wrapper 仅保留平台特定职责:
 * - 数据:fetchApi GET/POST/DELETE /api/memory(scope 服务端参数,type/关键词前端过滤)
 * - 新建:内容必填校验 + Alert;删除:Alert 确认
 * - 导航:goBack;登录态 / 主题色 / i18n 注入
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  createMemoryEntry,
  deleteMemoryEntry,
  listMemoryEntries,
  listLongTermMemories,
  deleteLongTermMemory,
  markLongTermMemoryImportant,
} from '@ihui/api-client'
import type { LongTermMemoryEntry } from '@ihui/api-client'
import type {
  MemoryEntry,
  MemoryEntryType,
  MemoryScope,
  MemoryListResponse,
  MemoryDeleteResponse,
  MemoryCreateInput,
} from '@ihui/types'
import { MemoryScreen as SharedMemoryScreen } from '@ihui/rn-app'
import { buildMemoryDetailWebUrl } from '../lib/webview-portal-config'
import { useAuthStore } from '../stores/auth-store'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/// 三个请求/响应类型自 2026-10-16 起 import 自 @ihui/types(与 web `@/lib/memory-api`、
/// cli `commands/memory.ts` 同一份定义)。此前本文件手抄过一份,且 `source` 被写成必填 —— 与
/// web 那份可选不同,而后端 `createEntrySchema` 对它是有 `.default('api')` 的:同一份契约
/// 三端三个形状,类型层不会红,红的是端间行为差异。

/**
 * 记忆列表(M3 补齐:web /memory 在移动端的原生入口)。
 * 数据源:GET /api/memory(聚合当前用户全部 scope),删除走 DELETE /api/memory/:id。
 */
export function MemoryScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const user = useAuthStore((s) => s.user)
  const [entries, setEntries] = useState<MemoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // —— 筛选:scope 走服务端参数,type/关键词走前端过滤(与 web 列表页一致) ——
  const [scopeFilter, setScopeFilter] = useState<MemoryScope | null>(null)
  const [typeFilter, setTypeFilter] = useState<MemoryEntryType | null>(null)
  const [search, setSearch] = useState('')

  // —— 新建记忆 ——
  const [createVisible, setCreateVisible] = useState(false)
  const [newText, setNewText] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [newType, setNewType] = useState<MemoryEntryType>('fact')
  const [newScope, setNewScope] = useState<MemoryScope>('user')
  // —— 长期记忆(/api/longterm-memory):自动抽取的落库面,与上面交互记忆并列 ——
  const [longTermEntries, setLongTermEntries] = useState<LongTermMemoryEntry[]>([])
  const [longTermLoading, setLongTermLoading] = useState(false)
  const [longTermError, setLongTermError] = useState('')

  const loadLongTerm = useCallback(async () => {
    setLongTermError('')
    setLongTermLoading(true)
    try {
      const res = await listLongTermMemories()
      setLongTermEntries(res.items)
    } catch {
      setLongTermError(t('memory.longTerm.loadFailed'))
    } finally {
      setLongTermLoading(false)
    }
  }, [t])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await listMemoryEntries<MemoryListResponse>({
        scope: scopeFilter ?? undefined,
      })
      if (!res.success) throw new Error(res.error)
      setEntries(res.data.entries)
    } catch {
      setError(t('memory.loadFailed'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t, scopeFilter])

  useEffect(() => {
    void load()
  }, [load])

  // 长期记忆是独立接口(/api/longterm-memory),进页就该有一次首拉 —— 此前只有手动刷新
  // 才会命中,用户进"我的记忆"看到的永远是空区块,与 web 端同一屏的表现不一致。
  useEffect(() => {
    void loadLongTerm()
  }, [loadLongTerm])

  const visibleEntries = useMemo(() => {
    const kw = search.trim().toLowerCase()
    return entries.filter((e) => {
      if (typeFilter && e.type !== typeFilter) return false
      if (!kw) return true
      return e.text.toLowerCase().includes(kw) || e.category.toLowerCase().includes(kw)
    })
  }, [entries, typeFilter, search])

  const onCreate = async () => {
    if (!newText.trim()) {
      appAlert(t('memory.textRequired'))
      return
    }
    setSaving(true)
    try {
      const body: MemoryCreateInput = {
        scope: newScope,
        type: newType,
        category: newCategory.trim() || t('memory.uncategorized'),
        text: newText.trim(),
        source: 'mobile-rn',
      }
      const res = await createMemoryEntry<MemoryEntry>(body)
      if (!res.success) throw new Error(res.error)
      setEntries((prev) => [res.data, ...prev])
      setCreateVisible(false)
      setNewText('')
      setNewCategory('')
      setNewType('fact')
      setNewScope('user')
    } catch {
      appAlert(t('memory.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const onDelete = (entry: MemoryEntry) => {
    appAlert(t('memory.deleteTitle'), t('memory.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true)
          try {
            const res = await deleteMemoryEntry<MemoryDeleteResponse>(entry.id)
            if (!res.success) throw new Error(res.error)
            setEntries((prev) => prev.filter((e) => e.id !== entry.id))
            setExpandedId((cur) => (cur === entry.id ? null : cur))
          } catch {
            appAlert(t('memory.deleteFailed'))
          } finally {
            setDeleting(false)
          }
        },
      },
    ])
  }

  const onLongTermDelete = (memoryId: string) => {
    appAlert(t('memory.deleteTitle'), t('memory.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteLongTermMemory(memoryId)
            setLongTermEntries((prev) => prev.filter((e) => e.memory_id !== memoryId))
          } catch {
            appAlert(t('memory.deleteFailed'))
          }
        },
      },
    ])
  }

  const onLongTermImportant = async (memoryId: string) => {
    try {
      const updated = await markLongTermMemoryImportant(memoryId)
      setLongTermEntries((prev) =>
        prev.map((e) => (e.memory_id === memoryId ? updated : e)),
      )
    } catch {
      appAlert(t('memory.longTerm.upgradeFailed'))
    }
  }

  return (
    <SharedMemoryScreen
      t={t}
      loggedIn={Boolean(user)}
      entries={visibleEntries}
      loading={loading}
      refreshing={refreshing}
      error={error}
      deleting={deleting}
      saving={saving}
      search={search}
      onSearchChange={setSearch}
      scopeFilter={scopeFilter}
      onScopeFilterChange={setScopeFilter}
      typeFilter={typeFilter}
      onTypeFilterChange={setTypeFilter}
      expandedId={expandedId}
      onToggleExpand={(id: string) => setExpandedId((cur) => (cur === id ? null : id))}
      createVisible={createVisible}
      onOpenCreate={() => setCreateVisible(true)}
      onCloseCreate={() => setCreateVisible(false)}
      newText={newText}
      onNewTextChange={setNewText}
      newCategory={newCategory}
      onNewCategoryChange={setNewCategory}
      newType={newType}
      onNewTypeChange={setNewType}
      newScope={newScope}
      onNewScopeChange={setNewScope}
      onCreateSubmit={() => void onCreate()}
      onDelete={onDelete}
      onOpenDetail={(id: string) =>
        navigation.navigate('WebView', {
          url: buildMemoryDetailWebUrl(id),
          title: t('memory.detail'),
        })
      }
      onRefresh={() => {
        setRefreshing(true)
        void load()
      }}
      onRetry={() => {
        setLoading(true)
        void load()
      }}
      onBack={() => navigation.goBack()}
      longTermEntries={longTermEntries}
      longTermLoading={longTermLoading}
      longTermError={longTermError}
      onLongTermRefresh={() => void loadLongTerm()}
      onLongTermDelete={onLongTermDelete}
      onLongTermImportant={(id: string) => void onLongTermImportant(id)}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
