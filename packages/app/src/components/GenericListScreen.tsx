// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GenericListScreen —— 通用列表屏骨架。
 *
 * 定位:643 个 Web 纯列表页的公共外壳。页面只提供「数据 + 行怎么画 + 有哪些操作」,
 * 标题区、搜索条、四态(加载/空/错/正常)、分页条、宽屏多列与窄屏单列全部由本屏承担。
 *
 * 两种内容模式(二者其一):
 * - renderItem 卡片模式:每行整块自定义,适合卡片流 / 图文列表;
 * - columns 表格模式:声明列(title + render + width),宽屏出表头,窄屏收成主字段 + 展开。
 *
 * 平台无关:只吃 props + colorScheme,不碰导航 / 请求 / 平台 API。
 * 桌面优先:宽屏(numColumns>1 或宽度≥900)用多列 / 全列;窄屏自动折成单列。
 */

import { useMemo, useState, type ReactNode } from 'react'
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { ChevronDown } from 'lucide-react-native'

import { EmptyState, ErrorState, ScreenSkeleton } from './ScreenStates'
import { SearchInput } from './SearchInput'
import { getTokens, type AppThemeTokens } from '../theme/tokens'
import type { TFunction } from '../types'

type Scheme = 'light' | 'dark'

function readItemLabel(item: unknown): string {
  if (item && typeof item === 'object') {
    const record = item as Record<string, unknown>
    for (const key of ['title', 'name', 'label', 'id']) {
      const value = record[key]
      if (typeof value === 'string' || typeof value === 'number') return String(value)
    }
  }
  return String(item)
}

export interface GenericListColumn<T> {
  key: string
  title: string
  /** 固定列宽(px);不传按 flex 均分 */
  width?: number
  align?: 'left' | 'center' | 'right'
  render: (item: T) => ReactNode
  /** 窄屏是否保留为主字段(默认只保留第一列) */
  primary?: boolean
}

interface GenericListFilter {
  key: string
  label: string
  options: Array<{ value: string; label: string }>
  value: string
  onChange: (v: string) => void
}

export interface GenericListAction<T> {
  key: string
  label: string
  variant?: 'default' | 'primary' | 'danger'
  visible?: (item: T) => boolean
  onPress: (item: T) => void
}

export interface GenericListScreenProps<T> {
  t: TFunction
  colorScheme?: Scheme
  title: string
  description?: string
  /** 页面已由外层壳(如 FeaturePageShell)提供页头时置 true,本屏不再重复渲染 */
  hideHeader?: boolean
  /** 标题右侧操作区(新建按钮等) */
  toolbar?: ReactNode
  search?: {
    value: string
    onChange: (v: string) => void
    placeholder?: string
    onSubmit?: () => void
  }
  /** 下拉筛选条:逐项渲染成 chip,点击弹出选项面板 */
  filters?: GenericListFilter[]
  loading?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  error?: string | null
  onRetry?: () => void
  items: T[]
  rowKey: (item: T) => string
  /** 卡片模式:每行整块自定义 */
  renderItem?: (item: T) => ReactNode
  /** 表格模式:声明列 */
  columns?: GenericListColumn<T>[]
  onRowClick?: (item: T) => void
  actions?: GenericListAction<T>[]
  /** 宽屏列数,默认 1;≥2 时走栅格 */
  numColumns?: number
  emptyText?: string
  emptyDesc?: string
  emptyActionLabel?: string
  onEmptyAction?: () => void
  page?: number
  totalPages?: number
  onPageChange?: (page: number) => void
  /** 列表底部附加区(汇总条等) */
  footer?: ReactNode
  testID?: string
}

