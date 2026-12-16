// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { Trophy } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import type { RankingItem, RankingRange, RankingScreenProps } from '../../types'

import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnCssDark,
  rnCssLight,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import {
  badgeBox,
  cardSurface,
  AppImage,
  Refreshable,
  Tappable,
  badgeTextStyle,
} from '@ihui/ui-native'
import { avatarInitial, rankBadgeText } from '@ihui/shared'
/** 排行榜/Props 类型 re-export(单一来源 @ihui/types) */
export type { RankingItem, RankingRange, RankingScreenProps }

const RANGES: RankingRange[] = ['weekly', 'monthly', 'allTime']

const RANGE_KEYS: Record<RankingRange, string> = {
  weekly: 'ranking.weekly',
  monthly: 'ranking.monthly',
  allTime: 'ranking.total',
}

/**
 * 排行榜共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + range 切换 + top3 颁奖台 + 剩余列表 + 下拉刷新。
 * 平台特定(导航 / API 调用 / 当前用户匹配 isMe)由 wrapper 通过 props 注入。
 */
export function RankingScreen({
  t,
  top3,
  rest,
  range,
  onSelectRange,
  loading,
  refreshing,
  error,
  onRefresh,
  onBack,
  onRetry,
  colorScheme = 'light',
  title,
  subtitle,
  emptyText,
  showRanges = true,
  showStudyHours = true,
  amountFormatter,
  onItemPress,
}: RankingScreenProps & { onRetry?: () => void; onItemPress?: (item: RankingItem) => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const rangeItems = useMemo(() => RANGES.map((r) => ({ id: r, label: t(RANGE_KEYS[r]!) })), [t])
  const formatAmount = amountFormatter ?? ((value: number) => String(value))
  const me = top3.find((item) => item.isMe) ?? rest.find((item) => item.isMe)
  const masterGold = colorScheme === 'dark' ? rnCssDark.masterGold : rnCssLight.masterGold

  const rankColor = (rank: number) => {
    if (rank === 1) return tk.warning.amberText
    if (rank === 2) return tk.text.secondary
    if (rank === 3) return tk.warning.amberText
    return tk.text.secondary
  }

  if (loading) {
    return <ScreenSkeleton variant="list" count={5} colorScheme={colorScheme} />
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron
            onPress={onBack}
            label={t('common.back')}
            colorScheme={colorScheme}
            style={styles.backBtn}
          />
          <Text style={styles.title}>{title ?? t('ranking.title')}</Text>
          <Text style={styles.subtitle}>{subtitle ?? t('ranking.subtitle')}</Text>
          {/* 周/月/总榜是页面级分类筛选，按分类组件统一约定放页头右侧动作槽，不再单占一行。 */}
          {showRanges ? (
            <CategoryMenu
              items={rangeItems}
              selectedId={range}
              onSelect={onSelectRange}
              colorScheme={colorScheme}
              testID="ranking-range-menu"
            />
          ) : null}
        </PageShell.Header>
      }
    >
      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('ranking.retry')}
          colorScheme={colorScheme}
        />
      ) : null}

      {/* 2026-12-17 品牌化:当前用户存在于榜单时,在页头下方先给一张 BrandHero「我的排名」主卡,
          名次与积分一眼可见;未上榜或未登录时不占位。 */}
      {me ? (
        <BrandHero
          eyebrow="IHUI RANKING"
          title={t('ranking.myRank')}
          subtitle={me.nickname || t('ranking.anonymous')}
          metric={{
            value: String(me.rank),
            label: `${formatAmount(me.points)} ${t('ranking.pointsUnit')}`,
          }}
          icon={<Trophy size={ICON_SIZES['2xl']} color={masterGold} />}
          colorScheme={colorScheme}
          testID="ranking-my-rank"
        />
      ) : null}

      {top3.length > 0 ? (
        <View style={styles.podiumRow}>
          {top3.map((item) => (
            <Tappable
              key={item.id}
              style={[styles.podiumItem, item.rank === 1 && styles.podiumFirst]}
              disabled={!onItemPress}
              onPress={() => onItemPress?.(item)}
              testID={`ranking-podium-${item.rank}`}
            >
              <View style={[styles.podiumAvatar, { borderColor: rankColor(item.rank) }]}>
                {item.avatar ? (
                  <AppImage source={{ uri: item.avatar }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitial}>{avatarInitial(item.nickname)}</Text>
                )}
              </View>
              <Text style={styles.podiumName} numberOfLines={1}>
                {item.nickname || t('ranking.anonymous')}
              </Text>
              <Text style={styles.podiumPoints}>{formatAmount(item.points)}</Text>
              <View style={[styles.rankBadge, { backgroundColor: rankColor(item.rank) }]}>
                <Text style={styles.rankBadgeText}>{rankBadgeText(item.rank)}</Text>
              </View>
            </Tappable>
          ))}
        </View>
      ) : null}

      <FlatList<RankingItem>
        data={rest}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          // 错误态与空态互斥:接口失败时只显示「加载失败 + 重试」,不再同时甩一个「暂无排行」
          error ? null : (
            <EmptyState title={emptyText ?? t('ranking.empty')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => (
          <Tappable
            style={[styles.card, item.isMe && styles.cardMe]}
            disabled={!onItemPress}
            onPress={() => onItemPress?.(item)}
            testID={`ranking-row-${item.rank}`}
          >
            <Text style={[styles.rankText, { color: rankColor(item.rank) }]}>
              {rankBadgeText(item.rank)}
            </Text>
            <View style={[styles.listAvatar, { borderColor: rankColor(item.rank) }]}>
              {item.avatar ? (
                <AppImage source={{ uri: item.avatar }} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarInitial}>{avatarInitial(item.nickname)}</Text>
              )}
            </View>
            <View style={styles.listInfo}>
              <Text style={styles.listName} numberOfLines={1}>
                {item.nickname || t('ranking.anonymous')}
                {item.isMe ? ` (${t('ranking.me')})` : ''}
              </Text>
              {showStudyHours ? (
                <Text style={styles.listMeta}>
                  {t('ranking.studyHours', { count: item.studyHours ?? 0 })}
                </Text>
              ) : null}
            </View>
            <Text style={styles.listPoints}>{formatAmount(item.points)}</Text>
          </Tappable>
        )}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    backBtn: { marginBottom: rnSpacing.sm },
    title: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    podiumRow: {
      flexDirection: 'row',
      // 水平留白由 PageFrame 的 pagePadX 单源给(固定顶部区每个子节点各包一层 gut);
      // 此处再写一份会叠成 26dp,前三甲卡片左右比下面的列表窄一档(2026-12-16 李总真机指出)。
      // 纵向:三甲与下方第 4 名的卡片间距,统一和列表卡片之间共用「卡片间距」角色 cardGap;
      // 原先这里写 paddingVertical: rnSpacing.md(12) 再叠 listBody.paddingTop: pagePadTop(20)
      // 得到 32dp,而列表分隔器又写死 8dp —— 三处两个数,2026-12-16 李总真机指出后彻底收口。
      marginTop: rnSpacingFor.cardGap,
      gap: rnSpacing.sm,
    },
    podiumItem: {
      flex: 1,
      alignItems: 'center',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.panel,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.card,
    },
    podiumFirst: {
      backgroundColor: tk.warning.amberLight,
      borderColor: tk.warning.amberText,
    },
    podiumAvatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadius['2xl'],
      borderWidth: 2,
      borderColor: tk.stroke.default,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    avatarImg: { width: '100%', height: '100%', borderRadius: rnRadiusFor.card },
    avatarInitial: {
      fontSize: rnType.headline.size,
      lineHeight: rnType.headline.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    podiumName: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    podiumPoints: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
    rankBadge: {
      ...badgeBox,
      marginTop: rnSpacing.sm,
    },
    rankBadgeText: {
      ...badgeTextStyle,
      color: tk.surface.light,
    },
    listBody: {
      // 三甲(固定顶部区)到第 4 名首卡的间距只由这一份卡片间距角色给;
      // 不再叠 pagePadTop(页面顶部呼吸已由 PageFrame 给在固定顶部区上方)。
      paddingTop: rnSpacingFor.cardGap,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
    },
    cardMe: { borderColor: tk.brandAccent.deep, backgroundColor: tk.surface.muted },
    rankText: {
      width: 36,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    listAvatar: {
      width: 44,
      height: 44,
      borderRadius: rnRadius['2xl'],
      borderWidth: 1.5,
      borderColor: tk.stroke.default,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    listInfo: { flex: 1, marginLeft: rnSpacing['sm-loose'], marginRight: rnSpacing.sm },
    listName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    listMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    listPoints: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
