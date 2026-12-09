// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, type ReactNode } from 'react'
import {
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import type { MemoryEntry, MemoryEntryType, MemoryScope } from '@ihui/types'
import { LONGTERM_MEMORY_TYPE_LABELS, type LongTermMemoryEntry } from '@ihui/api-client'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassPage } from '../../components/GlassPage'

import { TextField } from '../../components/TextField'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

/** MemoryScreen props(注入式:wrapper 保留 fetchApi/Alert/导航/登录态) */
export interface MemoryScreenProps {
  t: TFunction
  /** 登录态:false 时渲染「请先登录」提示(对齐原屏 user 空判断) */
  loggedIn: boolean
  /** 已由 wrapper 按 scope 服务端参数拉取、type/关键词前端过滤后的条目 */
  entries: MemoryEntry[]
  loading: boolean
  refreshing: boolean
  /** 加载失败文案(非空渲染错误态 + 重试) */
  error: string
  deleting: boolean
  /** 新建记忆提交中 */
  saving: boolean
  search: string
  onSearchChange: (text: string) => void
  scopeFilter: MemoryScope | null
  onScopeFilterChange: (scope: MemoryScope | null) => void
  typeFilter: MemoryEntryType | null
  onTypeFilterChange: (type: MemoryEntryType | null) => void
  /** 当前展开的条目 id(内容超 3 行时展开/收起) */
  expandedId: string | null
  onToggleExpand: (id: string) => void
  createVisible: boolean
  onOpenCreate: () => void
  onCloseCreate: () => void
  newText: string
  onNewTextChange: (text: string) => void
  newCategory: string
  onNewCategoryChange: (category: string) => void
  newType: MemoryEntryType
  onNewTypeChange: (type: MemoryEntryType) => void
  newScope: MemoryScope
  onNewScopeChange: (scope: MemoryScope) => void
  /** 提交新建记忆(必填校验与 Alert 由 wrapper 处理) */
  onCreateSubmit: () => void
  /** 删除记忆(确认 Alert 由 wrapper 处理) */
  onDelete: (entry: MemoryEntry) => void
  /**
   * 打开单条记忆的详情页(web `/memory/[id]`,承载方式由各端 wrapper 决定)。
   * 可选:那张页带编辑+保存,而本组件只有新建/删除 —— 给了就多一个出口,不给就维持原样。
   */
  onOpenDetail?: (id: string) => void
  /** 下拉刷新 */
  onRefresh: () => void
  /** 错误态重试 */
  onRetry: () => void
  onBack: () => void
  /**
   * 长期记忆(2026-12-02 接入)。这是 `/api/longterm-memory/*` 那套数据 ——
   * 自动抽取的落库面,此前只有 web 能看能管。**传了才显示第二个 tab**;
   * 不传维持原样,向后兼容老调用方。
   */
  longTermEntries?: LongTermMemoryEntry[]
  longTermLoading?: boolean
  longTermError?: string
  onLongTermRefresh?: () => void
  onLongTermDelete?: (memoryId: string) => void
  onLongTermImportant?: (memoryId: string) => void
  /**
   * 页面级横幅槽(web: 自动记忆开关卡片,含全局闸与极性判定)。
   * 位置在页头之后、tab 之前;不传则不渲染,RN / 小程序零影响。
   */
  renderBanner?: () => ReactNode
  /**
   * 空态补充动作槽(web: 空态的 AI 协助入口)。
   * 位置紧贴 EmptyState 下方;不传时渲染与原屏一致。
   */
  renderEmptyExtra?: () => ReactNode
  colorScheme?: 'light' | 'dark'
}

const SCOPE_KEYS: Record<MemoryScope, string> = {
  global: 'memory.scope.global',
  user: 'memory.scope.user',
  session: 'memory.scope.session',
  project: 'memory.scope.project',
}

const TYPE_KEYS: Record<MemoryEntryType, string> = {
  preference: 'memory.type.preference',
  convention: 'memory.type.convention',
  decision: 'memory.type.decision',
  fact: 'memory.type.fact',
  feedback: 'memory.type.feedback',
  skill_ref: 'memory.type.skill_ref',
}

const SCOPES: readonly MemoryScope[] = ['global', 'user', 'session', 'project']
const TYPES: readonly MemoryEntryType[] = [
  'preference',
  'convention',
  'decision',
  'fact',
  'feedback',
  'skill_ref',
]

const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function formatTime(iso: string): string {
  try {
    return timeFormatter.format(new Date(iso))
  } catch {
    return iso
  }
}

