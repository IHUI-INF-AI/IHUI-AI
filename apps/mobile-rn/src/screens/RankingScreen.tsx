// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { toRankingRows } from '@ihui/shared'
import { formatZhihui } from '@ihui/shared/utils/format'
import {
  RankingScreen as SharedRankingScreen,
  type RankingItem,
  type RankingRange,
} from '@ihui/rn-app'
import BottomFigure from '../components/BottomFigure'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 积分榜数值格式(共享屏 amountFormatter 注入点;佣金榜由小程序端传 ¥ 格式) */
const formatRankingValue = (value: number): string => formatZhihui(value)

/** 屏内频段词表 → 后端 period 词表(后端只认 day/week/month/total,range 只是别名) */
const RANGE_TO_PERIOD: Record<string, string> = {
  weekly: 'week',
  monthly: 'month',
  allTime: 'total',
}

export function RankingScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { user } = useAuth()
  const navigation = useNavigation<NavigationProp>()
  const [range, setRange] = useState<RankingRange>('weekly')
  const [list, setList] = useState<RankingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true)
      else setLoading(true)
      setError('')
      try {
        // 2026-12-16 真机实测修正:接口是 `/ranking/users`(period 词表),响应是信封 `{ list }`。
        // 旧实现打 `/ranking`(小程序兼容路由,回的是 100 个用户、无积分无排名)且把信封当数组
        // `.map` ⇒ async 里抛 TypeError、`loading` 永不落地 ⇒ 排行榜永久骨架屏。
        // 归一化统一走 @ihui/shared toRankingRows(与 Web 端同一份),这里不再自写字段兼容。
        const resp = await fetchApi<unknown>('/ranking/users', {
          params: { period: RANGE_TO_PERIOD[range] ?? 'total', limit: 50 },
        })
        if (!resp.success) {
          setError(t('ranking.loadFailed'))
          return
        }
        const uid = user?.id
        setList(
          toRankingRows(resp.data).map((row) => ({
            id: row.id,
            rank: row.rank,
            nickname: row.nickname,
            avatar: resolveContentCoverUrl(row.avatar) ?? null,
            points: row.points,
            level: row.level ?? undefined,
            isMe: uid !== undefined && row.id === String(uid),
          })),
        )
      } catch {
        setError(t('ranking.loadFailed'))
      } finally {
        // 无论是接口失败、字段缺失还是解析抛错,都必须让加载态落地,宁可显示错误态也不留死骨架
        setLoading(false)
        setRefreshing(false)
      }
    },
    [range, t, user?.id],
  )

  useEffect(() => {
    void load()
  }, [load])

  const onSelectRange = (next: RankingRange) => {
    if (next === range) return
    setRange(next)
  }

  const top3 = list.slice(0, 3)
  const rest = list.slice(3)

  /** 点击名次 → 排名详情页(把整条 RankingItem 透传,详情页不必再回查列表) */
  const onItemPress = useCallback(
    (pressed: RankingItem) => {
      navigation.navigate('RankingDetail', { id: pressed.id, item: pressed })
    },
    [navigation],
  )

  return (
    <View style={shellStyles.root}>
      <ScrollView style={shellStyles.scroll} contentContainerStyle={shellStyles.scrollContent}>
        {/* 2026-12-16:原实现把 FullRankingList(全量名次表)摆在共享屏之前,
            真机上是「先是一屏没有标题的名次列表,页头/周榜切换/前三甲反而在下面」,
            且与共享屏的 rest 列表把同一批人渲染两遍。Web 端只渲染共享屏(基准形态),
            这里对齐 Web:只留共享屏 + 底部推广图,删掉重复的全量列表。 */}
        <SharedRankingScreen
          t={t}
          top3={top3}
          rest={rest}
          range={range}
          onSelectRange={onSelectRange}
          loading={loading}
          refreshing={refreshing}
          error={error}
          onRefresh={() => load(true)}
          onBack={() => navigation.goBack()}
          onRetry={() => {
            void load()
          }}
          onItemPress={onItemPress}
          colorScheme={resolvedTheme}
          title={t('ranking.title')}
          amountFormatter={formatRankingValue}
          showRanges={true}
          showStudyHours={true}
        />
        {/* BottomFigure 底部装饰图(对齐 Uniapp BottomFigure/index.vue) */}
        <View style={shellStyles.bottomFigureWrap}>
          <BottomFigure height={120} />
        </View>
      </ScrollView>
    </View>
  )
}

const shellStyles = {
  root: { flex: 1 } as const,
  scroll: { flex: 1 } as const,
  scrollContent: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  } as const,
  bottomFigureWrap: { paddingTop: rnSpacing.lg } as const, // 横向留白已内聚于 BottomFigure(SIDE_INSET)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
