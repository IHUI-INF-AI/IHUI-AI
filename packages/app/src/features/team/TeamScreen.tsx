// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { TEAM_TABS } from '@ihui/types'
import { useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { ErrorToast } from '../../components/ErrorToast'
import type {
  TeamMemberStatus,
  TeamTab,
  TeamStats,
  TeamMember,
  TeamTreeNode,
  TeamScreenProps,
  TFunction,
} from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnCssLight,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { SearchInput } from '../../components/SearchInput'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'
import {
  Avatar,
  badgeBox,
  cardSurface,
  Loading,
  Button,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { MoneyNumberText } from '../../components/MoneyNumberText'
import { moneyNumberFormatMoney, moneyNumberFormatMoneyCount } from '@ihui/shared/ui'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

export type { TeamStats, TeamMember }

/** 成员佣金展示:保留原「+¥」正向标记,数值与格式仍走共享金额规范。 */
const formatSignedMoney = (value: number | undefined) => `+${moneyNumberFormatMoney(value)}`
const formatSignedMoneyCount = (value: number) => `+${moneyNumberFormatMoneyCount(value)}`

const TAB_KEYS: TeamTab[] = [...TEAM_TABS]

const TAB_LABELS: Record<TeamTab, string> = {
  all: 'team.tab_all',
  direct: 'team.tab_direct',
  indirect: 'team.tab_indirect',
}

const STATUS_LABELS: Record<TeamMemberStatus, string> = {
  active: 'team.status_active',
  inactive: 'team.status_inactive',
}

/**
 * 团队共享屏 — props 注入式跨端组件
 *
 * 平台无关:渲染 header + 统计卡片 + tabs + 成员 FlatList(下拉刷新)。
 * 平台特定(导航 / API 调用 / 日期格式化)由 wrapper 通过 props 注入。
 */
export function TeamScreen({
  t,
  stats,
  summaryLabel,
  summaryValue,
  members,
  activeTab,
  loading,
  refreshing,
  error,
  onSelectTab,
  onRefresh,
  onBack,
  onPressMember,
  keyword,
  onKeywordChange,
  tree,
  treeLoading,
  treeFailed,
  treeTotalLevels,
  onRetryTree,
  onPressTreeMember,
  onRetry,
  colorScheme = 'light',
  statsLayout = 'full',
  compactStatsLabels,
  showHeader = true,
  showTabs = true,
  listTitle,
  onEndReached,
  loadingMore,
  hasMore,
  footerLoadingText,
  footerNoMoreText,
  emptyText,
  sortBar,
  dateOptions,
  onSelectDate,
  memberMetrics,
  showRankBadge = false,
}: TeamScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const tabItems = useMemo(() => TAB_KEYS.map((k) => ({ id: k, label: t(TAB_LABELS[k]) })), [t])
  /** 排序/日期筛选是单轴互斥:选中订单数或某个邀请日期,统一收进页头 CategoryMenu */
  const sortItems = useMemo(() => {
    if (!sortBar) return []
    const dates = dateOptions ?? []
    const selectedDate = sortBar.active === 'date' ? (sortBar.dateValue ?? '') : ''
    const allDates =
      selectedDate && !dates.includes(selectedDate) ? [...dates, selectedDate] : dates
    return [
      { id: 'orderNum', label: sortBar.orderLabel },
      ...allDates.map((date) => ({ id: `date:${date}`, label: date })),
    ]
  }, [sortBar, dateOptions])
  const selectedSortId = sortBar
    ? sortBar.active === 'date' && sortBar.dateValue
      ? `date:${sortBar.dateValue}`
      : 'orderNum'
    : null
  // 树区块仅在 wrapper 提供数据源/加载/失败信号时出现;未登录时 wrapper 全部不传 ⇒ 不渲染
  const showTree = tree !== undefined || treeLoading === true || treeFailed === true

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error && !stats) {
    return (
      <View style={styles.container}>
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('team.retry')}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  // 搜索过滤(对齐 Uniapp InputArea「搜索我的团友」handleSearch:昵称关键字过滤)
  const kw = keyword?.trim().toLowerCase() ?? ''
  const filtered = (
    activeTab === 'all' ? members : members.filter((m) => m.relation === activeTab)
  ).filter((m) => !kw || m.nickname.toLowerCase().includes(kw))

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('distribution.teamTitle')}
      subtitle={t('team.subtitle')}
      actions={
        sortBar ? (
          <CategoryMenu
            testID="team-sort-filter"
            items={sortItems}
            selectedId={selectedSortId}
            onSelect={(id) => {
              if (id === 'orderNum') {
                sortBar.onSelectOrder()
              } else if (id.startsWith('date:')) {
                onSelectDate?.(id.slice('date:'.length))
              }
            }}
            colorScheme={colorScheme}
          />
        ) : null
      }
      colorScheme={colorScheme}
      hideHeader={!showHeader}
    >
      {summaryLabel && summaryValue !== undefined ? (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{summaryLabel}</Text>
          <Text style={styles.summaryValue}>{summaryValue}</Text>
        </View>
      ) : null}

      {stats ? (
        <View style={styles.statsCard}>
          {statsLayout === 'compact' ? (
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.totalMembers}</Text>
                <Text style={styles.statLabel}>
                  {compactStatsLabels?.totalMembers ?? t('team.totalMembers')}
                </Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.monthNew ?? 0}</Text>
                <Text style={styles.statLabel}>{compactStatsLabels?.monthNew ?? ''}</Text>
              </View>
              <View style={styles.statItem}>
                <MoneyNumberText
                  value={stats.totalContribution}
                  format={moneyNumberFormatMoney}
                  formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                  textStyle={styles.statValue}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.success.deepText}
                  tone="money"
                />
                <Text style={styles.statLabel}>
                  {compactStatsLabels?.totalContribution ?? t('team.totalContribution')}
                </Text>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{stats.totalMembers}</Text>
                  <Text style={styles.statLabel}>{t('team.totalMembers')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{stats.activeMembers ?? 0}</Text>
                  <Text style={styles.statLabel}>{t('team.activeMembers')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{stats.directCount ?? 0}</Text>
                  <Text style={styles.statLabel}>{t('team.directCount')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{stats.indirectCount ?? 0}</Text>
                  <Text style={styles.statLabel}>{t('team.indirectCount')}</Text>
                </View>
              </View>
              <View style={styles.contributionBox}>
                <Text style={styles.contributionLabel}>{t('team.totalContribution')}</Text>
                <View style={styles.contributionValueWrap}>
                  <MoneyNumberText
                    value={stats.totalContribution}
                    format={moneyNumberFormatMoney}
                    formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                    textStyle={[styles.contributionValue, { marginTop: 0 }]}
                    lineHeight={rnType.heading.lineHeight}
                    baseColor={tk.success.deepText}
                    tone="money"
                  />
                </View>
              </View>
            </>
          )}
        </View>
      ) : null}

      {showTabs ? (
        /* 全员/直推/间推 = 同一页里的互斥视图切换 ⇒ 分段页签;
           这里此前误用 CategoryMenu(收起触发器+浮层),把「切视图」当成了「筛分类」 */
        <SegmentedTabs
          testID="team-tab-switch"
          items={tabItems}
          value={activeTab}
          onChange={(id) => onSelectTab(id as TeamTab)}
          colorScheme={colorScheme}
          style={styles.tabSwitch}
        />
      ) : null}

      {listTitle ? (
        <View style={styles.listTitleRow}>
          <Text style={styles.listTitleText}>{listTitle}</Text>
        </View>
      ) : null}

      {/* 搜索框(对齐 Uniapp distribution_personnel_list InputArea「搜索我的团友」;未注入回调则不渲染) */}
      {onKeywordChange ? (
        <View style={styles.searchRow}>
          <SearchInput
            colorScheme={colorScheme}
            value={keyword ?? ''}
            onChangeText={onKeywordChange}
            placeholder={t('team.searchPlaceholder')}
          />
        </View>
      ) : null}

      <ErrorToast message={error} />

      <FlatList<TeamMember>
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          showTree ? (
            <TeamTreeSection
              t={t}
              styles={styles}
              iconColor={tk.text.secondary}
              colorScheme={colorScheme}
              tree={tree}
              treeLoading={treeLoading}
              treeFailed={treeFailed}
              treeTotalLevels={treeTotalLevels}
              onRetryTree={onRetryTree}
              onPressTreeMember={onPressTreeMember}
            />
          ) : null
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          <EmptyState title={emptyText ?? t('team.empty')} colorScheme={colorScheme} />
        }
        ListFooterComponent={
          loadingMore && footerLoadingText ? (
            <Text style={styles.footerText}>{footerLoadingText}</Text>
          ) : hasMore === false && footerNoMoreText ? (
            <Text style={styles.footerText}>{footerNoMoreText}</Text>
          ) : null
        }
        renderItem={({ item, index }) => {
          const rank = index + 1
          const rankBadgeBg =
            rank === 1
              ? rnCssLight.rankGold
              : rank === 2
                ? rnCssLight.rankSilver
                : rank === 3
                  ? rnCssLight.rankBronze
                  : tk.surface.muted
          const rankBadgeText =
            rank <= 3 ? (rank === 3 ? tk.surface.light : tk.text.primary) : tk.text.secondary
          const commissionValue = item.commission ?? item.contribution
          return (
            <PressableCard
              style={styles.card}
              onPress={() => onPressMember?.(item.id)}
              colorScheme={colorScheme}
            >
              <View style={styles.avatarBox}>
                {showRankBadge ? (
                  <View style={[styles.rankBadge, { backgroundColor: rankBadgeBg }]}>
                    <Text style={[styles.rankBadgeText, { color: rankBadgeText }]}>
                      {rank <= 3 ? `No.${rank}` : `${rank}`}
                    </Text>
                  </View>
                ) : null}
                <Avatar
                  size={'md'}
                  name={item.nickname}
                  source={item.avatar ? { uri: item.avatar } : undefined}
                />
              </View>
              <View style={styles.memberInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.memberName} numberOfLines={1}>
                    {item.nickname}
                  </Text>
                  {item.relation ? (
                    <View
                      style={[
                        styles.relationBadge,
                        item.relation === 'direct' && styles.relationDirect,
                      ]}
                    >
                      <Text style={styles.relationText}>{t(TAB_LABELS[item.relation])}</Text>
                    </View>
                  ) : null}
                </View>
                {memberMetrics ? (
                  <>
                    <View style={styles.metricRow}>
                      <View style={styles.metricPair}>
                        <Text style={styles.metricLabel}>{memberMetrics.transactionVolume}</Text>
                        <MoneyNumberText
                          value={item.transactionVolume ?? 0}
                          format={moneyNumberFormatMoney}
                          formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                          textStyle={styles.metricValue}
                          lineHeight={rnType.body.lineHeight}
                          baseColor={tk.text.primary}
                          tone="money"
                        />
                      </View>
                      <View style={styles.metricPair}>
                        <Text style={styles.metricLabel}>{memberMetrics.commission}</Text>
                        <MoneyNumberText
                          value={commissionValue}
                          format={moneyNumberFormatMoney}
                          formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                          textStyle={styles.metricValue}
                          lineHeight={rnType.body.lineHeight}
                          baseColor={tk.text.primary}
                          tone="money"
                        />
                      </View>
                    </View>
                    <View style={styles.metricRow}>
                      <Text style={styles.metricLabel}>{memberMetrics.orderNum}</Text>
                      <Text style={styles.metricValue}>{String(item.orderNum ?? 0)}</Text>
                    </View>
                    <View style={styles.metricFooterRow}>
                      <Text style={styles.metricJoinText} numberOfLines={1}>
                        {memberMetrics.joinTime}: {item.createdAtLabel ?? ''}
                      </Text>
                      <Button
                        variant="default"
                        size="xs"
                        onPress={() => onPressMember?.(item.id)}
                        style={styles.viewSubordinatesBtn}
                      >
                        <Text style={styles.viewSubordinatesText}>
                          {memberMetrics.viewSubordinates}
                        </Text>
                      </Button>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.memberMeta}>
                      {t('distribution.colJoinedAt')}: {item.joinDate}
                    </Text>
                    <Text style={styles.memberMeta}>
                      {t('distribution.colLevel')}: L{item.level}
                    </Text>
                  </>
                )}
              </View>
              <View style={styles.memberRight}>
                <MoneyNumberText
                  value={commissionValue}
                  format={formatSignedMoney}
                  formatCount={formatSignedMoneyCount}
                  textStyle={styles.contributionText}
                  lineHeight={rnType.body.lineHeight}
                  baseColor={tk.success.deepText}
                  tone="money"
                />
                {item.status ? (
                  <View
                    style={[
                      styles.statusBadge,
                      item.status === 'active' ? styles.statusActive : styles.statusInactive,
                    ]}
                  >
                    <Text style={styles.statusText}>{t(STATUS_LABELS[item.status])}</Text>
                  </View>
                ) : null}
              </View>
            </PressableCard>
          )
        }}
      />
    </PageShell>
  )
}

