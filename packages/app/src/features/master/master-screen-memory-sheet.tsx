// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的记忆抽屉（2026-12-11 补）。
 *
 * 为什么补：Web 驾驶舱有 MasterMemoryPanel，手机端只能在总管屏外翻日志。
 * 这一页只回答一个问题——「总管这会儿记得我什么」，按作用域分组、只读展示；
 * 写入与遗忘仍走对话里的 memory_write / memory_forget，屏上不做删除，避免误触不可恢复。
 *
 * 数据由宿主注入（memory.groups），本文件不碰网络：与智能体/任务抽屉同一条约定。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, CloseButton, Tappable } from '@ihui/ui-native'
import { Brain, RefreshCw } from 'lucide-react-native'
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
  onRefresh,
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
  onRefresh?: () => void
  titleLabel?: string
  emptyLabel?: string
}) {
  const t = useMasterT()
  const resolvedTitleLabel = titleLabel ?? t('master.memory.title')
  const resolvedEmptyLabel = emptyLabel ?? t('master.memory.empty')
  const sheetColorScheme = tk.surface.bg === getTokens('dark').surface.bg ? 'dark' : 'light'
  // 记忆会越攒越多:只分组不搜索,找一条旧约定要一路翻。搜索在本地做,不再打接口。
  const [keyword, setKeyword] = useState('')
  if (!open) return null
  const allTotal = groups.reduce((sum, group) => sum + group.items.length, 0)
  const visibleGroups = filterMemoryGroups(groups, keyword)
  const total = visibleGroups.reduce((sum, group) => sum + group.items.length, 0)
  const filtering = keyword.trim().length > 0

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
              size="icon-sm"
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
            {visibleGroups.map((group) => (
              <View key={group.scope} style={{ marginBottom: rnSpacing['md-loose'] }}>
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
                    {t('master.memory.groupCount', { count: group.items.length })}
                  </Text>
                </View>
                {group.items.slice(0, PER_GROUP_LIMIT).map((item) => (
                  <Text
                    key={item.id}
                    // 长按可选中复制：用户常要把"总管记的这条"发给别人或贴进文档
                    selectable
                    style={[styles.sheetHint, { marginBottom: rnSpacing.xs, lineHeight: rnType.bodySm.lineHeight }]}
                  >
                    {item.text}
                  </Text>
                ))}
                {group.items.length > PER_GROUP_LIMIT ? (
                  <Text style={styles.sheetHint}>
                    {t('master.memory.moreHidden', { count: group.items.length - PER_GROUP_LIMIT })}
                  </Text>
                ) : null}
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
