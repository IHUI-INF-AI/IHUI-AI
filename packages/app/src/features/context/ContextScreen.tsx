// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { RefreshCw } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { SearchInput } from '../../components/SearchInput'
import type { TFunction } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { badgeTextStyle, badgeBox } from '@ihui/ui-native'
import { Button } from '@ihui/ui-native'
/**
 * 压缩事件(结构对齐 @ihui/api-client ContextCompressionEvent)。
 */
interface ContextCompressionEventData {
  timestamp: number
  conversation_id: string
  tokens_before: number
  tokens_after: number
  compression_ratio: number
  quality_score: number
  removed_count: number
}

/**
 * 压缩统计(结构对齐 @ihui/api-client ContextCompressionStats)。
 */
interface ContextCompressionStatsData {
  totalEvents: number
  avgCompressionRatio: number
  avgQualityScore: number
  recentEvents: ContextCompressionEventData[]
}

/**
 * 提及条目(结构对齐 @ihui/api-client ContextMention)。
 */
interface ContextMentionItem {
  id: string
  type: string
  label: string
  detail?: string
  insertText: string
}

/** 网关上下文拆解（仅当前登录用户自己的最近请求，页面不展示对话原文） */
interface GatewayBreakdownEntryItem {
  id: string
  at: string
  model: string
  agent: string
  endpoint: string
  totalTokens: number
  score: number
  labels: string[]
}

interface GatewayBreakdownAgentItem {
  agent: string
  requests: number
  avgTokens: number
  maxTokens: number
  score: number
  labels: string[]
}

interface GatewayBreakdownItem {
  entries: GatewayBreakdownEntryItem[]
  agents: GatewayBreakdownAgentItem[]
  maxEntries?: number
}

/**
 * ContextScreen 上下文引擎概览(共享层)props 契约。
 * 平台无关:getContextCompressionStats / searchContextMentions 数据流、防抖、Alert、导航由 wrapper 注入。
 */
