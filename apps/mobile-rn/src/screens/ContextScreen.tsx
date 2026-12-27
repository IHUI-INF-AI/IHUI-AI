// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ContextScreen 上下文引擎概览(mobile-rn 端 wrapper)
 *
 * 2026-09-15 迁移:UI 与展示逻辑已下沉共享层 @ihui/rn-app ContextScreen,
 * 本 wrapper 仅保留平台特定职责:
 * - 数据:getContextCompressionStats 压缩统计(失败 Alert)+ searchContextMentions
 *   提及检索(400ms 防抖,对齐 AiWorldScreen 搜索模式)
 * - 导航:goBack;主题与 i18n 注入
 */
import { useCallback, useEffect, useState } from 'react'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  fetchApi,
  getContextCompressionStats,
  searchContextMentions,
  type ContextCompressionStats,
  type ContextMention,
} from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { ContextScreen as SharedContextScreen } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface GatewayBreakdownEntry {
  id: string
  at: string
  model: string
  agent: string
  endpoint: string
  totalTokens: number
  score: number
  labels: string[]
}

interface GatewayBreakdownAgent {
  agent: string
  requests: number
  avgTokens: number
  maxTokens: number
  score: number
  labels: string[]
}

interface GatewayBreakdownData {
  entries: GatewayBreakdownEntry[]
  agents: GatewayBreakdownAgent[]
  maxEntries?: number
}

export function ContextScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [stats, setStats] = useState<ContextCompressionStats | null>(null)
  const [query, setQuery] = useState('')
  const [mentions, setMentions] = useState<ContextMention[]>([])
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [gatewayBreakdown, setGatewayBreakdown] = useState<GatewayBreakdownData | null>(null)
  const [gatewayLoading, setGatewayLoading] = useState(false)
  const [gatewayError, setGatewayError] = useState<string | null>(null)

  const loadGatewayBreakdown = useCallback(async () => {
    setGatewayLoading(true)
    setGatewayError(null)
    try {
      const res = await fetchApi<GatewayBreakdownData>('/api/developer/relay/context-breakdown')
      if (!res.success) throw new Error(res.error || '加载上下文拆解失败')
      setGatewayBreakdown(res.data ?? null)
    } catch (e) {
      setGatewayError(toFriendlyOr(e, '加载上下文拆解失败'))
    } finally {
      setGatewayLoading(false)
    }
  }, [])

  const loadStats = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getContextCompressionStats()
      if (!res.success || !res.data) throw new Error(res.error)
      setStats(res.data)
    } catch {
      appAlert(t('context.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void loadStats()
    void loadGatewayBreakdown()
  }, [loadStats, loadGatewayBreakdown])

  // 提及检索:400ms 防抖(对齐 AiWorldScreen 搜索模式)
  useEffect(() => {
    const timer = setTimeout(() => {
      void (async () => {
        setSearching(true)
        try {
          const res = await searchContextMentions({ q: query.trim() || undefined, limit: 20 })
          setMentions(res.success && res.data ? res.data.mentions : [])
        } catch {
          setMentions([])
        } finally {
          setSearching(false)
        }
      })()
    }, 400)
    return () => clearTimeout(timer)
  }, [query])

  return (
    <SharedContextScreen
      t={t}
      stats={stats}
      loading={loading}
      searching={searching}
      query={query}
      onQueryChange={setQuery}
      mentions={mentions}
      onRetry={() => {
        void loadStats()
        void loadGatewayBreakdown()
      }}
      gatewayBreakdown={gatewayBreakdown}
      gatewayBreakdownLoading={gatewayLoading}
      gatewayBreakdownError={gatewayError}
      onRefreshGatewayBreakdown={() => void loadGatewayBreakdown()}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
