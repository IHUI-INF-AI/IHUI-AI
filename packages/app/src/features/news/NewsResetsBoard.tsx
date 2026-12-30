// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-resets-board-rn-20261221

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import { openNewsUrl } from './news-open-url'
import { useNewsResets, type NewsResetProviderId } from '@ihui/shared/hooks/use-news-resets'
import { NEWS_RESET_PROVIDERS, isNewsResetEventPending } from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsMonitorStyles } from './news-monitor-styles'
import { EmptyState } from '../../components/ScreenStates'
import { NewsMonitorMetric } from './NewsMonitorMetric'
import { formatNewsTime as formatTime } from './news-format'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenLink?: (url: string) => void
}

/** RN 版「AI 额度重置日历」：与 Web 共用 useNewsResets，支持五家切换、统计/预测、日历筛选与跨服务时间线。 */
export function NewsResetsBoard({ t, colorScheme = 'light', header, onOpenLink }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsMonitorStyles(tk), [tk])
  const [provider, setProvider] = useState<NewsResetProviderId>('codex')
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const { overview, detail, isLoading, error, refresh } = useNewsResets(provider)

  const events = detail.snapshot.events
  const visibleEvents = selectedDay ? events.filter((event) => event.day === selectedDay) : events
  const dayOptions = useMemo(() => {
    const days = events.map((event) => event.day).filter((day): day is string => Boolean(day))
    return Array.from(new Set(days)).sort((a, b) => b.localeCompare(a)).slice(0, 12)
  }, [events])
  const pendingEvents = events.filter((event) => isNewsResetEventPending(event, Date.now()))
  const summaryById = new Map(overview.providers.map((item) => [item.id, item]))
  const prediction = detail.prediction
  const PROVIDER_DESC_KEYS: Record<string, string> = {
    codex: 'providerDescCodex',
    antigravity: 'providerDescAntigravity',
    claude: 'providerDescClaude',
    'grok-bot': 'providerDescGrok',
    minimax: 'providerDescMinimax',
  }
  const STATUS_KEYS: Record<string, string> = {
    confirmed: 'statusConfirmed',
    scheduled: 'statusScheduled',
    rumored: 'statusRumored',
    expired: 'statusExpired',
    unknown: 'statusUnknown',
  }
  const CONFIDENCE_KEYS: Record<string, string> = {
    high: 'confidenceHigh',
    medium: 'confidenceMedium',
    low: 'confidenceLow',
  }
  const confidenceKey = prediction ? CONFIDENCE_KEYS[prediction.confidence] : undefined
  const confidenceLabel = prediction
    ? confidenceKey
      ? t(`aiNews.resetMonitor.${confidenceKey}`)
      : prediction.confidence
    : ''

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<Refreshable refreshing={isLoading && events.length > 0} onRefresh={refresh} />}
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('aiNews.resetMonitor.rnTitle')}</Text>
        <Text style={styles.desc}>
          {t('aiNews.resetMonitor.rnDesc')}
        </Text>
        <View style={styles.chipRow}>
          {NEWS_RESET_PROVIDERS.map((meta) => {
            const summary = summaryById.get(meta.id)
            const pending = summary?.pendingCount ? ` · ${summary.pendingCount}` : ''
            return (
              <OptionChip
                key={meta.id}
                selected={provider === meta.id}
                role="tab"
                variant="soft"
                label={`${meta.label}${pending}`}
                onPress={() => {
                  setProvider(meta.id)
                  setSelectedDay(null)
                }}
              />
            )
          })}
        </View>
        <Text style={styles.metaLine}>
          {detail.provider.service} ·{' '}
          {PROVIDER_DESC_KEYS[detail.provider.id]
            ? t(`aiNews.resetMonitor.${PROVIDER_DESC_KEYS[detail.provider.id]}`)
            : detail.provider.description}
        </Text>
        {detail.stale ? (
          <Text style={[styles.metaLine, styles.badgeWarnText]}>
            {t('aiNews.resetMonitor.rnDataStale', {
              time: formatTime(detail.fetchedAt) || t('aiNews.resetMonitor.syncNever'),
            })}
          </Text>
        ) : null}
        <View style={styles.actionRow}>
          <Button variant="tertiary" size="xs" disabled={isLoading} onPress={refresh}>
            <Text style={styles.actionText}>{isLoading ? t('aiNews.resetMonitor.rnRefreshing') : t('aiNews.resetMonitor.refresh')}</Text>
          </Button>
        </View>
      </View>

      {error ? (
        <View style={styles.noticeCard}>
          <Text style={[styles.metaLine, styles.badgeWarnText]}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.metricGrid}>
        <NewsMonitorMetric value={String(detail.stats.resetCount)} label={t('aiNews.resetMonitor.rnStatResetCount')} styles={styles} />
        <NewsMonitorMetric value={String(detail.stats.creditCount)} label={t('aiNews.resetMonitor.rnStatCreditCount')} styles={styles} />
        <NewsMonitorMetric
          value={detail.stats.avgIntervalDays === null ? '—' : String(detail.stats.avgIntervalDays)}
          label={t('aiNews.resetMonitor.rnStatAvgInterval')}
          styles={styles}
        />
        <NewsMonitorMetric value={detail.stats.lastResetDay || '—'} label={t('aiNews.resetMonitor.rnStatLastReset')} styles={styles} />
      </View>

      {prediction ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('aiNews.resetMonitor.rnPredictionTitle')}</Text>
          <Text style={styles.cardTitle}>
            {prediction.windowStartDay} ~ {prediction.windowEndDay}
          </Text>
          <Text style={styles.metaLine}>
            {t('aiNews.resetMonitor.rnPredictionMeta', {
              day: prediction.pointDay,
              confidence: confidenceLabel,
              count: prediction.sampleSize,
            })}
          </Text>
          <Text style={styles.metaLine}>{t('aiNews.resetMonitor.rnPredictionNote')}</Text>
        </View>
      ) : (
        <EmptyState dense title={t('aiNews.resetMonitor.rnPredictionInsufficient')} colorScheme={colorScheme} />
      )}

      {pendingEvents.length > 0 ? (
        <View style={styles.noticeCard}>
          <Text style={styles.sectionTitle}>
            {t('aiNews.resetMonitor.rnPendingTitle', { count: pendingEvents.length })}
          </Text>
          {pendingEvents.slice(0, 4).map((event) => (
            <Text key={event.id} style={styles.metaLine}>
              {event.displayLabel ||
                event.title ||
                (event.kind === 'credit'
                  ? t('aiNews.resetMonitor.kindCredit')
                  : t('aiNews.resetMonitor.kindReset'))}
              {event.schedule?.label
                ? ` · ${event.schedule.label}`
                : event.day
                  ? ` · ${event.day}`
                  : ` · ${t('aiNews.resetMonitor.timeTbd')}`}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.chipRow}>
        <Text style={styles.filterLabel}>{t('aiNews.resetMonitor.rnDateFilter')}</Text>
        <OptionChip
          selected={selectedDay === null}
          role="tab"
          variant="soft"
          label={t('aiNews.resetMonitor.rnAll')}
          onPress={() => setSelectedDay(null)}
        />
        {dayOptions.map((day) => (
          <OptionChip
            key={day}
            selected={selectedDay === day}
            role="tab"
            variant="soft"
            label={day}
            onPress={() => setSelectedDay((current) => (current === day ? null : day))}
          />
        ))}
      </View>

      {isLoading && events.length === 0 ? (
        <EmptyState dense title={t('aiNews.resetMonitor.rnLoading')} colorScheme={colorScheme} />
      ) : visibleEvents.length === 0 ? (
        <EmptyState
          dense
          title={selectedDay ? t('aiNews.resetMonitor.rnEmptyDay', { day: selectedDay }) : t('aiNews.resetMonitor.rnEmptyAll')}
          actionLabel={selectedDay ? t('aiNews.resetMonitor.rnViewAll') : undefined}
          onAction={selectedDay ? () => setSelectedDay(null) : undefined}
          colorScheme={colorScheme}
        />
      ) : (
        visibleEvents.map((event) => {
          const title =
            event.displayLabel ||
            event.title ||
            (event.kind === 'credit'
              ? t('aiNews.resetMonitor.kindCredit')
              : t('aiNews.resetMonitor.kindReset'))
          const statusKey = STATUS_KEYS[event.statusKey]
          const statusLabel = statusKey
            ? t(`aiNews.resetMonitor.${statusKey}`)
            : t('aiNews.resetMonitor.rnStatusUnknown')
          const success = event.statusKey === 'confirmed'
          return (
            <View key={event.id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {event.kind === 'credit'
                      ? t('aiNews.resetMonitor.kindCredit')
                      : t('aiNews.resetMonitor.kindReset')}
                  </Text>
                </View>
                <View style={[styles.badge, success ? styles.badgeSuccess : null]}>
                  <Text style={[styles.badgeText, success ? styles.badgeSuccessText : null]}>
                    {statusLabel}
                  </Text>
                </View>
                <Text style={styles.metaLine}>{event.day || t('aiNews.resetMonitor.rnDateTbd')}</Text>
              </View>
              <Text style={styles.cardTitle}>{title}</Text>
              {event.scope ? (
                <Text style={styles.metaLine}>
                  {t('aiNews.resetMonitor.scope', { scope: event.scope })}
                </Text>
              ) : null}
              {event.schedule?.label ? (
                <Text style={styles.metaLine}>{event.schedule.label}</Text>
              ) : null}
              {event.posts.slice(0, 2).map((post, index) => (
                <View key={post.id ?? `${event.id}-post-${index}`} style={styles.postBox}>
                  <Text style={styles.postMeta}>
                    {post.author ? `@${post.author}` : t('aiNews.resetMonitor.rnSource')}
                    {post.publishedAt ? ` · ${formatTime(post.publishedAt)}` : ''}
                  </Text>
                  <Text style={styles.postText}>
                    {post.text || post.originalText || t('aiNews.resetMonitor.rnNoBody')}
                  </Text>
                </View>
              ))}
              <View style={styles.actionRow}>
                {event.url ? (
                  <Button variant="tertiary" size="xs" onPress={() => openNewsUrl(event.url as string, onOpenLink)}>
                    <Text style={styles.actionText}>{t('aiNews.resetMonitor.recordPage')}</Text>
                  </Button>
                ) : null}
                {event.posts[0]?.url ? (
                  <Button
                    variant="tertiary"
                    size="xs"
                    onPress={() => openNewsUrl(event.posts[0]?.url as string, onOpenLink)}
                  >
                    <Text style={styles.actionText}>{t('aiNews.resetMonitor.rnViewOriginal')}</Text>
                  </Button>
                ) : null}
              </View>
            </View>
          )
        })
      )}

      {overview.timeline.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>{t('aiNews.resetMonitor.rnTimelineTitle')}</Text>
          {overview.timeline.slice(0, 12).map((item) => (
            <View key={`${item.provider}-${item.eventId}`} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.label}</Text>
                </View>
                <Text style={styles.metaLine}>{item.day || formatTime(item.time) || t('aiNews.resetMonitor.rnDateTbd')}</Text>
              </View>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <View style={styles.actionRow}>
                <Button
                  variant="tertiary"
                  size="xs"
                  onPress={() => {
                    setProvider(item.provider)
                    setSelectedDay(null)
                  }}
                >
                  <Text style={styles.actionText}>
                    {t('aiNews.resetMonitor.rnSwitchTo', { label: item.label })}
                  </Text>
                </Button>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <Text style={styles.metaLine}>
        {t('aiNews.resetMonitor.rnFooter', { monitors: detail.provider.monitors.join(', ') })}
      </Text>
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
