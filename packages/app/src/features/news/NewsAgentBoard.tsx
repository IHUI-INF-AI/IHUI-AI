// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-agent-board-rn-20261221

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { openExternal, OptionChip } from '@ihui/ui-native'
import {
  NEWS_AGENT_API_VERSION,
  NEWS_AGENT_MCP_TOOL_COUNT,
  NEWS_AGENT_TABS,
  type NewsAgentTab,
} from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsHubStyles } from './news-hub-styles'
import { NewsAgentPanel, NewsAgentPlayground } from './NewsAgentPanels'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onCopy?: (text: string) => boolean | void
  onOpenLink?: (url: string) => void
}

/**
 * RN 版「Agent 接入中心」（2026-12-21）：
 * 与 Web 共用同一份共享目录与命令构造，覆盖 Skill / MCP / 订阅流 / REST API
 * 四块原生接入面板和在线试跑。
 */
export function NewsAgentBoard({ t, colorScheme = 'light', header, onCopy, onOpenLink }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsHubStyles(tk), [tk])
  const [tab, setTab] = useState<NewsAgentTab>('skill')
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
      timerRef.current = setTimeout(() => setCopiedKey(''), 1800)
    },
    [onCopy],
  )

  const TAB_LABEL_KEYS: Record<string, string> = {
    skill: 'tabSkill',
    mcp: 'tabMcp',
    rss: 'tabRss',
    api: 'tabApi',
  }
  const ctx = { t, colorScheme, styles, copiedKey, onCopy: handleCopy, onOpenLink: openUrl }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('newsAgentHub.rnTitle')}</Text>
        <Text style={styles.desc}>{t('newsAgentHub.rnDesc')}</Text>
        <View style={styles.chipRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {t('newsAgentHub.rnApiBadge', { version: NEWS_AGENT_API_VERSION })}
            </Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {t('newsAgentHub.rnMcpToolsBadge', { count: NEWS_AGENT_MCP_TOOL_COUNT })}
            </Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t('newsAgentHub.badgeReadOnly')}</Text>
          </View>
        </View>
        <View style={styles.chipRow}>
          {NEWS_AGENT_TABS.map((item) => (
            <OptionChip
              key={item.id}
              selected={tab === item.id}
              role="tab"
              variant="soft"
              label={TAB_LABEL_KEYS[item.id] ? t(`newsAgentHub.${TAB_LABEL_KEYS[item.id]}`) : item.label}
              onPress={() => setTab(item.id)}
            />
          ))}
        </View>
      </View>
      <NewsAgentPanel {...ctx} tab={tab} />
      <NewsAgentPlayground {...ctx} />
    </ScrollView>
  )
}