interface ContextScreenProps {
  t: TFunction
  /** 压缩统计(加载失败为 null,非 loading 时不渲染统计区) */
  stats: ContextCompressionStatsData | null
  /** 统计加载中 */
  loading: boolean
  /** 提及检索中 */
  searching: boolean
  /** 检索关键词(受控值,400ms 防抖由 wrapper 处理) */
  query: string
  /** 关键词变更 */
  onQueryChange: (value: string) => void
  /** 提及检索结果 */
  mentions: ContextMentionItem[]
  /** 统计刷新(顶部重试按钮) */
  onRetry: () => void
  /** 网关上下文拆解数据（用户自助，仅本人最近请求） */
  gatewayBreakdown?: GatewayBreakdownItem | null
  gatewayBreakdownLoading?: boolean
  gatewayBreakdownError?: string | null
  onRefreshGatewayBreakdown?: () => void
  /** 顶部返回 */
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 比例值转百分比整数文案(0.86 → 86%) */
function pct(value: number): string {
  return `${Math.round(value * 100)}%`
}

/**
 * ContextScreen 上下文引擎概览(共享层)
 *
 * 2026-09-15 承接 mobile-rn ContextScreen 1:1 迁移(web /context 只读能力的移动端原生入口):
 * - 结构:顶部导航行(返回/标题/重试)→ 统计三卡(总事件/平均压缩比/平均质量)
 *   → 最近压缩事件列表(会话 id/时间/tokens 区间)→ 提及检索(输入框 + 结果卡)
 * - 平台无关:API、防抖检索、Alert、导航由 wrapper 注入
 * - 样式:getTokens(colorScheme) 语义 token(零 hex),对齐原屏 tailwind 间距(dp)
 * - i18n:沿用 context. 与 common.(mobile-rn i18n 既有 key)
 */
export function ContextScreen({
  t,
  stats,
  loading,
  searching,
  query,
  onQueryChange,
  mentions,
  onRetry,
  gatewayBreakdown,
  gatewayBreakdownLoading = false,
  gatewayBreakdownError,
  onRefreshGatewayBreakdown,
  onBack,
  colorScheme = 'light',
}: ContextScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statCards = stats
    ? [
        { label: t('context.totalEvents'), value: String(stats.totalEvents) },
        { label: t('context.avgRatio'), value: pct(stats.avgCompressionRatio) },
        { label: t('context.avgQuality'), value: pct(stats.avgQualityScore) },
      ]
    : []

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('context.title')}
      actions={
        <HeaderIconButton
          icon={RefreshCw}
          onPress={onRetry}
          accessibilityLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      }
      colorScheme={colorScheme}
    >
      {/* 顶部导航行:返回 / 标题 / 重试(重新拉取统计) */}

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {loading ? (
          <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
        ) : stats ? (
          <>
            {/* 统计卡片 */}
            <View style={styles.statRow}>
              {statCards.map((item) => (
                <View key={item.label} style={styles.statCard}>
                  <Text style={styles.statValue}>{item.value}</Text>
                  <Text style={styles.statLabel}>{item.label}</Text>
                </View>
              ))}
            </View>

            {/* 最近压缩事件 */}
            {stats.recentEvents.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>{t('context.recentEvents')}</Text>
                <View style={styles.eventList}>
                  {stats.recentEvents.slice(0, 10).map((ev, idx) => (
                    <View key={`${ev.conversation_id}-${idx}`} style={styles.eventCard}>
                      <View style={styles.eventHead}>
                        <Text style={styles.eventId} numberOfLines={1}>
                          {ev.conversation_id}
                        </Text>
                        <Text style={styles.eventTime}>
                          {new Date(ev.timestamp).toLocaleString()}
                        </Text>
                      </View>
                      <Text style={styles.eventMeta}>
                        {t('context.tokensRange', {
                          before: ev.tokens_before.toLocaleString(),
                          after: ev.tokens_after.toLocaleString(),
                          ratio: pct(ev.compression_ratio),
                          quality: pct(ev.quality_score),
                        })}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : null}

        {/* 网关上下文拆解（用户自助，仅本人最近请求） */}
        <View style={styles.section} testID="gateway-context-breakdown-section">
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>{t('context.gatewayBreakdownTitle')}</Text>
            {onRefreshGatewayBreakdown ? (
              <Button variant="ghost" size="mini" onPress={onRefreshGatewayBreakdown}>
                {t('context.gatewayBreakdownRefresh')}
              </Button>
            ) : null}
          </View>
          {gatewayBreakdownLoading ? (
            <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
          ) : gatewayBreakdownError ? (
            <ErrorState
              dense
              message={gatewayBreakdownError}
              onRetry={onRefreshGatewayBreakdown}
              colorScheme={colorScheme}
            />
          ) : (gatewayBreakdown?.entries?.length ?? 0) === 0 ? (
            <Text style={styles.breakdownMeta}>
              还没有你的网关请求记录。发一条对话或调一次接口后再看。
            </Text>
          ) : (
            <View style={styles.breakdownList}>
              {(gatewayBreakdown?.agents ?? []).map((agent) => (
                <Text key={agent.agent} style={styles.breakdownMeta}>
                  {agent.agent} · 省油分 {agent.score} · {agent.requests} 次 · 平均{' '}
                  {agent.avgTokens} token · 峰值 {agent.maxTokens} token
                </Text>
              ))}
              {(gatewayBreakdown?.entries ?? []).slice(0, 6).map((entry) => (
                <View key={entry.id} style={styles.breakdownCard}>
                  <Text style={styles.breakdownTitle} numberOfLines={1}>
                    {entry.agent} · {entry.model} · {entry.endpoint}
                  </Text>
                  <Text style={styles.breakdownMeta}>
                    {entry.totalTokens} token · {entry.score} 分 ·{' '}
                    {new Date(entry.at).toLocaleString()}
                  </Text>
                  {entry.labels.length > 0 ? (
                    <Text style={styles.breakdownMeta}>{entry.labels.join(' · ')}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 提及检索 */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t('context.mentionsSearch')}</Text>
          <SearchInput
            colorScheme={colorScheme}
            value={query}
            onChangeText={onQueryChange}
            placeholder={t('context.mentionsPlaceholder')}
            accessibilityLabel={t('context.mentionsSearch')}
            containerStyle={{ marginTop: rnSpacing.sm }}
          />
          {searching ? (
            <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
          ) : mentions.length === 0 ? (
            <EmptyState
              bare
              title={t('context.empty')}
              colorScheme={colorScheme}
              barePadding="sm"
            />
          ) : (
            <View style={styles.mentionList}>
              {mentions.map((m) => (
                <View key={m.id} style={styles.mentionCard}>
                  <View style={styles.mentionHead}>
                    <View style={styles.typeBadge}>
                      <Text style={styles.typeBadgeText}>{m.type}</Text>
                    </View>
                    <Text style={styles.mentionLabel} numberOfLines={1}>
                      {m.label}
                    </Text>
                  </View>
                  {m.detail ? (
                    <Text style={styles.mentionDetail} numberOfLines={1}>
                      {m.detail}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </PageShell>
  )
}

/**
 * 样式:对齐原 RN nativewind 布局(p-4/gap-2/mt-4/text-[10px] 等),
 * 全部颜色走 AppThemeTokens 语义 token,零 hex(提及类型徽章走 warning 语义变体)。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 顶部导航行 */
    titleText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    retryText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
    /* 内容区 */
    scroll: {
      paddingBottom: rnSpacingFor.pageBottom,
      paddingTop: rnSpacingFor.pagePadTop,
    },
    /* 统计卡片 */
    statRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
    },
    statCard: {
      flex: 1,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      padding: rnSpacing.md,
    },
    statValue: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statLabel: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
    },
    /* 区块通用 */
    section: {
      marginTop: rnSpacing.lg,
    },
    sectionLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    breakdownList: {
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    breakdownCard: {
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    breakdownTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    breakdownMeta: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
    },
    /* 最近压缩事件 */
    eventList: {
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    eventCard: {
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    eventHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    eventId: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    eventTime: {
      marginLeft: rnSpacing.sm,
      fontSize: rnType.badge.size,
      color: tk.text.medium,
    },
    eventMeta: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
    },
    /* 提及检索 */
    mentionList: {
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    mentionCard: {
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    mentionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    typeBadge: {
      ...badgeBox,
      backgroundColor: tk.warning.light,
    },
    typeBadgeText: {
      ...badgeTextStyle,
      color: tk.warning.amberText,
    },
    mentionLabel: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    mentionDetail: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.badge.size,
      color: tk.text.medium,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
