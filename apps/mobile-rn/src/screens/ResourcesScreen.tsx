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
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { Tappable, Refreshable, openExternal } from '@ihui/ui-native'
import { CategoryMenu, TextField } from '@ihui/rn-app'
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
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { tokens } from '../theme/active-tokens'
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

/** 日期只取到日,时区差异不在本屏处理 */
function formatDay(value?: string | null): string {
  return value ? String(value).slice(0, 10) : '-'
}

/** Resource 类型带索引签名,未声明字段取出来是 unknown,渲染前必须收窄 */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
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
        if (!(await openExternal(url))) throw new Error(t('resources.downloadFailed'))
      } catch (e) {
        appAlert(
          t('common.loadFailed'),
          e instanceof Error ? e.message : t('resources.downloadFailed'),
        )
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
      return (
        <View className="flex-1 items-center justify-center">
          <Text className="text-sm text-neutral-500">{t('common.loading')}</Text>
        </View>
      )
    }
    if (list.error) {
      return (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="mb-3 text-sm text-neutral-600 dark:text-neutral-300">{list.error}</Text>
          <Tappable onPress={list.refresh} className="rounded-md bg-neutral-900 px-4 py-2">
            <Text className="text-sm text-neutral-50">{t('common.retry')}</Text>
          </Tappable>
        </View>
      )
    }
    return (
      <ScrollView
        className="flex-1"
        refreshControl={<Refreshable refreshing={list.refreshing} onRefresh={list.refresh} />}
      >
        {list.items.length === 0 && !list.hasMore ? (
          <View className="items-center py-16">
            <Text className="text-sm text-neutral-500">{t('resources.empty')}</Text>
          </View>
        ) : null}

        {list.items.map((item) => (
          <Tappable key={item.id} onPress={() => void openDetail(item)}>
            <View className="mx-4 mb-3 rounded-xl border border-neutral-200 bg-card p-3 dark:border-neutral-800">
              <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {item.title}
              </Text>
              {item.intro ? (
                <Text
                  className="mt-1 text-xs text-neutral-600 dark:text-neutral-400"
                  numberOfLines={2}
                >
                  {item.intro}
                </Text>
              ) : null}
              <View className="mt-2 flex-row flex- items-center">
                {item.fileType ? (
                  <Text className="mr-3 text-xs text-neutral-500">{item.fileType}</Text>
                ) : null}
                <Text className="mr-3 text-xs text-neutral-500">
                  {t('resources.fileSize')}: {formatFileSize(item.fileSize)}
                </Text>
                <Text className="mr-3 text-xs text-neutral-500">
                  {t('resources.viewCount')}: {item.viewCount ?? 0}
                </Text>
                <Text className="text-xs text-neutral-500">
                  {t('resources.downloadCount')}: {item.downloadCount ?? 0}
                </Text>
              </View>
            </View>
          </Tappable>
        ))}

        {list.hasMore ? (
          <Tappable
            disabled={list.loadingMore}
            onPress={list.loadMore}
            className="mx-4 mb-6 items-center rounded-md border border-neutral-300 py-2 dark:border-neutral-700"
          >
            <Text className="text-xs text-neutral-700 dark:text-neutral-300">
              {list.loadingMore ? t('common.loading') : t('resources.loadMore')}
            </Text>
          </Tappable>
        ) : null}
      </ScrollView>
    )
  }

  const detailContent = () => {
    if (!detail) return null
    const resource = detail
    const categoryName = textOf(resource.categoryName)
    const introduction = resource.introduction ?? resource.intro ?? null
    const canDownload = Boolean(resource.fileUrl)
    return (
      <ScrollView
        className="flex-1"
        refreshControl={
          <Refreshable refreshing={detailLoading} onRefresh={() => void openDetail(resource)} />
        }
      >
        <View className="mx-4 mb-3 rounded-xl border border-neutral-200 bg-card p-4 dark:border-neutral-800">
          <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            {resource.title}
          </Text>
          {resource.intro ? (
            <Text className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
              {resource.intro}
            </Text>
          ) : null}

          <View className="mt-3 flex-row flex- items-center">
            {categoryName ? (
              <Text className="mr-3 text-xs text-neutral-500">{categoryName}</Text>
            ) : null}
            {resource.fileType ? (
              <Text className="mr-3 text-xs text-neutral-500">{resource.fileType}</Text>
            ) : null}
            <Text className="mr-3 text-xs text-neutral-500">
              {t('resources.fileSize')}: {formatFileSize(resource.fileSize)}
            </Text>
            <Text className="mr-3 text-xs text-neutral-500">
              {t('resources.viewCount')}: {resource.viewCount ?? 0}
            </Text>
            <Text className="text-xs text-neutral-500">
              {t('resources.downloadCount')}: {resource.downloadCount ?? 0}
            </Text>
          </View>

          <Text className="mt-2 text-xs text-neutral-500">
            {t('resources.publishedAt', { date: formatDay(resource.createdAt) })}
          </Text>

          {detailError ? (
            <Text className="mt-3 text-xs text-red-600 dark:text-red-400">{detailError}</Text>
          ) : null}

          {/* 编辑入口：本资源 id 带进原生编辑屏（web 侧对应 /resources/edit?id=…） */}
          <Tappable
            onPress={() => navigation.navigate('ResourceEdit', { id: resource.id })}
            className="mt-3 items-center rounded-md border border-neutral-300 py-2 dark:border-neutral-700"
            accessibilityLabel={t('resourceEdit.editTitle')}
          >
            <Text className="text-xs text-neutral-700 dark:text-neutral-300">
              {t('resourceEdit.editTitle')}
            </Text>
          </Tappable>
        </View>

        <View className="mx-4 mb-3 rounded-xl border border-neutral-200 bg-card p-4 dark:border-neutral-800">
          <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('resources.introTitle')}
          </Text>
          <Text className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">
            {introduction ? introduction : t('resources.noIntro')}
          </Text>
        </View>

        {detailRelated.length > 0 ? (
          <View className="mx-4 mb-3 rounded-xl border border-neutral-200 bg-card p-4 dark:border-neutral-800">
            <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('resources.relatedResources')}
            </Text>
            {detailRelated.map((related) => (
              <Tappable
                key={related.id}
                onPress={() => void openDetail(related)}
                className="mt-2 flex-row items-center justify-between rounded-md bg-neutral-100 px-3 py-2 dark:bg-neutral-800"
              >
                <Text
                  className="mr-3 flex-1 text-xs text-neutral-800 dark:text-neutral-200"
                  numberOfLines={1}
                >
                  {related.title}
                </Text>
                <Text className="text-xs text-neutral-500">
                  {t('resources.downloadCount')}: {related.downloadCount ?? 0}
                </Text>
              </Tappable>
            ))}
          </View>
        ) : null}

        {canDownload ? (
          <Tappable
            disabled={downloading}
            onPress={() => onDownload(resource)}
            className="mx-4 mb-6 items-center rounded-md bg-neutral-900 py-2.5 dark:bg-neutral-100"
          >
            <Text className="text-sm text-neutral-50 dark:text-neutral-900">
              {t('resources.download')}
            </Text>
          </Tappable>
        ) : (
          <Text className="mx-4 mb-6 text-xs text-neutral-500">{t('resources.noFile')}</Text>
        )}
      </ScrollView>
    )
  }

  return (
    <View className="flex-1 bg-background">
      <NavChrome>
        <NavBar title={t('resources.title')} onBack={detail ? closeDetail : undefined} />
      </NavChrome>

      {detail ? (
        detailContent()
      ) : (
        <>
          <View className="px-4 pb-2">
            <Text className="mb-1 text-xs text-neutral-500">{t('resources.subtitle')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={search}
              onChangeText={setSearch}
              placeholder={t('resources.searchPlaceholder')}
              placeholderTextColor={tokens.text.secondary}
              style={{ backgroundColor: tokens.surface.inputBg, color: tokens.text.primary }}
              className="h-9 rounded-md border border-neutral-200 px-3 text-sm dark:border-neutral-800"
            />
          </View>

          {categories.length > 0 ? (
            <View className="px-4 pb-2">
              {/* 分类筛选统一走共享 CategoryMenu(横滑条);'all'=全部 */}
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
            </View>
          ) : null}

          {/* 新建/编辑入口（对齐 web /resources/edit）：表单在原生 ResourceEdit 屏 */}
          <View className="px-4 pb-2">
            <Tappable
              onPress={() => navigation.navigate('ResourceEdit', {})}
              className="items-center rounded-md border border-neutral-300 py-2 dark:border-neutral-700"
              accessibilityLabel={t('resourceEdit.createTitle')}
            >
              <Text className="text-xs text-neutral-700 dark:text-neutral-300">
                {t('resourceEdit.createTitle')}
              </Text>
            </Tappable>
          </View>

          {listContent()}
        </>
      )}
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
