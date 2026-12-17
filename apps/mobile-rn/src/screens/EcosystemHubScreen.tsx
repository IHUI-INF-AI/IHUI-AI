// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * EcosystemHubScreen — 生态聚合入口（原生）。
 *
 * 对应 Web `/ecosystem`：把并列的能力市场收敛成一个入口。Web 侧是
 * `apps/web/src/components/ecosystem/ecosystem-hub.tsx` + `expert-packs.ts` 的 MARKETS 表。
 * 本屏只列 RN 真有原生屏的那几个市场（点了就跳，不放假入口），
 * 每个入口都显示该市场当前的条目数（现取，与 web 概览同源）。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Refreshable, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface HubEntry {
  key: string
  title: string
  desc: string
  route: 'AiSkill' | 'McpStore' | 'Connectors' | 'AgentMarket' | 'ExpertPacks'
}

const ENTRIES: readonly HubEntry[] = [
  { key: 'aiSkills', title: 'AI 技能', desc: '可挂载到智能体上的技能包', route: 'AiSkill' },
  {
    key: 'mcpStore',
    title: 'MCP 商店',
    desc: 'Model Context Protocol 工具与数据源',
    route: 'McpStore',
  },
  { key: 'connectors', title: '连接器', desc: '第三方服务授权接入', route: 'Connectors' },
  { key: 'agents', title: '智能体市场', desc: '可直接使用的现成智能体', route: 'AgentMarket' },
  { key: 'expertPacks', title: '专家包', desc: '按角色打包的专家能力合集', route: 'ExpertPacks' },
]

export function EcosystemHubScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const probes: [string, string][] = [
      ['aiSkills', '/api/ai-skills?pageSize=1'],
      ['mcpStore', '/api/mcp-servers?pageSize=1'],
      ['connectors', '/api/connectors'],
      ['agents', '/api/agents?pageSize=1'],
    ]
    const next: Record<string, number | null> = {}
    await Promise.all(
      probes.map(async ([key, path]) => {
        try {
          const res = await fetchApi<unknown>(path)
          if (!res.success) {
            next[key] = null
            return
          }
          const box = res.data as { total?: number; entries?: unknown[]; list?: unknown[] } | null
          if (typeof box?.total === 'number') next[key] = box.total
          else if (Array.isArray(box?.entries)) next[key] = box.entries.length
          else if (Array.isArray(box?.list)) next[key] = box.list.length
          else next[key] = null
        } catch {
          next[key] = null
        }
      }),
    )
    setCounts(next)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const card = {
    borderWidth: STROKE_WIDTH.base,
    backgroundColor: tk.surface.card,
    borderColor: tk.stroke.default,
  }

  return (
    <PageShell
      title="生态聚合"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={loading} onRefresh={() => void load()} />}
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="生态聚合"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>
          把并列的多个能力市场收成一个入口：技能、MCP、连接器、智能体、专家包，点进去就是原生列表。
        </Text>
        {ENTRIES.map((entry) => (
          <Tappable
            key={entry.key}
            onPress={() => navigation.navigate(entry.route as never)}
            style={[styles.card, card]}
          >
            <View style={styles.cardHead}>
              <Text
                style={{
                  color: tk.text.primary,
                  fontSize: rnType.body.size,
                  lineHeight: rnType.body.lineHeight,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {entry.title}
              </Text>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                {counts[entry.key] === null || counts[entry.key] === undefined
                  ? ''
                  : `${counts[entry.key]} 个`}
              </Text>
            </View>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              {entry.desc}
            </Text>
          </Tappable>
        ))}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing['2xs'], padding: rnSpacing.md },
  cardHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
