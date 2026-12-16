// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import type { TFunction } from '../../types'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button, buttonForeground } from '@ihui/ui-native'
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
    <PageShell
      style={styles.container}
      title={t('businessCardManage.screenTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('businessCardManage.screenTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="business-card-hero"
      />
      {loading ? (
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{t('businessCardManage.myCards')}</Text>
            <Button variant="default" onPress={onCreate}>
              <Text style={styles.createBtnText}>{t('businessCardManage.create')}</Text>
            </Button>
          </View>
          {cards.length === 0 ? (
            <View style={styles.emptyBlock}>
              <Text style={styles.empty}>{t('businessCardManage.emptyMine')}</Text>
              <View style={styles.emptyAction}>
                <InlineAiAsk
                  prompt={t('businessCardManage.aiAskCreate')}
                  colorScheme={colorScheme}
                />
              </View>
            </View>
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
                  <Button variant="ghost" size="mini" onPress={() => onShare(card.id)}>
                    <Text style={styles.actionText}>{t('businessCardManage.share')}</Text>
                  </Button>
                  <Button variant="ghost" size="mini" onPress={() => onEdit(card.id)}>
                    <Text style={styles.actionText}>{t('businessCardManage.edit')}</Text>
                  </Button>
                  <Button variant="ghost" size="mini" onPress={() => onDelete(card.id)}>
                    <Text style={[styles.actionText, styles.dangerText]}>
                      {t('businessCardManage.delete')}
                    </Text>
                  </Button>
                </View>
              </View>
            ))
          )}

          <Text style={[styles.sectionTitle, styles.favTitle]}>
            {t('businessCardManage.favorites')}
          </Text>
          {favorites.length === 0 ? (
            <View style={styles.emptyBlock}>
              <Text style={styles.empty}>{t('businessCardManage.emptyFavorites')}</Text>
              <View style={styles.emptyAction}>
                <InlineAiAsk
                  prompt={t('businessCardManage.aiAskFavorite')}
                  colorScheme={colorScheme}
                />
              </View>
            </View>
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
                <Button variant="ghost" size="mini" onPress={() => onUnfavorite(card.id)}>
                  <Text style={styles.actionText}>{t('businessCardManage.unfavorite')}</Text>
                </Button>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: {
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    createBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    emptyBlock: {
      alignItems: 'center',
      paddingTop: rnSpacing.lg,
      paddingBottom: rnSpacing.md,
      gap: rnSpacing['2xs'],
    },
    empty: {
      textAlign: 'center',
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    emptyAction: { alignSelf: 'center' },
    cardRow: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      padding: rnSpacing['md-loose'],
    },
    cardInfo: { flex: 1, gap: rnSpacing['2xs'] },
    cardName: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    cardDate: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cardActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    actionText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brand.DEFAULT,
    },
    dangerText: { color: tk.danger.deepText },
    favTitle: { marginTop: rnSpacing.lg },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
