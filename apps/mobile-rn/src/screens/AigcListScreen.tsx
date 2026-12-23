// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { isRecord } from '@ihui/shared/utils/record-guard'
import { useTheme } from '../context/ThemeContext'
import { useCallback, useMemo, useState } from 'react'
import { usePaginatedList } from '../hooks'
import Video from 'react-native-video'
import { getAigcTasks, type AigcTask } from '@ihui/api-client'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import type { AudioPort } from '@ihui/types'
import { useAudioPlayer } from '@/platform/audio'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  AigcListScreen as SharedAigcListScreen,
  type AigcCategoryOption,
  type AigcFileType,
  type AigcListItem,
  type AigcListScreenProps,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

type Nav = NativeStackNavigationProp<RootStackParamList>

/** 分页大小(首次与上拉一致,避免后端按 page/pageSize 计算偏移时出现重叠/空洞) */
const PAGE_SIZE = 20

const CATEGORIES: AigcCategoryOption[] = [
  { key: 'all', label: 'home.matAll' },
  { key: 'image', label: 'chat.assetCatImage', fileType: 0 },
  { key: 'video', label: 'chat.assetCatVideo', fileType: 1 },
  { key: 'audio', label: 'chat.assetCatAudio', fileType: 3 },
  { key: 'text', label: 'menu.catCopyShort', fileType: 4 },
]

/** 按分类 key 解析对应的 fileType(供 API 查询用,'all' 不传 fileType) */
function fileTypeForCategory(key: AigcCategoryOption['key']): AigcFileType | undefined {
  return CATEGORIES.find((c) => c.key === key)?.fileType
}

function asString(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined
}

function asFileType(v: unknown): AigcFileType {
  if (v === 0 || v === 1 || v === 3 || v === 4) return v
  return 0
}

/** 将 AIGC 任务(result 为 unknown)安全映射为 UI 层 AigcListItem,避免 any
 *  tr 由调用方注入:模块顶层不调 t()(求值早于 I18nProvider 挂载,运行必炸) */
function toAigcWork(task: AigcTask, tr: (key: string) => string): AigcListItem {
  const r = isRecord(task.result) ? task.result : {}
  return {
    id: task.taskId,
    title: asString(r.title) ?? tr('aigcCover.workTitleDefault'),
    subtitle: asString(r.subtitle),
    prompt: asString(r.prompt),
    content: asString(r.content),
    fileUrl: resolveContentCoverUrl(asString(r.fileUrl)),
    coverUrl: resolveContentCoverUrl(asString(r.coverUrl)),
    audioUrl: resolveContentCoverUrl(asString(r.audioUrl)),
    duration: asString(r.duration),
    fileType: asFileType(r.fileType),
    createdAt: task.createdAt ?? '',
  }
}

/** 内联视频渲染器 — react-native-video 真解码;布局由共享屏卡位约束,本组件只铺满 */
function InlineVideo({ uri, onError }: { uri: string; onError?: () => void }) {
  return (
    <Video
      source={{ uri }}
      style={{ width: '100%', height: '100%' }}
      resizeMode="contain"
      controls
      onError={onError}
    />
  )
}

/** 音频端口 — expo-audio 真注入(共享屏只认端口形状,不感知宿主 SDK) */
function useAudioPort(): AudioPort {
  const player = useAudioPlayer(null)
  return useMemo<AudioPort>(
    () => ({
      play(url) {
        player.replace(url)
        player.play()
      },
      pause() {
        player.pause()
      },
      stop() {
        // expo-audio 没有 stop():暂停 + 归零头,行为等价
        player.pause()
        void player.seekTo(0)
      },
    }),
    [player],
  )
}

/**
 * RN 薄壳 — 只保留取数/分页/状态与端口注入,渲染全部交给共享 AigcListScreen。
 * 原端内 MaterialList 视图与 CourseCarousel 已删:
 * - 列表渲染由共享屏 packages/app/src/features/aigc-list/AigcListScreen.tsx:88-167(renderItem)+ :239-256(FlatList)承接;
 *   头部 :208-212、分类栏 :214-231、空态 :248-254、发布 FAB :258-260 均同屏承接;
 * - 轮播能力共享屏此前缺失,现以可选 carousel props 注入,由共享屏 :171-206 渲染,缺省不渲染。
 */
export default function AigcListScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<Nav>()
  const [category, setCategory] = useState<AigcCategoryOption['key']>('all')

  /**
   * 取数器:分类与语言身份进依赖 —— 换分类/换语言时 hook 自己重取首屏(替换语义),
   * 不再手工 `setItems([]) + setPage(1) + setHasMore(true) + setLoading(true)` 四连。
   * 后端只回 list 不回 total ⇒ 回数组形态,由 hook 按"本页是否取满"判到底。
   * 异常在 fetcher 内兜住(原实现会把 `toUserFriendlyMessage` 的友好文案丢掉)。
   */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      const fileType = fileTypeForCategory(category)
      try {
        const res = await getAigcTasks({
          page: q.page,
          pageSize: q.pageSize,
          ...(fileType !== undefined ? { fileType } : {}),
        })
        if (!res.success) {
          return { success: false as const, error: res.error || t('chat.notes.loadFailShort') }
        }
        return { success: true as const, data: res.data.list.map((task) => toAigcWork(task, t)) }
      } catch (e: unknown) {
        const detail = toFriendlyOr(e, typeof e === 'string' ? e : '')
        return {
          success: false as const,
          error: detail.trim() ? toUserFriendlyMessage(e) : t('chat.notes.loadFailShort'),
        }
      }
    },
    [category, t],
  )

  const list = usePaginatedList<AigcListItem>(fetcher, PAGE_SIZE, { dedupeBy: (item) => item.id })

  /** 分类切换:只换 state,fetcher 换身份即自动重取(在飞的旧请求由 hook 的 requestSeq 丢弃) */
  const handleSelectCategory = useCallback((key: AigcCategoryOption['key']) => {
    setCategory(key)
  }, [])

  const openWork = (work: AigcListItem) => {
    navigation.navigate('AigcCover', { id: work.id, title: work.title })
  }

  const goPublish = () => navigation.navigate('AigcPublish')

  const { onToast } = useHostPorts()
  const audio = useAudioPort()
  /** 播放态由宿主持有(共享屏只按 id 渲染播放/停止文案),播完/失败由宿主清空 */
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null)
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null)

  const toggleVideo = (work: AigcListItem) => {
    if (!work.fileUrl) {
      onToast(t('common.failed'))
      return
    }
    setPlayingVideoId((prev) => (prev === work.id ? null : work.id))
  }

  const toggleAudio = (work: AigcListItem) => {
    if (playingAudioId === work.id) {
      audio.stop()
      setPlayingAudioId(null)
      return
    }
    const url = work.audioUrl || work.fileUrl
    if (!url) {
      onToast(t('common.failed'))
      return
    }
    audio.play(url)
    setPlayingAudioId(work.id)
  }

  /** 共享屏 props:轮播能力以可选端口注入(共享屏缺省不渲染),端内不再自绘一份 */
  const sharedListProps: AigcListScreenProps = {
    t,
    items: list.items,
    categories: CATEGORIES.map((c) => ({ ...c, label: t(c.label) })),
    category,
    loading: list.loading,
    refreshing: list.refreshing,
    error: list.error,
    onSelectCategory: handleSelectCategory,
    onRefresh: list.refresh,
    onPressItem: openWork,
    onPublish: goPublish,
    onBack: () => navigation.goBack(),
    onLoadMore: list.loadMore,
    colorScheme: resolvedTheme,
    onToast,
    audio,
    playingAudioId,
    onToggleAudio: toggleAudio,
    video: { playingId: playingVideoId, onToggle: toggleVideo, Renderer: InlineVideo },
    carousel: { items: list.items.slice(0, 5), onPress: openWork },
  }

  return <SharedAigcListScreen {...sharedListProps} />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
