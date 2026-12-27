// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-agent-panels-rn-20261221

import { toFriendlyOr } from '@ihui/shared/utils'
import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { Button, OptionChip } from '@ihui/ui-native'
import { SearchInput } from '../../components/SearchInput'
import { useNewsFeeds } from '@ihui/shared/hooks/use-news-feeds'
import {
  NEWS_AGENT_API_ROWS,
  NEWS_AGENT_DEFAULT_ORIGIN,
  NEWS_AGENT_MCP_TOOLS,
  NEWS_AGENT_MD_LINKS,
  NEWS_AGENT_PLAYGROUND_ENDPOINTS,
  NEWS_AGENT_RESOURCE_LINKS,
  NEWS_AGENT_SKILL_DEFAULT_ORIGIN,
  NEWS_FEED_FORMAT_OPTIONS,
  buildNewsAgentMcpCli,
  buildNewsAgentMcpConfig,
  buildNewsAgentMcpCurl,
  buildNewsFeedLinkList,
  newsAgentInstallCommandPs,
  newsAgentInstallCommandSh,
  newsAgentMcpUrl,
  newsAgentPlaygroundPath,
  newsAgentSiteUrl,
  newsAgentSkillEndpoint,
  newsFeedFormatLabel,
  newsFeedLinkFor,
  newsFeedOpmlUrl,
  type NewsAgentPlaygroundEndpoint,
  type NewsAgentTab,
  type NewsFeedFormat,
} from '@ihui/shared/news'
import { absoluteDiscoveryUrl, absoluteFeedLinkUrl } from './news-subscriptions-links'
import type { TFunction } from '../../types'
import type { createNewsHubStyles } from './news-hub-styles'
import { EmptyState, ErrorState } from '../../components/ScreenStates'

export type NewsHubStyles = ReturnType<typeof createNewsHubStyles>

interface CopyContext {
  t: TFunction
  colorScheme: 'light' | 'dark'
  styles: NewsHubStyles
  copiedKey: string
  onCopy: (value: string, key: string) => void
}

interface PanelContext extends CopyContext {
  onOpenLink: (url: string) => void
}

function CopyBlock({
  t,
  value,
  label,
  copyKey,
  styles,
  copiedKey,
  onCopy,
  onOpenLink,
}: CopyContext & {
  value: string
  label: string
  copyKey: string
  onOpenLink?: (url: string) => void
}) {
  return (
    <View style={styles.codeBlock}>
      <Text style={styles.meta}>{label}</Text>
      <Text style={styles.code}>{value}</Text>
      <View style={styles.row}>
        <Button variant="secondary" size="mini" onPress={() => onCopy(value, copyKey)}>
          {copiedKey === copyKey ? t('newsAgentHub.copied') : t('newsAgentHub.copy')}
        </Button>
        {onOpenLink ? (
          <Button variant="ghost" size="mini" onPress={() => onOpenLink(value)}>
            {t('newsAgentHub.rnOpen')}
          </Button>
        ) : null}
      </View>
    </View>
  )
}

/** Agent Skill 面板：一条命令安装标准 SKILL.md。 */
function NewsAgentSkillPanel(ctx: PanelContext) {
  const { t } = ctx
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  const skillUrl = newsAgentSkillEndpoint(origin)
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>{t('newsAgentHub.rnSkillTitle')}</Text>
      <Text style={ctx.styles.body}>{t('newsAgentHub.rnSkillDesc')}</Text>
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnMacInstall')}
        value={newsAgentInstallCommandSh(origin)}
        copyKey="skill-sh"
      />
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnWinInstall')}
        value={newsAgentInstallCommandPs(origin)}
        copyKey="skill-ps"
      />
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnSkillUrlLabel')}
        value={skillUrl}
        copyKey="skill-url"
        onOpenLink={ctx.onOpenLink}
      />
    </View>
  )
}

/** MCP 服务面板：18 个只读工具与三种接入配置。 */
function NewsAgentMcpPanel(ctx: PanelContext) {
  const { t } = ctx
  const origin = NEWS_AGENT_DEFAULT_ORIGIN
  const endpoint = newsAgentMcpUrl(origin)
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>{t('newsAgentHub.rnMcpTitle')}</Text>
      <Text style={ctx.styles.body}>
        {t('newsAgentHub.rnMcpDesc', { count: NEWS_AGENT_MCP_TOOLS.length })}
      </Text>
      <View style={ctx.styles.chipRow}>
        {NEWS_AGENT_MCP_TOOLS.map((tool) => (
          <View key={tool} style={ctx.styles.badge}>
            <Text style={ctx.styles.badgeText}>{tool}</Text>
          </View>
        ))}
      </View>
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnMcpUrlLabel')}
        value={endpoint}
        copyKey="mcp-url"
        onOpenLink={ctx.onOpenLink}
      />
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnMcpConfigLabel')}
        value={buildNewsAgentMcpConfig(origin)}
        copyKey="mcp-config"
      />
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnMcpCliLabel')}
        value={buildNewsAgentMcpCli(origin)}
        copyKey="mcp-cli"
      />
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnMcpCurlLabel')}
        value={buildNewsAgentMcpCurl(origin)}
        copyKey="mcp-curl"
      />
    </View>
  )
}

