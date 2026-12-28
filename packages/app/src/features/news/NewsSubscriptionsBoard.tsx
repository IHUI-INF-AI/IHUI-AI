// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-subscriptions-rn-20261221

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, openExternal, OptionChip, Refreshable } from '@ihui/ui-native'
import { useNewsFeeds } from '@ihui/shared/hooks/use-news-feeds'
import {
  NEWS_FEED_FORMAT_OPTIONS,
  buildNewsFeedLinkList,
  buildNewsFeedTopicGroups,
  newsFeedFormatLabel,
  newsFeedLinkFor,
  newsFeedOpmlPath,
  newsFeedOpmlUrl,
  type NewsFeedFormat,
} from '@ihui/shared/news'
import { buildSiteShareUrl } from '@ihui/shared/share'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsSubscriptionsStyles } from './news-subscriptions-styles'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { absoluteFeedLinkUrl } from './news-subscriptions-links'
import {
  NewsSubscriptionDiscoverCard,
  NewsSubscriptionTopicGroups,
} from './NewsSubscriptionSections'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onCopy?: (text: string) => boolean | void
  onOpenLink?: (url: string) => void
}

/**
 * RN 版「AI 订阅中心」（2026-12-21）：
 * 与 Web 订阅中心共用 useNewsFeeds / normalizeNewsFeedsDirectory，
 * 覆盖 6 个内容流、9 个频道（普通/全文）、44 个主题流、OPML 与 Agent 发现入口。
 */
