// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-agent-panels-rn-20261221

import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { Button, OptionChip } from '@ihui/ui-native'
import { TextField } from '../../components/TextField'
import { useNewsFeeds } from '@ihui/shared/hooks/use-news-feeds'
import {
  NEWS_AGENT_API_ROWS,
  NEWS_AGENT_DEFAULT_ORIGIN,
  NEWS_AGENT_MCP_TOOLS,
  NEWS_AGENT_MD_LINKS,
  NEWS_AGENT_PLAYGROUND_ENDPOINTS,
  NEWS_AGENT_RESOURCE_LINKS,
  NEWS_AGENT_SKILL_DEFAULT_ORIGIN,
  NEWS_AGENT_TABS,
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
import type { createNewsHubStyles } from './news-hub-styles'

export type NewsHubStyles = ReturnType<typeof createNewsHubStyles>

interface CopyContext {
  colorScheme: 'light' | 'dark'
  styles: NewsHubStyles
  copiedKey: string
  onCopy: (value: string, key: string) => void
}

interface PanelContext extends CopyContext {
  onOpenLink: (url: string) => void
}

function CopyBlock({
  value,
  label,
  copyKey,
  styles,
  copiedKey,
  onCopy,
  onOpenLink,
}: CopyContext & { value: string; label: string; copyKey: string; onOpenLink?: (url: string) => void }) {
  return (
    <View style={styles.codeBlock}>
      <Text style={styles.meta}>{label}</Text>
      <Text style={styles.code}>{value}</Text>
      <View style={styles.row}>
        <Button variant="secondary" size="mini" onPress={() => onCopy(value, copyKey)}>
          {copiedKey === copyKey ? '已复制' : '复制'}
        </Button>
        {onOpenLink ? (
          <Button variant="ghost" size="mini" onPress={() => onOpenLink(value)}>
            打开
          </Button>
        ) : null}
      </View>
    </View>
  )
}

/** Agent Skill 面板：一条命令安装标准 SKILL.md。 */
export function NewsAgentSkillPanel(ctx: PanelContext) {
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  const skillUrl = newsAgentSkillEndpoint(origin)
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>标准 Agent Skill</Text>
      <Text style={ctx.styles.body}>
        把 IHUI AI 资讯接入 Claude Code、Cursor、Codex 等支持 SKILL.md 的智能体，一条命令安装即可用。
      </Text>
      <CopyBlock {...ctx} label="macOS / Linux 安装" value={newsAgentInstallCommandSh(origin)} copyKey="skill-sh" />
      <CopyBlock {...ctx} label="Windows 安装" value={newsAgentInstallCommandPs(origin)} copyKey="skill-ps" />
      <CopyBlock
        {...ctx}
        label="SKILL.md 地址"
        value={skillUrl}
        copyKey="skill-url"
        onOpenLink={ctx.onOpenLink}
      />
    </View>
  )
}

/** MCP 服务面板：18 个只读工具与三种接入配置。 */
export function NewsAgentMcpPanel(ctx: PanelContext) {
  const origin = NEWS_AGENT_DEFAULT_ORIGIN
  const endpoint = newsAgentMcpUrl(origin)
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>MCP 服务</Text>
      <Text style={ctx.styles.body}>
        Streamable HTTP 只读服务，共 {NEWS_AGENT_MCP_TOOLS.length} 个工具，支持任意 MCP 客户端直接接入。
      </Text>
      <View style={ctx.styles.chipRow}>
        {NEWS_AGENT_MCP_TOOLS.map((tool) => (
          <View key={tool} style={ctx.styles.badge}>
            <Text style={ctx.styles.badgeText}>{tool}</Text>
          </View>
        ))}
      </View>
      <CopyBlock {...ctx} label="MCP 地址" value={endpoint} copyKey="mcp-url" onOpenLink={ctx.onOpenLink} />
      <CopyBlock {...ctx} label="客户端配置片段" value={buildNewsAgentMcpConfig(origin)} copyKey="mcp-config" />
      <CopyBlock {...ctx} label="Claude Code 接入命令" value={buildNewsAgentMcpCli(origin)} copyKey="mcp-cli" />
      <CopyBlock {...ctx} label="tools/list 调用示例" value={buildNewsAgentMcpCurl(origin)} copyKey="mcp-curl" />
    </View>
  )
}

