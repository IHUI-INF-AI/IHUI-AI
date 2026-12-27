// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  ARTIFACT_SUPPORTED_FMTS,
  clearMagpieArtifactStorage,
  createMagpieArtifactFromType,
  duplicateMagpieArtifact,
  getArtifactDownload,
  getBaseUrl,
  getUnifiedArtifacts,
  importSharedMagpieArtifact,
  shareMagpieArtifact,
  updateMagpieArtifactMeta,
} from '@ihui/api-client'
import type { UnifiedArtifactItem, UnifiedArtifactsQuery } from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  DEFAULT_UNIFIED_ARTIFACT_FILTER,
  DEFAULT_UNIFIED_ARTIFACT_SORT,
  unifiedArtifactText,
  type UnifiedArtifactFilter,
  type UnifiedArtifactSort,
} from '@ihui/shared/artifact'
import {
  ArtifactsScreen as SharedArtifactsScreen,
  type ArtifactActionKind,
  type ArtifactActionPayload,
  type ArtifactItem,
} from '@ihui/rn-app'
import { openExternal } from '@ihui/ui-native'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { appAlert } from '../components/BottomPops'
import { copyText } from '../lib/clipboard-copy'
import { toAbsoluteUrl } from '../lib/external-url'
import { useShare } from '../share/share-service'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 50

/**
 * RN 端「产物中心」薄壳（2026-12-27 产物统一 P8）—— 渲染全部委托共享屏
 * `packages/app/src/features/artifacts/ArtifactsScreen.tsx`，本文件只管平台侧：
 * 统一取数（GET /api/artifacts 聚合 G3 + 当前用户 Magpie）、筛选/排序参数、
 * 用户态 Magpie 动作（改名/移动/置顶/归档/复制/清理/分享/新建/导入）、
 * G3 导出下载、G3 签名/预览链与查看会话。小程序经 `@rn-shells/ArtifactsScreen`
 * 直接复用同一薄壳，三端共用共享屏与共享动作能力表，不在页面里另写一套判断。
 */
