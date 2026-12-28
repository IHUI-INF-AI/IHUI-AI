// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  CourseChapterScreen as SharedCourseChapterScreen,
  type CourseCatalogItem,
  type CourseChapterItem,
} from '@ihui/rn-app'
import { getCourseCatalog } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { useI18n } from '../i18n'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import type { RootStackParamList } from '../navigation/RootNavigator'

type Route = RouteProp<RootStackParamList, 'CourseChapter'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function CourseChapterScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { courseId } = route.params
  const [chapters, setChapters] = useState<CourseCatalogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { reloadKey, reload } = useReloadKey()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      // 目录投影(章节 + children 小节,含 videoUrl)—— 旧 /api/courses/:id/catalog
      // 随 course-mobile-routes 注册面被摘,换源到课程详情再投影(与目录屏同一根)。
      const res = await getCourseCatalog(courseId)
      if (cancelled) return
      if (res.success) setChapters(res.data)
      else setError(apiFailureToText(res, t('courseChapter.loadFailed')))
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [courseId, t, reloadKey])

  // 本页的唯一用途是进播放:把「章节 → 小节」拍平成可播放行(章节行本身没有视频地址)。
  // 旧实现拿章节 id 当课程 id 跳 CourseDetail ⇒ 必 404「找不到对应的资源」,且全仓没有任何
  // 一处能到达 VideoPlayer 路由 —— 这一格就是那条断链的接线点。
  const playable: CourseChapterItem[] = chapters.flatMap((chapter) =>
    (chapter.children ?? []).map((section) => ({
      id: section.id,
      title: section.title,
      duration: section.duration,
      lessonCount: 1,
      videoUrl: section.videoUrl
        ? (resolveContentCoverUrl(section.videoUrl) ?? section.videoUrl)
        : section.videoUrl,
    })),
  )

  return (
    <SharedCourseChapterScreen
      t={t}
      items={playable}
      loading={loading}
      error={error}
      onPressItem={(item) =>
        navigation.navigate('VideoPlayer', {
          courseId,
          lessonId: item.id,
          title: item.title,
          videoUrl: item.videoUrl,
        })
      }
      onBack={() => navigation.goBack()}
      onRetry={reload}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
