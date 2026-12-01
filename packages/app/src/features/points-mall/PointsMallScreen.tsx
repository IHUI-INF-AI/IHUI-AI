// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, FlatList, RefreshControl, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { Gift } from 'lucide-react-native'
import type { PointsMallItem, PointsMallScreenProps } from '../../types'

import { FONT_WEIGHTS, GLYPH_BOX_SIZES, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { glassHeaderStyle } from '../../theme/glass-header'

/** 积分商城/Props 类型 re-export(单一来源 @ihui/types) */
export type { PointsMallItem, PointsMallScreenProps }

/**
 * 积分商城共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + 余额卡片 + 2 列商品网格(cover emoji + 商品名 + 描述 + 积分价 + 库存 + 兑换按钮)
 * + 下拉刷新。兑换按钮禁用条件:balance < pointsCost 或 stock=0 或正在兑换中(redeemingId 匹配)。
 * 平台特定(导航 / API 调用 / Alert 兑换成功失败提示)由 wrapper 通过 props 注入。
 */
export function PointsMallScreen({
  t,
  items,
  balance,
  redeemingId,
  loading,
  refreshing,
  error,
  onRefresh,
  onRedeem,
  onBack,
  colorScheme = 'light',
}: PointsMallScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackChevron
          onPress={onBack}
          label={t('common.back')}
          colorScheme={colorScheme}
          style={styles.backBtn}
        />
        <Text style={styles.title}>{t('pointsMall.title')}</Text>
        <Text style={styles.subtitle}>{t('pointsMall.subtitle')}</Text>
      </View>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>{t('pointsMall.balance')}</Text>
        <Text style={styles.balanceValue}>{balance}</Text>
      </View>

      {error && items.length > 0 ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text style={styles.retryText}>{t('pointsMall.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="grid" count={4} colorScheme={colorScheme} />
      ) : error && items.length === 0 ? (
        <ErrorState
          message={error}
          onRetry={onRefresh}
          retryLabel={t('pointsMall.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <FlatList<PointsMallItem>
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.listBody}
          columnWrapperStyle={styles.columnWrapper}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState title={t('pointsMall.empty')} colorScheme={colorScheme} />
          }
          renderItem={({ item }) => {
            const canRedeem = balance >= item.pointsCost && item.stock > 0
            const isRedeeming = redeemingId === item.id
            return (
              <View style={styles.card}>
                <View style={styles.coverPlaceholder}>
                  <Gift size={32} color={tk.text.medium} />
                </View>
                <Text style={styles.productName} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.productDesc} numberOfLines={1}>
                  {item.description}
                </Text>
                <Text style={styles.pointsCost}>
                  {item.pointsCost} {t('pointsMall.pointsUnit')}
                </Text>
                <Text style={styles.stockText}>{t('pointsMall.stock', { count: item.stock })}</Text>
                <TouchableOpacity
                  style={[styles.redeemBtn, !canRedeem && styles.redeemBtnDisabled]}
                  onPress={() => onRedeem(item)}
                  disabled={!canRedeem || isRedeeming}
                  activeOpacity={0.7}
                >
                  <Text style={styles.redeemBtnText}>
                    {isRedeeming ? t('common.loading') : t('pointsMall.redeem')}
                  </Text>
                </TouchableOpacity>
              </View>
            )
          }}
        />
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm, 
      ...glassHeaderStyle(tk),
    },
    backBtn: { marginBottom: rnSpacing.sm },
    title: { fontSize: rnType.display.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    balanceCard: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.success.light,
      alignItems: 'center',
    },
    balanceLabel: { fontSize: rnType.body.size, color: tk.success.deepText },
    balanceValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.displayLg.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    errorBar: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText },
    retryText: { fontSize: rnType.body.size, color: tk.success.deepText },
    listBody: { padding: rnSpacing['md-loose'], paddingBottom: rnSpacing['3xl'] },
    columnWrapper: { justifyContent: 'space-between', marginBottom: rnSpacing['sm-loose'] },
    card: {
      width: '48%',
      minWidth: 112,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.bg,
    },
    coverPlaceholder: {
      height: 80,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    coverEmoji: { fontSize: GLYPH_BOX_SIZES.md },
    productName: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      minHeight: 36,
    },
    productDesc: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      marginTop: rnSpacing.sm,
    },
    pointsCost: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    stockText: { fontSize: rnType.badge.size, color: tk.text.medium, marginTop: rnSpacing.sm },
    redeemBtn: {
      marginTop: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    },
    redeemBtnDisabled: { backgroundColor: tk.border.light },
    redeemBtnText: { fontSize: rnType.body.size, color: tk.surface.light },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
