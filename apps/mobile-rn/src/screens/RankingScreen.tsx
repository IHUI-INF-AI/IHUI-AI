// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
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
import { rpx } from '../utils/rpx'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

type RankingUserRow = {
  id: string
  nickname: string | null
  avatar: string | null
  level?: number
}

type RankingPointsRow = {
  userId: string
  points: number
}

/** 共享屏 amountFormatter 注入点：积分榜只展示整数积分 */
const formatRankingValue = (value: number): string => String(value)

const RANGE_TO_PERIOD: Record<RankingRange, string> = {
  weekly: 'week',
  monthly: 'month',
  allTime: 'total',
}

/**
 * 积分排行榜 —— RN 宿主。
 *
 * 数据用两个已上线接口拼装：
 *  - `/ranking`          → 用户身份（昵称/头像/等级，按等级倒序）
 *  - `/ranking/users`    → 用户积分（userId/points，按周期取 week/month/total）
 * 旧实现只取 `/ranking` 并假设返回数组，接口实际是 `{ list, total }`，导致
 * `resp.data.map` 抛错、loading 永远不结束；此处一并修正并补齐积分映射。
 */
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
        const [usersResp, pointsResp] = await Promise.all([
          fetchApi<{ list: RankingUserRow[]; total: number }>('/ranking'),
          fetchApi<{ list: RankingPointsRow[]; period: string }>('/ranking/users', {
            params: { period: RANGE_TO_PERIOD[range], limit: 100 },
          }),
        ])
        if (!usersResp.success) throw new Error(usersResp.error)
        if (!pointsResp.success) throw new Error(pointsResp.error)

        const pointsByUser = new Map<string, number>()
        for (const row of pointsResp.data?.list ?? []) {
          pointsByUser.set(row.userId, Number(row.points ?? 0))
        }
        const uid = user?.id
        const rows: RankingItem[] = (usersResp.data?.list ?? [])
          .map((row) => ({
            id: row.id,
            rank: 0,
            nickname: row.nickname ?? '',
            avatar: row.avatar,
            points: pointsByUser.get(row.id) ?? 0,
            isMe: uid !== undefined && row.id === String(uid),
          }))
          .sort((a, b) => b.points - a.points)
          .map((row, index) => ({ ...row, rank: index + 1 }))

        setList(rows)
      } catch {
        setError(t('ranking.loadFailed'))
      } finally {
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

  const onItemPress = useCallback(
    (id: string) => {
      const item = list.find((i) => i.id === id)
      navigation.navigate('RankingDetail', { id, item })
    },
    [list, navigation],
  )

  return (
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
      showRanges
      showStudyHours={false}
      onItemPress={onItemPress}
      footer={
        list.length > 0 ? (
          <View style={shellStyles.bottomFigureWrap}>
            <BottomFigure height={120} />
          </View>
        ) : null
      }
    />
  )
}

const shellStyles = {
  bottomFigureWrap: { paddingTop: rpx(32) } as const, // 横向留白已内聚于 BottomFigure(SIDE_INSET)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
