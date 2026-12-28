// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-subscriptions-rn-20261221

import { Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import {
  newsFeedLinkFor,
  type NewsFeedFormat,
  type NewsFeedTopicGroup,
  type NewsFeedsDirectory,
} from '@ihui/shared/news'
import { buildSiteShareUrl } from '@ihui/shared/share'
import type { TFunction } from '../../types'
import type { createNewsSubscriptionsStyles } from './news-subscriptions-styles'
import { absoluteDiscoveryUrl, absoluteFeedLinkUrl } from './news-subscriptions-links'

type Styles = ReturnType<typeof createNewsSubscriptionsStyles>

const GROUP_LABEL_KEYS: Record<string, string> = {
  companies: 'aiNews.subscriptionTopics.groupCompanies',
  directions: 'aiNews.subscriptionTopics.groupDirections',
  formats: 'aiNews.subscriptionTopics.groupFormats',
  others: 'aiNews.subscriptionTopics.groupOthers',
}

interface TopicGroupsProps {
  t: TFunction
  groups: readonly NewsFeedTopicGroup[]
  topicTotal: number
  format: NewsFeedFormat
  copiedKey: string
  styles: Styles
  onCopy: (value: string, key: string) => void
  onOpen: (url: string) => void
}

function topicGroupLabel(group: NewsFeedTopicGroup, t: TFunction): string {
  const key = GROUP_LABEL_KEYS[group.id]
  return key ? t(key) : group.label
}

/** 主题流分组列表：与 Web 共用 buildNewsFeedTopicGroups，每个主题可复制或打开。 */
export function NewsSubscriptionTopicGroups({
  t,
  groups,
  topicTotal,
  format,
  copiedKey,
  styles,
  onCopy,
  onOpen,
}: TopicGroupsProps) {
  return (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('aiNews.subscriptionTopics.title')}</Text>
        <Text style={styles.sectionCount}>
          {t('aiNews.subscriptionTopics.count', { count: topicTotal })}
        </Text>
      </View>
      {groups.map((group) => (
        <View key={group.id} style={styles.topicGroup}>
          <View style={styles.sectionHeader}>
            <Text style={styles.cardLabel}>{topicGroupLabel(group, t)}</Text>
            <Text style={styles.sectionCount}>
              {t('aiNews.subscriptionDesk.countShort', { count: group.topics.length })}
            </Text>
          </View>
          {group.topics.map((topic) => {
            const url = absoluteFeedLinkUrl(newsFeedLinkFor(topic, format))
            const key = `topic-${topic.slug}`
            return (
              <View key={topic.slug} style={styles.topicRow}>
                <View style={styles.topicText}>
                  <Text style={styles.topicLabel}>{topic.label}</Text>
                  <Text style={styles.topicMeta}>{topic.slug}</Text>
                </View>
                <Button variant="tertiary" size="mini" onPress={() => onOpen(url)}>
                  <Text style={styles.actionText}>{t('aiNews.subscriptionTopics.open')}</Text>
                </Button>
                <Button variant="tertiary" size="mini" onPress={() => onCopy(url, key)}>
                  <Text style={styles.actionText}>
                    {copiedKey === key
                      ? t('aiNews.subscriptionDesk.copiedShort')
                      : t('aiNews.subscriptionTopics.copy')}
                  </Text>
                </Button>
              </View>
            )
          })}
        </View>
      ))}
    </>
  )
}

interface DiscoveryProps {
  t: TFunction
  discovery: NewsFeedsDirectory['discovery']
  formatLabel: string
  styles: Styles
  onOpen: (url: string) => void
}

/** Agent 接入入口卡片：指南 / OpenAPI / MCP / Agent Skill。 */
export function NewsSubscriptionDiscoverCard({
  t,
  discovery,
  formatLabel,
  styles,
  onOpen,
}: DiscoveryProps) {
  const links = [
    {
      label: t('aiNews.subscriptionDiscovery.guide'),
      url: absoluteDiscoveryUrl(discovery.guideUrl, '/api/news/agent/guide'),
    },
    {
      label: t('aiNews.subscriptionDiscovery.openapi'),
      url: absoluteDiscoveryUrl(discovery.openApiUrl, '/api/news/agent/openapi'),
    },
    { label: t('aiNews.subscriptionDiscovery.mcp'), url: absoluteDiscoveryUrl(discovery.mcpUrl, '/api/news/mcp') },
    { label: t('aiNews.subscriptionDiscovery.skill'), url: buildSiteShareUrl('/api/news/agent/skill') },
  ]
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{t('aiNews.subscriptionDiscovery.title')}</Text>
      <Text style={styles.caption}>
        {t('aiNews.subscriptionDiscovery.rnFootnote', { format: formatLabel })}
      </Text>
      <View style={styles.actionRow}>
        {links.map((item) => (
          <Button
            key={item.label}
            variant="tertiary"
            size="mini"
            onPress={() => onOpen(item.url)}
          >
            <Text style={styles.actionText}>{item.label}</Text>
          </Button>
        ))}
      </View>
    </View>
  )
}