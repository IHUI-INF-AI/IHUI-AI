// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'

import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  enrollCourse,
  getCourseById,
  getProgress,
  type CourseDetail,
  type CourseSection,
  type LessonProgress,
} from '@ihui/api-client'
import {
  CourseDetailScreen as SharedCourseDetailScreen,
  type CourseDetailItem,
  type CourseDetailLesson,
} from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { NavChrome } from '../components/NavChrome'
import { useHostPorts } from '../host/use-host-ports'
import { Tappable } from '@ihui/ui-native'

type Route = RouteProp<RootStackParamList, 'CourseDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'CourseDetail'>

export function CourseDetailScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { id } = route.params
  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [progress, setProgress] = useState<LessonProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { reloadKey, reload } = useReloadKey()
  const [enrolling, setEnrolling] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      const [courseRes, progressRes] = await Promise.all([getCourseById(id), getProgress(id)])
      if (cancelled) return
      if (courseRes.success) {
        setCourse(courseRes.data)
      } else {
        setError(courseRes.error || t('course.loadFailed'))
      }
      if (progressRes.success) {
        setProgress(progressRes.data)
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id, t, reloadKey])

  const onEnroll = async () => {
    if (!course) return
    setEnrolling(true)
    const res = await enrollCourse(course.id)
    setEnrolling(false)
    if (res.success) {
      setCourse({ ...course, isEnrolled: true })
      // 报名即建学习记录:立刻补拉一次进度,否则进度区停在未报名的 0 直到下次冷启动进入。
      const progressRes = await getProgress(course.id)
      if (progressRes.success) setProgress(progressRes.data)
    } else {
      setError(res.error || t('common.failed'))
    }
  }

  /** 课程下的小节(可播放项)—— 服务端把章节放顶层、小节挂在章节的 sections 里。 */
  const sections: CourseSection[] = useMemo(
    () => course?.chapters.flatMap((chapter) => chapter.sections) ?? [],
    [course],
  )

  /** 已完成的小节 id(status 2 = 已完成)。学习记录按小节记,不是按课程记。 */
  const completedSectionIds = useMemo(() => {
    const ids = new Set<string>()
    for (const sp of progress?.sectionProgress ?? []) {
      if (sp.status === 2 && sp.sectionId) ids.add(sp.sectionId)
    }
    return ids
  }, [progress])

  const { onNavigate, onToast } = useHostPorts()

  // 播放器要拿**小节**的视频地址:章节行本身没有视频,课程行也没有。
  // 上一版只带 courseId/lessonId ⇒ 播放器拿不到地址,点开只有一片黑。
  const onPlay = (lessonId: string) => {
    if (!course) return
    const section = sections.find((s) => s.id === lessonId)
    onNavigate('VideoPlayer', {
      courseId: course.id,
      lessonId,
      title: section?.title ?? course.title,
      videoUrl: section?.videoUrl ?? undefined,
    })
  }

  const detailItem: CourseDetailItem | null = course
    ? {
        id: course.id,
        title: course.title,
        description: course.description,
        categoryName: course.categoryName ?? '',
        level: course.level,
        instructor: course.instructor,
        studentCount: course.studentCount,
        rating: course.rating,
        price: course.price,
        isFree: course.isFree,
        isEnrolled: course.isEnrolled,
        coverUrl: course.cover ?? undefined,
      }
    : null

  // 课程清单的每一行 = 一个**小节**(可播放项),不是章节、也不是"进度端点返回的课时"。
  // 上一版读 progressRes.data.lessons —— 那个键在服务端根本不存在,清单恒为空。
  const detailLessons: CourseDetailLesson[] = sections.map((section) => ({
    lessonId: section.id,
    title: section.title,
    isCompleted: completedSectionIds.has(section.id),
  }))

  return (
    <View style={{ flex: 1 }}>
      <NavChrome>
        <NavBar title={course?.title ?? t('course.title')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <SharedCourseDetailScreen
        t={t}
        onRetry={reload}
        colorScheme={resolvedTheme}
        item={detailItem}
        lessons={detailLessons}
        loading={loading}
        error={error}
        enrolling={enrolling}
        onEnroll={onEnroll}
        onPlayLesson={onPlay}
        onBack={() => navigation.goBack()}
        onNavigate={onNavigate}
        onToast={onToast}
      />
      {/* 目录/评论/讲师入口(孤儿路由修复:CourseCatalog/CourseComment 注册无入口,课程详情补挂;P0 讲师列表接线) */}
      <View style={styles.entryRow}>
        {/* 动态按压态不得写成函数形态的 style:Pressable 被 cssInterop 注册过,函数声明会被展开成
            空对象而整份内联样式静默消失(守门 131 立项那一型)。外层只留纯布局档 flex 承接三个按钮
            的等分宽度,盒子的底色/圆角/内距下移到子 View 的数组形态上 —— 可见位置与尺寸一字不变。 */}
        <Tappable
          style={styles.entryBtnHit}
          onPress={() => onNavigate('CourseCatalog', { courseId: id })}
          accessibilityRole="button"
          accessibilityLabel={t('courseDetail.lessons')}
        >
          {({ pressed }) => (
            <View style={[styles.entryBtn, pressed ? styles.entryBtnPressed : null]}>
              <Text style={styles.entryBtnText}>{t('courseDetail.lessons')}</Text>
            </View>
          )}
        </Tappable>
        <Tappable
          style={styles.entryBtnHit}
          onPress={() => onNavigate('CourseComment', { courseId: id })}
          accessibilityRole="button"
          accessibilityLabel={t('courseComment.title')}
        >
          {({ pressed }) => (
            <View style={[styles.entryBtn, pressed ? styles.entryBtnPressed : null]}>
              <Text style={styles.entryBtnText}>{t('courseComment.title')}</Text>
            </View>
          )}
        </Tappable>
        <Tappable
          style={styles.entryBtnHit}
          onPress={() => onNavigate('TeacherDetail', { id })}
          accessibilityRole="button"
          accessibilityLabel={t('teacher.list.title')}
        >
          {({ pressed }) => (
            <View style={[styles.entryBtn, pressed ? styles.entryBtnPressed : null]}>
              <Text style={styles.entryBtnText}>{t('live.lecturer')}</Text>
            </View>
          )}
        </Tappable>
        {/* 课程作业入口(web /learn/[id]/homework;2026-10-28 起有原生屏,此前 RN 零承载) */}
        <Tappable
          style={styles.entryBtnHit}
          onPress={() => onNavigate('CourseHomework', { id })}
          accessibilityRole="button"
          accessibilityLabel={t('learnHomework.title')}
        >
          {({ pressed }) => (
            <View style={[styles.entryBtn, pressed ? styles.entryBtnPressed : null]}>
              <Text style={styles.entryBtnText}>{t('learnHomework.title')}</Text>
            </View>
          )}
        </Tappable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  entryRow: {
    flexDirection: 'row',
    gap: rnSpacing.md,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacing['md-loose'],
  },
  // 外层裸 Pressable 的命中层:只承接行内等分这一条纯布局档,不画任何底色/描边。
  entryBtnHit: {
    flex: 1,
  },
  entryBtn: {
    // 不得在这里写 flex: —— 等分宽度由外层 entryBtnHit 承担。
    // 整份样式原先挂在横向行里的 Pressable 上(flex 指宽度),搬到子 View 后同一份 flex 落在
    // 列方向上会把内容高度压成 0 ⇒ 按钮盒在、文字被裁掉(真机 VC53 实拍)。
    paddingVertical: rnSpacing.md,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.brand.cta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryBtnPressed: {
    opacity: 0.6,
  },
  entryBtnText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