/** 订阅流面板：Atom / RSS / JSON 与 OPML。 */
function NewsAgentRssPanel(ctx: PanelContext) {
  const { t } = ctx
  const { data, isLoading, error } = useNewsFeeds()
  const [format, setFormat] = useState<NewsFeedFormat>('atom')
  const linkList = useMemo(() => (data ? buildNewsFeedLinkList(data, format) : ''), [data, format])
  if (isLoading && !data) {
    return <EmptyState dense title={t('newsAgentHub.rnRssLoading')} colorScheme={ctx.colorScheme} />
  }
  if (error || !data) {
    return <ErrorState dense message={error || t('newsAgentHub.rnRssError')} colorScheme={ctx.colorScheme} />
  }
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>{t('newsAgentHub.rnRssTitle')}</Text>
      <Text style={ctx.styles.body}>
        {t('newsAgentHub.rnRssCount', {
          streams: data.streams.length,
          channels: data.channels.items.length,
          topics: data.topics.items.length,
        })}
      </Text>
      <View style={ctx.styles.chipRow}>
        {NEWS_FEED_FORMAT_OPTIONS.map((item) => (
          <OptionChip
            key={item.id}
            selected={format === item.id}
            variant="soft"
            label={item.label}
            onPress={() => setFormat(item.id)}
          />
        ))}
      </View>
      {data.streams.map((stream) => {
        const link = newsFeedLinkFor(stream, format)
        const url = absoluteFeedLinkUrl(link)
        return (
          <View key={stream.id} style={ctx.styles.codeBlock}>
            <View style={ctx.styles.cardHead}>
              <Text style={ctx.styles.sectionTitle}>{stream.label}</Text>
              <Text style={ctx.styles.meta}>{stream.cadence}</Text>
            </View>
            <Text style={ctx.styles.body}>{stream.description}</Text>
            <CopyBlock
              {...ctx}
              label={newsFeedFormatLabel(format)}
              value={url}
              copyKey={`rss-${stream.id}`}
              onOpenLink={ctx.onOpenLink}
            />
          </View>
        )
      })}
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnAllSubscriptions')}
        value={linkList}
        copyKey="rss-all"
      />
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnOpmlImport')}
        value={newsFeedOpmlUrl(data, format)}
        copyKey="rss-opml"
        onOpenLink={ctx.onOpenLink}
      />
    </View>
  )
}

