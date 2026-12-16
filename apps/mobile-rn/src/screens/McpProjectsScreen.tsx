// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * McpProjectsScreen — MCP 项目管理(原生)。
 *
 * 对应 Web `/mcp-projects`:三档 = 服务器 / 工具 / Prompt。
 * 同源端点 `/api/ai/mcp/servers`、`/servers/:id/tools`、`/prompts`;
 * 连接/断开走 `/servers/:id/connect|disconnect`。不内嵌 WebView。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Tappable, Loading } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type TabKey = 'servers' | 'tools' | 'prompts'

interface McpServer {
  id: string
  name: string
  url: string
  transport: 'stdio' | 'sse' | 'http'
  status: 'connected' | 'disconnected'
}

interface McpTool {
  name: string
  description?: string
  inputSchema?: { required?: string[]; properties?: Record<string, unknown> }
}

interface McpPrompt {
  name: string
  description?: string
  arguments?: Array<{ name: string; required?: boolean; description?: string }>
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'servers', label: '服务器' },
  { key: 'tools', label: '工具' },
  { key: 'prompts', label: 'Prompt' },
]

export function McpProjectsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [tab, setTab] = useState<TabKey>('servers')
  const [servers, setServers] = useState<McpServer[]>([])
  const [tools, setTools] = useState<McpTool[]>([])
  const [prompts, setPrompts] = useState<McpPrompt[]>([])
  const [activeServer, setActiveServer] = useState<McpServer | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadServers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<McpServer[]>('/api/ai/mcp/servers')
      if (!res.success) throw new Error(res.error || 'MCP 服务器加载失败')
      const list = Array.isArray(res.data) ? res.data : []
      setServers(list)
      setActiveServer((prev) => prev ?? list[0] ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadServers()
  }, [loadServers])

  const loadTools = useCallback(async (server: McpServer) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<McpTool[]>(`/api/ai/mcp/servers/${server.id}/tools`)
      if (!res.success) throw new Error(res.error || '工具清单加载失败')
      setTools(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setTools([])
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadPrompts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchApi<McpPrompt[]>('/api/ai/mcp/prompts')
      if (!res.success) throw new Error(res.error || 'Prompt 清单加载失败')
      setPrompts(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setPrompts([])
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'tools' && activeServer) void loadTools(activeServer)
    if (tab === 'prompts') void loadPrompts()
  }, [tab, activeServer, loadTools, loadPrompts])

  const toggleServer = useCallback(
    async (server: McpServer) => {
      const action = server.status === 'connected' ? 'disconnect' : 'connect'
      setBusy(server.id)
      setError(null)
      try {
        const res = await fetchApi<McpServer>(`/api/ai/mcp/servers/${server.id}/${action}`, {
          method: 'POST',
        })
        if (!res.success) throw new Error(res.error || '操作失败')
        await loadServers()
      } catch (e) {
        setError(e instanceof Error ? e.message : '操作失败')
      } finally {
        setBusy(null)
      }
    },
    [loadServers],
  )

  return (
    <PageShell
      title="MCP 项目"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          管理本账号接入的 MCP 服务器，查看各服务器暴露的工具与 Prompt。
        </Text>

        <View style={styles.tabRow}>
          {TABS.map((item) => {
            const active = item.key === tab
            return (
              <Tappable
                key={item.key}
                onPress={() => setTab(item.key)}
                style={[
                  styles.chip,
                  {
                    borderWidth: 1,
                    backgroundColor: active ? tk.brand.cta : tk.surface.card,
                    borderColor: active ? tk.brand.cta : tk.stroke.default,
                  },
                ]}
              >
                <Text style={{ color: active ? tk.brand.ctaForeground : tk.text.primary }}>
                  {item.label}
                </Text>
              </Tappable>
            )
          })}
        </View>

        {error ? (
          <View
            style={[
              styles.banner,
              { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT },
            ]}
          >
            <Text style={{ color: tk.danger.DEFAULT }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}

        {tab === 'servers' ? (
          <View style={styles.list}>
            {servers.length === 0 && !loading ? (
              <Text style={{ color: tk.text.secondary }}>还没有接入 MCP 服务器。</Text>
            ) : null}
            {servers.map((server) => {
              const connected = server.status === 'connected'
              return (
                <View
                  key={server.id}
                  style={[
                    styles.card,
                    {
                      borderWidth: 1,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.default,
                    },
                  ]}
                >
                  <View style={styles.headRow}>
                    <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                      {server.name}
                    </Text>
                    <Text style={{ color: connected ? tk.success.deepText : tk.text.tertiary }}>
                      {connected ? '已连接' : '未连接'}
                    </Text>
                  </View>
                  <Text style={[styles.meta, { color: tk.text.tertiary }]} numberOfLines={1}>
                    {server.transport.toUpperCase()} · {server.url}
                  </Text>
                  <View style={styles.actionRow}>
                    <Tappable
                      onPress={() => void toggleServer(server)}
                      style={[styles.action, { borderWidth: 1, borderColor: tk.stroke.default }]}
                    >
                      <Text style={{ color: tk.text.primary }}>
                        {busy === server.id ? '处理中…' : connected ? '断开' : '连接'}
                      </Text>
                    </Tappable>
                    <Tappable
                      onPress={() => {
                        setActiveServer(server)
                        setTab('tools')
                      }}
                      style={[styles.action, { borderWidth: 1, borderColor: tk.stroke.default }]}
                    >
                      <Text style={{ color: tk.text.primary }}>看工具</Text>
                    </Tappable>
                  </View>
                </View>
              )
            })}
          </View>
        ) : null}

        {tab === 'tools' ? (
          <View style={styles.list}>
            <Text style={{ color: tk.text.secondary }}>
              当前服务器：{activeServer ? activeServer.name : '未选择'}
            </Text>
            {servers.length > 1
              ? servers.map((server) => (
                  <Tappable
                    key={server.id}
                    onPress={() => setActiveServer(server)}
                    style={[
                      styles.chip,
                      {
                        borderWidth: 1,
                        backgroundColor:
                          server.id === activeServer?.id ? tk.brand.cta : tk.surface.card,
                        borderColor:
                          server.id === activeServer?.id ? tk.brand.cta : tk.stroke.default,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color:
                          server.id === activeServer?.id ? tk.brand.ctaForeground : tk.text.primary,
                      }}
                    >
                      {server.name}
                    </Text>
                  </Tappable>
                ))
              : null}
            {tools.length === 0 && !loading ? (
              <Text style={{ color: tk.text.secondary }}>该服务器暂未暴露工具。</Text>
            ) : null}
            {tools.map((tool) => (
              <View
                key={tool.name}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.default,
                  },
                ]}
              >
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{tool.name}</Text>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>
                  {tool.description || '无描述'}
                </Text>
                {tool.inputSchema?.required?.length ? (
                  <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                    必填参数：{tool.inputSchema.required.join('、')}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {tab === 'prompts' ? (
          <View style={styles.list}>
            {prompts.length === 0 && !loading ? (
              <Text style={{ color: tk.text.secondary }}>暂无 Prompt 模板。</Text>
            ) : null}
            {prompts.map((prompt) => (
              <View
                key={prompt.name}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.default,
                  },
                ]}
              >
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{prompt.name}</Text>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>
                  {prompt.description || '无描述'}
                </Text>
                {prompt.arguments?.length ? (
                  <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                    参数：{prompt.arguments.map((arg) => arg.name).join('、')}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        <Tappable
          onPress={() => {
            if (tab === 'tools' && activeServer) void loadTools(activeServer)
            else if (tab === 'prompts') void loadPrompts()
            else void loadServers()
          }}
          style={[
            styles.action,
            { borderWidth: 1, backgroundColor: tk.surface.muted, borderColor: tk.stroke.default },
          ]}
        >
          <Text style={{ color: tk.text.primary }}>刷新</Text>
        </Tappable>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  chip: {
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  list: { gap: rnSpacing.sm },
  card: { borderRadius: rnRadius.lg, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  headRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  meta: { fontSize: rnType.bodySm.size },
  actionRow: { flexDirection: 'row', gap: rnSpacing.xs, marginTop: rnSpacing['2xs'] },
  action: {
    alignItems: 'center',
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