export function GenericListScreen<T>({
  t,
  colorScheme = 'light',
  title,
  description,
  hideHeader = false,
  toolbar,
  search,
  filters,
  loading = false,
  refreshing = false,
  onRefresh,
  error = null,
  onRetry,
  items,
  rowKey,
  renderItem,
  columns,
  onRowClick,
  actions,
  numColumns = 1,
  emptyText,
  emptyDesc,
  emptyActionLabel,
  onEmptyAction,
  page,
  totalPages,
  onPageChange,
  footer,
  testID,
}: GenericListScreenProps<T>) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const { width } = useWindowDimensions()
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [openFilter, setOpenFilter] = useState<string | null>(null)

  // 桌面判定:宽度够才展开多列 / 全列,窄屏一律单列 + 主字段
  const isWide = width >= 900
  const cols = isWide ? Math.max(1, numColumns) : 1
  const tableMode = !!columns && columns.length > 0

  const renderActions = (item: T) => {
    const visible = (actions ?? []).filter((a) => (a.visible ? a.visible(item) : true))
    if (!visible.length) return null
    return (
      <View style={styles.actionRow}>
        {visible.map((a) => (
          <TouchableOpacity
            key={a.key}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            activeOpacity={0.85}
            onPress={() => a.onPress(item)}
            style={[
              styles.actionBtn,
              a.variant === 'primary' ? styles.actionPrimary : null,
              a.variant === 'danger' ? styles.actionDanger : null,
            ]}
          >
            <Text
              style={[
                styles.actionText,
                a.variant === 'primary' ? styles.actionPrimaryText : null,
                a.variant === 'danger' ? styles.actionDangerText : null,
              ]}
            >
              {a.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    )
  }

  const renderTableRow = (item: T) => {
    const key = rowKey(item)
    const shown = isWide ? columns! : columns!.filter((c, i) => c.primary || i === 0)
    const canExpand = !isWide && columns!.length > shown.length
    const expanded = expandedKey === key
    const detailCols = isWide
      ? []
      : columns!.filter((c) => !(c.primary || columns!.indexOf(c) === 0))
    return (
      <View style={styles.tableRowWrap}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={readItemLabel(item)}
          activeOpacity={onRowClick || canExpand ? 0.85 : 1}
          onPress={() => {
            if (onRowClick) onRowClick(item)
            else if (canExpand) setExpandedKey(expanded ? null : key)
          }}
          style={styles.tableRow}
        >
          {shown.map((c) => (
            <View
              key={c.key}
              style={[
                styles.cell,
                c.width ? { width: c.width } : { flex: 1 },
                c.align === 'right'
                  ? styles.cellRight
                  : c.align === 'center'
                    ? styles.cellCenter
                    : null,
              ]}
            >
              {c.render(item)}
            </View>
          ))}
          {!isWide && canExpand ? (
            <Text style={styles.expandHint}>{expanded ? t('common.hide') : t('common.show')}</Text>
          ) : null}
        </TouchableOpacity>
        {expanded && detailCols.length ? (
          <View style={styles.detailBox}>
            {detailCols.map((c) => (
              <View key={c.key} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{c.title}</Text>
                <View style={styles.detailValue}>{c.render(item)}</View>
              </View>
            ))}
          </View>
        ) : null}
        {actions?.length ? renderActions(item) : null}
      </View>
    )
  }

  const listBody = (
    <>
      {error ? (
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      ) : loading && items.length === 0 ? (
        <ScreenSkeleton colorScheme={colorScheme} variant={tableMode ? 'list' : 'card'} count={5} />
      ) : (
        <FlatList<T>
          key={`gl-${cols}`}
          data={items}
          numColumns={cols}
          columnWrapperStyle={cols > 1 ? styles.columnWrapper : undefined}
          keyExtractor={rowKey}
          contentContainerStyle={styles.listBody}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={tk.text.secondary}
              />
            ) : undefined
          }
          ListHeaderComponent={
            tableMode && isWide ? (
              <View style={styles.headRow}>
                {columns!.map((c) => (
                  <View
                    key={c.key}
                    style={[
                      styles.cell,
                      c.width ? { width: c.width } : { flex: 1 },
                      c.align === 'right'
                        ? styles.cellRight
                        : c.align === 'center'
                          ? styles.cellCenter
                          : null,
                    ]}
                  >
                    <Text style={styles.headText}>{c.title}</Text>
                  </View>
                ))}
                {actions?.length ? <View style={styles.headActions} /> : null}
              </View>
            ) : null
          }
          ListEmptyComponent={
            !loading ? (
              <EmptyState
                title={emptyText ?? t('common.empty')}
                desc={emptyDesc}
                actionLabel={emptyActionLabel}
                onAction={onEmptyAction}
                colorScheme={colorScheme}
              />
            ) : null
          }
          ListFooterComponent={footer ? <View>{footer}</View> : null}
          renderItem={({ item }) => (
            <View style={cols > 1 ? styles.gridCell : null}>
              {tableMode ? (
                renderTableRow(item)
              ) : (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={readItemLabel(item)}
                  activeOpacity={onRowClick ? 0.85 : 1}
                  onPress={onRowClick ? () => onRowClick(item) : undefined}
                  style={styles.card}
                >
                  {renderItem ? (
                    renderItem(item)
                  ) : (
                    <Text style={styles.cardTitle}>{String(item)}</Text>
                  )}
                  {actions?.length ? renderActions(item) : null}
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}
    </>
  )

  return (
    <View style={styles.container} testID={testID}>
      {!hideHeader ? (
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{title}</Text>
            {description ? <Text style={styles.subtitle}>{description}</Text> : null}
          </View>
          {toolbar ? <View style={styles.toolbar}>{toolbar}</View> : null}
        </View>
      ) : toolbar ? (
        <View style={styles.header}>{toolbar}</View>
      ) : null}

      {search ? (
        <View style={styles.searchRow}>
          <SearchInput
            value={search.value}
            onChangeText={search.onChange}
            placeholder={search.placeholder ?? t('common.search')}
            onSubmit={search.onSubmit}
            voiceEnabled={false}
          />
        </View>
      ) : null}

      {filters?.length ? (
        <View style={styles.filterRow}>
          {filters.map((f) => {
            const current = f.options.find((o) => o.value === f.value)
            return (
              <TouchableOpacity
                key={f.key}
                accessibilityRole="button"
                accessibilityLabel={current?.label ?? f.label}
                activeOpacity={0.85}
                onPress={() => setOpenFilter(openFilter === f.key ? null : f.key)}
                style={styles.filterChip}
              >
                <Text style={styles.filterChipText}>{current?.label ?? f.label}</Text>
                <ChevronDown size={14} color={tk.text.secondary} />
              </TouchableOpacity>
            )
          })}
        </View>
      ) : null}

      {openFilter ? (
        <View style={styles.filterPanel}>
          {(filters ?? [])
            .find((f) => f.key === openFilter)
            ?.options.map((o) => (
              <TouchableOpacity
                key={o.value}
                accessibilityRole="button"
                accessibilityLabel={o.label}
                activeOpacity={0.85}
                onPress={() => {
                  filters?.find((f) => f.key === openFilter)?.onChange(o.value)
                  setOpenFilter(null)
                }}
                style={styles.filterOption}
              >
                <Text style={styles.filterOptionText}>{o.label}</Text>
              </TouchableOpacity>
            ))}
        </View>
      ) : null}

      {listBody}

      {page !== undefined && totalPages !== undefined && totalPages > 1 ? (
        <View style={styles.pager}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('common.prevPage')}
            activeOpacity={0.85}
            disabled={page <= 1}
            onPress={() => onPageChange?.(page - 1)}
            style={[styles.pageBtn, page <= 1 ? styles.pageBtnDisabled : null]}
          >
            <Text style={styles.pageBtnText}>{t('common.prevPage')}</Text>
          </TouchableOpacity>
          <Text style={styles.pageInfo}>{t('common.pageOf', { page, total: totalPages })}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('common.nextPage')}
            activeOpacity={0.85}
            disabled={page >= totalPages}
            onPress={() => onPageChange?.(page + 1)}
            style={[styles.pageBtn, page >= totalPages ? styles.pageBtnDisabled : null]}
          >
            <Text style={styles.pageBtnText}>{t('common.nextPage')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    headerText: { flex: 1, minWidth: 0 },
    title: { fontSize: rnType.display.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    subtitle: { marginTop: rnSpacing.xs, fontSize: rnType.body.size, color: tk.text.secondary },
    toolbar: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    searchRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    filterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    filterChipText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    filterPanel: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      padding: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.card,
      gap: rnSpacing['2xs'],
    },
    filterOption: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.xs,
    },
    filterOptionText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    listBody: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['2xl'],
      gap: rnSpacing.md,
    },
    columnWrapper: { gap: rnSpacing.md },
    gridCell: { flex: 1, minWidth: 0 },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    // 表格
    headRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    headText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    headActions: { width: 120 },
    tableRowWrap: {
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.card,
      overflow: 'hidden',
    },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      gap: rnSpacing.sm,
    },
    cell: { minWidth: 0 },
    cellRight: { alignItems: 'flex-end' },
    cellCenter: { alignItems: 'center' },
    expandHint: { fontSize: rnType.label.size, color: tk.text.secondary },
    detailBox: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing['sm-loose'],
      gap: rnSpacing.sm,
    },
    detailRow: { flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'flex-start' },
    detailLabel: { width: 96, fontSize: rnType.bodySm.size, color: tk.text.secondary },
    detailValue: { flex: 1, minWidth: 0 },
    // 行操作
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing['sm-loose'],
    },
    actionBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    actionPrimary: { backgroundColor: tk.brand.cta, borderColor: 'transparent' },
    actionDanger: { borderColor: tk.stroke.danger },
    actionText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    actionPrimaryText: { color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold },
    actionDangerText: { color: tk.danger.deepText },
    // 分页
    pager: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.lg,
      paddingVertical: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.lg,
    },
    pageBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    pageBtnDisabled: { opacity: 0.4 },
    pageBtnText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    pageInfo: { fontSize: rnType.bodySm.size, color: tk.text.secondary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