/** REST API 面板：接口清单、Markdown 短地址与发现入口。 */
function NewsAgentApiPanel(ctx: PanelContext) {
  const { t } = ctx
  const origin = NEWS_AGENT_DEFAULT_ORIGIN
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>{t('newsAgentHub.tabApi')}</Text>
      <Text style={ctx.styles.body}>{t('newsAgentHub.rnApiDesc')}</Text>
      {NEWS_AGENT_API_ROWS.map((row) => {
        const rowKey = `newsAgentHub.apiRow_${row.key}`
        const rowLabel = t(rowKey)
        return (
          <View key={row.key} style={ctx.styles.codeBlock}>
            <Text style={ctx.styles.code}>{row.path}</Text>
            <Text style={ctx.styles.meta}>{rowLabel === rowKey ? row.label : rowLabel}</Text>
          </View>
        )
      })}
      <CopyBlock
        {...ctx}
        label={t('newsAgentHub.rnLatestCurlLabel')}
        value={`curl -sS ${origin}/api/news/agent/latest?limit=5`}
        copyKey="api-curl"
      />
      <View style={ctx.styles.chipRow}>
        {NEWS_AGENT_MD_LINKS.map((path) => (
          <Button
            key={path}
            variant="ghost"
            size="mini"
            onPress={() => ctx.onOpenLink(newsAgentSiteUrl(path, origin))}
          >
            {path}
          </Button>
        ))}
      </View>
      {NEWS_AGENT_RESOURCE_LINKS.map((link) => {
        const suffix = RESOURCE_KEY_SUFFIX[link.path]
        const title = suffix ? t(`newsAgentHub.res${suffix}`) : link.title
        const desc = suffix ? t(`newsAgentHub.res${suffix}Desc`) : link.desc
        return (
          <View key={link.path} style={ctx.styles.codeBlock}>
            <View style={ctx.styles.cardHead}>
              <Text style={ctx.styles.sectionTitle}>{title}</Text>
              <Button
                variant="ghost"
                size="mini"
                onPress={() => ctx.onOpenLink(absoluteDiscoveryUrl(link.path, link.path))}
              >
                {t('newsAgentHub.rnOpen')}
              </Button>
            </View>
            <Text style={ctx.styles.meta}>
              {desc} · {link.path}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const RESOURCE_KEY_SUFFIX: Record<string, string> = {
  '/api/news/agent/guide': 'Guide',
  '/api/news/agent/openapi': 'OpenApi',
  '/api/news/mcp': 'McpCard',
  '/api/news/agent/skill': 'Skill',
  '/news/subscriptions': 'Feeds',
  '/news/latest.md': 'Markdown',
}

interface PlaygroundResult {
  status: number
  ms: number
  bytes: number
  body: string
}

/** 在线试跑区：直接匿名请求公开 Agent 接口并展示状态码、耗时和返回正文。 */
export function NewsAgentPlayground(ctx: PanelContext) {
  const { t } = ctx
  const [endpoint, setEndpoint] = useState<NewsAgentPlaygroundEndpoint>('latest')
  const [query, setQuery] = useState('OpenAI')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PlaygroundResult | null>(null)

  const run = async () => {
    const trimmed = query.trim()
    if (endpoint === 'search' && !trimmed) {
      setError(t('newsAgentHub.playground.searchEmpty'))
      return
    }
    const path = newsAgentPlaygroundPath(endpoint, trimmed)
    const url = newsAgentSiteUrl(path, NEWS_AGENT_DEFAULT_ORIGIN)
    setLoading(true)
    setError('')
    const startedAt = Date.now()
    try {
      const response = await fetch(url, {
        headers: { Accept: 'text/markdown, application/json;q=0.8' },
      })
      const body = await response.text()
      const ms = Math.max(1, Date.now() - startedAt)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}${body ? ` · ${body.slice(0, 160)}` : ''}`)
      }
      setResult({ status: response.status, ms, bytes: body.length, body: body.slice(0, 4000) })
    } catch (err) {
      setResult(null)
      setError(toFriendlyOr(err, t('newsAgentHub.rnRequestFailed')))
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>{t('newsAgentHub.playground.title')}</Text>
      <View style={ctx.styles.chipRow}>
        {NEWS_AGENT_PLAYGROUND_ENDPOINTS.map((item) => (
          <OptionChip
            key={item.id}
            selected={endpoint === item.id}
            variant="soft"
            label={t(`newsAgentHub.playground.${item.labelKey}`)}
            onPress={() => {
              setEndpoint(item.id)
              setError('')
            }}
          />
        ))}
      </View>
      {endpoint === 'search' ? (
        <SearchInput
          colorScheme={ctx.colorScheme}
          value={query}
          onChangeText={setQuery}
          placeholder={t('newsAgentHub.rnQueryPlaceholder')}
          accessibilityLabel={t('newsAgentHub.rnQueryPlaceholder')}
        />
      ) : null}
      <View style={ctx.styles.row}>
        <Button onPress={() => void run()} disabled={loading}>
          {loading ? t('newsAgentHub.rnRequesting') : t('newsAgentHub.rnSendRequest')}
        </Button>
        <Text style={ctx.styles.meta}>GET {newsAgentPlaygroundPath(endpoint, query.trim())}</Text>
      </View>
      {error ? <Text style={ctx.styles.meta}>{error}</Text> : null}
      {result ? (
        <View style={ctx.styles.codeBlock}>
          <Text style={ctx.styles.meta}>
            {t('newsAgentHub.rnResultMeta', {
              status: result.status,
              ms: result.ms,
              bytes: result.bytes,
            })}
          </Text>
          <Text style={ctx.styles.code}>{result.body}</Text>
          <CopyBlock
            {...ctx}
            label={t('newsAgentHub.rnResponseBody')}
            value={result.body}
            copyKey="playground-body"
          />
        </View>
      ) : null}
    </View>
  )
}

export function NewsAgentPanel({ tab, ...ctx }: PanelContext & { tab: NewsAgentTab }) {
  if (tab === 'skill') return <NewsAgentSkillPanel {...ctx} />
  if (tab === 'mcp') return <NewsAgentMcpPanel {...ctx} />
  if (tab === 'rss') return <NewsAgentRssPanel {...ctx} />
  return <NewsAgentApiPanel {...ctx} />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
