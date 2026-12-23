// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MoreCourseScreen 更多课程页 —— mobile-rn 薄壳。
 *
 * 渲染主体是共享层 `@ihui/rn-app` 的 MoreCourseScreen（单一真相源）：
 * 壳侧只保留 `getCourses` 分页取数（reload / refresh / loadMore）、分页状态与导航端口注入，
 * 不再复制共享屏的课程卡片列表渲染。
 *
 * 路由与入口：RootNavigator.tsx:716/1283，drawer-nav.ts:243/884-885。
 * 端口口径：共享屏全部 props 逐项真实接线；`onRetry` 单独绑定真实 reload，
 * 不用 `onRetry ?? onRefresh` 之类的别名，也不回落空函数。
 */
import { useCallback } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getCourses, type Course } from '@ihui/api-client'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { MoreCourseScreen as SharedMoreCourseScreen } from '@ihui/rn-app'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import type { MoreCourseScreenProps } from '@ihui/types'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type MoreCourseItem = MoreCourseScreenProps['items'][number]

const PAGE_SIZE = 10

/** Course → 共享屏卡片契约(cover 可空,统一收窄为 undefined) */
function toSharedItem(c: Course): MoreCourseItem {
  return {
    id: c.id,
    title: c.title,
    cover: resolveContentCoverUrl(c.cover),
    instructor: c.instructor,
    lessonCount: c.lessonCount,
    price: c.price,
    isFree: c.isFree,
    studentCount: c.studentCount,
  }
}

export function MoreCourseScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()

  /**
   * 原实现三件事(取数 / 替换或追加 / 收尾)混在一个 `loadPage` 里,由 `LoadMode`
   * 三态区分;现在语义交给 `usePaginatedList` 的 mode,本函数只做信封翻译。
   * append 去重是原实现就有的行为(后端页边界回退时同课程会重复),迁到 hook 的
   * `dedupeBy` 保留 —— 不传的话同一条会在列表里出现两张卡。
   */
  const fetchCourses = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const res = await getCourses({ page, pageSize })
      if (!res.success) {
        const err = apiFailureToError(res)
        return {
          success: false as const,
          error: err.message.trim() ? toUserFriendlyMessage(err) : t('common.loadFailPullRetry'),
        }
      }
      return {
        success: true as const,
        data: { list: (res.data.list ?? []).map(toSharedItem), total: res.data.total ?? 0 },
      }
    },
    [t],
  )

  const list = usePaginatedList<MoreCourseItem>(fetchCourses, PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  return (
    <SharedMoreCourseScreen
      t={t}
      items={list.items}
      loading={list.loading}
      refreshing={list.refreshing}
      loadingMore={list.loadingMore}
      error={list.error}
      total={list.total}
      onRefresh={list.refresh}
      onEndReached={list.loadMore}
      onPressItem={(item) => navigation.navigate('CourseDetail', { id: String(item.id) })}
      onBack={() => navigation.goBack()}
      onRetry={list.refresh}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
