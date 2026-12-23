// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * StudyIndexScreen AI 视频页 —— mobile-rn 薄壳。
 *
 * 渲染主体是共享层 `@ihui/rn-app` 的 StudyIndexScreen（单一真相源）：
 * 壳侧只保留 `/api/study/videos` + `fetchModels` 取数、三态 pageType 与搜索/分类状态、
 * NavBar（共享屏不接管返回）与导航端口注入，不再复制共享屏的列表/预览渲染。
 *
 * 路由与入口：RootNavigator.tsx:680/1247（默认导出），drawer-nav.ts:244/903-904。
 * 端口口径：共享屏全部 props 逐项真实接线；不回落空函数，不造 noop。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Search, X } from 'lucide-react-native'
import { fetchApi, fetchChatModels, type LlmModel } from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { publicModelLabel } from '@ihui/shared/model-vendor'
import {
  StudyIndexScreen as SharedStudyIndexScreen,
  CategoryMenu,
  HeaderIconButton,
} from '@ihui/rn-app'
import { tokens as tk } from '../theme/active-tokens'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import type { StudyVideoItem } from '@ihui/types'
import { rnSpacing } from '@ihui/design-tokens'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type PageType = 'index' | 'model' | 'study'

const PAGE_SIZE = 10
const API_PATH = '/api/study/videos'

/** 赛道分类(对齐 Uniapp categoryDictionary 静态占位) */
const TRACK_CATEGORIES = [
  { id: 'all', name: '' },
  { id: 'douyin', name: '' },
  { id: 'private', name: '' },
  { id: 'content', name: '' },
  { id: 'data', name: '' },
] as const

interface StudyVideoResponse {
  list: StudyVideoItem[]
  total: number
}

export function StudyIndexScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [pageType, setPageType] = useState<PageType>('index')
  const [activeCategory, setActiveCategory] = useState('all')
  const [models, setModels] = useState<LlmModel[]>([])

  /**
   * 取数器:搜索词与赛道分类进依赖 —— 换词/换分类时 hook 自动重取首屏(替换语义)。
   * 后端回 `{list, total}` ⇒ 交 PageData 形态,到底判据走 total 分支。
   */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      try {
        const res = await fetchApi<StudyVideoResponse>(API_PATH, {
          params: {
            page: q.page,
            pageSize: q.pageSize,
            search: search.trim() || undefined,
            category: activeCategory !== 'all' ? activeCategory : undefined,
          },
        })
        if (!res.success) throw apiFailureToError(res)
        return {
          success: true as const,
          data: { list: res.data.list ?? [], total: res.data.total ?? 0 },
        }
      } catch (e: unknown) {
        const detail = toFriendlyOr(e, typeof e === 'string' ? e : '')
        return {
          success: false as const,
          error: detail.trim() ? toUserFriendlyMessage(e) : t('studyIndex.loadFailed'),
        }
      }
    },
    [activeCategory, search, t],
  )

  const list = usePaginatedList<StudyVideoItem>(fetcher, PAGE_SIZE, { dedupeBy: (item) => item.id })

  // 模型列表加载(对齐 Uniapp getAgentApiList,复用 fetchModels)
  useEffect(() => {
    let cancelled = false
    fetchChatModels()
      .then((res) => {
        if (!cancelled) setModels(res.models)
      })
      .catch(() => {
        // 静默失败:模型列表非核心功能
      })
    return () => {
      cancelled = true
    }
  }, [])

  const onSubmitSearch = useCallback(() => {
    setSearch(searchInput)
    setShowSearch(false)
  }, [searchInput])

  // 返回逻辑(对齐原端内 backPage:model/study → index,index → 上一页)
  const handleBack = useCallback(() => {
    if (pageType !== 'index') {
      setPageType('index')
      return
    }
    navigation.goBack()
  }, [navigation, pageType])

  // index 预览态:模型 / 课程各取前 3 条(与共享屏口径一致)
  const previewModels = models.slice(0, 3).map((m) => ({
    id: m.id,
    name: publicModelLabel(m.name),
    description: '',
    isFree: !m.input_price,
  }))
  const sharedItems = useMemo(
    () =>
      list.items.map((item) => ({
        ...item,
        cover: resolveContentCoverUrl(item.cover),
        avatar: resolveContentCoverUrl(item.avatar),
      })),
    [list.items],
  )
  const previewItems = sharedItems.slice(0, 3)
  const trackCategories = useMemo(
    () =>
      TRACK_CATEGORIES.map((cat) => ({
        ...cat,
        name: t(
          cat.id === 'all'
            ? 'studyIndex.catAll'
            : cat.id === 'douyin'
              ? 'courseTab.categoryDouyin'
              : cat.id === 'private'
                ? 'courseTab.categoryPrivate'
                : cat.id === 'content'
                  ? 'courseTab.categoryContent'
                  : 'courseTab.categoryData',
        ),
      })),
    [t],
  )

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar
          title={t('studyIndex.title')}
          onBack={handleBack}
          rightAction={
            <View style={styles.headerActions}>
              {/* 页面级单轴赛道筛选统一放顶部标题栏右侧动作槽 */}
              <CategoryMenu
                items={trackCategories.map((cat) => ({ id: cat.id, label: cat.name }))}
                selectedId={activeCategory}
                onSelect={setActiveCategory}
                colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
                testID="study-index-category-bar"
              />
              <HeaderIconButton
                icon={showSearch ? X : Search}
                onPress={() => setShowSearch((v) => !v)}
                accessibilityLabel={
                  showSearch ? t('studyIndex.closeSearch') : t('studyIndex.search')
                }
                colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
              />
            </View>
          }
        />
      </NavChrome>
      <SharedStudyIndexScreen
        colorScheme={resolvedTheme}
        askAiLabel={t('studyIndex.askAi')}
        onAskAi={() =>
          navigation.navigate('Chat', {
            autoSendPrompt: t('studyIndex.askAiPrompt'),
          })
        }
        items={sharedItems}
        refreshing={list.refreshing}
        loadingMore={list.loadingMore}
        error={list.error}
        total={list.total}
        searchInput={searchInput}
        showSearch={showSearch}
        pageType={pageType}
        activeCategory={activeCategory}
        hideCategoryMenu
        previewModels={previewModels}
        previewItems={previewItems}
        initialLoading={list.loading && list.items.length === 0 && !list.refreshing}
        t={t}
        trackCategories={trackCategories}
        onRefresh={list.refresh}
        onEndReached={list.loadMore}
        onSubmitSearch={onSubmitSearch}
        onSearchInputChange={setSearchInput}
        onCategoryChange={setActiveCategory}
        onViewMoreModels={() => setPageType('model')}
        onViewMoreCourses={() => setPageType('study')}
        // 视频卡片点击(2026-11-14 接通):共享屏此前没消费这个回调,整片卡片点不动。
        // 列表接口(/study/videos)回带 courseId + 小节 id,正好对上 VideoPlayer 的
        // { courseId, lessonId }(播放器要靠 courseId 拉课程/章节,拿不到就会是空页)。
        onVideoClick={(item) => {
          if (item.courseId === undefined || item.courseId === null || item.courseId === '') return
          navigation.navigate('VideoPlayer', {
            courseId: String(item.courseId),
            lessonId: String(item.id),
            title: item.title,
          })
        }}
        retryText={t('studyIndex.retry')}
        emptyText={t('studyIndex.emptyVideos')}
        noMoreText={t('studyIndex.noMore')}
        loadingText={t('common.loading')}
        loadingMoreText={t('studyIndex.loadingMore')}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tk.surface.bg },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
})

export default StudyIndexScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
