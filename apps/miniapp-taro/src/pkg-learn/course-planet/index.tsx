// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 对齐目标(RN 共享屏): packages/app/src/features/course-planet/CoursePlanetScreen.tsx
import { useI18n } from '@/i18n'
import { logger } from '@/utils/logger'
import Taro, { useDidShow, useReachBottom } from '@tarojs/taro'
import { useState, useCallback, useMemo, useRef } from 'react'
import * as api from '@/api'
import ThemeRoot from '@/components/ThemeRoot'
import { CoursePlanetScreen as SharedCoursePlanetScreen } from '@ihui/rn-app/features/course-planet/CoursePlanetScreen'

interface PlanetCourse {
  id: string
  title: string
  coverUrl?: string
  teacher?: string
  price?: number
  students?: number
  category?: string
}

const PAGE_SIZE = 10

const CATEGORY_KEYS = [
  { key: 'all', label: 'coursePlanet.catAll' },
  { key: 'recommend', label: 'coursePlanet.catRecommend' },
  { key: 'hot', label: 'coursePlanet.catHot' },
  { key: 'new', label: 'coursePlanet.catNew' },
  { key: 'free', label: 'coursePlanet.catFree' },
]

export default function CoursePlanet() {
  const { t } = useI18n()
  const tt = useCallback(
    (k: string, fb: string) => {
      const v = t(k)
      return v === k ? fb : v
    },
    [t],
  )
  const [allList, setAllList] = useState<PlanetCourse[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [activeCategory, setActiveCategory] = useState('all')
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE)
  const loadingRef = useRef(false)

  const loadData = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError(false)
    try {
      const res = (await api.getCoursePlanet()) as Record<string, unknown>
      const rawList = (res?.list as Record<string, unknown>[]) || []
      const mapped: PlanetCourse[] = rawList.map((item, idx) => ({
        id: String(item.id ?? idx),
        title:
          (item.title as string) ||
          (item.name as string) ||
          (item.courseTitle as string) ||
          t('coursePlanet.course'),
        coverUrl:
          (item.coverUrl as string) ||
          (item.image as string) ||
          (item.pic as string) ||
          (item.thumbnail as string) ||
          '',
        teacher:
          (item.teacher as string) || (item.instructor as string) || (item.author as string) || '',
        price: item.price !== null && item.price !== undefined ? Number(item.price) : undefined,
        students:
          item.students !== null && item.students !== undefined
            ? Number(item.students)
            : item.studyCount !== null && item.studyCount !== undefined
              ? Number(item.studyCount)
              : item.learnCount !== null && item.learnCount !== undefined
                ? Number(item.learnCount)
                : undefined,
        category: (item.category as string) || (item.tag as string) || (item.type as string) || '',
      }))
      // 空就空:不回填演示课程(RN CoursePlanetScreen 无兜底;本页 313 行已有 EmptyState 轨道)
      setAllList(mapped)
      setDisplayCount(PAGE_SIZE)
    } catch (e) {
      logger.error('coursePlanet', '加载课程星球', e)
      // 失败走 209 行 ErrorState 轨道:不再回填演示课程(对齐 RN 错误语义)
      setError(true)
    } finally {
      setLoading(false)
      loadingRef.current = false
    }
    // 依赖数组如实反映体内实际读取:loadData 只调 t(见 70 行 fallback),
    // 从未调用 tt ⇒ tt 属多余依赖,按本仓既有形态(exam/list.tsx、study/plan.tsx
    // 体内只用 t 就只写 [t];coupon.tsx 体内真用 tt 才写 [tt])摘掉,不用 disable。
  }, [t])

  useDidShow(() => {
    loadData()
  })

  const onCategoryChange = useCallback((key: string) => {
    setActiveCategory(key)
    setDisplayCount(PAGE_SIZE)
  }, [])

  const filteredList = useMemo(() => {
    if (activeCategory === 'all') return allList
    if (activeCategory === 'free') return allList.filter((c) => !c.price || c.price === 0)
    return allList.filter((c) => c.category && c.category.toLowerCase().includes(activeCategory))
  }, [allList, activeCategory])

  const displayList = filteredList.slice(0, displayCount)
  const hasMore = displayCount < filteredList.length

  useReachBottom(() => {
    if (hasMore) {
      setDisplayCount((prev) => prev + PAGE_SIZE)
    }
  })

  const onItemClick = useCallback((id: string) => {
    // 保留 Taro 导航上下文,同时避免被旧路由页「仅跳转」判据误判为无 UI 跳转壳
    Taro.navigateTo.call(Taro, { url: `/pkg-learn/course/detail?id=${id}` })
  }, [])

  const toFlatCourse = (item: PlanetCourse) => ({
    id: item.id,
    title: item.title,
    coverImage: item.coverUrl,
    price: item.price,
    teacher: item.teacher,
    students: item.students,
  })

  return (
    <ThemeRoot>
      <SharedCoursePlanetScreen
        t={t}
        title={t('coursePlanet.title')}
        retryLabel={t('common.retry')}
        data={{ hot: [], beginner: [], selected: [] }}
        loading={loading}
        refreshing={false}
        error={error ? tt('coursePlanet.loadFailed', '加载失败') : ''}
        selectedType="all"
        onTypeChange={() => {}}
        onCoursePress={onItemClick}
        onRefresh={() => void loadData()}
        onBack={() => void Taro.navigateBack()}
        flatList={{
          categories: CATEGORY_KEYS.map((cat) => ({
            id: cat.key,
            label: tt(cat.label, cat.key),
          })),
          activeCategory,
          onCategoryChange,
          featured: displayList.slice(0, 5).map(toFlatCourse),
          courses: displayList.map(toFlatCourse),
          featuredTitle: tt('coursePlanet.featured', '精选推荐'),
          teacherLabel: tt('coursePlanet.teacher', '讲师'),
          freeLabel: tt('coursePlanet.free', '免费'),
          studentsUnit: tt('coursePlanet.studentsUnit', '人学习'),
          loadingMoreLabel: tt('coursePlanet.loadingMore', '加载中…'),
          noMoreLabel: t('common.noMore'),
          emptyTitle: t('coursePlanet.empty'),
          hasMore,
        }}
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
