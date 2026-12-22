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

import { type ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'

import { type AppThemeTokens } from '../theme/tokens'
import type { TFunction } from '../types'

import { cardSurface } from '@ihui/ui-native'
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

interface GenericListColumn<T> {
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

interface GenericListAction<T> {
  key: string
  label: string
  variant?: 'default' | 'primary' | 'danger'
  visible?: (item: T) => boolean
  onPress: (item: T) => void
}

interface GenericListScreenProps<T> {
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
    title: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    toolbar: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    searchRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    /* 每个触发器按内容宽度排布(组件自身 alignSelf: flex-start),不强行拉满整行 */
    filterSlot: { flexGrow: 0, flexShrink: 1, minWidth: 0 },
    listBody: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    columnWrapper: { gap: rnSpacing.md },
    gridCell: { flex: 1, minWidth: 0 },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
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
    },
    headText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    headActions: { width: 120 },
    tableRowWrap: {
      ...cardSurface(tk),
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
    expandHint: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    detailBox: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing['sm-loose'],
      gap: rnSpacing.sm,
    },
    detailRow: { flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'flex-start' },
    detailLabel: {
      width: 96,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    detailValue: { flex: 1, minWidth: 0 },
    // 行操作
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing['sm-loose'],
    },
    // 分页
    pager: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.lg,
      paddingVertical: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.lg,
    },
    pageBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    pageInfo: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
