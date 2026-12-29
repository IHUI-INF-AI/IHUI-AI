// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 变现路径（mobile-rn 宿主，2026-12-17 立）。
 *
 * 屏体在 `@ihui/rn-app`：三格真数、最近交付物选主推、变现方案、上架草案 + 检查清单、
 * 复制草案、带去上架页预填、上架后每天 20:00 跟进提醒，判据全在 `@ihui/shared/master`。
 * 宿主只接取数与动作：产物库 / 我的上架 / 生成草案 / 剪贴板 / 导航。
 */
import { useCallback, useState } from 'react'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import {
  draftToText,
  normalizeListingMetrics,
  parseArtifactSummary,
  parseMarketSummary,
  type ArtifactSummary,
  type ListingDraft,
  type ListingMetricsStore,
  type LoadState,
  type MarketSummary,
} from '@ihui/shared/master'
import {
  MasterMonetizeScreen as SharedMasterMonetizeScreen,
  useMasterLedgerRemote,
} from '@ihui/rn-app'

import { masterChatRequest as request } from '../utils/master-chat-bridge'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { copyText } from '../lib/clipboard-copy'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function MasterMonetizeScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const { ledger, refresh: refreshLedger } = useMasterLedgerRemote(request)
  const [artifacts, setArtifacts] = useState<LoadState<ArtifactSummary>>({ status: 'loading' })
  const [market, setMarket] = useState<LoadState<MarketSummary>>({ status: 'loading' })
  const [metrics, setMetrics] = useState<LoadState<ListingMetricsStore>>({ status: 'loading' })
  const [refreshing, setRefreshing] = useState(false)

  const loadExtras = useCallback(async () => {
    setRefreshing(true)
    setArtifacts({ status: 'loading' })
    setMarket({ status: 'loading' })
    setMetrics({ status: 'loading' })
    const [artifactsRes, marketRes, metricsRes] = await Promise.all([
      fetchApi<unknown>('/api/artifacts', { params: { page: 1, pageSize: 6 } }).catch(() => null),
      fetchApi<unknown>('/api/agents/my', { params: { page: 1, pageSize: 100 } }).catch(() => null),
      fetchApi<{ store?: unknown }>('/api/master/monetize-metrics').catch(() => null),
    ])
    setArtifacts(
      artifactsRes && artifactsRes.success
        ? { status: 'ok', data: parseArtifactSummary(artifactsRes.data) }
        : { status: 'error' },
    )
    setMarket(
      marketRes && marketRes.success
        ? { status: 'ok', data: parseMarketSummary(marketRes.data) }
        : { status: 'error' },
    )
    setMetrics(
      metricsRes && metricsRes.success
        ? { status: 'ok', data: normalizeListingMetrics(metricsRes.data?.store) }
        : { status: 'error' },
    )
    setRefreshing(false)
  }, [])

  const onSaveMetric = useCallback(
    async (store: ListingMetricsStore): Promise<ListingMetricsStore | null> => {
      try {
        const res = await fetchApi<{ store?: unknown }>('/api/master/monetize-metrics', {
          method: 'PUT',
          body: JSON.stringify({ store }),
        })
        if (!res.success) return null
        return normalizeListingMetrics(res.data?.store)
      } catch {
        return null
      }
    },
    [],
  )

  const refreshAll = useCallback(() => {
    refreshLedger()
    void loadExtras()
  }, [loadExtras, refreshLedger])

  useFocusEffect(
    useCallback(() => {
      refreshLedger()
      void loadExtras()
    }, [loadExtras, refreshLedger]),
  )

  const onGenerateDraft = useCallback(
    async (input: {
      artifacts?: Array<{ name: string; kind?: string }>
      focusName?: string
      staffTotal?: number
      published?: number
      pending?: number
    }): Promise<ListingDraft | null> => {
      const res = await fetchApi<{ draft?: ListingDraft | null }>('/api/master/monetize-draft', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      if (!res.success) throw new Error('generate-failed')
      return res.data?.draft ?? null
    },
    [],
  )

  const onCopyDraft = useCallback(async (text: string): Promise<boolean> => copyText(text), [])

  const onGoCreateWithDraft = useCallback(
    (draft: ListingDraft) => {
      // 手机端上架页表单只有名称与简介两栏：整份草案先复制进剪贴板，名称与简介直接带入；
      // 定价依据、发布文案与交付清单不会丢，粘贴到描述或备注里即可。
      copyText(draftToText(draft, t))
      navigation.navigate('AgentCreate', {
        prefill: { name: draft.title, description: draft.summary, remark: draftToText(draft, t) },
      })
    },
    [navigation, t],
  )

  return (
    <SharedMasterMonetizeScreen
      colorScheme={resolvedTheme}
      ledger={ledger}
      artifacts={artifacts}
      market={market}
      metrics={metrics}
      loading={refreshing}
      onRefresh={refreshAll}
      onBack={() => navigation.goBack()}
      onSaveMetric={onSaveMetric}
      onGenerateDraft={onGenerateDraft}
      onCopyDraft={onCopyDraft}
      onGoCreateWithDraft={onGoCreateWithDraft}
      onAskMaster={(text) =>
        navigation.navigate('Master', { prefill: text, prefillToken: Date.now() })
      }
      onOpenArtifacts={() => navigation.navigate('Artifacts')}
      onOpenAgents={() => navigation.navigate('MyAgents')}
      onOpenPublish={() => navigation.navigate('PublishNew')}
      onOpenEarnings={() => navigation.navigate('EarningsHub')}
      onOpenDistribution={() => navigation.navigate('Distribution')}
      testID="master-monetize-screen"
    />
  )
}

export default MasterMonetizeScreen