/**
 * MemoryScreen 我的记忆(共享层) — props 注入式跨端组件
 *
 * 2026-09-15 承接 mobile-rn MemoryScreen(M3 补齐:web /memory 移动端入口)1:1 迁移:
 * - 结构:头部(返回/标题/新建)→ 搜索框 → scope/type 筛选 chips → 记忆条目列表
 *   (分类 + 类型/作用域徽章 + 内容展开收起 + 来源/时间 + 删除)→ 新建记忆底部弹层
 * - 平台无关:API(fetchApi /api/memory*)、导航、Alert、登录态由 wrapper 注入
 * - 样式:getTokens(colorScheme) 语义 token(零 hex)
 * - i18n:沿用 memory. 与 common. 命名空间既有 key(mobile-rn i18n)
 */
export function MemoryScreen({
  t,
  loggedIn,
  entries,
  loading,
  refreshing,
  error,
  deleting,
  saving,
  search,
  onSearchChange,
  scopeFilter,
  onScopeFilterChange,
  typeFilter,
  onTypeFilterChange,
  expandedId,
  onToggleExpand,
  createVisible,
  onOpenCreate,
  onCloseCreate,
  newText,
  onNewTextChange,
  newCategory,
  onNewCategoryChange,
  newType,
  onNewTypeChange,
  newScope,
  onNewScopeChange,
  onCreateSubmit,
  onDelete,
  onOpenDetail,
  onRefresh,
  onRetry,
  onBack,
  longTermEntries,
  longTermLoading = false,
  longTermError = '',
  onLongTermRefresh,
  onLongTermDelete,
  onLongTermImportant,
  renderBanner,
  renderEmptyExtra,
  colorScheme = 'light',
}: MemoryScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  /** 两套记忆系统在这里并到一屏:交互记忆(/api/memory)与长期记忆(/api/longterm-memory) */
  const [tab, setTab] = useState<'memory' | 'longterm'>('memory')
  const showTabs = longTermEntries !== undefined

  const renderEntry = ({ item }: { item: MemoryEntry }) => {
    const expanded = expandedId === item.id
    return (
      <View style={styles.card}>
        <TouchableOpacity accessibilityRole="button" onPress={() => onToggleExpand(item.id)}>
          <View style={styles.entryHeadRow}>
            <Text style={styles.categoryText} numberOfLines={1}>
              {item.category}
            </Text>
            <View style={styles.miniTag}>
              <Text style={styles.miniTagText}>{t(TYPE_KEYS[item.type])}</Text>
            </View>
            <View style={styles.miniTag}>
              <Text style={styles.miniTagText}>{t(SCOPE_KEYS[item.scope])}</Text>
            </View>
          </View>
          <Text style={styles.entryText} numberOfLines={expanded ? undefined : 3}>
            {item.text}
          </Text>
          <Text style={styles.metaText}>
            {t('memory.source')}: {item.source} · {t('memory.updatedAt')}:{' '}
            {formatTime(item.updatedAt)}
          </Text>
        </TouchableOpacity>
        <View style={styles.rowActions}>
          {onOpenDetail ? (
            <TouchableOpacity
              style={styles.detailBtn}
              onPress={() => onOpenDetail(item.id)}
              accessibilityRole="button"
              accessibilityLabel={t('memory.detail')}
            >
              <Text style={styles.detailText}>{t('memory.detail')}</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.deleteBtn}
            onPress={() => onDelete(item)}
            disabled={deleting}
          >
            <Text style={styles.deleteText}>{t('memory.delete')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  /**
   * 长期记忆卡片:类型标签 + 重要度星 + 内容 + 提升/删除。
   * 与交互记忆卡片共用同一套容器样式,差异只在徽章与动作 —— 两套数据在用户眼里
   * 是"我的记忆"的两个来源,不该长成两种卡片。
   */
  const renderLongTermEntry = ({ item }: { item: LongTermMemoryEntry }) => (
    <View style={styles.card}>
      <View style={styles.entryHeadRow}>
        <Text style={styles.categoryText} numberOfLines={1}>
          {LONGTERM_MEMORY_TYPE_LABELS[item.type] ?? item.type}
        </Text>
        <View style={styles.miniTag}>
          <Text style={styles.miniTagText}>
            {'★'.repeat(Math.max(0, Math.min(5, item.importance)))}
          </Text>
        </View>
      </View>
      <Text style={styles.entryText} numberOfLines={4}>
        {item.content}
      </Text>
      <Text style={styles.metaText}>
        {formatTime(item.updated_at)} · {item.access_count}
      </Text>
      <View style={styles.rowActions}>
        {onLongTermImportant ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.detailBtn}
            onPress={() => onLongTermImportant(item.memory_id)}
          >
            <Text style={styles.detailText}>{t('memory.longTerm.upgrade')}</Text>
          </TouchableOpacity>
        ) : null}
        {onLongTermDelete ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.deleteBtn}
            onPress={() => onLongTermDelete(item.memory_id)}
          >
            <Text style={styles.deleteText}>{t('memory.delete')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  )

  if (loading) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }

  if (!loggedIn) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.mutedText}>{t('memory.loginRequired')}</Text>
      </View>
    )
  }

  return (
    <GlassPage
      style={styles.container}
      header={
        <GlassPage.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text>{t('memory.title')}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={onOpenCreate}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.createText}>{t('memory.create')}</Text>
          </TouchableOpacity>
        </GlassPage.Header>
      }
    >
      {renderBanner ? <View style={styles.bannerSlot}>{renderBanner()}</View> : null}

      {showTabs ? (
        <View style={styles.tabBar}>
          <TouchableOpacity
            accessibilityRole="tab"
            style={[styles.tabItem, tab === 'memory' ? styles.tabItemActive : null]}
            onPress={() => setTab('memory')}
          >
            <Text style={[styles.tabText, tab === 'memory' ? styles.tabTextActive : null]}>
              {t('memory.tab.interactive')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="tab"
            style={[styles.tabItem, tab === 'longterm' ? styles.tabItemActive : null]}
            onPress={() => {
              setTab('longterm')
              onLongTermRefresh?.()
            }}
          >
            <Text style={[styles.tabText, tab === 'longterm' ? styles.tabTextActive : null]}>
              {t('memory.tab.longterm')}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {tab === 'longterm' ? (
        longTermError ? (
          <ErrorState
            message={longTermError}
            onRetry={() => onLongTermRefresh?.()}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : longTermLoading ? (
          <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
        ) : (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={longTermEntries ?? []}
            keyExtractor={(item) => item.memory_id}
            refreshControl={
              <RefreshControl refreshing={false} onRefresh={() => onLongTermRefresh?.()} />
            }
            ListEmptyComponent={
              <EmptyState
                title={t('memory.longTerm.empty')}
                desc={t('memory.longTerm.emptyHint')}
                colorScheme={colorScheme}
              />
            }
            contentContainerStyle={styles.listContent}
            renderItem={renderLongTermEntry}
          />
        )
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <FlatList
          keyboardShouldPersistTaps="handled"
          data={entries}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            <View style={styles.filterHeader}>
              {/* 搜索 */}
              <TextField
                colorScheme={colorScheme}
                style={styles.searchInput}
                value={search}
                onChangeText={onSearchChange}
                placeholder={t('memory.searchPlaceholder')}
                placeholderTextColor={tk.text.secondary}
                returnKeyType="search"
              />
              {/* scope chips */}
              <View style={styles.chipsRow}>
                <FilterChip
                  label={t('memory.all')}
                  active={scopeFilter === null}
                  styles={styles}
                  onPress={() => onScopeFilterChange(null)}
                />
                {SCOPES.map((scope) => (
                  <FilterChip
                    key={scope}
                    label={t(SCOPE_KEYS[scope])}
                    active={scopeFilter === scope}
                    styles={styles}
                    onPress={() => onScopeFilterChange(scopeFilter === scope ? null : scope)}
                  />
                ))}
              </View>
              {/* type chips */}
              <View style={styles.chipsRow}>
                <FilterChip
                  label={t('memory.all')}
                  active={typeFilter === null}
                  styles={styles}
                  onPress={() => onTypeFilterChange(null)}
                />
                {TYPES.map((type) => (
                  <FilterChip
                    key={type}
                    label={t(TYPE_KEYS[type])}
                    active={typeFilter === type}
                    styles={styles}
                    onPress={() => onTypeFilterChange(typeFilter === type ? null : type)}
                  />
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View>
              <EmptyState
                title={t('memory.empty')}
                desc={t('memory.emptyHint')}
                colorScheme={colorScheme}
              />
              {renderEmptyExtra ? (
                <View style={styles.emptyExtra}>{renderEmptyExtra()}</View>
              ) : null}
            </View>
          }
          contentContainerStyle={styles.listContent}
          renderItem={renderEntry}
        />
      )}

      {/* 新建记忆 Modal(安卓返回键/onCancel 与右上角"取消"同语义关闭,不得让返回键穿透整屏) */}
      <Modal
        visible={createVisible}
        animationType="slide"
        transparent
        onRequestClose={onCloseCreate}
      >
        <View style={styles.overlay} accessibilityViewIsModal onAccessibilityEscape={onCloseCreate}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>{t('memory.createTitle')}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={onCloseCreate}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.cancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            </View>
            <TextField
              colorScheme={colorScheme}
              style={styles.textInput}
              value={newText}
              onChangeText={onNewTextChange}
              placeholder={t('memory.textPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
            <TextField
              colorScheme={colorScheme}
              style={styles.categoryInput}
              value={newCategory}
              onChangeText={onNewCategoryChange}
              placeholder={t('memory.categoryPlaceholder')}
              placeholderTextColor={tk.text.secondary}
            />
            <Text style={styles.fieldLabel}>{t('memory.typeLabel')}</Text>
            <View style={styles.chipsRowTight}>
              {TYPES.map((type) => (
                <FilterChip
                  key={type}
                  label={t(TYPE_KEYS[type])}
                  active={newType === type}
                  styles={styles}
                  onPress={() => onNewTypeChange(type)}
                />
              ))}
            </View>
            <Text style={styles.fieldLabel}>{t('memory.scopeLabel')}</Text>
            <View style={styles.chipsRowTight}>
              {SCOPES.map((scope) => (
                <FilterChip
                  key={scope}
                  label={t(SCOPE_KEYS[scope])}
                  active={newScope === scope}
                  styles={styles}
                  onPress={() => onNewScopeChange(scope)}
                />
              ))}
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.saveBtn}
              onPress={onCreateSubmit}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>
                {saving ? t('common.loading') : t('memory.save')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </GlassPage>
  )
}

// ── 私有:筛选 chip(全部/scope/type 筛选与新建表单共用) ──

function FilterChip({
  label,
  active,
  styles,
  onPress,
}: {
  label: string
  active: boolean
  styles: ReturnType<typeof createStyles>
  onPress: () => void
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
      onPress={onPress}
    >
      <Text style={active ? styles.chipTextActive : styles.chipTextInactive}>{label}</Text>
    </TouchableOpacity>
  )
}

/**
 * 样式:颜色全部走 AppThemeTokens 语义 token,零 hex(共享层惯例)。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    bannerSlot: { paddingHorizontal: rnSpacing.lg, paddingTop: rnSpacing.sm },
    emptyExtra: { marginTop: rnSpacing.sm, alignItems: 'center' },
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mutedText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    /* 头部(返回/标题/新建) */
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg, // px-4
      paddingTop: rnSpacing.md, // pt-3
      paddingBottom: rnSpacing.sm, // pb-2
    },
    headerTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    createText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.DEFAULT,
    },
    /** 两套记忆的切换条:横向等宽,选中项用品牌色下划线 —— 与 web 的 tab 形态对齐 */
    tabBar: {
      flexDirection: 'row',
      paddingHorizontal: rnSpacing.lg,
      gap: rnSpacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: tk.border.light,
    },
    tabItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      height: rnControlHeight.medium,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabItemActive: {
      // 与端内其余强调描边同档：brandAccent.DEFAULT 已退役(浅蓝档不得出现)，
      // 激活态下划线会消失；统一取 brandAccent.deep。
      borderBottomColor: tk.brandAccent.deep,
    },
    tabText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    tabTextActive: {
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.medium,
    },
    listContent: {
      padding: rnSpacing.lg,
    },
    filterHeader: {
      marginBottom: rnSpacing.md,
    },
    searchInput: {
      minHeight: rnControlHeight.regular, // h-9
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    chipsRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    chipsRowTight: {
      marginTop: rnSpacing['xs-loose'], // mt-1.5
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    chip: {
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
    },
    chipActive: {
      backgroundColor: tk.brand.cta,
    },
    chipInactive: {
      backgroundColor: tk.surface.muted,
    },
    chipTextActive: {
      fontSize: rnType.label.size,
      color: tk.brand.ctaForeground,
    },
    chipTextInactive: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    /* 记忆条目卡片 */
    card: {
      marginBottom: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      padding: rnSpacingFor.cardPad,
    },
    entryHeadRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
    },
    categoryText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    miniTag: {
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
    },
    miniTagText: {
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
    },
    entryText: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      lineHeight: 19,
      color: tk.text.secondary,
    },
    metaText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    deleteBtn: {
      alignSelf: 'flex-start',
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.danger.light,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    deleteText: {
      fontSize: rnType.label.size,
      color: tk.danger.deepText,
    },
    rowActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    detailBtn: {
      alignSelf: 'flex-start',
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    detailText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    /* 新建记忆弹层 */
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: tk.overlay.modal,
    },
    sheet: {
      borderTopLeftRadius: rnRadius.xl,
      borderTopRightRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
      padding: rnSpacing.lg,
    },
    sheetHeaderRow: {
      marginBottom: rnSpacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    cancelText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    textInput: {
      minHeight: 96,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      padding: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      textAlignVertical: 'top',
    },
    categoryInput: {
      marginTop: rnSpacing.sm,
      minHeight: rnControlHeight.regular,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    fieldLabel: {
      marginTop: rnSpacing.md,
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    saveBtn: {
      marginTop: rnSpacing.lg,
      alignItems: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      paddingVertical: rnSpacing.md,
    },
    saveBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.ctaForeground,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
