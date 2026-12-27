// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物中心共享屏 — 对齐 web apps/web/app/(main)/artifacts/page.tsx（2026-12-27 产物统一 P8）。
 *
 * 同一屏承载两类产物：
 *  - G3 AI 交付物：保留原有 kind 徽标 / 预览 / 下载 / 查看会话；
 *  - Magpie 网页制品：筛选、搜索、排序、分页与用户自助动作（打开/分享/改名/移动/置顶/
 *    归档/复制/清理/模板新建/导入分享），动作只读服务端下发的 actions 与共享能力表。
 * 取数、接口调用与平台跳转由平台薄壳负责（Web 同源 cookie、RN/小程序走 @ihui/api-client）。
 */
import { useEffect, useMemo, useState } from 'react'
import {
  Archive,
  ArrowUp,
  Copy,
  Download,
  Eye,
  Folder,
  Upload,
  MessageSquare,
  PackageOpen,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  X,
} from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import {
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnHue,
  rnHueTintOnly,
  rnTokens,
  rnRadius,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import {
  DEFAULT_UNIFIED_ARTIFACT_FILTER,
  DEFAULT_UNIFIED_ARTIFACT_SORT,
  unifiedArtifactText,
  unifiedKindLabelKey,
  type UnifiedArtifactAction,
  type UnifiedArtifactFilter,
  type UnifiedArtifactKind,
  type UnifiedArtifactSort,
  type UnifiedArtifactStatus,
} from '@ihui/shared/artifact'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageHeaderTitle } from '../../components/PageHeader'
import { EmptyState } from '../../components/ScreenStates'
import { ListPager } from '../../components/ListPager'
import { PageShell } from '../../components/PageShell'
import { Button, badgeBox, cardSurface, badgeTextStyle } from '@ihui/ui-native'

export type ArtifactItemKind = 'html_report' | 'slides' | 'sheet' | 'doc' | 'video_ref' | 'web'

/**
 * 产物条目投影（消费统一 DTO @ihui/api-client UnifiedArtifactItem，兼容旧 G3 字段）。
 * 本包不依赖 api-client，按既有惯例落逐字段同构可选类型，薄壳直接传统一返回值。
 */
export interface ArtifactItem {
  id: string
  source?: 'g3' | 'magpie'
  kind: ArtifactItemKind
  artifactType?: string
  title?: string
  name: string
  description?: string
  version: number
  created_at: string
  updated_at?: string
  status?: UnifiedArtifactStatus
  pinned?: boolean
  archived?: boolean
  folder?: string
  session_id?: string
  payload_ref?: string
  size_bytes?: number
  storage_bytes?: number
  version_count?: number
  shared_url?: string
  shared_version?: number
  open_url?: string
  preview_url?: string
  download_url?: string
  actions?: UnifiedArtifactAction[]
  /** 兼容 RN 壳 ArtifactPreview 导航所需（与 G3 旧字段同义）。 */
  titleForPreview?: string
}

/** 产物编辑器提交载荷（重命名/移动/新建/导入/清理共用，避免每类动作各建一份弹窗）。 */
export interface ArtifactActionPayload {
  title?: string
  folder?: string
  type?: string
  url?: string
  invite?: string
  what?: 'db' | 'assets'
}

export type ArtifactActionKind = UnifiedArtifactAction | 'new' | 'import'

/** kind 徽标语义色（固定语义色，与 Web 页同源档位；新增 web 用中性语义色）。 */
const ARTIFACT_KIND_PALETTE: Record<ArtifactItemKind, { bg: string; fg: string }> = {
  html_report: { bg: rnHue.purple.tintStrong, fg: rnHue.purple.fg },
  slides: { bg: rnHue.blue.tintStrong, fg: rnHue.blue.fg },
  sheet: { bg: rnHue.emerald.tintStrong, fg: rnHue.emerald.fg },
  doc: { bg: rnHueTintOnly.neutral.tintStrong, fg: rnTokens.gray['500'] },
  video_ref: { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg },
  web: { bg: rnHueTintOnly.neutral.tintStrong, fg: rnTokens.gray['500'] },
}

const KIND_OPTIONS: Array<'all' | UnifiedArtifactKind> = [
  'all',
  'html_report',
  'slides',
  'sheet',
  'doc',
  'video_ref',
  'web',
]
const STATUS_OPTIONS: Array<'all' | 'pinned' | 'archived'> = ['all', 'pinned', 'archived']
const MAGPIE_TYPE_OPTIONS = [
  'docs',
  'slides',
  'motion',
  'design',
  'sheets',
  'data',
  'whiteboard',
  '3d',
  'custom',
]
const SORT_CYCLE: UnifiedArtifactSort[] = ['updated_desc', 'created_desc', 'title_asc']

function isMagpie(item: ArtifactItem): boolean {
  return item.source === 'magpie' || item.kind === 'web'
}

function kindLabelKey(kind: ArtifactItemKind): string {
  return `artifacts.kind_${kind}`
}

/** created_at → 相对时间文案（阈值与 Web formatCreated 一致）。 */
export function formatArtifactCreated(iso: string, t: TFunction): string {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  const diff = Date.now() - ms
  if (diff < 10_000) return t('artifacts.justNow')
  if (diff < 60_000) return t('artifacts.secondsAgo', { n: Math.floor(diff / 1000) })
  if (diff < 3_600_000) return t('artifacts.minutesAgo', { n: Math.floor(diff / 60_000) })
  if (diff < 86_400_000) return t('artifacts.hoursAgo', { n: Math.floor(diff / 3_600_000) })
  return t('artifacts.daysAgo', { n: Math.floor(diff / 86_400_000) })
}

interface ArtifactsScreenProps {
  t: TFunction
  /** 当前界面语言（用于统一产物五语文案；缺省中文）。 */
  locale?: string
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading?: boolean
  loadingMore?: boolean
  error?: string | null
  previewError?: string | null
  notice?: string | null
  actionError?: string | null
  items?: ArtifactItem[]
  page?: number
  totalPages?: number
  total?: number
  onPageChange?: (page: number) => void
  onRefresh?: () => void
  filter?: UnifiedArtifactFilter
  sort?: UnifiedArtifactSort
  counts?: { all: number; g3: number; magpie: number }
  folders?: string[]
  onFilterChange?: (patch: Partial<UnifiedArtifactFilter>) => void
  onSortChange?: (sort: UnifiedArtifactSort) => void
  onDownload?: (item: ArtifactItem) => void
  downloadingId?: string | null
  onPreview?: (item: ArtifactItem) => void
  onViewSession?: (item: ArtifactItem) => void
  /** 用户态 Magpie 统一动作入口；由薄壳调用 @ihui/api-client 并刷新列表。 */
  onMagpieAction?: (
    item: ArtifactItem | null,
    action: ArtifactActionKind,
    payload?: ArtifactActionPayload,
  ) => void | Promise<void>
  actionBusy?: boolean
}

type EditorState = {
  kind: 'rename' | 'move_folder' | 'clear_storage' | 'new' | 'import'
  item: ArtifactItem | null
  value: string
  second: string
}

function createArtifactsStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    desc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    toolbar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    searchRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    searchInput: {
      flex: 1,
      minHeight: 34,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.inputBg,
      color: tk.text.primary,
      fontSize: rnType.label.size,
    },
    chipScroll: { flexGrow: 0 },
    chipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingRight: rnSpacing.sm,
    },
    editorCard: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.card,
    },
    editorTitle: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    editorInput: {
      minHeight: 34,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.inputBg,
      color: tk.text.primary,
      fontSize: rnType.label.size,
    },
    emptyBox: {
      alignItems: 'center',
      paddingVertical: rnSpacing['3xl'],
      gap: rnSpacing['xs-loose'],
    },
    emptyText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['sm-loose'],
    },
    rowMain: { flex: 1, minWidth: 0, gap: rnSpacing.xs },
    rowName: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rowMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      flexWrap: 'wrap',
    },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    badge: { ...badgeBox },
    badgeText: { ...badgeTextStyle },
    sessionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.xs,
      paddingHorizontal: 0,
    },
    sessionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.DEFAULT,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: rnSpacing.xs,
      flexShrink: 1,
      maxWidth: '64%',
    },
    actionBtn: {
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    actionText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    countText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
      flexShrink: 1,
    },
    refreshBtn: {
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    refreshText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
  })
}

export function ArtifactsScreen({
  t,
  locale = 'zh-CN',
  onBack,
  colorScheme = 'light',
  loading = false,
  loadingMore = false,
  error = null,
  previewError = null,
  notice = null,
  actionError = null,
  items = [],
  page = 1,
  totalPages = 1,
  total = 0,
  onPageChange,
  onRefresh,
  filter = DEFAULT_UNIFIED_ARTIFACT_FILTER,
  sort = DEFAULT_UNIFIED_ARTIFACT_SORT,
  counts,
  folders = [],
  onFilterChange,
  onSortChange,
  onDownload,
  downloadingId = null,
  onPreview,
  onViewSession,
  onMagpieAction,
  actionBusy = false,
}: ArtifactsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createArtifactsStyles(tk), [tk])
  const copy = useMemo(
    () =>
      (key: Parameters<typeof unifiedArtifactText>[1], values?: Record<string, string | number>) =>
        unifiedArtifactText(locale, key, values),
    [locale],
  )
  const [searchDraft, setSearchDraft] = useState(filter.q)
  const [editor, setEditor] = useState<EditorState | null>(null)
  useEffect(() => setSearchDraft(filter.q), [filter.q])

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <PageHeaderTitle icon={PackageOpen} colorScheme={colorScheme}>
        {t('artifacts.title')}
      </PageHeaderTitle>
    </PageShell.Header>
  )

  const submitSearch = () => {
    if (!onFilterChange) return
    const q = searchDraft.trim()
    if (q !== filter.q) onFilterChange({ q })
  }

  const openEditor = (next: EditorState) => setEditor(next)
  const closeEditor = () => setEditor(null)
  const submitEditor = () => {
    if (!editor || !onMagpieAction || actionBusy) return
    const { kind, item, value, second } = editor
    if (kind === 'rename') {
      const title = value.trim()
      if (!title || !item) return
      void onMagpieAction(item, 'rename', { title })
    } else if (kind === 'move_folder') {
      if (!item) return
      void onMagpieAction(item, 'move_folder', { folder: value.trim() })
    } else if (kind === 'clear_storage') {
      if (!item) return
      void onMagpieAction(item, 'clear_storage', { what: second === 'assets' ? 'assets' : 'db' })
    } else if (kind === 'new') {
      void onMagpieAction(null, 'new', { type: second || 'docs', title: value.trim() })
    } else if (kind === 'import') {
      const url = value.trim()
      if (!url) return
      void onMagpieAction(null, 'import', { url, invite: second.trim() })
    }
    closeEditor()
  }

  const renderActionLabel = (action: ArtifactActionKind): string => {
    switch (action) {
      case 'open':
        return copy('open')
      case 'preview':
        return copy('preview')
      case 'download':
        return copy('download')
      case 'view_session':
        return copy('viewSession')
      case 'share':
        return copy('share')
      case 'copy_share_link':
        return copy('copyShareLink')
      case 'unshare':
        return copy('unshare')
      case 'rename':
        return copy('rename')
      case 'move_folder':
        return copy('moveFolder')
      case 'pin':
        return copy('pin')
      case 'unpin':
        return copy('unpin')
      case 'archive':
        return copy('archive')
      case 'unarchive':
        return copy('unarchive')
      case 'duplicate':
        return copy('duplicate')
      case 'clear_storage':
        return copy('clearStorage')
      default:
        return action
    }
  }

  const renderActionIcon = (action: ArtifactActionKind, color: string) => {
    switch (action) {
      case 'open':
      case 'preview':
        return <Eye size={ICON_SIZES.sm} color={color} />
      case 'download':
        return <Download size={ICON_SIZES.sm} color={color} />
      case 'view_session':
        return <MessageSquare size={ICON_SIZES.sm} color={color} />
      case 'rename':
        return <Pencil size={ICON_SIZES.sm} color={color} />
      case 'move_folder':
        return <Folder size={ICON_SIZES.sm} color={color} />
      case 'pin':
      case 'unpin':
        return <ArrowUp size={ICON_SIZES.sm} color={color} />
      case 'archive':
      case 'unarchive':
        return <Archive size={ICON_SIZES.sm} color={color} />
      case 'duplicate':
      case 'copy_share_link':
        return <Copy size={ICON_SIZES.sm} color={color} />
      case 'clear_storage':
        return <Trash2 size={ICON_SIZES.sm} color={color} />
      case 'unshare':
        return <X size={ICON_SIZES.sm} color={color} />
      case 'new':
        return <Plus size={ICON_SIZES.sm} color={color} />
      case 'import':
        return <Upload size={ICON_SIZES.sm} color={color} />
      case 'share':
      default:
        return <Share2 size={ICON_SIZES.sm} color={color} />
    }
  }

  const handleMagpieAction = (item: ArtifactItem, action: ArtifactActionKind) => {
    if (!onMagpieAction || actionBusy) return
    if (action === 'rename') {
      openEditor({ kind: 'rename', item, value: item.title || item.name, second: '' })
      return
    }
    if (action === 'move_folder') {
      openEditor({ kind: 'move_folder', item, value: item.folder ?? '', second: '' })
      return
    }
    if (action === 'clear_storage') {
      openEditor({ kind: 'clear_storage', item, value: '', second: 'db' })
      return
    }
    void onMagpieAction(item, action)
  }

  const renderItem = (item: ArtifactItem) => {
    const magpie = isMagpie(item)
    const tone = ARTIFACT_KIND_PALETTE[item.kind] ?? ARTIFACT_KIND_PALETTE.doc
    const canDownload = !magpie && (onDownload ?? null) !== null && item.kind !== 'video_ref'
    const downloading = downloadingId === item.id
    const title = item.title || item.name
    const actions: UnifiedArtifactAction[] = Array.isArray(item.actions)
      ? item.actions.filter((a) => !['preview', 'download', 'view_session'].includes(a))
      : magpie
        ? ['open', 'rename', 'move_folder', 'pin', 'duplicate', 'clear_storage', 'share']
        : []
    return (
      <View key={item.id} testID={`artifact-row-${item.id}`} style={styles.row}>
        <View style={styles.rowMain}>
          <Text style={styles.rowName} numberOfLines={1}>
            {title}
          </Text>
          {item.description ? (
            <Text style={styles.metaText} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
          <View style={styles.rowMeta}>
            <View style={[styles.badge, { backgroundColor: tone.bg }]}>
              <Text style={[styles.badgeText, { color: tone.fg }]}>
                {magpie ? copy('kindWeb') : t(kindLabelKey(item.kind))}
              </Text>
            </View>
            {magpie && item.pinned ? (
              <Text style={styles.metaText}>{copy('statusPinned')}</Text>
            ) : null}
            {magpie && item.archived ? (
              <Text style={styles.metaText}>{copy('statusArchived')}</Text>
            ) : null}
            {magpie && item.folder ? <Text style={styles.metaText}>{item.folder}</Text> : null}
            <Text style={styles.metaText}>v{item.version}</Text>
            <Text style={styles.metaText}>
              {formatArtifactCreated(item.updated_at || item.created_at, t)}
            </Text>
          </View>
          {item.session_id && onViewSession ? (
            <Button
              testID={`session-link-${item.id}`}
              variant="ghost"
              size="mini"
              style={styles.sessionBtn}
              accessibilityLabel={t('artifacts.viewSession')}
              onPress={() => onViewSession(item)}
            >
              <MessageSquare size={ICON_SIZES.sm} color={tk.brand.DEFAULT} />
              <Text style={styles.sessionText}>{t('artifacts.viewSession')}</Text>
            </Button>
          ) : null}
        </View>
        <View style={styles.actionRow}>
          {!magpie ? (
            <>
              <Button
                variant="outline"
                size="mini"
                testID={`download-artifact-${item.id}`}
                style={styles.actionBtn}
                accessibilityLabel={t('artifacts.download')}
                disabled={!canDownload || downloading}
                onPress={() => canDownload && onDownload?.(item)}
              >
                <Download size={ICON_SIZES.sm} color={tk.text.primary} />
                <Text style={styles.actionText}>{t('artifacts.download')}</Text>
              </Button>
              {item.kind === 'html_report' && onPreview ? (
                <Button
                  variant="outline"
                  size="mini"
                  testID={`preview-artifact-${item.id}`}
                  style={styles.actionBtn}
                  accessibilityLabel={t('artifacts.preview')}
                  onPress={() => onPreview(item)}
                >
                  <Eye size={ICON_SIZES.sm} color={tk.text.primary} />
                  <Text style={styles.actionText}>{t('artifacts.preview')}</Text>
                </Button>
              ) : null}
            </>
          ) : onMagpieAction ? (
            actions.map((action) => (
              <Button
                key={action}
                variant={action === 'clear_storage' || action === 'unshare' ? 'ghost' : 'outline'}
                size="mini"
                testID={`magpie-action-${action}-${item.id}`}
                style={styles.actionBtn}
                accessibilityLabel={renderActionLabel(action)}
                disabled={actionBusy}
                onPress={() => handleMagpieAction(item, action)}
              >
                {renderActionIcon(action, tk.text.primary)}
                <Text style={styles.actionText}>{renderActionLabel(action)}</Text>
              </Button>
            ))
          ) : null}
        </View>
      </View>
    )
  }

  const editorTitle =
    editor?.kind === 'rename'
      ? copy('renameTitle')
      : editor?.kind === 'move_folder'
        ? copy('moveTitle')
        : editor?.kind === 'clear_storage'
          ? copy('clearTitle')
          : editor?.kind === 'new'
            ? copy('createTitle')
            : copy('importTitle')

  return (
    <PageShell style={styles.container} header={header}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
        <Text style={styles.desc}>{copy('desc')}</Text>
        <View style={styles.card}>
          {/* 搜索 + 新建/导入：所有入口与 Web 一致，使用统一五语文案 */}
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              value={searchDraft}
              placeholder={copy('searchPlaceholder')}
              placeholderTextColor={tk.text.tertiary}
              returnKeyType="search"
              onChangeText={setSearchDraft}
              onSubmitEditing={submitSearch}
              accessibilityLabel={copy('searchPlaceholder')}
              testID="artifacts-search-input"
            />
            <Button
              variant="outline"
              size="mini"
              style={styles.actionBtn}
              onPress={submitSearch}
              disabled={!onFilterChange}
              testID="artifacts-search-submit"
            >
              <Text style={styles.actionText}>{copy('filterLabel')}</Text>
            </Button>
          </View>
          {onMagpieAction ? (
            <View style={styles.toolbar}>
              <Button
                variant="outline"
                size="mini"
                style={styles.actionBtn}
                testID="artifacts-new"
                onPress={() => openEditor({ kind: 'new', item: null, value: '', second: 'docs' })}
              >
                <Plus size={ICON_SIZES.sm} color={tk.text.primary} />
                <Text style={styles.actionText}>{copy('newArtifact')}</Text>
              </Button>
              <Button
                variant="outline"
                size="mini"
                style={styles.actionBtn}
                testID="artifacts-import"
                onPress={() => openEditor({ kind: 'import', item: null, value: '', second: '' })}
              >
                <Upload size={ICON_SIZES.sm} color={tk.text.primary} />
                <Text style={styles.actionText}>{copy('importArtifact')}</Text>
              </Button>
              {onSortChange ? (
                <Button
                  variant="outline"
                  size="mini"
                  style={styles.actionBtn}
                  testID="artifacts-sort-cycle"
                  onPress={() => {
                    const idx = SORT_CYCLE.indexOf(sort)
                    onSortChange(SORT_CYCLE[(idx + 1) % SORT_CYCLE.length] ?? 'updated_desc')
                  }}
                >
                  <Text style={styles.actionText}>
                    {sort === 'created_desc'
                      ? copy('sortCreatedDesc')
                      : sort === 'title_asc'
                        ? copy('sortTitleAsc')
                        : copy('sortUpdatedDesc')}
                  </Text>
                </Button>
              ) : null}
            </View>
          ) : null}

          {onFilterChange ? (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
              >
                <View style={styles.chipRow}>
                  {(['all', 'g3', 'magpie'] as const).map((source) => (
                    <Button
                      key={source}
                      size="mini"
                      variant={filter.source === source ? 'default' : 'outline'}
                      style={styles.actionBtn}
                      testID={`artifacts-source-${source}`}
                      onPress={() => onFilterChange({ source })}
                    >
                      <Text style={styles.actionText}>
                        {source === 'all'
                          ? copy('sourceAll')
                          : source === 'g3'
                            ? copy('sourceG3')
                            : copy('sourceMagpie')}
                        {counts
                          ? ` (${source === 'all' ? counts.all : source === 'g3' ? counts.g3 : counts.magpie})`
                          : ''}
                      </Text>
                    </Button>
                  ))}
                </View>
              </ScrollView>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
              >
                <View style={styles.chipRow}>
                  {KIND_OPTIONS.map((kind) => (
                    <Button
                      key={kind}
                      size="mini"
                      variant={filter.kind === kind ? 'default' : 'outline'}
                      style={styles.actionBtn}
                      testID={`artifacts-kind-${kind}`}
                      onPress={() => onFilterChange({ kind })}
                    >
                      <Text style={styles.actionText}>
                        {kind === 'all'
                          ? copy('kindAll')
                          : copy(unifiedKindLabelKey(kind as UnifiedArtifactKind))}
                      </Text>
                    </Button>
                  ))}
                </View>
              </ScrollView>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
              >
                <View style={styles.chipRow}>
                  {STATUS_OPTIONS.map((status) => (
                    <Button
                      key={status}
                      size="mini"
                      variant={filter.status === status ? 'default' : 'outline'}
                      style={styles.actionBtn}
                      testID={`artifacts-status-${status}`}
                      onPress={() => onFilterChange({ status })}
                    >
                      <Text style={styles.actionText}>
                        {status === 'all'
                          ? copy('statusAll')
                          : status === 'pinned'
                            ? copy('statusPinned')
                            : copy('statusArchived')}
                      </Text>
                    </Button>
                  ))}
                  {folders.map((folder) => (
                    <Button
                      key={folder}
                      size="mini"
                      variant={filter.folder === folder ? 'default' : 'outline'}
                      style={styles.actionBtn}
                      testID={`artifacts-folder-${folder}`}
                      onPress={() =>
                        onFilterChange({ folder: filter.folder === folder ? '' : folder })
                      }
                    >
                      <Text style={styles.actionText}>{folder}</Text>
                    </Button>
                  ))}
                </View>
              </ScrollView>
            </>
          ) : null}

          {editor ? (
            <View style={styles.editorCard} testID="artifacts-action-editor">
              <Text style={styles.editorTitle}>{editorTitle}</Text>
              {editor.kind === 'rename' ? (
                <TextInput
                  style={styles.editorInput}
                  value={editor.value}
                  placeholder={copy('nameLabel')}
                  placeholderTextColor={tk.text.tertiary}
                  onChangeText={(value) => setEditor({ ...editor, value })}
                  accessibilityLabel={copy('nameLabel')}
                  testID="artifacts-editor-title"
                />
              ) : null}
              {editor.kind === 'move_folder' ? (
                <TextInput
                  style={styles.editorInput}
                  value={editor.value}
                  placeholder={copy('folderLabel')}
                  placeholderTextColor={tk.text.tertiary}
                  onChangeText={(value) => setEditor({ ...editor, value })}
                  accessibilityLabel={copy('folderLabel')}
                  testID="artifacts-editor-folder"
                />
              ) : null}
              {editor.kind === 'new' ? (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.chipRow}>
                      {MAGPIE_TYPE_OPTIONS.map((type) => (
                        <Button
                          key={type}
                          size="mini"
                          variant={editor.second === type ? 'default' : 'outline'}
                          style={styles.actionBtn}
                          onPress={() => setEditor({ ...editor, second: type })}
                        >
                          <Text style={styles.actionText}>{type}</Text>
                        </Button>
                      ))}
                    </View>
                  </ScrollView>
                  <TextInput
                    style={styles.editorInput}
                    value={editor.value}
                    placeholder={copy('nameLabel')}
                    placeholderTextColor={tk.text.tertiary}
                    onChangeText={(value) => setEditor({ ...editor, value })}
                    accessibilityLabel={copy('nameLabel')}
                    testID="artifacts-editor-title"
                  />
                </>
              ) : null}
              {editor.kind === 'import' ? (
                <>
                  <TextInput
                    style={styles.editorInput}
                    value={editor.value}
                    placeholder={copy('urlLabel')}
                    placeholderTextColor={tk.text.tertiary}
                    autoCapitalize="none"
                    onChangeText={(value) => setEditor({ ...editor, value })}
                    accessibilityLabel={copy('urlLabel')}
                    testID="artifacts-editor-url"
                  />
                  <TextInput
                    style={styles.editorInput}
                    value={editor.second}
                    placeholder={copy('inviteLabel')}
                    placeholderTextColor={tk.text.tertiary}
                    onChangeText={(second) => setEditor({ ...editor, second })}
                    accessibilityLabel={copy('inviteLabel')}
                  />
                </>
              ) : null}
              {editor.kind === 'clear_storage' ? (
                <>
                  <Text style={styles.metaText}>{copy('clearStorageHint')}</Text>
                  <View style={styles.toolbar}>
                    <Button
                      size="mini"
                      variant={editor.second === 'db' ? 'default' : 'outline'}
                      style={styles.actionBtn}
                      onPress={() => setEditor({ ...editor, second: 'db' })}
                    >
                      <Text style={styles.actionText}>{copy('clearDb')}</Text>
                    </Button>
                    <Button
                      size="mini"
                      variant={editor.second === 'assets' ? 'default' : 'outline'}
                      style={styles.actionBtn}
                      onPress={() => setEditor({ ...editor, second: 'assets' })}
                    >
                      <Text style={styles.actionText}>{copy('clearAssets')}</Text>
                    </Button>
                  </View>
                </>
              ) : null}
              <View style={styles.toolbar}>
                <Button
                  size="mini"
                  variant="outline"
                  style={styles.actionBtn}
                  onPress={closeEditor}
                  disabled={actionBusy}
                  testID="artifacts-editor-cancel"
                >
                  <Text style={styles.actionText}>{copy('cancel')}</Text>
                </Button>
                <Button
                  size="mini"
                  variant="default"
                  style={styles.actionBtn}
                  onPress={submitEditor}
                  disabled={
                    actionBusy ||
                    (editor.kind === 'rename' && !editor.value.trim()) ||
                    (editor.kind === 'import' && !editor.value.trim())
                  }
                  testID="artifacts-editor-submit"
                >
                  <Text style={styles.actionText}>
                    {editor.kind === 'clear_storage' ? copy('confirmClear') : copy('save')}
                  </Text>
                </Button>
              </View>
            </View>
          ) : null}

          {error ? <Text style={[styles.emptyText, { color: rnHue.rose.fg }]}>{error}</Text> : null}
          {previewError ? (
            <Text style={[styles.emptyText, { color: rnHue.rose.fg }]}>{previewError}</Text>
          ) : null}
          {actionError ? (
            <Text style={[styles.emptyText, { color: rnHue.rose.fg }]}>{actionError}</Text>
          ) : null}
          {notice ? <Text style={styles.emptyText}>{notice}</Text> : null}
          {loading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{t('artifacts.loading')}</Text>
            </View>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<PackageOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={copy('empty')}
              colorScheme={colorScheme}
            />
          ) : (
            <>
              {items.map(renderItem)}
              <ListPager
                t={t}
                page={page}
                totalPages={totalPages}
                onPageChange={onPageChange ?? (() => {})}
                colorScheme={colorScheme}
              />
            </>
          )}
        </View>
        {onRefresh && !loading && items.length > 0 ? (
          <View style={styles.footerRow}>
            <Text style={styles.countText}>
              {t('artifacts.countSummary', { loaded: items.length, total })}
            </Text>
            <Button
              variant="outline"
              size="mini"
              style={styles.refreshBtn}
              accessibilityLabel={t('artifacts.refresh')}
              disabled={loadingMore}
              onPress={onRefresh}
            >
              <RefreshCw size={ICON_SIZES.sm} color={tk.text.primary} />
              <Text style={styles.refreshText}>{t('artifacts.refresh')}</Text>
            </Button>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
