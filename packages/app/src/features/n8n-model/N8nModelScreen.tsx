// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, FlatList, StyleSheet, RefreshControl } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { N8nModelItem, N8nModelScreenProps, N8nModelTab } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** n8n 模型管理共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { N8nModelItem, N8nModelScreenProps, N8nModelTab }

/** 状态 tab 列表(label 通过 i18n 注入) */
const TABS: { id: N8nModelTab; labelKey: string }[] = [
  { id: 'all', labelKey: 'n8nModel.tabAll' },
  { id: 'running', labelKey: 'n8nModel.tabRunning' },
  { id: 'stopped', labelKey: 'n8nModel.tabStopped' },
]

export function N8nModelScreen({
  t,
  items,
  tab,
  keyword,
  loading,
  refreshing,
  error,
  onSelectTab,
  onKeywordChange,
  onRefresh,
  onRetry,
  onToggle,
  onEdit,
  onOpen,
  onCreate,
  onBack,
  colorScheme = 'light',
  showStatistics = true,
}: N8nModelScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const list = items.filter((m) => {
    const matchTab = tab === 'all' ? true : m.status === tab
    const matchKw = keyword ? m.name.includes(keyword) || m.desc.includes(keyword) : true
    return matchTab && matchKw
  })

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.headerTitle}>{t('n8nModel.title')}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.createBtn}
            onPress={onCreate}
            activeOpacity={0.8}
          >
            <Text style={styles.createText}>{t('n8nModel.create')}</Text>
          </TouchableOpacity>
        </GlassHeader>
      }
    >
      <View style={styles.searchRow}>
        <TextField
          colorScheme={colorScheme}
          style={styles.searchInput}
          value={keyword}
          onChangeText={onKeywordChange}
          placeholder={t('n8nModel.searchPlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
      </View>

      <View style={styles.tabRow}>
        {TABS.map((tabItem) => {
          const active = tab === tabItem.id
          return (
            <TouchableOpacity
              accessibilityRole="button"
              key={tabItem.id}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => onSelectTab(tabItem.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t(tabItem.labelKey)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={onRetry} activeOpacity={0.8}>
            <Text style={styles.retryText}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<N8nModelItem>
          data={list}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.listBody}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[tk.brand.DEFAULT]}
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={<EmptyState title={t('n8nModel.empty')} colorScheme={colorScheme} />}
          renderItem={({ item }) => {
            return (
              <View style={styles.card}>
                {/* 按压态走 Tappable(2026-11-14 修正):原先写成 `style={({pressed}) => ...}` 函数形态,
                    而 Pressable 被 nativewind 的 cssInterop 注册过,`{...函数}` === `{}` —— 该元素整份
                    内联样式会被清空,按压反馈不生效且布局退回默认。Tappable 内部持 pressed、以数组形态
                    交给原生 Pressable,是本仓唯一正解。原元素本就不带样式(几何由外层 styles.card 给)。 */}
                <Tappable
                  onPress={() => onOpen?.(item)}
                  disabled={!onOpen}
                  accessibilityRole="button"
                >
                  <View style={styles.cardHead}>
                    <View style={styles.cardTitleRow}>
                      <View
                        style={[
                          styles.dot,
                          item.status === 'running' ? styles.dotRun : styles.dotStop,
                        ]}
                      />
                      <Text style={styles.cardName} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.badge,
                        item.status === 'running' ? styles.badgeRun : styles.badgeStop,
                      ]}
                    >
                      {item.status === 'running' ? t('n8nModel.running') : t('n8nModel.stopped')}
                    </Text>
                  </View>
                  {item.desc ? (
                    <Text style={styles.cardDesc} numberOfLines={2}>
                      {item.desc}
                    </Text>
                  ) : null}
                  {item.url ? (
                    <Text style={styles.cardUrl} numberOfLines={1}>
                      {item.url}
                    </Text>
                  ) : null}
                  <View style={styles.cardMeta}>
                    {showStatistics ? (
                      <>
                        {typeof item.calls === 'number' ? (
                          <Text style={styles.metaText}>
                            {t('n8nModel.calls', { count: item.calls })}
                          </Text>
                        ) : null}
                        {typeof item.paramsIn === 'number' && typeof item.paramsOut === 'number' ? (
                          <Text style={styles.metaText}>
                            {t('n8nModel.params', { in: item.paramsIn, out: item.paramsOut })}
                          </Text>
                        ) : null}
                      </>
                    ) : null}
                    {item.updatedAt ? <Text style={styles.metaText}>{item.updatedAt}</Text> : null}
                  </View>
                </Tappable>
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[
                      styles.actionBtn,
                      item.status === 'running' ? styles.actionStop : styles.actionStart,
                    ]}
                    onPress={() => onToggle(item)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.actionText,
                        item.status === 'running' && styles.actionStopText,
                      ]}
                    >
                      {item.status === 'running'
                        ? t('n8nModel.actionStop')
                        : t('n8nModel.actionStart')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.actionEdit}
                    onPress={() => onEdit(item)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.actionEditText}>{t('n8nModel.actionEdit')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )
          }}
        />
      )}
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    headerTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    createBtn: {
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    createText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    searchRow: { paddingHorizontal: rnSpacing['sm-loose'] },
    searchInput: {
      minHeight: rnControlHeight.touch,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.muted,
    },
    tabRow: {
      flexDirection: 'row',
      marginHorizontal: rnSpacing['sm-loose'],
      marginTop: rnSpacing.md,
      padding: rnSpacing.xs,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
    },
    tabItem: {
      flex: 1,
      height: 32,
      borderRadius: rnRadius.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabItemActive: { backgroundColor: tk.surface.bg },
    tabText: { fontSize: rnType.body.size, color: tk.text.secondary },
    tabTextActive: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.semibold },
    errorBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginHorizontal: rnSpacing['sm-loose'],
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.danger.light,
    },
    errorText: { flex: 1, fontSize: rnType.body.size, color: tk.danger.deepText },
    retryText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
      marginLeft: rnSpacing.sm,
    },
    listBody: { padding: rnSpacing['sm-loose'] },
    separator: { height: 12 },
    card: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    dot: {
      width: 8,
      height: 8,

      borderRadius: rnRadius.md,
      marginRight: rnSpacing.sm,
    },
    dotRun: { backgroundColor: tk.success.DEFAULT },
    dotStop: { backgroundColor: tk.text.secondary },
    cardName: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    badge: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: 3,
      borderRadius: rnRadius.md,
    },
    badgeRun: { color: tk.success.deepText, backgroundColor: tk.success.light },
    badgeStop: { color: tk.text.secondary, backgroundColor: tk.surface.card },
    cardDesc: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
    cardUrl: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.brand.DEFAULT },
    cardMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.md,
      marginTop: rnSpacing['sm-loose'],
    },
    metaText: { fontSize: rnType.caption.size, color: tk.text.medium },
    cardActions: { flexDirection: 'row', gap: rnSpacing['sm-loose'], marginTop: rnSpacing.md },
    actionBtn: {
      paddingHorizontal: rnSpacing['sm-loose'],
      height: rnControlHeight.regular,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionStart: { backgroundColor: tk.success.DEFAULT },
    actionStop: { backgroundColor: tk.brandAccent.DEFAULT },
    actionText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    // 浅灰蓝底上白字不可读,停止按钮文字改用 brandAccent.foreground(2026-09-14 灰蓝定稿)
    actionStopText: { color: tk.brandAccent.foreground },
    actionEdit: {
      paddingHorizontal: rnSpacing['sm-loose'],
      height: 34,
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.border.light,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionEditText: { fontSize: rnType.body.size, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