/** 分销层级树最多渲染 3 层(与后端 /distribution/tree 递归深度一致) */
const MAX_TREE_LEVELS = 3

type TeamScreenStyles = ReturnType<typeof createStyles>

interface TeamTreeSectionProps {
  t: TFunction
  styles: TeamScreenStyles
  /** 展开箭头图标颜色(取主题 token,禁止用 ▾/▸ 字符图标) */
  iconColor: string
  colorScheme: 'light' | 'dark'
  tree?: TeamTreeNode[]
  treeLoading?: boolean
  treeFailed?: boolean
  treeTotalLevels?: number
  onRetryTree?: () => void
  onPressTreeMember?: (memberId: string) => void
}

/** 层级树区块:标题 + 加载/失败/空态 + 递归节点(失败态独立,不影响统计区与成员列表) */
function TeamTreeSection({
  t,
  styles,
  iconColor,
  colorScheme,
  tree,
  treeLoading,
  treeFailed,
  treeTotalLevels,
  onRetryTree,
  onPressTreeMember,
}: TeamTreeSectionProps) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set())
  const nodes = tree ?? []
  const toggle = (id: string) =>
    setCollapsedIds((prev) => {
      return toggleSetValue(prev, id)
    })

  return (
    <View style={styles.treeSection}>
      <View style={styles.treeHeader}>
        <Text style={styles.treeTitle}>{t('distribution.treeTitle')}</Text>
        {treeTotalLevels && treeTotalLevels > 0 ? (
          <Text style={styles.treeMeta}>
            {t('distribution.treeLevelLabel', { level: treeTotalLevels })}
          </Text>
        ) : null}
      </View>

      {treeLoading ? (
        <Loading size={ICON_SIZES.xl} color={styles.treeMeta.color} />
      ) : treeFailed ? (
        <ErrorState
          message={t('distribution.treeLoadFailed')}
          onRetry={onRetryTree}
          retryLabel={t('distribution.treeRetry')}
          colorScheme={colorScheme}
          dense
        />
      ) : nodes.length === 0 ? (
        <Text style={styles.treeEmpty}>{t('distributionTeamDetailPage.noSubordinates')}</Text>
      ) : (
        nodes.map((node) => (
          <TreeNodeRow
            key={node.id}
            node={node}
            depth={0}
            t={t}
            styles={styles}
            iconColor={iconColor}
            collapsedIds={collapsedIds}
            onToggle={toggle}
            onPressNode={onPressTreeMember}
          />
        ))
      )}
    </View>
  )
}

interface TreeNodeRowProps {
  node: TeamTreeNode
  depth: number
  t: TFunction
  styles: TeamScreenStyles
  iconColor: string
  collapsedIds: Set<string>
  onToggle: (id: string) => void
  onPressNode?: (memberId: string) => void
}

/** 单行树节点:按 level 缩进;无 children 或已达 3 层不显示展开箭头;未注入点击回调则不可点击 */
function TreeNodeRow({
  node,
  depth,
  t,
  styles,
  iconColor,
  collapsedIds,
  onToggle,
  onPressNode,
}: TreeNodeRowProps) {
  const children = node.children ?? []
  const canExpand = children.length > 0 && depth + 1 < MAX_TREE_LEVELS
  const expanded = canExpand && !collapsedIds.has(node.id)
  const level = node.level > 0 ? node.level : depth + 1
  const displayName = node.nickname || node.username || '?'
  const indent = (Math.min(level, MAX_TREE_LEVELS) - 1) * rnSpacing.md

  return (
    <View>
      <View style={[styles.treeRow, { marginLeft: indent }]}>
        {canExpand ? (
          <Button
            variant="icon-muted"
            size="icon-xs"
            onPress={() => onToggle(node.id)}
            hitSlop={8}
            accessibilityLabel={expanded ? t('learnMap.collapse') : t('learnMap.expand')}
            accessibilityHint={t('distribution.treeCollapseHint')}
            style={styles.treeArrow}
          >
            {expanded ? (
              <ChevronDown size={ICON_SIZES.md} color={iconColor} />
            ) : (
              <ChevronRight size={ICON_SIZES.md} color={iconColor} />
            )}
          </Button>
        ) : (
          <View style={styles.treeArrowSpacer} />
        )}
        <Tappable
          style={styles.treeNodeBody}
          onPress={onPressNode ? () => onPressNode(node.id) : undefined}
          disabled={!onPressNode}
          accessibilityRole={onPressNode ? 'button' : undefined}
        >
          <Avatar
            size={'xs'}
            name={displayName}
            source={node.avatar ? { uri: node.avatar } : undefined}
          />
          <View style={styles.treeNameBox}>
            <Text style={styles.treeName} numberOfLines={1}>
              {displayName}
            </Text>
            {node.username && node.username !== displayName ? (
              <Text style={styles.treeUsername} numberOfLines={1}>
                @{node.username}
              </Text>
            ) : null}
          </View>
          <View style={styles.treeLevelBadge}>
            <Text style={styles.treeLevelText}>{t('distribution.treeLevelLabel', { level })}</Text>
          </View>
        </Tappable>
      </View>
      {expanded
        ? children.map((child) => (
            <TreeNodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              t={t}
              styles={styles}
              iconColor={iconColor}
              collapsedIds={collapsedIds}
              onToggle={onToggle}
              onPressNode={onPressNode}
            />
          ))
        : null}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    summaryRow: { flexDirection: 'row', alignItems: 'baseline', paddingBottom: rnSpacing.sm },
    summaryLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    summaryValue: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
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
    statsCard: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.success.light,
    },
    statsRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
    statItem: { alignItems: 'center', flex: 1, minWidth: rnSpacing['6xl']},
    statValue: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    statLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.success.deepText,
      textAlign: 'center',
    },
    contributionBox: {
      marginTop: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.card,
      alignItems: 'center',
    },
    contributionLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    contributionValueWrap: {
      marginTop: rnSpacing.sm,
    },
    contributionValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    tabSwitch: { marginBottom: rnSpacing['sm-loose'] },
    searchRow: { paddingBottom: rnSpacing.sm },
    listTitleRow: { paddingBottom: rnSpacing.sm },
    listTitleText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    footerText: {
      paddingVertical: rnSpacing.lg,
      textAlign: 'center',
      fontSize: rnType.body.size,
      color: tk.text.medium,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
    },
    avatarBox: {
      position: 'relative',
      width: rnSpacing['2xs'] * 22,
      height: rnSpacing['2xs'] * 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rankBadge: {
      position: 'absolute',
      left: rnSpacing.none,
      top: -rnSpacing.xs,
      minWidth: rnSpacing['2xs'] * 14,
      height: rnSpacing['2xs'] * 11,
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10,
    },
    // badge-exempt: 排名角标数字，走方形角标几何
    rankBadgeText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    metricRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    metricPair: { flexDirection: 'row', alignItems: 'baseline', gap: rnSpacing.xs },
    metricLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    metricValue: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metricFooterRow: { flexDirection: 'row', alignItems: 'center', marginTop: rnSpacing.xs },
    metricJoinText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    viewSubordinatesBtn: {
      marginLeft: rnSpacing.sm,
    },
    viewSubordinatesText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      // Button 默认档(bg-cta)上的文字 → 与 CTA 同档取 ctaForeground(皮肤下 brand.foreground 会翻白)
      color: tk.brand.ctaForeground,
    },
    memberInfo: { flex: 1, marginLeft: rnSpacing['sm-loose'], marginRight: rnSpacing.sm },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    memberName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      flex: 1,
    },
    relationBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.card,
    },
    relationDirect: { backgroundColor: tk.success.light },
    relationText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    memberMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    memberRight: { alignItems: 'flex-end' },
    contributionText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    statusBadge: {
      ...badgeBox,
      marginTop: rnSpacing.sm,
    },
    statusActive: { backgroundColor: tk.success.light },
    statusInactive: { backgroundColor: tk.surface.card },
    statusText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    treeSection: {
      ...cardSurface(tk),
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing['md-loose'],
    },
    treeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: rnSpacing.sm,
    },
    treeTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    treeMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    treeEmpty: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    treeRow: { flexDirection: 'row', alignItems: 'center', marginTop: rnSpacing.xs },
    treeArrow: { width: rnSpacing.xl, alignItems: 'center' },
    treeArrowSpacer: { width: rnSpacing.xl},
    treeNodeBody: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    treeNameBox: { flex: 1, marginLeft: rnSpacing.sm, marginRight: rnSpacing.sm },
    treeName: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    treeUsername: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    treeLevelBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    treeLevelText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