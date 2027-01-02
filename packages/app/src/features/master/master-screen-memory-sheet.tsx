// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的记忆抽屉（2026-12-11 补；2026-12-31 Q4-01 扩成可写/可改/可忘）。
 *
 * 与 Web 驾驶舱读同一组接口：`GET /api/memory/layers`（引擎四层）+ `GET /api/memory`（旧库兜底）。
 * 新增/改写/忘记由宿主注入回调（use-master-memory 写/改/删同一份接口），屏上不直接碰网络。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, CloseButton, Input, Tappable } from '@ihui/ui-native'
import { Brain, Pencil, RefreshCw, Trash2 } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import type { createMasterStyles } from './master-styles'
import type { MasterMemoryGroup } from './master-screen-types'
import { filterMemoryGroups } from './use-master-memory'
import { SearchInput } from '../../components/SearchInput'
import { useMasterT } from './master-i18n'

const PER_GROUP_LIMIT = 6

export function MasterMemorySheet({
  open,
  onClose,
  styles,
  tk,
  groups,
  loading = false,
  error = '',
  actionBusy = false,
  actionError = '',
  onRefresh,
  onWrite,
  onUpdate,
  onForget,
  titleLabel,
  emptyLabel,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  groups: MasterMemoryGroup[]
  loading?: boolean
  error?: string
  actionBusy?: boolean
  actionError?: string
  onRefresh?: () => void
  onWrite?: (text: string) => Promise<boolean>
  onUpdate?: (layer: string, id: string, text: string) => Promise<boolean>
  onForget?: (layer: string | undefined, scope: string, id: string) => Promise<boolean>
  titleLabel?: string
  emptyLabel?: string
}) {
  const t = useMasterT()
  const resolvedTitleLabel = titleLabel ?? t('master.memory.title')
  const resolvedEmptyLabel = emptyLabel ?? t('master.memory.empty')
  const sheetColorScheme = tk.surface.bg === getTokens('dark').surface.bg ? 'dark' : 'light'
  // 记忆会越攒越多:只分组不搜索,找一条旧约定要一路翻。搜索在本地做,不再打接口。
  const [keyword, setKeyword] = useState('')
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editText, setEditText] = useState('')
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [forgetTarget, setForgetTarget] = useState<{
    groupKey: string
    layer?: string
    scope: string
    id: string
    state: 'pending' | 'busy'
  } | null>(null)
  if (!open) return null
  const allTotal = groups.reduce((sum, group) => sum + group.items.length, 0)
  const visibleGroups = filterMemoryGroups(groups, keyword)
  const total = visibleGroups.reduce((sum, group) => sum + group.items.length, 0)
  const filtering = keyword.trim().length > 0
  const canCompose = typeof onWrite === 'function'

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('master.memory.closeA11y')}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: rnSpacing['xs-loose'],
              flex: 1,
            }}
          >
            <Brain size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.sheetTitle}>{resolvedTitleLabel}</Text>
            {allTotal > 0 ? (
              <Text style={styles.sheetHint}>
                {filtering
                  ? t('master.memory.countFiltered', { total, all: allTotal })
                  : t('master.memory.count', { count: allTotal })}
              </Text>
            ) : null}
          </View>
          {onRefresh ? (
            <Button
              variant="icon-muted"
              size="icon"
              onPress={onRefresh}
              disabled={loading}
              accessibilityLabel={t('master.memory.refreshA11y')}
            >
              <RefreshCw
                size={ICON_SIZES.md}
                color={loading ? tk.text.secondary : tk.text.secondary}
              />
            </Button>
          ) : null}
          <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>

        {allTotal > 0 ? (
          <SearchInput
            colorScheme={tk.surface.bg === getTokens('dark').surface.bg ? 'dark' : 'light'}
            value={keyword}
            onChangeText={setKeyword}
            placeholder={t('master.memory.searchPlaceholder')}
            accessibilityLabel={t('master.memory.searchA11y')}
            containerStyle={{ marginBottom: rnSpacing.sm }}
          />
        ) : null}

        {canCompose ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: rnSpacing.xs,
              marginBottom: rnSpacing.sm,
            }}
          >
            <Input
              value={draft}
              onChangeText={setDraft}
              placeholder={t('master.memory.addPlaceholder')}
              accessibilityLabel={t('master.memory.addPlaceholder')}
              style={{ flex: 1 }}
            />
            <Button
              variant="outline"
              size="xs"
              disabled={actionBusy || !draft.trim()}
              onPress={async () => {
                if (!onWrite || !draft.trim()) return
                const ok = await onWrite(draft)
                if (ok) setDraft('')
              }}
              accessibilityLabel={t('master.memory.addButton')}
            >
              <Text style={styles.headerActionText}>{t('master.memory.addButton')}</Text>
            </Button>
          </View>
        ) : null}

        {actionError ? <Text style={styles.sheetHint}>{actionError}</Text> : null}
        {error ? (
          <Text style={styles.sheetHint}>{t('master.memory.loadFailed', { error })}</Text>
        ) : null}
        {!error && loading && allTotal === 0 ? (
          <Text style={styles.sheetHint}>{t('master.memory.loading')}</Text>
        ) : null}
        {!error && !loading && allTotal === 0 ? (
          <EmptyState dense title={resolvedEmptyLabel} colorScheme={sheetColorScheme} />
        ) : null}
        {!error && allTotal > 0 && total === 0 ? (
          <EmptyState
            dense
            title={t('master.memory.noMatch', { keyword: keyword.trim() })}
            colorScheme={sheetColorScheme}
          />
        ) : null}

        {total > 0 ? (
          <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
            {visibleGroups.map((group) => {
              const groupTotal = group.total ?? group.items.length
              const expanded = Boolean(expandedGroups[group.key])
              const shown = expanded ? group.items : group.items.slice(0, PER_GROUP_LIMIT)
              const hiddenCount = group.items.length - shown.length
              return (
                <View key={group.key} style={{ marginBottom: rnSpacing['md-loose'] }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: rnSpacing['xs-loose'],
                    }}
                  >
                    <Text style={styles.sheetTitle}>{group.label}</Text>
                    <Text style={styles.sheetHint}>
                      {t('master.memory.groupCount', { count: groupTotal })}
                    </Text>
                  </View>
                  {group.hint ? <Text style={styles.sheetHint}>{group.hint}</Text> : null}
                  {shown.map((item) => {
                    const itemKey = `${group.key}:${item.id}`
                    const editing = editingId === itemKey
                    const confirming =
                      forgetTarget?.groupKey === group.key && forgetTarget.id === item.id
                    return (
                      <View
                        key={item.id}
                        style={{ marginBottom: rnSpacing.xs, gap: rnSpacing['2xs'] }}
                      >
                        {editing && group.layer && onUpdate ? (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: rnSpacing.xs,
                            }}
                          >
                            <Input
                              value={editText}
                              onChangeText={setEditText}
                              accessibilityLabel={t('master.memory.editPlaceholder')}
                              style={{ flex: 1 }}
                            />
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={actionBusy || !editText.trim()}
                              onPress={async () => {
                                if (!onUpdate || !group.layer) return
                                const ok = await onUpdate(group.layer, item.id, editText)
                                if (ok) {
                                  setEditingId('')
                                  setEditText('')
                                }
                              }}
                              accessibilityLabel={t('master.memory.saveButton')}
                            >
                              <Text style={styles.headerActionText}>
                                {t('master.memory.saveButton')}
                              </Text>
                            </Button>
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={actionBusy}
                              onPress={() => {
                                setEditingId('')
                                setEditText('')
                              }}
                              accessibilityLabel={t('master.memory.cancelButton')}
                            >
                              <Text style={styles.headerActionText}>
                                {t('master.memory.cancelButton')}
                              </Text>
                            </Button>
                          </View>
                        ) : (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'flex-start',
                              gap: rnSpacing.xs,
                            }}
                          >
                            <Text
                              selectable
                              style={[
                                styles.sheetHint,
                                {
                                  flex: 1,
                                  marginBottom: 0,
                                  lineHeight: rnType.bodySm.lineHeight,
                                },
                              ]}
                            >
                              {item.text}
                            </Text>
                            {onUpdate && group.layer ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={actionBusy}
                                onPress={() => {
                                  setEditingId(itemKey)
                                  setEditText(item.text)
                                }}
                                accessibilityLabel={t('master.memory.editA11y')}
                              >
                                <Pencil size={ICON_SIZES.sm} color={tk.text.secondary} />
                              </Button>
                            ) : null}
                            {onForget ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                disabled={actionBusy}
                                onPress={() =>
                                  setForgetTarget({
                                    groupKey: group.key,
                                    layer: group.layer,
                                    scope: group.scope,
                                    id: item.id,
                                    state: 'pending',
                                  })
                                }
                                accessibilityLabel={t('master.memory.forgetA11y')}
                              >
                                <Trash2 size={ICON_SIZES.sm} color={tk.text.secondary} />
                              </Button>
                            ) : null}
                          </View>
                        )}
                        {confirming ? (
                          <View
                            style={{
                              gap: rnSpacing.xs,
                              paddingVertical: rnSpacing.xs,
                            }}
                          >
                            <Text style={styles.sheetHint}>{t('master.memory.forgetConfirm')}</Text>
                            <View style={{ flexDirection: 'row', gap: rnSpacing.xs }}>
                              <Button
                                variant="outline"
                                size="xs"
                                disabled={actionBusy || forgetTarget?.state === 'busy'}
                                onPress={async () => {
                                  if (!onForget || !forgetTarget) return
                                  const target = forgetTarget
                                  setForgetTarget({ ...target, state: 'busy' })
                                  const ok = await onForget(target.layer, target.scope, target.id)
                                  setForgetTarget(ok ? null : { ...target, state: 'pending' })
                                }}
                                accessibilityLabel={t('master.memory.forgetButton')}
                              >
                                <Text style={styles.headerActionText}>
                                  {t('master.memory.forgetButton')}
                                </Text>
                              </Button>
                              <Button
                                variant="outline"
                                size="xs"
                                disabled={forgetTarget?.state === 'busy'}
                                onPress={() => setForgetTarget(null)}
                                accessibilityLabel={t('master.memory.cancelButton')}
                              >
                                <Text style={styles.headerActionText}>
                                  {t('master.memory.cancelButton')}
                                </Text>
                              </Button>
                            </View>
                          </View>
                        ) : null}
                      </View>
                    )
                  })}
                  {group.items.length > PER_GROUP_LIMIT ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onPress={() =>
                        setExpandedGroups((prev) => ({
                          ...prev,
                          [group.key]: !prev[group.key],
                        }))
                      }
                      accessibilityLabel={
                        expanded
                          ? t('master.memory.collapseAll')
                          : t('master.memory.expandAll', { count: group.items.length })
                      }
                    >
                      <Text style={styles.headerActionText}>
                        {expanded
                          ? t('master.memory.collapseAll')
                          : hiddenCount > 0
                            ? t('master.memory.expandAll', { count: group.items.length })
                            : t('master.memory.collapseAll')}
                      </Text>
                    </Button>
                  ) : null}
                </View>
              )
            })}
          </ScrollView>
        ) : null}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
