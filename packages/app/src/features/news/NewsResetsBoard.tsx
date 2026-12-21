// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-resets-board-rn-20261221

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, openExternal, OptionChip, Refreshable } from '@ihui/ui-native'
import { useNewsResets, type NewsResetProviderId } from '@ihui/shared/hooks/use-news-resets'
import {
  NEWS_RESET_CONFIDENCE_LABELS,
  NEWS_RESET_PROVIDERS,
  NEWS_RESET_STATUS_LABELS,
  isNewsResetEventPending,
} from '@ihui/shared/news'
import { getTokens } from '../../theme/tokens'
import { createNewsMonitorStyles } from './news-monitor-styles'

interface Props {
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenLink?: (url: string) => void
}

function formatTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return ''
  }
}

/** RN 版「AI 额度重置日历」：与 Web 共用 useNewsResets，支持五家切换、统计/预测、日历筛选与跨服务时间线。 */
export function NewsResetsBoard({ colorScheme = 'light', header, onOpenLink }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsMonitorStyles(tk), [tk])
  const [provider, setProvider] = useState<NewsResetProviderId>('codex')
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const { overview, detail, isLoading, error, refresh } = useNewsResets(provider)
  const openUrl = (url: string) => {
    if (!url) return
    if (onOpenLink) onOpenLink(url)
    else void openExternal(url)
  }

  const events = detail.snapshot.events
  const visibleEvents = selectedDay ? events.filter((event) => event.day === selectedDay) : events
  const dayOptions = useMemo(() => {
    const days = events.map((event) => event.day).filter((day): day is string => Boolean(day))
    return Array.from(new Set(days)).sort((a, b) => b.localeCompare(a)).slice(0, 12)
  }, [events])
  const pendingEvents = events.filter((event) => isNewsResetEventPending(event, Date.now()))
  const summaryById = new Map(overview.providers.map((item) => [item.id, item]))
  const prediction = detail.prediction

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<Refreshable refreshing={isLoading && events.length > 0} onRefresh={refresh} />}
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>AI 额度重置日历</Text>
        <Text style={styles.desc}>
          五家 AI 服务的额度重置与重置卡动态，按天聚合、跨服务对照，并给出参考预测窗口。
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
          {detail.provider.service} · {detail.provider.description}
        </Text>
        {detail.stale ? (
          <Text style={[styles.metaLine, styles.badgeWarnText]}>
            数据可能滞后：最近成功同步于 {formatTime(detail.fetchedAt) || '未知时间'}
          </Text>
        ) : null}
        <View style={styles.actionRow}>
          <Button variant="tertiary" size="mini" disabled={isLoading} onPress={refresh}>
            <Text style={styles.actionText}>{isLoading ? '刷新中…' : '刷新'}</Text>
          </Button>
        </View>
      </View>

      {error ? (
        <View style={styles.noticeCard}>
          <Text style={[styles.metaLine, styles.badgeWarnText]}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.metricGrid}>
        <Metric value={String(detail.stats.resetCount)} label="历史重置次数" styles={styles} />
        <Metric value={String(detail.stats.creditCount)} label="重置卡次数" styles={styles} />
        <Metric
          value={detail.stats.avgIntervalDays === null ? '—' : String(detail.stats.avgIntervalDays)}
          label="平均间隔（天）"
          styles={styles}
        />
        <Metric value={detail.stats.lastResetDay || '—'} label="最近重置日" styles={styles} />
      </View>

      {prediction ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>下次重置参考窗口</Text>
          <Text style={styles.cardTitle}>
            {prediction.windowStartDay} ~ {prediction.windowEndDay}
          </Text>
          <Text style={styles.metaLine}>
            最可能日期：{prediction.pointDay} · 置信度 {NEWS_RESET_CONFIDENCE_LABELS[prediction.confidence]} · 样本{' '}
            {prediction.sampleSize} 次
          </Text>
          <Text style={styles.metaLine}>仅基于历史间隔统计，非官方预告。</Text>
        </View>
      ) : (
        <View style={styles.stateCard}>
          <Text style={styles.stateText}>历史样本不足，暂不给出下次重置预测。</Text>
        </View>
      )}

      {pendingEvents.length > 0 ? (
        <View style={styles.noticeCard}>
          <Text style={styles.sectionTitle}>待确认 / 预告 · {pendingEvents.length}</Text>
          {pendingEvents.slice(0, 4).map((event) => (
            <Text key={event.id} style={styles.metaLine}>
              {event.displayLabel || event.title || (event.kind === 'credit' ? '重置卡' : '额度重置')}
              {event.schedule?.label
                ? ` · ${event.schedule.label}`
                : event.day
                  ? ` · ${event.day}`
                  : ' · 时间待定'}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.chipRow}>
        <Text style={styles.filterLabel}>按日期</Text>
        <OptionChip
          selected={selectedDay === null}
          role="tab"
          variant="soft"
          label="全部"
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
        <View style={styles.stateCard}>
          <Text style={styles.stateText}>正在加载额度重置记录…</Text>
        </View>
      ) : visibleEvents.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.stateText}>
            {selectedDay ? `${selectedDay} 暂无记录，换个日期或查看全部。` : '暂无额度重置记录。'}
          </Text>
          {selectedDay ? (
            <View style={styles.actionRow}>
              <Button variant="tertiary" size="mini" onPress={() => setSelectedDay(null)}>
                <Text style={styles.actionText}>查看全部</Text>
              </Button>
            </View>
          ) : null}
        </View>
      ) : (
        visibleEvents.map((event) => {
          const title =
            event.displayLabel || event.title || (event.kind === 'credit' ? '重置卡' : '额度重置')
          const statusLabel = NEWS_RESET_STATUS_LABELS[event.statusKey] || '状态未知'
          const success = event.statusKey === 'confirmed'
          return (
            <View key={event.id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{event.kind === 'credit' ? '重置卡' : '额度重置'}</Text>
                </View>
                <View style={[styles.badge, success ? styles.badgeSuccess : null]}>
                  <Text style={[styles.badgeText, success ? styles.badgeSuccessText : null]}>
                    {statusLabel}
                  </Text>
                </View>
                <Text style={styles.metaLine}>{event.day || '日期待定'}</Text>
              </View>
              <Text style={styles.cardTitle}>{title}</Text>
              {event.scope ? <Text style={styles.metaLine}>适用范围：{event.scope}</Text> : null}
              {event.schedule?.label ? (
                <Text style={styles.metaLine}>{event.schedule.label}</Text>
              ) : null}
              {event.posts.slice(0, 2).map((post, index) => (
                <View key={post.id ?? `${event.id}-post-${index}`} style={styles.postBox}>
                  <Text style={styles.postMeta}>
                    {post.author ? `@${post.author}` : '来源'}
                    {post.publishedAt ? ` · ${formatTime(post.publishedAt)}` : ''}
                  </Text>
                  <Text style={styles.postText}>
                    {post.text || post.originalText || '（无正文）'}
                  </Text>
                </View>
              ))}
              <View style={styles.actionRow}>
                {event.url ? (
                  <Button variant="tertiary" size="mini" onPress={() => openUrl(event.url as string)}>
                    <Text style={styles.actionText}>记录页</Text>
                  </Button>
                ) : null}
                {event.posts[0]?.url ? (
                  <Button
                    variant="tertiary"
                    size="mini"
                    onPress={() => openUrl(event.posts[0]?.url as string)}
                  >
                    <Text style={styles.actionText}>查看原文</Text>
                  </Button>
                ) : null}
              </View>
            </View>
          )
        })
      )}

      {overview.timeline.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>跨服务时间线</Text>
          {overview.timeline.slice(0, 12).map((item) => (
            <View key={`${item.provider}-${item.eventId}`} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.label}</Text>
                </View>
                <Text style={styles.metaLine}>{item.day || formatTime(item.time) || '日期待定'}</Text>
              </View>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <View style={styles.actionRow}>
                <Button
                  variant="tertiary"
                  size="mini"
                  onPress={() => {
                    setProvider(item.provider)
                    setSelectedDay(null)
                  }}
                >
                  <Text style={styles.actionText}>切到 {item.label}</Text>
                </Button>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <Text style={styles.metaLine}>
        监控来源：{detail.provider.monitors.join('、')} · 数据为公开信息聚合，仅供参考。
      </Text>
    </ScrollView>
  )
}

function Metric({
  value,
  label,
  styles,
}: {
  value: string
  label: string
  styles: ReturnType<typeof createNewsMonitorStyles>
}) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  )
}