export function ArtifactsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const share = useShare()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<UnifiedArtifactFilter>(DEFAULT_UNIFIED_ARTIFACT_FILTER)
  const [sort, setSort] = useState<UnifiedArtifactSort>(DEFAULT_UNIFIED_ARTIFACT_SORT)
  const [counts, setCounts] = useState({ all: 0, g3: 0, magpie: 0 })
  const [folders, setFolders] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState(false)

  const copy = useCallback(
    (key: Parameters<typeof unifiedArtifactText>[1], values?: Record<string, string | number>) =>
      unifiedArtifactText(locale, key, values),
    [locale],
  )

  const fetchArtifacts = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const query: UnifiedArtifactsQuery = {
        page,
        pageSize,
        source: filter.source,
        kind: filter.kind,
        status: filter.status,
        folder: filter.folder || undefined,
        q: filter.q || undefined,
        sort,
      }
      const res = await getUnifiedArtifacts(query)
      if (!res.success) {
        return { success: false as const, error: res.error || t('artifacts.loadFailed') }
      }
      if (!res.data) {
        return { success: false as const, error: t('artifacts.loadFailed') }
      }
      setCounts(res.data.counts ?? { all: res.data.total ?? 0, g3: 0, magpie: 0 })
      setFolders(res.data.folders ?? [])
      return {
        success: true as const,
        data: { list: res.data.list ?? [], total: res.data.total ?? 0 },
      }
    },
    [filter, sort, t],
  )

  const list = usePaginatedList<UnifiedArtifactItem>(fetchArtifacts, PAGE_SIZE)

  const handleFilterChange = useCallback((patch: Partial<UnifiedArtifactFilter>) => {
    setFilter((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleDownload = useCallback(
    async (item: ArtifactItem) => {
      // video_ref 无导出形态（共享屏已禁用按钮，此处按矩阵再挡一次）
      if (item.kind === 'web') return
      const fmts = ARTIFACT_SUPPORTED_FMTS[item.kind]
      const fmt = fmts.length > 0 ? fmts[0] : undefined
      if (!fmt) return
      setDownloadingId(item.id)
      try {
        const body = await getArtifactDownload(item.id, fmt)
        await share({ title: `${item.name}.v${item.version}.${fmt}`, text: body })
      } catch {
        // 下载失败不再借用列表 error（那会把整屏内容换成错误页），单独弹一次提示
        appAlert(t('artifacts.loadFailed'))
      } finally {
        setDownloadingId(null)
      }
    },
    [share, t],
  )

  const handlePreview = useCallback(
    (item: ArtifactItem) => {
      navigation.navigate('ArtifactPreview', { artifactId: item.id, name: item.name })
    },
    [navigation],
  )

  const handleViewSession = useCallback(
    (item: ArtifactItem) => {
      if (!item.session_id) return
      navigation.navigate('Chat', { conversationId: item.session_id })
    },
    [navigation],
  )

  const handleMagpieAction = useCallback(
    async (
      item: ArtifactItem | null,
      action: ArtifactActionKind,
      payload?: ArtifactActionPayload,
    ) => {
      if (actionBusy) return
      setNotice(null)
      setActionError(null)
      try {
        if (action === 'open') {
          const raw = item?.open_url || item?.preview_url || ''
          const target = toAbsoluteUrl(raw, getBaseUrl())
          if (!target) return
          await openExternal(target, () => appAlert(t('common.cannotOpenLink')))
          return
        }
        if (action === 'copy_share_link') {
          const url = item?.shared_url || ''
          if (!url) return
          if (copyText(url)) setNotice(copy('copied'))
          else setActionError(copy('actionFailed'))
          return
        }
        if (!item && action !== 'new' && action !== 'import') return
        setActionBusy(true)

        const fail = (error?: string) => {
          setActionError(error || copy('actionFailed'))
        }
        const succeeded = (message: string) => {
          setNotice(message)
          list.refresh()
        }

        if (action === 'new') {
          const res = await createMagpieArtifactFromType({
            type: payload?.type || 'docs',
            title: payload?.title || undefined,
          })
          if (!res.success || !res.data) return fail(res.error)
          succeeded(copy('createdToast'))
        } else if (action === 'import') {
          if (!payload?.url) return
          const res = await importSharedMagpieArtifact({
            url: payload.url,
            ...(payload.invite ? { invite: payload.invite } : {}),
          })
          if (!res.success || !res.data) return fail(res.error)
          succeeded(copy('importedToast'))
        } else if (action === 'rename') {
          const title = payload?.title?.trim() || ''
          if (!item || !title) return
          const res = await updateMagpieArtifactMeta({ id: item.id, title })
          if (!res.success) return fail(res.error)
          succeeded(copy('updatedToast'))
        } else if (action === 'move_folder') {
          if (!item) return
          const res = await updateMagpieArtifactMeta({
            id: item.id,
            folder: payload?.folder?.trim() || '',
          })
          if (!res.success) return fail(res.error)
          succeeded(copy('updatedToast'))
        } else if (action === 'pin' || action === 'unpin') {
          if (!item) return
          const res = await updateMagpieArtifactMeta({ id: item.id, pinned: action === 'pin' })
          if (!res.success) return fail(res.error)
          succeeded(copy('updatedToast'))
        } else if (action === 'archive' || action === 'unarchive') {
          if (!item) return
          const res = await updateMagpieArtifactMeta({
            id: item.id,
            archived: action === 'archive',
          })
          if (!res.success) return fail(res.error)
          succeeded(copy('updatedToast'))
        } else if (action === 'duplicate') {
          if (!item) return
          const res = await duplicateMagpieArtifact(item.id)
          if (!res.success || !res.data) return fail(res.error)
          succeeded(copy('duplicatedToast'))
        } else if (action === 'clear_storage') {
          if (!item) return
          const res = await clearMagpieArtifactStorage(item.id, payload?.what ?? 'db')
          if (!res.success) return fail(res.error)
          succeeded(copy('clearedToast'))
        } else if (action === 'share') {
          if (!item) return
          const res = await shareMagpieArtifact({ id: item.id, action: 'share' })
          if (!res.success || !res.data) return fail(res.error)
          const url = typeof res.data.url === 'string' ? res.data.url : ''
          setNotice(url ? `${copy('shareUrlLabel')}: ${url}` : copy('updatedToast'))
          if (url) {
            await share({ title: item.title || item.name, text: url }).catch(() => {})
          }
          list.refresh()
        } else if (action === 'unshare') {
          if (!item) return
          const res = await shareMagpieArtifact({ id: item.id, action: 'unshare' })
          if (!res.success) return fail(res.error)
          succeeded(copy('updatedToast'))
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : copy('actionFailed'))
      } finally {
        setActionBusy(false)
      }
    },
    [actionBusy, copy, list, share],
  )

  return (
    <SharedArtifactsScreen
      t={t}
      locale={locale}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      loading={list.loading}
      loadingMore={list.loadingMore}
      error={list.error || null}
      notice={notice}
      actionError={actionError}
      items={list.items}
      page={list.page}
      total={list.total}
      totalPages={list.totalPages}
      filter={filter}
      sort={sort}
      counts={counts}
      folders={folders}
      onFilterChange={handleFilterChange}
      onSortChange={setSort}
      onPageChange={(target) => {
        // 共享屏的"下一页"是推进式（追加），上一页/跳页是替换 —— 与改造前逐字一致
        if (target === list.page + 1) list.loadMore()
        else list.goToPage(target)
      }}
      onRefresh={list.refresh}
      onDownload={(item) => void handleDownload(item)}
      downloadingId={downloadingId}
      onPreview={handlePreview}
      onViewSession={handleViewSession}
      onMagpieAction={(item, action, payload) => void handleMagpieAction(item, action, payload)}
      actionBusy={actionBusy}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
