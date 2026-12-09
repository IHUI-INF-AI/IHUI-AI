// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import type { TFunction } from '../../types'
import { GlassPage } from '../../components/GlassPage'

/** 名片管理列表行(与 web business-card 页同一数据面:mine/favorites 都是 DB 行) */
export interface BusinessCardManageItem {
  id: string
  name: string
  title?: string | null
  company?: string | null
  createdAt?: string | null
}

export interface BusinessCardManageScreenProps {
  t: TFunction
  cards: BusinessCardManageItem[]
  favorites: BusinessCardManageItem[]
  loading: boolean
  error: string
  onBack: () => void
  onCreate: () => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onShare: (id: string) => void
  onUnfavorite: (id: string) => void
  onRetry?: () => void
  formatDate?: (iso: string) => string
  colorScheme?: 'light' | 'dark'
}

/**
 * 电子名片管理共享屏 —— 对齐 web `/business-card` 的两段结构:
 * 1) 我的名片(计数 + 新建 + 每卡 分享/编辑/删除)
 * 2) 收藏的名片(每卡 取消收藏)
 * 取数/导航/确认弹层全部由壳注入,共享屏零副作用。
 */
export function BusinessCardManageScreen({
  t,
  cards,
  favorites,
  loading,
  error,
  onBack,
  onCreate,
  onEdit,
  onDelete,
  onShare,
  onUnfavorite,
  onRetry,
  formatDate,
  colorScheme = 'light',
}: BusinessCardManageScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <GlassPage
      style={styles.container}
      title={t('businessCardManage.title') || '我的名片'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {loading ? (
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{t('businessCardManage.myCards') || '我的名片'}</Text>
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.createBtn}
              onPress={onCreate}
            >
              <Text style={styles.createBtnText}>
                {t('businessCardManage.create') || '新建名片'}
              </Text>
            </TouchableOpacity>
          </View>
          {cards.length === 0 ? (
            <>
              <Text style={styles.empty}>{t('businessCardManage.emptyMine') || '还没有名片'}</Text>
              <InlineAiAsk
                prompt="我还没有名片,帮我看看怎么创建一张名片并分享出去"
                colorScheme={colorScheme}
              />
            </>
          ) : (
            cards.map((card) => (
              <View key={card.id} style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName} numberOfLines={1}>
                    {card.name}
                  </Text>
                  {card.title ? (
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {card.title}
                    </Text>
                  ) : null}
                  {card.company ? (
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {card.company}
                    </Text>
                  ) : null}
                  {card.createdAt && formatDate ? (
                    <Text style={styles.cardDate}>{formatDate(card.createdAt)}</Text>
                  ) : null}
                </View>
                <View style={styles.cardActions}>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => onShare(card.id)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.actionText}>{t('businessCardManage.share') || '分享'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => onEdit(card.id)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.actionText}>{t('businessCardManage.edit') || '编辑'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => onDelete(card.id)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.actionText, styles.dangerText]}>
                      {t('businessCardManage.delete') || '删除'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <Text style={[styles.sectionTitle, styles.favTitle]}>
            {t('businessCardManage.favorites') || '收藏的名片'}
          </Text>
          {favorites.length === 0 ? (
            <>
              <Text style={styles.empty}>
                {t('businessCardManage.emptyFavorites') || '还没有收藏的名片'}
              </Text>
              <InlineAiAsk
                prompt="我还没有收藏任何名片,帮我看看名片收藏怎么用、去哪里发现值得收藏的名片"
                colorScheme={colorScheme}
              />
            </>
          ) : (
            favorites.map((card) => (
              <View key={card.id} style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName} numberOfLines={1}>
                    {card.name}
                  </Text>
                  {card.company ? (
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {card.company}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  activeOpacity={0.6}
                  onPress={() => onUnfavorite(card.id)}
                  accessibilityRole="button"
                >
                  <Text style={styles.actionText}>
                    {t('businessCardManage.unfavorite') || '取消收藏'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.md,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    createBtn: {
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    createBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    empty: {
      paddingVertical: rnSpacing['2xl'],
      textAlign: 'center',
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    cardRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
    },
    cardInfo: { flex: 1, gap: rnSpacing['2xs'] },
    cardName: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: { fontSize: rnType.label.size, color: tk.text.secondary },
    cardDate: { fontSize: rnType.caption.size, color: tk.text.secondary },
    cardActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    actionText: { fontSize: rnType.label.size, color: tk.brand.DEFAULT },
    dangerText: { color: tk.danger.deepText },
    favTitle: { marginTop: rnSpacing.lg },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
