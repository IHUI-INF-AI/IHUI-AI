// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ARTIFACT_SUPPORTED_FMTS, getArtifactDownload, getArtifacts } from '@ihui/api-client'
import type { ArtifactListItem } from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { ArtifactsScreen as SharedArtifactsScreen, type ArtifactItem } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { appAlert } from '../components/BottomPops'

import { useShare } from '../share/share-service'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 50

/**
 * RN 端「产物中心」薄壳 —— 渲染全部委托共享屏
 * `packages/app/src/features/artifacts/ArtifactsScreen.tsx`,本文件只管平台侧:
 * 枚举取数(GET /api/artifacts?page&pageSize,与 web 同 pageSize=50)、
 * 导出下载(GET /api/artifacts/:id/download,按 kind 走 ARTIFACT_SUPPORTED_FMTS
 * 矩阵,文本体经 Share API 导出 —— 对齐 web <a download> 的「拿到文件」语义)、
 * 签名预览(仅 html_report:下载 html 后交 ArtifactPreview 屏内 WebView 渲染,
 * 与 web「token + iframe/新窗口」同一「在线看产物」语义;不依赖 ai-service 独立基址)。
 */
export function ArtifactsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const share = useShare()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  /**
   * 本屏是**页码翻页**型(共享屏给的是"第几页/共几页"分页条,不是上拉追页),
   * 所以走 hook 的 `goToPage`(替换语义)而不是 `loadMore`(追加语义) ——
   * 两种语义混用会让第 1 页的条目黏在第 3 页前面。
   */
  const fetchArtifacts = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const res = await getArtifacts({ page, pageSize })
      if (!res.success) {
        return { success: false as const, error: res.error || t('artifacts.loadFailed') }
      }
      if (!res.data) {
        return { success: false as const, error: t('artifacts.loadFailed') }
      }
      return {
        success: true as const,
        data: { list: res.data.list ?? [], total: res.data.total ?? 0 },
      }
    },
    [t],
  )

  const list = usePaginatedList<ArtifactListItem>(fetchArtifacts, PAGE_SIZE)

  const handleDownload = useCallback(
    async (item: ArtifactItem) => {
      // video_ref 无导出形态(共享屏已禁用按钮,此处按矩阵再挡一次)
      const fmts = ARTIFACT_SUPPORTED_FMTS[item.kind]
      const fmt = fmts.length > 0 ? fmts[0] : undefined
      if (!fmt) return
      setDownloadingId(item.id)
      try {
        const body = await getArtifactDownload(item.id, fmt)
        await share({ title: `${item.name}.v${item.version}.${fmt}`, text: body })
      } catch {
        // 下载失败不再借用列表 error(那会把整屏内容换成错误页),单独弹一次提示
        appAlert(t('artifacts.loadFailed'))
      } finally {
        setDownloadingId(null)
      }
    },
    [share, t],
  )

  const handlePreview = useCallback(
    (item: ArtifactItem) => {
      // 渲染直接走下载体(自包含 HTML),交 ArtifactPreview 屏内 WebView 加载 ——
      // 与 web「签名 token + iframe」同一「在线看产物」语义;免 RN 端维护
      // ai-service 独立基址(web 的 token+iframe 依赖同源反代)。
      navigation.navigate('ArtifactPreview', { artifactId: item.id, name: item.name })
    },
    [navigation],
  )

  const handleViewSession = useCallback(
    (item: ArtifactItem) => {
      navigation.navigate('Chat', { conversationId: item.session_id })
    },
    [navigation],
  )

  return (
    <SharedArtifactsScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      loading={list.loading}
      loadingMore={list.loadingMore}
      error={list.error}
      items={list.items}
      page={list.page}
      total={list.total}
      totalPages={list.totalPages}
      onPageChange={(target) => {
        // 共享屏的"下一页"是推进式(追加),上一页/跳页是替换 —— 与改造前逐字一致
        if (target === list.page + 1) list.loadMore()
        else list.goToPage(target)
      }}
      onRefresh={list.refresh}
      onDownload={(item) => void handleDownload(item)}
      downloadingId={downloadingId}
      onPreview={handlePreview}
      onViewSession={handleViewSession}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
