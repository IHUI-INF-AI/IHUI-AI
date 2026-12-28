// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getAnswers, getAskById } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { AskDetailScreen as SharedAskDetailScreen, type AskDetailItem } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useRefreshOnFocus } from '../hooks'
import type { RootStackParamList } from '../navigation/RootNavigator'

type Route = RouteProp<RootStackParamList, 'AskDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** GET /api/asks/:id 的真实 data.ask 行(findAskById:带 authorName,不带 answers)。 */
interface ApiAskRow {
  id: string
  title: string
  content?: string | null
  authorName?: string | null
  viewCount?: number
  createdAt?: string
}

/** GET /api/asks/:id/answers 的列表行(findAskAnswers:authorName / isAccepted)。 */
interface ApiAnswerRow {
  id: string
  content?: string | null
  authorName?: string | null
  author?: { nickname?: string | null } | null
  isAccepted?: boolean | null
  createdAt?: string
}

export function AskDetailScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { id } = route.params
  const [ask, setAsk] = useState<AskDetailItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const { reloadKey, reload } = useReloadKey()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      // 接口回包是 { ask } + 独立 /answers 分页,和共享屏 AskDetailItem 不同形:
      // 旧写法把 { ask } 整包当 AskDetailItem 用,标题/正文/回答全空 —— 这里做一次显式归一。
      const [askRes, answersRes] = await Promise.all([
        getAskById(id),
        getAnswers(id, { page: 1, pageSize: 50 }),
      ])
      if (cancelled) return
      if (askRes.success && askRes.data) {
        const raw = (askRes.data as unknown as { ask?: ApiAskRow }).ask
        if (raw) {
          const list = answersRes.success
            ? ((answersRes.data?.list ?? []) as unknown as ApiAnswerRow[])
            : []
          setAsk({
            id: raw.id,
            title: raw.title,
            content: raw.content ?? '',
            author: raw.authorName ?? '',
            views: raw.viewCount ?? 0,
            createdAt: (raw.createdAt ?? '').slice(0, 10),
            answers: list.map((a) => ({
              id: a.id,
              author: a.authorName ?? a.author?.nickname ?? '',
              content: a.content ?? '',
              isAccepted: !!a.isAccepted,
              createdAt: (a.createdAt ?? '').slice(0, 10),
            })),
          })
        } else {
          setAsk(null)
          setError(t('askDetail.loadFailed'))
        }
      } else if (!askRes.success) {
        setAsk(null)
        setError(apiFailureToText(askRes, t('askDetail.loadFailed')))
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id, t, reloadKey])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新):bump reloadKey 让上面的 effect 重跑
  useRefreshOnFocus(reload)

  return (
    <SharedAskDetailScreen
      t={t}
      item={ask}
      loading={loading}
      error={error}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
