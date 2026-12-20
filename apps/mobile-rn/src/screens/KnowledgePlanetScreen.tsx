// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 对齐说明(本次 coursePlanet 对齐任务):
 * - 历史项目 pagesA/coursePlanet/index.vue 的完整结构(CourseCarousel + MoreTitles×3
 *   + Menu + 双 tab 课程列表 + UpToDate)由 CoursePlanetScreen.tsx 承载(命名与路由一致)。
 * - 本页为知识星球资讯列表页(对应历史项目 tabbar 知识星球页),与 coursePlanet 的
 *   "课程分类区段头"语义不符,故不接入 MoreTitles;仅按任务要求接入
 *   components/common/Loading(对齐原项目 common/Loading 全屏 loading-mask 语义)。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { StyleSheet, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useI18n } from '../i18n'
import { KnowledgePlanetScreen as SharedKnowledgePlanetScreen } from '@ihui/rn-app'
import { fetchApi } from '@ihui/api-client'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import Loading from '../components/common/Loading'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

// 知识星球资讯列表(api 层 miniapp-compat 路由,返回 { list, total };旧路径 /resource/getKnowledgePlanet 已下线 404)
// 分页参数与 web 同源(apps/web/app/(main)/knowledge-planet/page.tsx:41),不传则落后端默认档。
const API_PATH = '/api/knowledge-planet/news?page=1&pageSize=20'
const INFO_API_PATH = '/api/knowledge-planet/info'

/** GET /knowledge-planet/info 的真实回包字段(routes/miniapp-compat-routes.ts:1644-1658) */
interface PlanetInfo {
  name: string
  memberCount: number
  description: string
}

function toTimestamp(time: string | number | undefined): number {
  if (time === undefined || time === null) return Date.now()
  if (typeof time === 'number') {
    return time < 1e12 ? time * 1000 : time
  }
  const parsed = Date.parse(time)
  return Number.isNaN(parsed) ? Date.now() : parsed
}

export function KnowledgePlanetScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [items, setItems] = useState<
    { id: string; title: string; cover?: string; summary?: string; createdAt: number }[]
  >([])
  const [planet, setPlanet] = useState<PlanetInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [res, infoRes] = await Promise.all([
        fetchApi<{
          list: {
            id: string | number
            title: string
            summary?: string | null
            coverImage?: string | null
            createdAt?: string | number
          }[]
          total: number
        }>(API_PATH),
        fetchApi<PlanetInfo>(INFO_API_PATH),
      ])
      if (!res.success) throw apiFailureToError(res)
      // 星球信息轴独立降级:取不到只不渲染头卡,不得连带把已取到的列表判成加载失败
      setPlanet(infoRes.success && infoRes.data ? infoRes.data : null)
      const rawList = res.data?.list ?? []
      setItems(
        rawList.map((raw) => ({
          id: String(raw.id),
          title: raw.title,
          cover: raw.coverImage ?? undefined,
          summary: raw.summary ?? undefined,
          createdAt: toTimestamp(raw.createdAt),
        })),
      )
    } catch (e: unknown) {
      const detail = errorMessageOr(e, typeof e === 'string' ? e : '')
      setError(detail.trim() ? toUserFriendlyMessage(e) : t('common.loadFailPullRetry'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load()
  }, [load])

  const onItemClick = useCallback(
    (id: string) => {
      // 列表数据集是 newsArticles(GET /api/knowledge-planet/news),详情必须同源跳新闻详情
      // (NewsArticle → GET /api/news/articles/{id});此前跳 AnnouncementDetail 读的是
      // announcements 表,id 对不上 ⇒ 恒落「公告不存在」(web 对齐跳 /news/[id])。
      navigation.navigate('NewsArticle', { id })
    },
    [navigation],
  )

  return (
    <View style={styles.root}>
      <SharedKnowledgePlanetScreen
        t={t}
        items={items}
        planet={planet}
        loading={loading}
        refreshing={refreshing}
        error={error}
        onRefresh={onRefresh}
        onItemClick={onItemClick}
        onBack={() => navigation.goBack()}
        onRetry={() => {
          void load()
        }}
        colorScheme={resolvedTheme}
      />
      {/* 加载遮罩(对齐原项目 common/Loading 全屏 loading-mask 语义) */}
      {loading ? <Loading text={t('common.loading')} fullscreen /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
