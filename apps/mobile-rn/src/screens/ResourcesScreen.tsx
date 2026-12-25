// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资源中心屏(mobile-rn 原生实现,对应 Web 端 /resources 与 /resources/[id])。
 *
 * 平台说明:
 * - 列表消费 @ihui/api-client/endpoints/resource 的 getResources;详情消费 getResourceDetail;
 *   下载消费 downloadResource(GET /api/resources/:id/download,后端返签名 URL,前端只负责打开)。
 * - 分类筛选走 GET /api/resources/categories(后端 apps/api/src/routes/resource.ts 的公开端点,
 *   api-client 目前**只有** admin 版 getAdminResourceCategories,没有公开版 wrapper),
 *   故这一段用 fetchApi 直连,不臆造一个名叫 getResourceCategories 的导出。
 * - 端点返回 ApiResult(成功载荷在 res.data),失败按 res.error 显式报错,不静默。
 * - 样式与 McpStoreScreen / ConnectorsScreen 一致:Tailwind className + resolvedTheme
 *   暗色适配 + <NavChrome><NavBar/></NavChrome> 置顶。
 * - 编辑/新建走原生 `ResourceEditScreen`（共享屏在 packages/app，文件选择器由端壳注入）：
 *   台账 `/resources/edit` 已 aligned；本屏只做浏览/搜索/详情/下载 + 两个跳转入口，
 *   表单、上传与保存的契约全在编辑屏里，不在本屏重复实现。
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { rnRadiusFor, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { AppImage, Button, cardSurface, Tappable, Refreshable, openExternal } from '@ihui/ui-native'
import { API_BASE_URL } from '../lib/config'
import { toAbsoluteUrl } from '../lib/external-url'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { CategoryMenu, EmptyState, ErrorState, SearchInput } from '@ihui/rn-app'
import Loading from '../components/common/Loading'
import { textOf } from '../utils/text-of'
import { appAlert } from '../components/BottomPops'
import {
  downloadResource,
  getResourceDetail,
  getResources,
  type Resource,
} from '@ihui/api-client/endpoints/resource'
import { fetchApi } from '@ihui/api-client'
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { toFriendlyOr } from '@ihui/shared/utils'
import { formatFileSize as formatFileSizeShared } from '@ihui/shared/utils/format'

const PAGE_SIZE = 20

/** 分类项(api-client 无公开版 wrapper,按后端 resources/categories 响应自行建模) */
interface ResourceCategory {
  id: string
  name: string
}

/** 按字节数取人类可读体积;空值统一给 '-',不猜单位(换算走 @ihui/shared 的 formatFileSize) */
function formatFileSize(bytes?: number | null): string {
  if (!bytes) return '-'
  return formatFileSizeShared(bytes)
}

/** 资源封面(兼容 coverImage 与旧 image 字段),相对路径按接口域名补全 */
function resourceCoverUrl(item: Pick<Resource, 'coverImage' | 'image'>): string {
  const raw = item.coverImage || item.image
  return resolveContentCoverUrl(raw) ?? ''
}

/** 日期只取到日,时区差异不在本屏处理 */
function formatDay(value?: string | null): string {
  return value ? String(value).slice(0, 10) : '-'
}

export function ResourcesScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()

  const [categories, setCategories] = useState<ResourceCategory[]>([])
  const [categoryId, setCategoryId] = useState('all')
  const [search, setSearch] = useState('')
  const [keyword, setKeyword] = useState('')

  const [detail, setDetail] = useState<Resource | null>(null)
  const [detailRelated, setDetailRelated] = useState<Resource[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [downloading, setDownloading] = useState(false)

  // 昵称式输入防抖 300ms,与 web 端一致
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  // 分类是辅助筛选位:取不到就退化成不分类浏览,不打断主链路
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await fetchApi<{ list: ResourceCategory[] }>('/api/resources/categories')
      // 页面已退出就丢掉回包:用户看不到这批分类,也不会再触发卸载后 setState
      if (cancelled) return
      if (res.success) setCategories(res.data?.list ?? [])
    })()
    return () => {
      cancelled = true
    }
  }, [])

  /**
   * 取一页资源:分类与关键词身份进依赖 —— 换筛选项时 hook 自动重取首屏(替换语义)。
   * 后端回 `{list, total}` ⇒ PageData 形态,到底判据走 total 分支。
   */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      try {
        const res = await getResources({
          page: q.page,
          pageSize: q.pageSize,
          ...(categoryId !== 'all' ? { categoryId } : {}),
          ...(keyword ? { title: keyword } : {}),
        })
        if (!res.success) throw new Error(res.error || t('resources.loadFailed'))
        return {
          success: true as const,
          data: { list: res.data?.list ?? [], total: res.data?.total ?? 0 },
        }
      } catch (e) {
        return { success: false as const, error: toFriendlyOr(e, t('resources.loadFailed')) }
      }
    },
    [categoryId, keyword, t],
  )

  const list = usePaginatedList<Resource>(fetcher, PAGE_SIZE, { dedupeBy: (item) => item.id })

  // 从「资源编辑」返回时刷新列表：首屏不重复取（列表本来就在取），之后每次回焦重取
  const firstFocus = useRef(true)
  const refreshList = list.refresh
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false
        return
      }
      void refreshList()
    }, [refreshList]),
  )

  const openDetail = useCallback(
    async (item: Resource) => {
      setDetail(item)
      setDetailError('')
      setDetailLoading(true)
      try {
        const res = await getResourceDetail(item.id)
        if (!res.success) {
          setDetailError(res.error || t('resources.detailFailed'))
          return
        }
        setDetail(res.data?.resource ?? item)
        setDetailRelated(res.data?.related ?? [])
      } catch (e) {
        setDetailError(toFriendlyOr(e, t('resources.detailFailed')))
      } finally {
        setDetailLoading(false)
      }
    },
    [t],
  )

  const closeDetail = useCallback(() => {
    setDetail(null)
    setDetailRelated([])
    setDetailError('')
  }, [])

  const doDownload = useCallback(
    async (id: string) => {
      setDownloading(true)
      try {
        const res = await downloadResource(id)
        if (!res.success) throw new Error(res.error || t('resources.downloadFailed'))
        const url = res.data?.url
        if (!url) throw new Error(t('resources.noDownloadUrl'))
        if (!(await openExternal(toAbsoluteUrl(url, API_BASE_URL)))) {
          throw new Error(t('resources.downloadFailed'))
        }
      } catch (e) {
        appAlert(t('common.loadFailed'), toFriendlyOr(e, t('resources.downloadFailed')))
      } finally {
        setDownloading(false)
      }
    },
    [t],
  )

  // 外链在系统浏览器打开:下载前二次确认,不静默跳出 App
  const onDownload = useCallback(
    (item: Resource) => {
      appAlert(t('resources.download'), t('resources.downloadConfirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.confirm'), onPress: () => void doDownload(item.id) },
      ])
    },
    [doDownload, t],
  )

  const listContent = () => {
    if (list.loading) {
      return <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
    }
    if (list.error) {
      return (
        <ErrorState
          dense
          message={list.error}
          onRetry={list.refresh}
          retryLabel={t('common.retry')}
          colorScheme={resolvedTheme}
        />
      )
    }
    return (
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingHorizontal: rnSpacingFor.pagePadX,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        refreshControl={<Refreshable refreshing={list.refreshing} onRefresh={list.refresh} />}
      >
        {list.items.length === 0 && !list.hasMore ? (
          <EmptyState dense title={t('resources.empty')} colorScheme={resolvedTheme} />
        ) : null}

        {list.items.map((item) => {
          const cover = resourceCoverUrl(item)
          return (
            <Tappable key={item.id} onPress={() => void openDetail(item)}>
              <View
                className="p-3"
                style={[cardSurface(tokens), { marginBottom: rnSpacingFor.cardGap }]}
              >
                {cover ? (
                  <AppImage
                    source={{ uri: resolveContentCoverUrl(cover) ?? cover }}
                    resizeMode="cover"
                    style={{
                      width: '100%',
                      height: rnSpacing['6xl'] * 2 + rnSpacing.md,
                      borderRadius: rnRadiusFor.card,
                      marginBottom: rnSpacing.sm,
                    }}
                  />
                ) : null}
                <Text className="text-sm font-semibold text-foreground">{item.title}</Text>
                {item.intro ? (
                  <Text className="mt-1 text-xs text-muted-foreground" numberOfLines={2}>
                    {item.intro}
                  </Text>
                ) : null}
                <View className="mt-2 flex-row flex- items-center">
                  {item.fileType ? (
                    <Text className="mr-3 text-xs text-muted-foreground">{item.fileType}</Text>
                  ) : null}
                  <Text className="mr-3 text-xs text-muted-foreground">
                    {t('resources.fileSize')}: {formatFileSize(item.fileSize)}
                  </Text>
                  <Text className="mr-3 text-xs text-muted-foreground">
                    {t('resources.viewCount')}: {item.viewCount ?? 0}
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {t('resources.downloadCount')}: {item.downloadCount ?? 0}
                  </Text>
                </View>
              </View>
            </Tappable>
          )
        })}

        {list.hasMore ? (
          <Button
            variant="outline"
            size="sm"
            disabled={list.loadingMore}
            onPress={list.loadMore}
            className="mb-6"
          >
            {list.loadingMore ? t('common.loading') : t('resources.loadMore')}
          </Button>
        ) : null}
      </ScrollView>
    )
  }

  const detailContent = () => {
    if (!detail) return null
    const resource = detail
    const categoryName = textOf(resource.categoryName)
    const introduction = resource.introduction ?? resource.intro ?? null
    const cover = resourceCoverUrl(resource)
    // 公开详情接口不下发 fileUrl(下载走 /download 鉴权换取地址),按钮按资源是否存在渲染
    const canDownload = Boolean(resource.id)
    return (
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingHorizontal: rnSpacingFor.pagePadX,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        refreshControl={
          <Refreshable refreshing={detailLoading} onRefresh={() => void openDetail(resource)} />
        }
      >
        <View className="p-4" style={[cardSurface(tokens), { marginBottom: rnSpacingFor.cardGap }]}>
          {cover ? (
            <AppImage
              source={{ uri: resolveContentCoverUrl(cover) ?? cover }}
              resizeMode="cover"
              style={{
                width: '100%',
                height: rnSpacing['6xl'] * 2 + rnSpacing['5xl'] + rnSpacing.xs,
                borderRadius: rnRadiusFor.card,
                marginBottom: rnSpacing.md,
              }}
            />
          ) : null}
          <Text className="text-base font-semibold text-foreground">{resource.title}</Text>
          {resource.intro ? (
            <Text className="mt-1 text-xs text-muted-foreground">{resource.intro}</Text>
          ) : null}

          <View className="mt-3 flex-row flex- items-center">
            {categoryName ? (
              <Text className="mr-3 text-xs text-muted-foreground">{categoryName}</Text>
            ) : null}
            {resource.fileType ? (
              <Text className="mr-3 text-xs text-muted-foreground">{resource.fileType}</Text>
            ) : null}
            <Text className="mr-3 text-xs text-muted-foreground">
              {t('resources.fileSize')}: {formatFileSize(resource.fileSize)}
            </Text>
            <Text className="mr-3 text-xs text-muted-foreground">
              {t('resources.viewCount')}: {resource.viewCount ?? 0}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {t('resources.downloadCount')}: {resource.downloadCount ?? 0}
            </Text>
          </View>

          <Text className="mt-2 text-xs text-muted-foreground">
            {t('resources.publishedAt', { date: formatDay(resource.createdAt) })}
          </Text>

          {detailError ? (
            <Text className="mt-3 text-xs text-danger-text">{detailError}</Text>
          ) : null}

          {/* 编辑入口：本资源 id 带进原生编辑屏（web 侧对应 /resources/edit?id=…） */}
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onPress={() => navigation.navigate('ResourceEdit', { id: resource.id })}
            accessibilityLabel={t('resourceEdit.editTitle')}
          >
            {t('resourceEdit.editTitle')}
          </Button>
        </View>

        <View className="p-4" style={[cardSurface(tokens), { marginBottom: rnSpacingFor.cardGap }]}>
          <Text className="text-sm font-semibold text-foreground">{t('resources.introTitle')}</Text>
          <Text className="mt-2 text-sm text-foreground">
            {introduction ? introduction : t('resources.noIntro')}
          </Text>
        </View>

        {detailRelated.length > 0 ? (
          <View
            className="p-4"
            style={[cardSurface(tokens), { marginBottom: rnSpacingFor.cardGap }]}
          >
            <Text className="text-sm font-semibold text-foreground">
              {t('resources.relatedResources')}
            </Text>
            {detailRelated.map((related) => {
              const relatedCover = resourceCoverUrl(related)
              return (
                <Tappable
                  key={related.id}
                  onPress={() => void openDetail(related)}
                  className="mt-2 flex-row items-center justify-between border-b border-line-divider pb-2"
                >
                  {relatedCover ? (
                    <AppImage
                      source={{ uri: relatedCover }}
                      resizeMode="cover"
                      style={{
                        width: rnSpacing['3xl'] + rnSpacing.sm,
                        height: rnSpacing['3xl'] + rnSpacing.sm,
                        borderRadius: rnRadiusFor.chip,
                        marginRight: rnSpacing.sm,
                      }}
                    />
                  ) : null}
                  <Text className="mr-3 flex-1 text-xs text-foreground" numberOfLines={1}>
                    {related.title}
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {t('resources.downloadCount')}: {related.downloadCount ?? 0}
                  </Text>
                </Tappable>
              )
            })}
          </View>
        ) : null}

        {canDownload ? (
          <Button disabled={downloading} onPress={() => onDownload(resource)} className="mb-6">
            {t('resources.download')}
          </Button>
        ) : (
          <Text className="mb-6 text-xs text-muted-foreground">{t('resources.noFile')}</Text>
        )}
      </ScrollView>
    )
  }

  return (
    <View className="flex-1 bg-background">
      <NavChrome>
        <NavBar
          title={t('resources.title')}
          onBack={detail ? closeDetail : undefined}
          rightAction={
            !detail && categories.length > 0 ? (
              /* 页面级单轴分类筛选统一放顶部标题栏右侧动作槽;'all'=全部 */
              <CategoryMenu
                items={[
                  { id: 'all', label: t('resources.allCategories') },
                  ...categories.map((category) => ({ id: category.id, label: category.name })),
                ]}
                selectedId={categoryId}
                onSelect={setCategoryId}
                colorScheme={resolvedTheme}
                testID="resources-category-bar"
              />
            ) : undefined
          }
        />
      </NavChrome>

      {detail ? (
        detailContent()
      ) : (
        <>
          <View className="pb-2" style={{ paddingHorizontal: rnSpacingFor.pagePadX }}>
            <Text className="mb-1 text-xs text-muted-foreground">{t('resources.subtitle')}</Text>
            <SearchInput
              colorScheme={resolvedTheme}
              value={search}
              onChangeText={setSearch}
              placeholder={t('resources.searchPlaceholder')}
            />
          </View>

          {/* 新建/编辑入口（对齐 web /resources/edit）：表单在原生 ResourceEdit 屏 */}
          <View className="pb-2" style={{ paddingHorizontal: rnSpacingFor.pagePadX }}>
            <Button
              variant="outline"
              size="sm"
              onPress={() => navigation.navigate('ResourceEdit', {})}
              accessibilityLabel={t('resourceEdit.createTitle')}
            >
              {t('resourceEdit.createTitle')}
            </Button>
          </View>

          {listContent()}
        </>
      )}
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
