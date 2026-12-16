// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { avatarInitial as toAvatarInitial, toRankingRows } from '@ihui/shared'
import {
  RankingScreen as SharedRankingScreen,
  type RankingItem,
  type RankingRange,
} from '@ihui/rn-app'
import FullRankingList, { type FullRankingItem } from '../components/FullRankingList'
import BottomFigure from '../components/BottomFigure'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import {
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 积分榜数值格式(共享屏 amountFormatter 注入点;佣金榜由小程序端传 ¥ 格式) */
const formatRankingValue = (value: number): string => String(value)

/** 屏内频段词表 → 后端 period 词表(后端只认 day/week/month/total,range 只是别名) */
const RANGE_TO_PERIOD: Record<string, string> = {
  weekly: 'week',
  monthly: 'month',
  allTime: 'total',
}

/** 排行榜数据 → FullRankingItem(取昵称首字母作头像占位) */
function toFullRankingItems(items: RankingItem[]): FullRankingItem[] {
  return items.map((i) => ({
    id: i.id,
    rank: i.rank,
    nickname: i.nickname,
    value: i.points,
    avatarInitial: i.nickname ? toAvatarInitial(i.nickname) : undefined,
  }))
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
            avatar: row.avatar,
            points: row.points,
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
  const fullItems = useMemo<FullRankingItem[]>(() => toFullRankingItems(list), [list])

  /** 点击排名项 → 跳转排名详情页(对齐原版"列表页透传"模式,传完整 RankingItem) */
  const onItemPress = useCallback(
    (id: string) => {
      const item = list.find((i) => i.id === id)
      navigation.navigate('RankingDetail', { id, item })
    },
    [list, navigation],
  )

  return (
    <View style={shellStyles.root}>
      <ScrollView style={shellStyles.scroll} contentContainerStyle={shellStyles.scrollContent}>
        <View style={shellStyles.rankingWrap}>
          <FullRankingList
            items={fullItems}
            valueLabel={t('menu.sectionPoints')}
            onPress={onItemPress}
          />
        </View>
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
  rankingWrap: {
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacing.sm,
  } as const,
  bottomFigureWrap: { paddingTop: rnSpacing.lg } as const, // 横向留白已内聚于 BottomFigure(SIDE_INSET)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