/** 订阅流面板：Atom / RSS / JSON 与 OPML。 */
export function NewsAgentRssPanel(ctx: PanelContext) {
  const { data, isLoading, error } = useNewsFeeds()
  const [format, setFormat] = useState<NewsFeedFormat>('atom')
  const linkList = useMemo(() => (data ? buildNewsFeedLinkList(data, format) : ''), [data, format])
  if (isLoading && !data) {
    return (
      <View style={ctx.styles.stateCard}>
        <Text style={ctx.styles.stateText}>正在加载订阅目录…</Text>
      </View>
    )
  }
  if (error || !data) {
    return (
      <View style={ctx.styles.stateCard}>
        <Text style={ctx.styles.stateText}>{error || '订阅目录加载失败'}</Text>
      </View>
    )
  }
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>多流订阅</Text>
      <Text style={ctx.styles.body}>
        {data.streams.length} 个内容流、{data.channels.items.length} 个频道、{data.topics.items.length} 个主题流。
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
        label="全部订阅地址"
        value={linkList}
        copyKey="rss-all"
      />
      <CopyBlock
        {...ctx}
        label="OPML 一键导入"
        value={newsFeedOpmlUrl(data, format)}
        copyKey="rss-opml"
        onOpenLink={ctx.onOpenLink}
      />
    </View>
  )
}

/** REST API 面板：接口清单、Markdown 短地址与发现入口。 */
export function NewsAgentApiPanel(ctx: PanelContext) {
  const origin = NEWS_AGENT_DEFAULT_ORIGIN
  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>REST API</Text>
      <Text style={ctx.styles.body}>
        全部匿名只读，返回 JSON 或 Markdown，适合脚本、机器人和其他智能体直接调用。
      </Text>
      {NEWS_AGENT_API_ROWS.map((row) => (
        <View key={row.key} style={ctx.styles.codeBlock}>
          <Text style={ctx.styles.code}>{row.path}</Text>
          <Text style={ctx.styles.meta}>{row.label}</Text>
        </View>
      ))}
      <CopyBlock
        {...ctx}
        label="最新资讯调用示例"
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
      {NEWS_AGENT_RESOURCE_LINKS.map((link) => (
        <View key={link.path} style={ctx.styles.codeBlock}>
          <View style={ctx.styles.cardHead}>
            <Text style={ctx.styles.sectionTitle}>{link.title}</Text>
            <Button
              variant="ghost"
              size="mini"
              onPress={() => ctx.onOpenLink(absoluteDiscoveryUrl(link.path, link.path))}
            >
              打开
            </Button>
          </View>
          <Text style={ctx.styles.meta}>{link.desc} · {link.path}</Text>
        </View>
      ))}
    </View>
  )
}

interface PlaygroundResult {
  status: number
  ms: number
  bytes: number
  body: string
}

/** 在线试跑区：直接匿名请求公开 Agent 接口并展示状态码、耗时和返回正文。 */
export function NewsAgentPlayground(ctx: PanelContext) {
  const [endpoint, setEndpoint] = useState<NewsAgentPlaygroundEndpoint>('latest')
  const [query, setQuery] = useState('OpenAI')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PlaygroundResult | null>(null)

  const run = async () => {
    const trimmed = query.trim()
    if (endpoint === 'search' && !trimmed) {
      setError('搜索端点需要填写关键词')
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
      setError(err instanceof Error ? err.message : '请求失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={ctx.styles.card}>
      <Text style={ctx.styles.sectionTitle}>在线试跑</Text>
      <View style={ctx.styles.chipRow}>
        {NEWS_AGENT_PLAYGROUND_ENDPOINTS.map((item) => (
          <OptionChip
            key={item.id}
            selected={endpoint === item.id}
            variant="soft"
            label={item.label}
            onPress={() => {
              setEndpoint(item.id)
              setError('')
            }}
          />
        ))}
      </View>
      {endpoint === 'search' ? (
        <TextField
          colorScheme={ctx.colorScheme}
          style={ctx.styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="输入搜索关键词"
          placeholderTextColor={ctx.styles.meta.color}
          autoCapitalize="none"
        />
      ) : null}
      <View style={ctx.styles.row}>
        <Button onPress={() => void run()} disabled={loading}>
          {loading ? '请求中…' : '发送请求'}
        </Button>
        <Text style={ctx.styles.meta}>GET {newsAgentPlaygroundPath(endpoint, query.trim())}</Text>
      </View>
      {error ? <Text style={ctx.styles.meta}>{error}</Text> : null}
      {result ? (
        <View style={ctx.styles.codeBlock}>
          <Text style={ctx.styles.meta}>
            HTTP {result.status} · {result.ms}ms · {result.bytes} 字节
          </Text>
          <Text style={ctx.styles.code}>{result.body}</Text>
          <CopyBlock {...ctx} label="返回正文" value={result.body} copyKey="playground-body" />
        </View>
      ) : null}
    </View>
  )
}

export function NewsAgentPanel({
  tab,
  ...ctx
}: PanelContext & { tab: NewsAgentTab }) {
  if (tab === 'skill') return <NewsAgentSkillPanel {...ctx} />
  if (tab === 'mcp') return <NewsAgentMcpPanel {...ctx} />
  if (tab === 'rss') return <NewsAgentRssPanel {...ctx} />
  return <NewsAgentApiPanel {...ctx} />
}

export { NEWS_AGENT_TABS }