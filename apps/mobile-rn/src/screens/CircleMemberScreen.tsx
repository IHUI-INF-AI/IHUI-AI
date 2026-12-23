// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { CircleMemberScreen as SharedCircleMemberScreen, type CircleMemberItem } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

interface ApiMember {
  id: string
  /** 后端 SELECT 直出 snake_case 行(circles.ts:cm.id, cm.user_id, ...),user_id 才能跳用户主页 */
  user_id?: string
  nickname: string
  avatar?: string
  role: 'owner' | 'admin' | 'member'
  joinedAt?: string
  created_at?: string
}

type Route = RouteProp<RootStackParamList, 'CircleMember'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function CircleMemberScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  // 深链 /student/my-circles 无参数段，直接解构 undefined 会抛 TypeError 并把整屏打成空白
  // （实测 Android 16 上白屏后 back 也回不来）。这里按"缺参即空态"处理。
  const { circleId } = (route.params ?? {}) as { circleId?: string }
  const [items, setItems] = useState<CircleMemberItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    if (!circleId) {
      setError(t('circleMember.loadFailed'))
      setLoading(false)
      setRefreshing(false)
      return
    }
    try {
      /** 后端回 success({ list, total, page, pageSize }),整串信封不是数组 —— 按数组读会得到空列表。 */
      const res = await fetchApi<{ list: ApiMember[]; total: number }>(
        `/api/circles/${encodeURIComponent(circleId)}/members`,
        // 该路由 querystring 的 pageSize 默认 20,而本屏没有分页器 ⇒ 显式取到 schema 允许的上限
        { params: { pageSize: 100 } },
      )
      if (res.success) {
        setItems(
          (res.data?.list ?? []).map((m) => ({
            // 成员行的 id 是 circle_members 主键,不是 user id;点击要跳用户主页,
            // 所以列表键与 onPressItem 的载荷统一用 user_id(缺失时回落行 id 兜底)。
            id: m.user_id || m.id,
            name: m.nickname,
            avatar: resolveContentCoverUrl(m.avatar),
            role: m.role,
            joinedAt: m.created_at ?? m.joinedAt ?? '',
          })),
        )
      } else {
        setError(apiFailureToText(res, t('circleMember.loadFailed')))
      }
    } catch {
      setError(t('circleMember.loadFailed'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [circleId, t])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <SharedCircleMemberScreen
      t={t}
      items={items}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={() => {
        setRefreshing(true)
        void load()
      }}
      onPressItem={(memberId) => navigation.navigate('UserPublic', { userId: memberId })}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
