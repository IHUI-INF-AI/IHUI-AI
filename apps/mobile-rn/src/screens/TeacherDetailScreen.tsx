// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TeacherDetailScreen 讲师详情页(mobile-rn 端 wrapper)
 *
 * 2026-09-14 迁移:UI 与展示逻辑已下沉共享层 @ihui/rn-app LecturerDetailScreen
 * (对齐 miniapp pages/teacher/detail),本 wrapper 仅保留平台特定职责:
 * - 数据:fetchApi(/teacher/:id、/teacher/:id/courses、/teacher/:id/reviews)
 * - 关注:乐观更新 + 失败回滚 + Alert 提示
 * - 联系讲师:ActionSheet 降级为 Alert 选项
 * - 导航:CourseDetail 跳转 / goBack;主题色 / i18n 注入
 */
import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useEffect, useState } from 'react'
import { appAlert } from '../components/BottomPops'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import { fetchApi, type Teacher, type TeacherCourse, type TeacherReview } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { LecturerDetailScreen, type LecturerDetailInfo } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

type Route = RouteProp<RootStackParamList, 'TeacherDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'TeacherDetail'>

/** 课程/评价接口响应兼容「数组」或「{ list }」两种返回结构 */
type ListRes<T> = T[] | { list?: T[] }

function normalizeList<T>(data: ListRes<T> | undefined): T[] {
  if (Array.isArray(data)) return data
  return data?.list ?? []
}

/** 金牌讲师:课程数 >=10 或学员数 >=1000(对齐 miniapp isGoldTeacher) */
function isGoldTeacher(t: Teacher): boolean {
  return (t.courses ?? 0) >= 10 || (t.students ?? 0) >= 1000
}

/** Teacher(/teacher/:id)→ 共享层 LecturerDetailInfo 映射 */
function toInfo(teacher: Teacher, following: boolean): LecturerDetailInfo {
  return {
    id: String(teacher.id),
    nickname: teacher.name,
    avatar: resolveContentCoverUrl(teacher.avatar) ?? null,
    title: teacher.title,
    intro: teacher.intro,
    fans: teacher.fans,
    rating: teacher.rating,
    courseCount: teacher.courses ?? 0,
    studentCount: teacher.students ?? 0,
    isFollowing: following,
    isGold: isGoldTeacher(teacher),
  }
}

export function TeacherDetailScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { id } = route.params

  const [teacher, setTeacher] = useState<Teacher | null>(null)
  const [courses, setCourses] = useState<TeacherCourse[]>([])
  // 评价没有真数据源(全仓无课程/讲师评价表),不再打不存在的 /teacher/:id/reviews
  const reviews: TeacherReview[] = []
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { reloadKey, reload } = useReloadKey()
  const [following, setFollowing] = useState(false)
  // 关注请求是否在途:连点两下会连发 follow:true / follow:false,最终状态与用户预期相反
  const [followBusy, setFollowBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      const [teacherRes, coursesRes] = await Promise.all([
        fetchApi<Teacher>(`/teacher/${id}`),
        fetchApi<ListRes<TeacherCourse>>(`/teacher/${id}/courses`),
      ])
      if (cancelled) return
      if (teacherRes.success) {
        setTeacher(teacherRes.data ?? null)
        setFollowing(Boolean(teacherRes.data?.isFollowed))
      } else {
        setError(apiFailureToText(teacherRes, t('teacher.detail.notFound')))
      }
      if (coursesRes.success) setCourses(normalizeList(coursesRes.data))
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id, t, reloadKey])

  // 关注/取消关注(乐观更新,失败回滚)
  const onToggleFollow = async () => {
    if (followBusy) return
    const next = !following
    setFollowBusy(true)
    setFollowing(next)
    try {
      const res = await fetchApi(`/teacher/${id}/follow`, {
        method: 'POST',
        body: JSON.stringify({ follow: next }),
      })
      if (!res.success) {
        setFollowing(!next)
        appAlert(t('common.failed'))
        return
      }
      appAlert(next ? t('teacher.detail.followed') : t('teacher.detail.unfollowed'))
    } finally {
      setFollowBusy(false)
    }
  }

  // 联系讲师:ActionSheet 降级为 Alert 选项(对齐 miniapp 行为)
  const onContact = () => {
    appAlert(t('teacher.detail.contact'), undefined, [
      {
        text: t('teacher.detail.contactMessage'),
        onPress: () => appAlert(t('teacher.detail.contact'), t('teacher.detail.imSoon')),
      },
      {
        text: t('teacher.detail.contactPhone'),
        onPress: () => appAlert(t('teacher.detail.contact'), t('teacher.detail.phoneHint')),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ])
  }

  const { onNavigate } = useHostPorts()

  return (
    <LecturerDetailScreen
      t={t}
      info={teacher ? toInfo(teacher, following) : null}
      courses={courses.map((c) => ({
        id: String(c.id),
        title: c.title,
        coverUrl: resolveContentCoverUrl(c.coverUrl) ?? null,
        price: c.price,
        students: c.students,
      }))}
      reviews={reviews.map((r) => ({
        id: r.id !== undefined ? String(r.id) : undefined,
        nickname: r.nickname,
        avatar: resolveContentCoverUrl(r.avatar) ?? undefined,
        rating: r.rating,
        content: r.content,
        time: r.time,
      }))}
      loading={loading}
      error={error}
      onToggleFollow={() => void onToggleFollow()}
      // 请求在途时按钮不可点:用户连点也只发生一次关注/取关,结果与最后看到的按钮文案一致
      followBusy={followBusy}
      onContact={onContact}
      onOpenCourse={(courseId) => onNavigate('CourseDetail', { id: courseId })}
      onBack={() => navigation.goBack()}
      onRetry={reload}
      colorScheme={resolvedTheme}
      onNavigate={onNavigate}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