export function NewsSubscriptionsBoard({
  t,
  colorScheme = 'light',
  header,
  onCopy,
  onOpenLink,
}: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsSubscriptionsStyles(tk), [tk])
  const { data, isLoading, error, refresh } = useNewsFeeds()
  const [format, setFormat] = useState<NewsFeedFormat>('atom')
  const [copiedKey, setCopiedKey] = useState('')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const openUrl = useCallback(
    (url: string) => {
      if (!url) return
      if (onOpenLink) onOpenLink(url)
      else void openExternal(url)
    },
    [onOpenLink],
  )

  const handleCopy = useCallback(
    (value: string, key: string) => {
      if (!value || !onCopy) return
      const ok = onCopy(value)
      if (ok === false) return
      setCopiedKey(key)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? '' : prev))
      }, 1600)
    },
    [onCopy],
  )

  const formatLabel = newsFeedFormatLabel(format)
  const groups = useMemo(
    () => buildNewsFeedTopicGroups(data?.topics.items ?? []),
    [data],
  )
  const opmlUrl = data
    ? data.opml.url
      ? newsFeedOpmlUrl(data, format)
      : buildSiteShareUrl(newsFeedOpmlPath(data, format))
    : ''
  const allLinks = data ? buildNewsFeedLinkList(data, format) : ''

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<Refreshable refreshing={isLoading && !!data} onRefresh={refresh} />}
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('aiNews.subscriptionDesk.title')}</Text>
        <Text style={styles.desc}>
          {t('aiNews.subscriptionDesk.subtitle')}
        </Text>
        {data ? (
          <>
            <Text style={styles.desc}>
              {t('aiNews.subscriptionDesk.summary', {
                streams: data.streams.length,
                channels: data.channels.items.length,
                channelStreams: data.channels.items.length * 2,
                topics: data.topics.items.length,
                opml: data.opml.outlineCount,
              })}
            </Text>
            <View style={styles.formatRow} accessibilityRole="tablist">
              {NEWS_FEED_FORMAT_OPTIONS.map((option) => (
                <OptionChip key={option.id} selected={format === option.id} role="tab" variant="soft" label={option.label} onPress={() => setFormat(option.id)} />
              ))}
            </View>
            <View style={styles.urlBox}>
              <Text style={styles.urlText} numberOfLines={2}>
                {opmlUrl}
              </Text>
            </View>
            <View style={styles.actionRow}>
              <Button variant="secondary" size="mini" onPress={() => handleCopy(opmlUrl, 'opml')}>
                <Text style={styles.secondaryActionText}>
                  {copiedKey === 'opml'
                    ? t('aiNews.subscriptionDesk.copiedOpml')
                    : t('aiNews.subscriptionDesk.copyOpml')}
                </Text>
              </Button>
              <Button variant="tertiary" size="mini" onPress={() => handleCopy(allLinks, 'all')}>
                <Text style={styles.actionText}>
                  {copiedKey === 'all'
                    ? t('aiNews.subscriptionDesk.copiedAll')
                    : t('aiNews.subscriptionDesk.copyAll')}
                </Text>
              </Button>
              <Button variant="tertiary" size="mini" onPress={() => openUrl(opmlUrl)}>
                <Text style={styles.actionText}>{t('aiNews.subscriptionDesk.openOpml')}</Text>
              </Button>
            </View>
          </>
        ) : null}
      </View>

      {isLoading && !data ? (
        <EmptyState dense title={t('aiNews.subscriptionDesk.loading')} colorScheme={colorScheme} />
      ) : error && !data ? (
        <ErrorState dense message={error} onRetry={refresh} retryLabel={t('aiNews.subscriptionDesk.retry')} colorScheme={colorScheme} />
      ) : data ? (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('aiNews.subscriptionDesk.streamsTitle')}</Text>
            <Text style={styles.sectionCount}>
              {t('aiNews.subscriptionDesk.countShort', { count: data.streams.length })}
            </Text>
          </View>
          {data.streams.map((stream) => {
            const url = absoluteFeedLinkUrl(newsFeedLinkFor(stream, format))
            const key = `stream-${stream.id}`
            return (
              <View key={stream.id} style={styles.card}>
                <View style={styles.labelRow}>
                  <Text style={styles.cardLabel}>{stream.label}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{stream.id}</Text>
                  </View>
                </View>
                <Text style={styles.caption}>{stream.description}</Text>
                <View style={styles.actionRow}>
                  <Button variant="secondary" size="mini" onPress={() => handleCopy(url, key)}>
                    <Text style={styles.secondaryActionText}>
                      {copiedKey === key
                        ? t('aiNews.subscriptionDesk.copiedShort')
                        : t('aiNews.subscriptionDesk.copyFormat', { format: formatLabel })}
                    </Text>
                  </Button>
                  <Button variant="tertiary" size="mini" onPress={() => openUrl(url)}>
                    <Text style={styles.actionText}>{t('aiNews.subscriptionDesk.preview')}</Text>
                  </Button>
                </View>
              </View>
            )
          })}

          {data.channels.items.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('aiNews.subscriptionDesk.channelsTitle')}</Text>
                <Text style={styles.sectionCount}>
                  {t('aiNews.subscriptionDesk.channelsCount', {
                    channels: data.channels.items.length,
                    streams: data.channels.items.length * 2,
                  })}
                </Text>
              </View>
              <Text style={styles.sectionDesc}>
                {t('aiNews.subscriptionDesk.channelsDesc')}
              </Text>
              {data.channels.items.map((channel) => {
                const url = absoluteFeedLinkUrl(newsFeedLinkFor(channel, format))
                const fullUrl = absoluteFeedLinkUrl(newsFeedLinkFor(channel.full, format))
                const key = `channel-${channel.id}`
                const fullKey = `channel-full-${channel.id}`
                return (
                  <View key={channel.id} style={styles.card}>
                    <View style={styles.labelRow}>
                      <Text style={styles.cardLabel}>{channel.label}</Text>
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{channel.id}</Text>
                      </View>
                    </View>
                    <Text style={styles.caption}>{channel.caption}</Text>
                    <View style={styles.actionRow}>
                      <Button variant="secondary" size="mini" onPress={() => handleCopy(url, key)}>
                        <Text style={styles.secondaryActionText}>
                          {copiedKey === key
                        ? t('aiNews.subscriptionDesk.copiedShort')
                        : t('aiNews.subscriptionDesk.copyFormat', { format: formatLabel })}
                        </Text>
                      </Button>
                      <Button variant="tertiary" size="mini" onPress={() => handleCopy(fullUrl, fullKey)}>
                        <Text style={styles.actionText}>
                          {copiedKey === fullKey
                            ? t('aiNews.subscriptionDesk.copiedFull')
                            : t('aiNews.subscriptionDesk.copyFull')}
                        </Text>
                      </Button>
                      <Button variant="tertiary" size="mini" onPress={() => openUrl(fullUrl)}>
                        <Text style={styles.actionText}>{t('aiNews.subscriptionDesk.fullPreview')}</Text>
                      </Button>
                    </View>
                  </View>
                )
              })}
            </>
          ) : null}

          <NewsSubscriptionTopicGroups
            t={t}
            groups={groups}
            topicTotal={data.topics.items.length}
            format={format}
            copiedKey={copiedKey}
            styles={styles}
            onCopy={handleCopy}
            onOpen={openUrl}
          />
          <NewsSubscriptionDiscoverCard
            t={t}
            discovery={data.discovery}
            formatLabel={formatLabel}
            styles={styles}
            onOpen={openUrl}
          />
        </>
      ) : null}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
