// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { buttonAppearance } from '@ihui/ui-native'
import { useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import type {
  TeamMemberStatus,
  TeamRelation,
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
import { BackChevron } from '../../components/BackChevron'
import { SearchInput } from '../../components/SearchInput'
import { avatarInitial } from '@ihui/shared'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'
import {
  badgeBox,
  cardSurface,
  AppImage,
  Loading,
  DIALOG_HEIGHT_RATIOS,
  Sheet,
  Button,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'

export type {
  TeamMemberStatus,
  TeamRelation,
  TeamTab,
  TeamStats,
  TeamMember,
  TeamTreeNode,
  TeamScreenProps,
}

const TAB_KEYS: TeamTab[] = ['all', 'direct', 'indirect']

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
  dateSheetTitle,
  clearDateLabel,
  memberMetrics,
  showRankBadge = false,
}: TeamScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  /** 日期弹层(内置列表,不依赖平台 Picker;仅小程序变体经 sortBar 打开) */
  const [dateSheetOpen, setDateSheetOpen] = useState(false)
  const tabItems = useMemo(() => TAB_KEYS.map((k) => ({ id: k, label: t(TAB_LABELS[k]) })), [t])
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
      header={
        showHeader ? (
          <PageShell.Header>
            <BackChevron
              onPress={onBack}
              label={t('common.back')}
              colorScheme={colorScheme}
              style={styles.backBtn}
            />
            <Text style={styles.title}>{t('distribution.teamTitle')}</Text>
            <Text style={styles.subtitle}>{t('team.subtitle')}</Text>
          </PageShell.Header>
        ) : null
      }
    >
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
                <Text style={styles.statValue}>¥{stats.totalContribution}</Text>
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
                <Text style={styles.contributionValue}>¥{stats.totalContribution}</Text>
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

      {sortBar ? (
        <View style={styles.sortRow}>
          <Tappable
            onPress={sortBar.onSelectOrder}
            accessibilityRole="button"
            style={[styles.sortPill, sortBar.active === 'orderNum' ? styles.sortPillActive : null]}
          >
            <Text
              style={[
                styles.sortPillText,
                sortBar.active === 'orderNum' ? styles.sortPillTextActive : null,
              ]}
            >
              {sortBar.orderLabel}
            </Text>
          </Tappable>
          <Tappable
            onPress={() => setDateSheetOpen(true)}
            accessibilityRole="button"
            style={[styles.sortPill, sortBar.active === 'date' ? styles.sortPillActive : null]}
          >
            <Text
              style={[
                styles.sortPillText,
                sortBar.active === 'date' ? styles.sortPillTextActive : null,
              ]}
            >
              {sortBar.dateValue || sortBar.dateLabel}
            </Text>
            <ChevronDown
              size={ICON_SIZES.sm}
              color={sortBar.active === 'date' ? tk.brand.foreground : tk.text.secondary}
            />
          </Tappable>
        </View>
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

      {/* 日期弹层(RN 风格底部面板;选项由宿主注入,不 import 平台 Picker) */}
      {sortBar && dateSheetOpen ? (
        <Sheet
          open
          onOpenChange={(next) => {
            if (!next) setDateSheetOpen(false)
          }}
          title={dateSheetTitle ?? sortBar.dateLabel}
          heightRatio={DIALOG_HEIGHT_RATIOS.standard}
          // 日期列表每行自带内边距,不加统一间距,否则行距翻倍
          contentGap={false}
        >
          {(dateOptions ?? []).map((date) => (
            <Tappable
              key={date}
              onPress={() => {
                setDateSheetOpen(false)
                onSelectDate?.(date)
              }}
              accessibilityRole="button"
              style={[styles.modalItem, sortBar.dateValue === date ? styles.modalItemActive : null]}
            >
              <Text
                style={[
                  styles.modalItemText,
                  sortBar.dateValue === date ? styles.modalItemTextActive : null,
                ]}
              >
                {date}
              </Text>
            </Tappable>
          ))}
          {clearDateLabel ? (
            <Tappable
              style={styles.modalCancel}
              onPress={() => {
                setDateSheetOpen(false)
                onSelectDate?.('')
              }}
              accessibilityRole="button"
            >
              <Text style={styles.modalClearText}>{clearDateLabel}</Text>
            </Tappable>
          ) : null}
        </Sheet>
      ) : null}

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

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
                {item.avatar ? (
                  <AppImage source={{ uri: item.avatar }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitial}>{avatarInitial(item.nickname)}</Text>
                )}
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
                        <Text style={styles.metricValue}>
                          ¥{String(item.transactionVolume ?? 0)}
                        </Text>
                      </View>
                      <View style={styles.metricPair}>
                        <Text style={styles.metricLabel}>{memberMetrics.commission}</Text>
                        <Text style={styles.metricValue}>¥{item.contribution}</Text>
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
                <Text style={styles.contributionText}>+¥{item.contribution}</Text>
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
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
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
        <View style={styles.treeStateRow}>
          <Text style={styles.treeError}>{t('distribution.treeLoadFailed')}</Text>
          {onRetryTree ? (
            <Button variant="ghost" onPress={onRetryTree} style={styles.treeRetryBtn}>
              <Text style={styles.treeRetryText}>{t('distribution.treeRetry')}</Text>
            </Button>
          ) : null}
        </View>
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
          <Tappable
            onPress={() => onToggle(node.id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityHint={t('distribution.treeCollapseHint')}
            style={styles.treeArrow}
          >
            {expanded ? (
              <ChevronDown size={ICON_SIZES.sm} color={iconColor} />
            ) : (
              <ChevronRight size={ICON_SIZES.sm} color={iconColor} />
            )}
          </Tappable>
        ) : (
          <View style={styles.treeArrowSpacer} />
        )}
        <Tappable
          style={styles.treeNodeBody}
          onPress={onPressNode ? () => onPressNode(node.id) : undefined}
          disabled={!onPressNode}
          accessibilityRole={onPressNode ? 'button' : undefined}
        >
          <View style={styles.treeAvatar}>
            {node.avatar ? (
              <AppImage source={{ uri: node.avatar }} style={styles.treeAvatarImg} />
            ) : (
              <Text style={styles.treeAvatarInitial}>{avatarInitial(displayName)}</Text>
            )}
          </View>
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
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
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
    statItem: { alignItems: 'center', flex: 1, minWidth: 64 },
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
    contributionValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    tabSwitch: { marginBottom: rnSpacing['sm-loose'] },
    sortRow: {
      flexDirection: 'row',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
    },
    sortPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    sortPillActive: { backgroundColor: tk.brand.DEFAULT },
    sortPillText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    sortPillTextActive: { color: tk.brand.foreground, fontWeight: FONT_WEIGHTS.semibold },
    searchRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    errorBar: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    listTitleRow: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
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
    separator: { height: 8 },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
    },
    avatarBox: {
      position: 'relative',
      width: 44,
      height: 44,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarImg: { width: '100%', height: '100%', borderRadius: rnRadius['2xl'] }, // 跟随见方父容器:相对式即几何真圆(不需要标记)
    avatarInitial: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    rankBadge: {
      position: 'absolute',
      left: 0,
      top: -4,
      minWidth: 28,
      height: 22,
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
      ...buttonAppearance(tk, 'primary', 'mini'),
      marginLeft: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
    },
    viewSubordinatesText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.brand.foreground,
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
      marginBottom: rnSpacing.lg,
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
    treeStateRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    treeEmpty: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    treeError: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    // button-exempt: 重试入口用成功态浅绿底(tk.success.light),属状态色操作钮
    treeRetryBtn: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: tk.success.light,
    },
    treeRetryBtnPressed: { opacity: 0.6 },
    treeRetryText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    treeRow: { flexDirection: 'row', alignItems: 'center', marginTop: rnSpacing.xs },
    treeArrow: { width: 20, alignItems: 'center' },
    treeArrowSpacer: { width: 20 },
    treeNodeBody: { flex: 1, flexDirection: 'row', alignItems: 'center' },
    treeAvatar: {
      width: 28,
      height: 28,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    treeAvatarImg: { width: '100%', height: '100%', borderRadius: rnRadius.md },
    treeAvatarInitial: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    treeNameBox: { flex: 1, marginLeft: rnSpacing.sm, marginRight: rnSpacing.sm },
    treeName: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    treeUsername: {
      marginTop: 1,
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    treeLevelBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.bg,
    },
    treeLevelText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    modalItem: {
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
    },
    modalItemActive: { backgroundColor: tk.surface.muted },
    modalItemText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    modalItemTextActive: { fontWeight: FONT_WEIGHTS.semibold, color: tk.text.primary },
    modalCancel: { marginTop: rnSpacing.md, paddingVertical: rnSpacing.md, alignItems: 'center' },
    modalClearText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
