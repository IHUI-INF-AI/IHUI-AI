// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 团队共享记忆屏(mobile-rn 原生实现,对应 Web 端 /team-memory)。
 *
 * 平台说明:
 * - 消费 @ihui/api-client/endpoints/team-memory 的 listTeamMemories /
 *   createTeamMemory / updateTeamMemory / deleteTeamMemory,不跨端 import web 文件。
 * - 端点形态同 repo-wiki:失败即 throw,统一 try/catch 取 e.message,不读 res.error。
 * - 按 scopeId(teamId 或 workspaceKey)隔离;scopeId 落 AsyncStorage 冷启回填,
 *   关键词与类型过滤不落盘(与 Web 端 localStorage 只存 scope 的口径一致)。
 * - 新建/编辑用内联表单(RN 侧无 Dialog),删除走 appAlert 二次确认。
 * - 样式与 McpStoreScreen 一致:Tailwind className + resolvedTheme 暗色适配 + NavBar。
 */
import { useCallback, useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import {
  BrandHero,
  CategoryMenu,
  SearchInput,
  TextField,
  ErrorState,
  ErrorToast,
  FieldError,
} from '@ihui/rn-app'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { appAlert } from '../components/BottomPops'
import {
  createTeamMemory,
  deleteTeamMemory,
  listTeamMemories,
  updateTeamMemory,
  type TeamMemoryDTO,
  type TeamMemoryKind,
} from '@ihui/api-client/endpoints/team-memory'
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { tokens } from '../theme/active-tokens'
import { toFriendlyOr } from '@ihui/shared/utils'

const SCOPE_KEY = 'ihui:team-memory:scopeId'
const KINDS: TeamMemoryKind[] = ['decision', 'convention', 'pitfall', 'fingerprint']
/** 类型 → 文案:刻意用静态键分支而不用模板串拼键(死键扫描器只认静态 t('...')) */
function kindLabel(t: (k: string) => string, kind: TeamMemoryKind): string {
  if (kind === 'convention') return t('teamMemory.kind.convention')
  if (kind === 'pitfall') return t('teamMemory.kind.pitfall')
  if (kind === 'fingerprint') return t('teamMemory.kind.fingerprint')
  return t('teamMemory.kind.decision')
}

interface EditState {
  id: string | null
  kind: TeamMemoryKind
  title: string
  content: string
  tags: string
}

const EMPTY_EDIT: EditState = { id: null, kind: 'decision', title: '', content: '', tags: '' }

export function TeamMemoryScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [scopeId, setScopeId] = useState('')
  const [keyword, setKeyword] = useState('')
  const [kind, setKind] = useState<TeamMemoryKind | ''>('')
  const [rows, setRows] = useState<TeamMemoryDTO[]>([])
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [listError, setListError] = useState('')
  const [toastError, setToastError] = useState('')
  const [scopeError, setScopeError] = useState('')
  const [formError, setFormError] = useState('')
  const [editing, setEditing] = useState<EditState | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    void (async () => {
      const saved = await AsyncStorage.getItem(SCOPE_KEY)
      if (saved) setScopeId(saved)
    })()
  }, [])

  const load = useCallback(
    async (scope: string, k: TeamMemoryKind | '', kw: string, silent = false) => {
      if (!scope.trim()) {
        setScopeError(t('teamMemory.needScope'))
        return
      }
      setScopeError('')
      setListError('')
      if (!silent) setLoading(true)
      try {
        setRows(
          await listTeamMemories({
            scopeId: scope.trim(),
            kind: k || undefined,
            keyword: kw.trim() || undefined,
          }),
        )
      } catch (e) {
        setListError(toFriendlyOr(e, t('common.loadFailed')))
        setRows([])
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [t],
  )

  const onSearch = useCallback(() => {
    void AsyncStorage.setItem(SCOPE_KEY, scopeId.trim()).catch(() => {})
    void load(scopeId, kind, keyword)
  }, [keyword, kind, load, scopeId])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load(scopeId, kind, keyword, true)
  }, [keyword, kind, load, scopeId])

  const onPickKind = useCallback(
    (k: TeamMemoryKind | '') => {
      setKind(k)
      if (scopeId.trim()) void load(scopeId, k, keyword, true)
    },
    [keyword, load, scopeId],
  )

  const startCreate = useCallback(() => {
    if (!scopeId.trim()) {
      setScopeError(t('teamMemory.needScope'))
      return
    }
    setScopeError('')
    setFormError('')
    setEditing({ ...EMPTY_EDIT })
  }, [scopeId, t])

  const startEdit = useCallback((row: TeamMemoryDTO) => {
    setFormError('')
    setEditing({
      id: row.id,
      kind: row.kind,
      title: row.title,
      content: row.content,
      tags: row.tags.join(', '),
    })
  }, [])

  const onSave = useCallback(() => {
    if (!editing) return
    if (!editing.title.trim()) {
      setFormError(t('teamMemory.needTitle'))
      return
    }
    if (!editing.content.trim()) {
      setFormError(t('teamMemory.needContent'))
      return
    }
    const tags = editing.tags
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean)
    setSaving(true)
    setFormError('')
    setToastError('')
    void (async () => {
      try {
        if (editing.id) {
          await updateTeamMemory(editing.id, {
            kind: editing.kind,
            title: editing.title.trim(),
            content: editing.content.trim(),
            tags,
          })
        } else {
          await createTeamMemory({
            scopeId: scopeId.trim(),
            kind: editing.kind,
            title: editing.title.trim(),
            content: editing.content.trim(),
            tags,
          })
        }
        setEditing(null)
        await load(scopeId, kind, keyword)
      } catch (e) {
        setToastError(toFriendlyOr(e, t('teamMemory.saveFailed')))
      } finally {
        setSaving(false)
      }
    })()
  }, [editing, keyword, kind, load, scopeId, t])

  const onDelete = useCallback(
    (row: TeamMemoryDTO) => {
      appAlert(t('teamMemory.deleteConfirm'), row.title, [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'destructive',
          onPress: () => {
            setBusyId(row.id)
            void (async () => {
              try {
                await deleteTeamMemory(row.id)
                await load(scopeId, kind, keyword)
              } catch (e) {
                setToastError(toFriendlyOr(e, t('teamMemory.saveFailed')))
              } finally {
                setBusyId('')
              }
            })()
          },
        },
      ])
    },
    [keyword, kind, load, scopeId, t],
  )

  return (
    <View className="flex-1 bg-background">
      <NavChrome>
        <NavBar
          title={t('teamMemory.title')}
          rightAction={
            <CategoryMenu
              items={[
                { id: '__all__', label: t('teamMemory.kindAll') },
                ...KINDS.map((k) => ({ id: k, label: kindLabel(t, k) })),
              ]}
              selectedId={kind || '__all__'}
              onSelect={(id) => onPickKind(id === '__all__' ? '' : (id as TeamMemoryKind))}
              colorScheme={resolvedTheme}
              testID="team-memory-kind-filter"
            />
          }
        />
      </NavChrome>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="flex-1"
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('teamMemory.title')}
          style={{ marginBottom: rnSpacing.sm, marginHorizontal: rnSpacingFor.pagePadX }}
        />

        <View className="px-4 pt-1">
          <Text className="text-xs text-muted-foreground">{t('teamMemory.description')}</Text>
          <TextField
            colorScheme={resolvedTheme}
            value={scopeId}
            onChangeText={(v) => {
              setScopeId(v)
              if (scopeError) setScopeError('')
            }}
            placeholder={t('teamMemory.scopePlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            className="mt-2 h-9 rounded-md border border-stroke-default px-3 text-sm text-foreground"
          />
          <FieldError message={scopeError} />
          <View className="mt-2 flex-row items-center">
            <View className="mr-2 flex-1">
              <SearchInput
                colorScheme={resolvedTheme}
                value={keyword}
                onChangeText={setKeyword}
                placeholder={t('teamMemory.searchPlaceholder')}
              />
            </View>
            <Button size="sm" disabled={loading} onPress={onSearch}>
              {t('teamMemory.searchBtn')}
            </Button>
          </View>
        </View>

        <ErrorToast message={toastError || (listError && rows.length > 0 ? listError : '')} />

        <View className="flex-row items-center justify-between px-4 pt-2">
          <Text className="text-sm font-semibold text-foreground">{t('teamMemory.listTitle')}</Text>
          <Button variant="ghost" size="sm" onPress={startCreate} disabled={saving}>
            {t('teamMemory.newBtn')}
          </Button>
        </View>

        {editing ? (
          <View className="mx-4 mt-2 rounded-lg border border-stroke-default bg-card p-3">
            <TextField
              colorScheme={resolvedTheme}
              value={editing.title}
              onChangeText={(v) => {
                setFormError('')
                setEditing((prev) => (prev ? { ...prev, title: v } : prev))
              }}
              placeholder={t('teamMemory.titlePlaceholder')}
              placeholderTextColor={tokens.text.secondary}
              className="h-9 rounded-md border border-stroke-default px-3 text-sm text-foreground"
            />
            <TextField
              colorScheme={resolvedTheme}
              value={editing.content}
              onChangeText={(v) => {
                setFormError('')
                setEditing((prev) => (prev ? { ...prev, content: v } : prev))
              }}
              placeholder={t('teamMemory.contentPlaceholder')}
              placeholderTextColor={tokens.text.secondary}
              multiline
              className="mt-2 min-h-[72px] rounded-md border border-stroke-default px-3 py-2 text-sm text-foreground"
            />
            <TextField
              colorScheme={resolvedTheme}
              value={editing.tags}
              onChangeText={(v) => setEditing((prev) => (prev ? { ...prev, tags: v } : prev))}
              placeholder={t('teamMemory.tagsPlaceholder')}
              placeholderTextColor={tokens.text.secondary}
              className="mt-2 h-9 rounded-md border border-stroke-default px-3 text-sm text-foreground"
            />
            <FieldError message={formError} />
            <View className="mt-2 flex-row flex-wrap">
              {KINDS.map((k) => {
                const active = editing.kind === k
                return (
                  <OptionChip
                    key={k}
                    selected={active}
                    onPress={() => setEditing((prev) => (prev ? { ...prev, kind: k } : prev))}
                    label={kindLabel(t, k)}
                    variant="solid"
                    style={{ marginBottom: rnSpacing.sm, marginRight: rnSpacing.sm }}
                  />
                )
              })}
            </View>
            <View className="mt-1 flex-row items-center">
              <Button size="sm" className="mr-2" disabled={saving} onPress={onSave}>
                {t('teamMemory.saveBtn')}
              </Button>
              <Button variant="outline" size="sm" onPress={() => setEditing(null)}>
                {t('teamMemory.cancelBtn')}
              </Button>
            </View>
          </View>
        ) : null}

        {loading && rows.length === 0 ? (
          <View className="items-center py-16">
            <Text className="text-sm text-muted-foreground">{t('teamMemory.loading')}</Text>
          </View>
        ) : listError && rows.length === 0 ? (
          <ErrorState
            colorScheme={resolvedTheme}
            dense
            message={listError}
            onRetry={() => void load(scopeId, kind, keyword)}
          />
        ) : rows.length === 0 ? (
          <View className="items-center py-16">
            <Text className="text-sm text-muted-foreground">{t('teamMemory.empty')}</Text>
          </View>
        ) : (
          <View className="px-4 pb-6 pt-2">
            {rows.map((row) => (
              <View
                key={row.id}
                className="mb-3 rounded-lg border border-stroke-default bg-card p-3"
              >
                <View className="flex-row items-center">
                  <Text className="flex-1 text-sm font-semibold text-foreground">{row.title}</Text>
                  <View className="rounded-xs bg-muted px-2 py-0.5">
                    <Text className="text-xs text-foreground">{kindLabel(t, row.kind)}</Text>
                  </View>
                </View>
                <Text className="mt-1 text-xs text-muted-foreground" numberOfLines={3}>
                  {row.content}
                </Text>
                {row.tags.length > 0 ? (
                  <Text className="mt-1 text-xs text-muted-foreground">{row.tags.join(' · ')}</Text>
                ) : null}
                <View className="mt-3 flex-row items-center">
                  <Button
                    size="sm"
                    className="mr-2"
                    disabled={saving}
                    onPress={() => startEdit(row)}
                  >
                    {t('teamMemory.editBtn')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyId === row.id}
                    onPress={() => onDelete(row)}
                  >
                    {t('teamMemory.deleteBtn')}
                  </Button>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
