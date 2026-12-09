// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { ExternalLink, FileText, RefreshCw } from 'lucide-react-native'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { GlassPage } from '../../components/GlassPage'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { MasterArtifactView } from './use-master-artifacts'

/**
 * AI 总管 ·「这次对话的产物」共享屏（2026-12-09 立）。
 *
 * 动机：总管派活常常是为了"产出文件"（报告、表格、图片），Web 早已有
 * `MasterConversationArtifactsPanel`，但 RN 与小程序打开总管只能看到聊天气泡——
 * 手机上完全不知道这次对话到底生成了什么、能不能打开。这里把"看 + 打开"整块上收：
 * 摘要、卡片、状态、产出者、版本、更新时间全部由屏内自算，数据与回调由宿主注入。
 *
 * 边界：
 * - 取数不进屏：宿主用 `useMasterArtifacts` 管状态，屏只吃 `items`；
 * - 打开动作不写死：`onOpenArtifact` 由宿主决定（RN 走系统浏览器、小程序走文件预览），
 *   不传就不出按钮，窄屏宿主可以只保留看的形态；
 * - 空态分三种：还没开始对话 / 开始了但没产物 / 读取失败，三者文案不同，
 *   不让用户把"刚开新对话"误读成"总管没干活"。
 */
export interface MasterArtifactsScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  items: MasterArtifactView[]
  /** 参与产出的运行次数；与 count 一起做摘要，0 时只报产物数。 */
  runCount?: number
  loading?: boolean
  error?: string | null
  /** 是否已有可查的会话；false 表示用户还没开始对话。 */
  hasSession?: boolean
  onRefresh?: () => void
  onBack?: () => void
  onOpenArtifact?: (item: MasterArtifactView) => void | Promise<void>
  title?: string
  emptyHint?: string
  testID?: string
}

/** 后端 kind → 屏内文案键；未知 kind 原样显示，不冒充成"文件"。 */
const KIND_KEYS: Record<string, string> = {
  file: 'kindFile',
  document: 'kindDocument',
  doc: 'kindDocument',
  report: 'kindReport',
  image: 'kindImage',
  photo: 'kindImage',
  table: 'kindTable',
  sheet: 'kindTable',
  slide: 'kindSlides',
  slides: 'kindSlides',
  deck: 'kindSlides',
}

function kindLabel(kind: string, t: MasterArtifactsScreenProps['t']): string {
  const key = KIND_KEYS[kind]
  return key ? t(`masterArtifacts.${key}`) : kind
}

/**
 * 产物更新时间：绝对时刻而非"几分钟前"。
 * 产物是交付件，用户拿它跟别人核对时"更新于 12-09 14:20"比"2 小时前"更可引用。
 */
function formatArtifactTime(iso: string): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(at)
  } catch {
    return at.toISOString().slice(5, 16).replace('T', ' ')
  }
}

export function MasterArtifactsScreen({
  t,
  colorScheme,
  items,
  runCount = 0,
  loading = false,
  error = null,
  hasSession = true,
  onRefresh,
  onBack,
  onOpenArtifact,
  title,
  emptyHint,
  testID,
}: MasterArtifactsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [openError, setOpenError] = useState<string | null>(null)

  const summary =
    items.length === 0
      ? ''
      : runCount > 0
        ? t('masterArtifacts.summaryWithRuns', { count: items.length, runs: runCount })
        : t('masterArtifacts.summary', { count: items.length })

  const showSkeleton = loading && items.length === 0
  const showError = !loading && !!error && items.length === 0
  const showNoSession = !loading && !error && !hasSession
  const showEmpty = !loading && !error && hasSession && items.length === 0

  return (
    <GlassPage
      colorScheme={colorScheme}
      title={title ?? t('masterArtifacts.title')}
      onBack={onBack}
      actions={
        onRefresh ? (
          <Pressable
            onPress={() => void onRefresh()}
            style={styles.refresh}
            accessibilityRole="button"
            accessibilityLabel={t('masterArtifacts.refresh')}
            hitSlop={8}
          >
            <RefreshCw size={16} color={tk.text.secondary} />
          </Pressable>
        ) : undefined
      }
    >
      <View style={styles.body} testID={testID}>
        {showSkeleton ? (
          <ScreenSkeleton colorScheme={colorScheme} variant="card" count={3} />
        ) : null}

        {showError ? (
          <ErrorState
            message={error === 'load-failed' ? t('masterArtifacts.loadFailed') : error}
            onRetry={onRefresh}
            colorScheme={colorScheme}
          />
        ) : null}

        {showNoSession ? (
          <EmptyState
            glyph="◎"
            title={t('masterArtifacts.noSession')}
            desc={t('masterArtifacts.noSessionHint')}
            colorScheme={colorScheme}
          />
        ) : null}

        {showEmpty ? (
          <EmptyState
            glyph="◎"
            title={t('masterArtifacts.empty')}
            desc={emptyHint ?? t('masterArtifacts.emptyHint')}
            colorScheme={colorScheme}
          />
        ) : null}

        {items.length > 0 ? (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {summary ? <Text style={styles.summary}>{summary}</Text> : null}
            {openError ? <Text style={styles.openError}>{openError}</Text> : null}
            {items.map((item) => {
              const published = item.status === 'published'
              const statusLabel =
                item.status === 'published'
                  ? t('masterArtifacts.published')
                  : item.status === 'draft'
                    ? t('masterArtifacts.draft')
                    : ''
              const agentLine = item.agentName
                ? t('masterArtifacts.byAgent', { name: item.agentName })
                : ''
              const timeLine = item.updatedAt
                ? t('masterArtifacts.updated', { time: formatArtifactTime(item.updatedAt) })
                : ''

              return (
                <View key={item.id} style={styles.card} testID={`master-artifact-${item.id}`}>
                  <View style={styles.cardTop}>
                    <View style={styles.kindBadge}>
                      <FileText size={12} color={tk.text.secondary} />
                      <Text style={styles.kindText}>{kindLabel(item.kind, t)}</Text>
                    </View>
                    {statusLabel ? (
                      <Text
                        style={[
                          styles.status,
                          { color: published ? tk.success.deepText : tk.text.tertiary },
                        ]}
                      >
                        {statusLabel}
                      </Text>
                    ) : null}
                  </View>

                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>

                  {agentLine || timeLine ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {[agentLine, timeLine].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}

                  <View style={styles.cardFoot}>
                    {item.version > 0 ? (
                      <Text style={styles.version}>
                        {t('masterArtifacts.version', { version: item.version })}
                      </Text>
                    ) : (
                      <View />
                    )}
                    {onOpenArtifact ? (
                      <Pressable
                        onPress={() => {
                          setOpenError(null)
                          // 打开是宿主的活（下载/预览/唤起系统）。失败只在这里留一行提示，
                          // 不弹原生窗，也不让一条打不开的产物把整屏拖成错误态。
                          try {
                            const result = onOpenArtifact(item)
                            if (result && typeof result.then === 'function') {
                              void result.catch(() =>
                                setOpenError(t('masterArtifacts.openFailed')),
                              )
                            }
                          } catch {
                            setOpenError(t('masterArtifacts.openFailed'))
                          }
                        }}
                        style={({ pressed }) => [styles.openBtn, pressed && styles.openPressed]}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('masterArtifacts.open')} ${item.name}`}
                      >
                        <ExternalLink size={12} color={tk.brandAccent.deep} />
                        <Text style={styles.openText}>{t('masterArtifacts.open')}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              )
            })}
          </ScrollView>
        ) : null}
      </View>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: { flex: 1 },
    refresh: {
      width: rnControlHeight.mini,
      height: rnControlHeight.mini,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    list: { flex: 1 },
    listContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.sm,
    },
    summary: {
      paddingTop: rnSpacing.xs,
      paddingBottom: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      color: tk.text.tertiary,
    },
    openError: {
      fontSize: rnType.badge.size,
      color: tk.danger.deepText,
    },
    card: {
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    kindBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    kindText: { fontSize: rnType.badge.size, color: tk.text.secondary },
    status: { marginLeft: 'auto', fontSize: rnType.badge.size },
    name: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    meta: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing['2xs'],
    },
    version: { fontSize: rnType.badge.size, color: tk.text.tertiary },
    openBtn: {
      marginLeft: 'auto',
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    openPressed: { opacity: 0.65 },
    openText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
