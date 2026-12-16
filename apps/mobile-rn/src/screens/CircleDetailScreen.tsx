// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { t as tStatic } from '../i18n'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import {
  CircleDetailScreen as SharedCircleDetailScreen,
  type CircleDetailItem,
  type CirclePostItem,
} from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useRefreshOnFocus } from '../hooks'
import { Tappable } from '@ihui/ui-native'

interface ApiCircle {
  id: string
  name: string
  description: string
  memberCount: number
  postCount: number
  isJoined: boolean
  createdAt?: string
}

interface ApiPost {
  id: string
  title: string
  content?: string | null
  authorName?: string | null
  replyCount: number
  createdAt: string
}

interface CircleRes {
  circle: ApiCircle
}

interface PostsRes {
  list: ApiPost[]
  total: number
}

type Route = RouteProp<RootStackParamList, 'CircleDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function CircleDetailScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { id } = route.params
  const [circle, setCircle] = useState<CircleDetailItem | null>(null)
  const [posts, setPosts] = useState<CirclePostItem[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [postsError, setPostsError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)

  const load = useCallback(async () => {
    setError('')
    setPostsError('')
    try {
      const [circleRes, postsRes] = await Promise.all([
        fetchApi<CircleRes>(`/api/circles/${encodeURIComponent(id)}`),
        fetchApi<PostsRes>(`/api/circles/${encodeURIComponent(id)}/posts`, {
          params: { page: 1, pageSize: 20 },
        }),
      ])
      if (circleRes.success) {
        const circlePayload = circleRes.data?.circle
        if (circlePayload) {
          setCircle({ ...circlePayload, createdAt: circlePayload.createdAt ?? '' })
        } else {
          setError(apiFailureToText(circleRes, t('circleDetail.loadFailed')))
        }
      } else {
        setError(apiFailureToText(circleRes, t('circleDetail.loadFailed')))
      }
      if (postsRes.success && postsRes.data) {
        setPosts(postsRes.data.list ?? [])
      } else {
        setPosts([])
        setPostsError(apiFailureToText(postsRes, t('circleDetail.loadFailed')))
      }
    } catch {
      setError(t('circleDetail.loadFailed'))
      setPostsError(t('circleDetail.loadFailed'))
    } finally {
      setLoading(false)
      setPostsLoading(false)
    }
  }, [id, t])

  useEffect(() => {
    void load()
  }, [load])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新;首次挂载由上面的 useEffect 负责)
  useRefreshOnFocus(load)

  const onJoin = async () => {
    if (!circle || joining) return
    setJoining(true)
    const res = await fetchApi<void>(`/api/circles/${encodeURIComponent(id)}/join`, {
      method: 'POST',
    })
    setJoining(false)
    if (res.success) {
      setCircle({ ...circle, isJoined: true, memberCount: circle.memberCount + 1 })
    } else {
      setError(apiFailureToText(res, t('common.failed')))
    }
  }

  const onLeave = async () => {
    if (!circle || joining) return
    setJoining(true)
    const res = await fetchApi<void>(`/api/circles/${encodeURIComponent(id)}/leave`, {
      method: 'POST',
    })
    setJoining(false)
    if (res.success) {
      setCircle({ ...circle, isJoined: false, memberCount: Math.max(0, circle.memberCount - 1) })
    } else {
      setError(apiFailureToText(res, t('common.failed')))
    }
  }

  return (
    <View style={styles.container}>
      <SharedCircleDetailScreen
        t={t}
        item={circle}
        loading={loading}
        error={error}
        onJoin={onJoin}
        onLeave={onLeave}
        onPressPost={() =>
          navigation.navigate('CirclePost', {
            circleId: circle?.id ?? id,
            circleName: circle?.name,
          })
        }
        onPressMembers={() => navigation.navigate('CircleMember', { circleId: circle?.id ?? id })}
        onBack={() => navigation.goBack()}
        posts={posts}
        postsLoading={postsLoading}
        postsError={postsError}
        onRetry={() => {
          void load()
        }}
        colorScheme={resolvedTheme}
      />
      {/* 群聊入口(孤儿路由修复:CircleChat 注册无入口,圈子详情补挂)
          守门 131 改型:chatBtn 无边距、内容自定高 ⇒ 外层不设 style(通栏宽/命中盒不变),
          行盒 + pressed 淡出落内层数组形态。 */}
      <Tappable
        onPress={() =>
          navigation.navigate('CircleChat', {
            circleId: circle?.id ?? id,
            name: circle?.name ?? '',
          })
        }
        accessibilityRole="button"
        accessibilityLabel={t('aiGroup.detailEnter')}
      >
        {({ pressed }) => (
          <View style={[styles.chatBtn, pressed ? styles.chatBtnPressed : null]}>
            <Text style={styles.chatBtnText}>{tStatic('uiText.enterGroupChat')}</Text>
          </View>
        )}
      </Tappable>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  chatBtn: {
    paddingVertical: rnSpacing['md-loose'],
    paddingHorizontal: rnSpacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBtnPressed: {
    opacity: 0.6,
  },
  chatBtnText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brandAccent.deep,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
