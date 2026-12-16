// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { AlertTriangle, Info, Megaphone, RefreshCw, Wrench } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AnnouncementItem, AnnouncementScreenProps } from '../../types'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, cardSurface, Refreshable, badgeTextStyle } from '@ihui/ui-native'
/** 公告类型图标:对齐 Web 端 ANN_TYPE_ICON(info/warning/maintenance/update) */
const TYPE_ICON = {
  info: Info,
  warning: AlertTriangle,
  maintenance: Wrench,
  update: RefreshCw,
} as const

type AnnType = keyof typeof TYPE_ICON

function iconOf(type?: string) {
  return (type && TYPE_ICON[type as AnnType]) || Megaphone
}

/** 公告/Props 类型 re-export(单一来源 @ihui/types) */
export type { AnnouncementItem, AnnouncementScreenProps }

/**
 * 公告列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ 错误提示(可选)+ loading 态
 * + 公告卡片列表(pinned 徽章[如有] + title[2行] + content[3行] + publishTime,可点击)
 * + 下拉刷新 + 空态。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */
export function AnnouncementScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
  hideHeader = false,
  badgeLabels,
  formatDate,
  showIcon = false,
  publishTimeInline = false,
}: AnnouncementScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  /** 类型 → 徽章底色/字色,对齐 Web 四色(info 主色 / warning 琥珀 / maintenance 橙 / update 翠绿) */
  const typeTone = useMemo(
    () => ({
      info: { backgroundColor: tk.surface.muted, color: tk.brandAccent.deep },
      warning: { backgroundColor: tk.warning.amberLight, color: tk.warning.amberText },
      maintenance: { backgroundColor: tk.warning.orangeLight, color: tk.warning.amberText },
      update: { backgroundColor: tk.success.light, color: tk.success.deepText },
    }),
    [tk],
  )

  return (
    <PageShell
      style={styles.container}
      title={t('announcement.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
      hideHeader={hideHeader}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('announcement.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="announcement-hero"
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<AnnouncementItem>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState title={t('announcement.empty')} colorScheme={colorScheme} />
          }
          renderItem={({ item }) => {
            const badge = badgeLabels?.[item.id]
            const dateText = formatDate ? formatDate(item.publishTime) : item.publishTime
            const Icon = iconOf(item.type)
            const tone = item.type ? (typeTone[item.type as AnnType] ?? null) : null
            const dateLabel = formatDate
              ? dateText
              : `${t('announcement.publishTime')}: ${dateText}`
            return (
              <PressableCard
                style={styles.card}
                onPress={() => onPressItem(item)}
                colorScheme={colorScheme}
              >
                <View style={showIcon ? styles.cardRow : null}>
                  {showIcon ? (
                    <View style={styles.iconBox}>
                      <Icon size={ICON_SIZES.md} color={tone?.color ?? tk.brand.DEFAULT} />
                    </View>
                  ) : null}
                  <View style={showIcon ? styles.cardBody : null}>
                    <View style={styles.titleRow}>
                      {badge ? (
                        <View style={[styles.typeBadge, tone]}>
                          <Text style={[styles.typeBadgeText, tone ? { color: tone.color } : null]}>
                            {badge}
                          </Text>
                        </View>
                      ) : null}
                      {item.pinned ? (
                        <View style={styles.pinnedBadge}>
                          <Text style={styles.pinnedText}>{t('announcement.pinned')}</Text>
                        </View>
                      ) : null}
                      {publishTimeInline ? (
                        <Text style={styles.inlineDate} numberOfLines={1}>
                          {dateLabel}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.cardContent} numberOfLines={3}>
                      {item.content}
                    </Text>
                    {publishTimeInline ? null : <Text style={styles.publishTime}>{dateLabel}</Text>}
                  </View>
                </View>
              </PressableCard>
            )
          }}
        />
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    }, // §4 禁分割线:列表用间距 + 卡面底色对比分隔
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.md },
    cardBody: { flex: 1, minWidth: 0 },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: rnRadiusFor.card,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    typeBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    typeBadgeText: {
      ...badgeTextStyle,
      color: tk.text.secondary,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    pinnedBadge: {
      ...badgeBox,
      backgroundColor: tk.warning.amberLight,
    },
    pinnedText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.warning.amberText,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardContent: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    publishTime: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    inlineDate: {
      marginLeft: 'auto',
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
