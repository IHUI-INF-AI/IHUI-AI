// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AssetsScreen — 原生个人资产总览。
 *
 * Web `/assets` 聚合账号、发布任务、素材、知识、记忆、收益六类读数；App 内不再内嵌 Web 页，
 * 用同一组接口取数并逐卡跳转到已有的原生能力屏。
 */

import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  fetchApi,
  getArtifacts,
  getBalance,
  listKnowledgeBases,
  listMemoryEntries,
} from '@ihui/api-client'
import { formatPrice } from '@ihui/shared/utils/format'
import { Loading, Tappable } from '@ihui/ui-native'
import { BackChevron } from '@ihui/rn-app'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { rnRadiusFor } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Target = 'PublishAccounts' | 'Publish' | 'Artifacts' | 'KnowledgeBaseList' | 'Memory' | 'Wallet'

interface AssetCard {
  key: string
  title: string
  value: string
  hint: string
  target: Target
}

type AccountsPayload =
  | Array<{ status?: string }>
  | { items?: Array<{ status?: string }>; list?: Array<{ status?: string }> }

interface StatsPayload {
  tasks?: { draft?: number; scheduled?: number; running?: number; failed?: number }
}

function accountList(data: AccountsPayload | undefined): Array<{ status?: string }> {
  if (!data) return []
  if (Array.isArray(data)) return data
  return data.items ?? data.list ?? []
}

export function AssetsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const insets = useSafeAreaInsets()
  const [loading, setLoading] = useState(true)
  const [cards, setCards] = useState<AssetCard[]>([])

  useEffect(() => {
    let cancelled = false
    void Promise.allSettled([
      fetchApiJson<AccountsPayload>('/api/publish/accounts/me'),
      fetchApiJson<StatsPayload>('/api/publish/stats?days=30'),
      getArtifacts({ page: 1, pageSize: 1 }),
      listKnowledgeBases({ page: 1, pageSize: 1 }),
      listMemoryEntries({}),
      getBalance(),
    ]).then(([accounts, stats, artifacts, knowledge, memory, wallet]) => {
      if (cancelled) return
      const next: AssetCard[] = []

      if (accounts.status === 'fulfilled') {
        const list = accountList(accounts.value)
        const active = list.filter((item) => item.status === 'active' || item.status === 'healthy').length
        next.push({
          key: 'accounts',
          title: '发布账号',
          value: String(list.length),
          hint: `${active} 个在线可用`,
          target: 'PublishAccounts',
        })
      }

      if (stats.status === 'fulfilled' && stats.value?.tasks) {
        const t = stats.value.tasks
        next.push({
          key: 'publish',
          title: '发布任务',
          value: String((t.draft ?? 0) + (t.scheduled ?? 0) + (t.running ?? 0) + (t.failed ?? 0)),
          hint: `草稿 ${t.draft ?? 0} / 待发 ${t.scheduled ?? 0} / 失败 ${t.failed ?? 0}`,
          target: 'Publish',
        })
      }

      if (artifacts.status === 'fulfilled' && artifacts.value.success) {
        next.push({
          key: 'artifacts',
          title: '素材产物',
          value: String(artifacts.value.data.total ?? 0),
          hint: '报告 / 图片 / 视频等',
          target: 'Artifacts',
        })
      }

      if (knowledge.status === 'fulfilled' && knowledge.value.success) {
        next.push({
          key: 'knowledge',
          title: '知识库',
          value: String(knowledge.value.data.total ?? 0),
          hint: '已收录的知识文档',
          target: 'KnowledgeBaseList',
        })
      }

      if (memory.status === 'fulfilled' && memory.value.success) {
        next.push({
          key: 'memory',
          title: '记忆',
          value: String((memory.value.data as { total?: number })?.total ?? 0),
          hint: '跨会话保留的长期记忆',
          target: 'Memory',
        })
      }

      if (wallet.status === 'fulfilled' && wallet.value.success) {
        const balance = wallet.value.data.balance ?? 0
        const frozen = wallet.value.data.frozenBalance ?? 0
        next.push({
          key: 'earnings',
          title: '收益余额',
          value: `¥${formatPrice(balance)}`,
          hint: `冻结 ¥${formatPrice(frozen)}`,
          target: 'Wallet',
        })
      }

      setCards(next)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const tk = tokens

  return (
    <View style={[styles.shell, { backgroundColor: tk.surface.bg, paddingTop: insets.top }]}>
      <View style={styles.head}>
        <BackChevron colorScheme={resolvedTheme} onPress={() => navigation.goBack()} label="我的资产" />
        <Text style={[styles.title, { color: tk.text.primary }]}>我的资产</Text>
        <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
          账号、任务、素材、知识、记忆、收益，一次看全
        </Text>
      </View>
      {loading ? (
        <View style={styles.center}>
          <Loading size={20} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在汇总资产…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {cards.map((card) => (
            <Tappable
              key={card.key}
              onPress={() => navigation.navigate(card.target as never)}
              style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.subtle }]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.secondary }]}>{card.title}</Text>
              <Text style={[styles.value, { color: tk.text.primary }]}>{card.value}</Text>
              <Text style={[styles.hint, { color: tk.text.secondary }]}>{card.hint}</Text>
            </Tappable>
          ))}
          <Text style={[styles.foot, { color: tk.text.secondary }]}>
            数字来自各域接口实时读数；显示 0 表示本次确实没有，不代表接口失败。
          </Text>
        </ScrollView>
      )}
    </View>
  )
}

async function fetchApiJson<T>(path: string): Promise<T> {
  const res = await fetchApi<T>(path)
  if (!res.success) throw new Error(res.error || '加载失败')
  return res.data
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 13 },
  list: { padding: 16, gap: 10 },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, padding: 16, gap: 4 },
  cardTitle: { fontSize: 13 },
  value: { fontSize: 28, fontWeight: '700' },
  hint: { fontSize: 12 },
  foot: { fontSize: 12, lineHeight: 18, marginTop: 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
})
