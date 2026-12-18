// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物中心共享屏 — 对齐 web apps/web/app/(main)/artifacts/page.tsx(2026-10-31)。
 *
 * 纯展示:AI 交付物(HTML 报告/演示/表格/文档/视频引用)分页列表,
 * 每行 kind 徽标(与 web KIND_CLASS 同源档位:紫/蓝/绿/灰/琥珀)+ 版本 +
 * 相对时间 + 来源会话入口 + 下载/预览动作;取数与导出由平台薄壳负责
 * (web 同源 cookie、RN/小程序走 @ihui/api-client getArtifacts/getArtifactDownload)。
 * 导出格式矩阵唯一源 @ihui/api-client ARTIFACT_SUPPORTED_FMTS(video_ref 无导出形态)。
 */
import { useMemo } from 'react'
import { Download, Eye, MessageSquare, PackageOpen, RefreshCw } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnHue,
  rnHueTintOnly,
  rnTokens,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { ListPager } from '../student/ListPager'
import type { ListPagerStyles } from '../student/ListPager'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button, Tappable, badgeBox, cardSurfaceRaised, badgeTextStyle } from '@ihui/ui-native'
/**
 * 产物条目投影(唯一源 @ihui/api-client 的 ArtifactListItem;本包不依赖 api-client,
 * 按 MyResourceItem 同款惯例落逐字段同构类型,薄壳直接传 api-client 返回值)。
 */
export interface ArtifactItem {
  id: string
  kind: 'html_report' | 'slides' | 'sheet' | 'doc' | 'video_ref'
  name: string
  version: number
  created_at: string
  session_id: string
  /** 签名预览链指针(ai-service token 端点的 file 参数) */
  payload_ref: string
}

/** kind 徽标语义色(固定语义色,不随主题换档;与 web page.tsx KIND_CLASS 同源档位)。 */
export const ARTIFACT_KIND_PALETTE: Record<ArtifactItem['kind'], { bg: string; fg: string }> = {
  html_report: { bg: rnHue.purple.tintStrong, fg: rnHue.purple.fg },
  slides: { bg: rnHue.blue.tintStrong, fg: rnHue.blue.fg },
  sheet: { bg: rnHue.emerald.tintStrong, fg: rnHue.emerald.fg },
  // doc 的前景已由 tokens.css 派生进 RN 令牌表(门 93 R8 现点名这一枚),
  // 所以取语义档而不是色相表;色相表的 neutral 族刻意只留底档。
  doc: { bg: rnHueTintOnly.neutral.tintStrong, fg: rnTokens.gray['500'] },
  video_ref: { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg },
}

const ARTIFACT_KIND_LABEL_KEYS: Readonly<Record<string, string>> = {
  html_report: 'artifacts.kindHtmlReport',
  slides: 'artifacts.kindSlides',
  sheet: 'artifacts.kindSheet',
  doc: 'artifacts.kindDoc',
  video_ref: 'artifacts.kindVideoRef',
}

function kindLabelKey(kind: ArtifactItem['kind']): string {
  return ARTIFACT_KIND_LABEL_KEYS[kind] ?? 'artifacts.kindUnknown'
}

/** created_at → 相对时间文案(阈值与 web formatCreated 一致)。 */
export function formatArtifactCreated(iso: string, t: TFunction): string {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  const diff = Date.now() - ms
  if (diff < 10_000) return t('artifacts.justNow')
  if (diff < 60_000) return t('artifacts.secondsAgo', { n: Math.floor(diff / 1000) })
  if (diff < 3_600_000) return t('artifacts.minutesAgo', { n: Math.floor(diff / 60_000) })
  // XUI-030:小时档的除数必须是 3_600_000;旧实现用一天做除数,59 分钟~24 小时全部显示"0 小时"。
  if (diff < 86_400_000) return t('artifacts.hoursAgo', { n: Math.floor(diff / 3_600_000) })
  return t('artifacts.daysAgo', { n: Math.floor(diff / 86_400_000) })
}

export interface ArtifactsScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading?: boolean
  loadingMore?: boolean
  error?: string | null
  previewError?: string | null
  items?: ArtifactItem[]
  page?: number
  totalPages?: number
  /** 服务端 total(列表「已加载 x/y」文案用) */
  total?: number
  onPageChange?: (page: number) => void
  onRefresh?: () => void
  /** 导出下载(video_ref 不会触发:共享屏按导出格式矩阵禁用按钮) */
  onDownload?: (item: ArtifactItem) => void
  downloadingId?: string | null
  /** html_report 签名预览(薄壳换 token 后打开) */
  onPreview?: (item: ArtifactItem) => void
  /** 来源会话 → 会话详情 */
  onViewSession?: (item: ArtifactItem) => void
}

function createArtifactsStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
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
      ...cardSurfaceRaised(tk, 'subtle'),
      paddingVertical: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    cardTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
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
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['sm-loose'],
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.line.container,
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
    badge: {
      ...badgeBox,
    },
    badgeText: {
      ...badgeTextStyle,
    },
    sessionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.xs,
    },
    sessionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.DEFAULT,
    },
    actionRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexShrink: 0 },
    actionBtn: {
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    actionBtnDisabled: { opacity: 0.5 },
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
  onBack,
  colorScheme = 'light',
  loading = false,
  loadingMore = false,
  error = null,
  previewError = null,
  items = [],
  page = 1,
  totalPages = 1,
  total = 0,
  onPageChange,
  onRefresh,
  onDownload,
  downloadingId = null,
  onPreview,
  onViewSession,
}: ArtifactsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createArtifactsStyles(tk), [tk])
  const pagerStyles: ListPagerStyles = useMemo(
    () => ({
      pagerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rnSpacing.sm,
        paddingTop: rnSpacing.xs,
      },
      pagerBtn: {
        borderRadius: rnRadiusFor.control,
        borderWidth: STROKE_WIDTH.hairline,
        borderColor: tk.line.containerStrong,
        paddingHorizontal: rnSpacing['sm-loose'],
        paddingVertical: rnSpacing['xs-loose'],
      },
      pagerBtnText: {
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.primary,
      },
      pagerBtnTextDisabled: {
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.medium,
      },
      pageInfo: {
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.secondary,
      },
    }),
    [tk],
  )

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <View style={styles.headerTitleRow}>
        <PackageOpen size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.primary} />
        <Text>{t('artifacts.title')}</Text>
      </View>
    </PageShell.Header>
  )

  const renderItem = (item: ArtifactItem) => {
    const tone = ARTIFACT_KIND_PALETTE[item.kind]
    const canDownload = (onDownload ?? null) !== null && item.kind !== 'video_ref'
    const downloading = downloadingId === item.id
    return (
      <View key={item.id} testID={`artifact-row-${item.id}`} style={styles.row}>
        <View style={styles.rowMain}>
          <Text style={styles.rowName} numberOfLines={1}>
            {item.name}
          </Text>
          <View style={styles.rowMeta}>
            <View style={[styles.badge, { backgroundColor: tone.bg }]}>
              <Text style={[styles.badgeText, { color: tone.fg }]}>
                {t(kindLabelKey(item.kind))}
              </Text>
            </View>
            <Text style={styles.metaText}>v{item.version}</Text>
            <Text style={styles.metaText}>{formatArtifactCreated(item.created_at, t)}</Text>
          </View>
          {onViewSession ? (
            <Tappable
              testID={`session-link-${item.id}`}
              style={styles.sessionBtn}
              accessibilityRole="button"
              accessibilityLabel={t('artifacts.viewSession')}
              onPress={() => onViewSession(item)}
            >
              <MessageSquare size={ICON_SIZES.xs} color={tk.brand.DEFAULT} />
              <Text style={styles.sessionText}>{t('artifacts.viewSession')}</Text>
            </Tappable>
          ) : null}
        </View>
        <View style={styles.actionRow}>
          <Button
            variant="outline"
            size="mini"
            testID={`download-artifact-${item.id}`}
            style={[styles.actionBtn, (!canDownload || downloading) && styles.actionBtnDisabled]}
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
        </View>
      </View>
    )
  }

  return (
    <PageShell style={styles.container} header={header}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('artifacts.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="artifacts-hero"
      />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
        <Text style={styles.desc}>{t('artifacts.desc')}</Text>
        <View style={styles.card}>
          <ErrorToast message={items.length > 0 ? error : previewError} />
          {loading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{t('artifacts.loading')}</Text>
            </View>
          ) : error && items.length === 0 ? (
            <ErrorState dense message={error} onRetry={onRefresh} colorScheme={colorScheme} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<PackageOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={t('artifacts.empty')}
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
                styles={pagerStyles}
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
