// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getImageGallery, resolveFileUrl } from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  ImageGenGalleryScreen as SharedImageGenGalleryScreen,
  type GalleryImageItem,
} from '@ihui/rn-app'
import ImagePreviewModal from '../components/ImagePreviewModal'
import { appAlert } from '../components/BottomPops'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20

/** ai_gc_content 行(与 drizzle schema 的列集一致) */
interface GalleryRow {
  id: string
  userUuid: string
  agentId: string | null
  gcType: string | null
  content: string | null
  status: number | null
  createdAt: string
  updatedAt: string
}

/** content 本身是图片地址时才可当图片用;提示词一律不当图片(避免把文字塞进 Image.src) */
function imageUrlOf(content: string | null): string | null {
  const raw = content?.trim()
  if (!raw) return null
  if (/^https?:\/\//i.test(raw) || raw.startsWith('/uploads/') || raw.startsWith('/files/')) {
    const resolved = resolveFileUrl(raw)
    return resolveContentCoverUrl(resolved) ?? resolved
  }
  return null
}

/**
 * 公开图库 —— 对齐 web `/image-gen/gallery`。
 *
 * 〔门 39 六屏共享化第一批 2026-10-22〕UI 已下沉到共享层 `@ihui/rn-app` 的
 * ImageGenGalleryScreen —— 本文件改成 wrapper,只留平台侧四件事:API 分页、图片地址解析
 * (`resolveFileUrl` 属 api-client)、全屏预览弹层(`ImagePreviewModal`)与"非图片"提示
 * (`appAlert`)、i18n/时间格式化/主题注入。
 *
 * 契约(按 apps/api/src/routes/other/image-gen-routes.ts 与 ai_gc_content 表实读):
 *  - `GET /api/image-gen/gallery` 返回 `{ list, total, page, pageSize }`,行 = `ai_gc_content`;
 *  - 该表只有 id/userUuid/agentId/gcType/content/status/createdAt/updatedAt,**没有 image_url 列**,
 *    web 页假设的 imageUrl/authorName/likeCount 三个字段在响应里都不存在;
 *  - `POST /image-gen/generate` 把提示词写进 `content`,所以本屏把 content 当作提示词展示;
 *    仅当旧数据的 content 本身是一个图片地址时才渲染图片(不伪造 URL,也不显示假作者/假点赞)。
 *  - 分页参数上限 pageSize=100(routes/other/_shared.ts 的 paginationSchema)。
 */
export default function ImageGenGalleryScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()

  const [preview, setPreview] = useState<{ urls: string[]; index: number } | null>(null)

  const dateFmt = useMemo(() => createDateFormatter(locale, 'yearMonthDay'), [locale])

  /** 原实现上拉失败静默、下拉刷新靠 `setRefreshing(true)` 手工开合;统一交给 hook */
  const fetchGallery = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      try {
        const res = await getImageGallery<GalleryRow>({ page, pageSize })
        if (!res.success) {
          return { success: false as const, error: t('imageGenGallery.loadFailed') }
        }
        return { success: true as const, data: { list: res.data.list, total: res.data.total } }
      } catch {
        return { success: false as const, error: t('imageGenGallery.loadFailed') }
      }
    },
    [t],
  )

  const list = usePaginatedList<GalleryRow>(fetchGallery, PAGE_SIZE, {
    dedupeBy: (row) => row.id,
  })

  const items = useMemo<GalleryImageItem[]>(
    () =>
      list.items.map((row) => ({
        id: row.id,
        content: row.content,
        imageUrl: imageUrlOf(row.content),
        createdAtText: Number.isNaN(new Date(row.createdAt).getTime())
          ? '—'
          : dateFmt.format(new Date(row.createdAt)),
      })),
    [list.items, dateFmt],
  )

  const previewSources = useMemo(
    () => (preview ? preview.urls.map((uri) => ({ uri })) : []),
    [preview],
  )

  return (
    <>
      <SharedImageGenGalleryScreen
        t={t}
        items={items}
        total={list.total}
        loading={list.loading}
        refreshing={list.refreshing}
        loadingMore={list.loadingMore}
        error={list.error}
        onRefresh={list.refresh}
        onRetry={list.refresh}
        onLoadMore={list.loadMore}
        onPreview={(urls, index) => setPreview({ urls, index })}
        onMissingImage={() =>
          appAlert(t('imageGenGallery.noImageTitle'), t('imageGenGallery.noImageHint'))
        }
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
      />

      <ImagePreviewModal
        visible={preview !== null}
        source={null}
        sources={previewSources}
        initialIndex={preview?.index ?? 0}
        onClose={() => setPreview(null)}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
