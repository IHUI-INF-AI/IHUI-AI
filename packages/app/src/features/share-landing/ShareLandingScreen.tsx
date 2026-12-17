// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  rnRadius,
} from '@ihui/design-tokens'
import { Bot, ChevronDown, ChevronRight, Play } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import type { TFunction } from '../../types'
import { Avatar, cardSurfaceRaised, AppImage, Button, Tappable } from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'

export type ShareLandingState = 'loading' | 'error' | 'ready'

export interface ShareLandingVideo {
  url: string
  cover?: string
  /** 平台侧播放器可据此保留原始宽高比 */
  width?: number
  height?: number
}

export interface ShareLandingAudio {
  url: string
  /** 秒 */
  duration?: number
}

export interface ShareLandingListItem {
  type: 'text' | 'image' | 'video' | 'audio'
  content: string
}

/** 分享快照里的执行轨迹（后端白名单字段：无 args/result） */
export interface ShareLandingToolCall {
  id: string
  toolName: string
  status: 'running' | 'success' | 'error' | 'cancelled'
  isError?: boolean
  iteration?: number
  durationMs?: number
}

export interface ShareLandingAnswer {
  thinking?: string
  text?: string
  images?: string[]
  video?: ShareLandingVideo
  audio?: ShareLandingAudio
  lists?: ShareLandingListItem[]
  toolCalls?: ShareLandingToolCall[]
}

/** 只读分享落地页的全部静态内容（不含端内数据获取与路由） */
export interface ShareLandingContent {
  modelName?: string
  modelIcon?: string
  question: string
  answer?: ShareLandingAnswer
  tokenCost?: number
  createdAt?: string
  userAvatar?: string | null
  userName?: string | null
}

export interface ShareLandingScreenProps {
  /** 沿用 `share.creation.*` / `common.*` 既有 key，小程序端零改文案 */
  t: TFunction
  state: ShareLandingState
  content: ShareLandingContent | null
  errorText?: string
  onBack: () => void
  onRetry: () => void
  onPreviewImage: (images: string[], index: number) => void
  onRegenerate: () => void
  onShareFriend: () => void
  colorScheme?: 'light' | 'dark'
  /** 缺省按 YYYY-MM-DD HH:mm 渲染；平台可注入自己的日期口径 */
  formatTime?: (iso: string) => string
  /** 平台专属插槽：小程序注入 Taro Video/Audio，web 注入 <video>/<audio> */
  renderVideo?: (video: ShareLandingVideo) => ReactNode
  renderAudio?: (audio: ShareLandingAudio) => ReactNode
  /** 平台专属正文渲染（web 走 markdown，小程序走原生 Text） */
  renderText?: (text: string) => ReactNode
  /** 平台专属执行轨迹回放插槽（快照 toolCalls ≥2 步时调用；RN/小程序不传则不渲染） */
  renderTraceReplay?: (toolCalls: ShareLandingToolCall[]) => ReactNode
  /** 平台专属审计报告导出插槽（快照 toolCalls >0 时调用；RN/小程序不传则不渲染） */
  renderAuditReport?: (question: string, toolCalls: ShareLandingToolCall[]) => ReactNode
  /** 平台专属底部栏；缺省为「再生成 + 分享好友」两操作 */
  footer?: ReactNode
}

export function formatShareTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return formatDateByTemplate(date, 'YYYY-MM-DD HH:mm')
}

export function ShareLandingScreen({
  t,
  state,
  content,
  errorText,
  onBack,
  onRetry,
  onPreviewImage,
  onRegenerate,
  onShareFriend,
  colorScheme = 'light',
  formatTime = formatShareTime,
  renderVideo,
  renderAudio,
  renderText,
  renderTraceReplay,
  renderAuditReport,
  footer,
}: ShareLandingScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [thinkingOpen, setThinkingOpen] = useState(false)
  const answer = content?.answer ?? {}
  const images = answer.images ?? []
  const lists = answer.lists ?? []

  return (
    <PageShell
      style={styles.container}
      title={t('share.creation.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('share.creation.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="share-landing-hero"
      />
      {state === 'loading' ? (
        <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} />
      ) : state === 'error' ? (
        <ErrorState
          message={errorText || t('share.creation.contentNotExist')}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : content === null ? (
        <EmptyState
          title={t('share.creation.contentNotExist')}
          actionLabel={t('common.retry')}
          onAction={onRetry}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.modelRow}>
              {content.modelIcon ? (
                <AppImage source={{ uri: content.modelIcon }} style={styles.modelIcon} />
              ) : (
                <View style={[styles.modelIcon, styles.modelIconFallback]}>
                  <Bot size={ICON_SIZES.lg} color={tk.text.secondary} />
                </View>
              )}
              <View style={styles.modelBody}>
                <Text style={styles.modelName} numberOfLines={1}>
                  {content.modelName || t('share.creation.modelDefault')}
                </Text>
                {content.createdAt ? (
                  <Text style={styles.meta} numberOfLines={1}>
                    {formatTime(content.createdAt)}
                  </Text>
                ) : null}
              </View>
              {content.tokenCost ? (
                <Text style={styles.meta}>
                  {t('share.creation.tokenCost', { n: content.tokenCost })}
                </Text>
              ) : null}
            </View>

            {content.userName ? (
              <View style={styles.authorRow}>
                {content.userAvatar ? (
                  <Avatar size={24} name={content.userName} source={{ uri: content.userAvatar }} />
                ) : null}
                <Text style={styles.meta} numberOfLines={1}>
                  {content.userName}
                </Text>
              </View>
            ) : null}

            <View style={styles.questionRow}>
              <View style={styles.questionBubble}>
                <Text style={styles.questionBubbleText}>{content.question}</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            {answer.thinking ? (
              <View style={styles.thinkingBlock}>
                <Tappable
                  style={styles.thinkingHeader}
                  onPress={() => setThinkingOpen((open) => !open)}
                  accessibilityRole="button"
                >
                  <Text style={styles.thinkingLabel}>{t('share.creation.thinkingProcess')}</Text>
                  {thinkingOpen ? (
                    <ChevronDown size={ICON_SIZES.sm} color={tk.text.secondary} />
                  ) : (
                    <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
                  )}
                </Tappable>
                {thinkingOpen ? <Text style={styles.thinkingText}>{answer.thinking}</Text> : null}
              </View>
            ) : null}

            {answer.text ? (
              renderText ? (
                renderText(answer.text)
              ) : (
                <Text style={styles.answerText}>{answer.text}</Text>
              )
            ) : null}

            {images.length > 0 ? (
              <View style={styles.imageGrid}>
                {images.map((url, index) => (
                  <Tappable
                    key={`${url}-${index}`}
                    style={styles.imageCell}
                    onPress={() => onPreviewImage(images, index)}
                    accessibilityRole="imagebutton"
                    accessibilityLabel={t('chat.imagePreviewA11y')}
                  >
                    <AppImage source={{ uri: url }} style={styles.gridImage} />
                  </Tappable>
                ))}
              </View>
            ) : null}

            {answer.video?.url ? (
              <View style={styles.mediaBlock}>
                {renderVideo ? (
                  renderVideo(answer.video)
                ) : (
                  <FallbackVideo video={answer.video} colorScheme={colorScheme} />
                )}
              </View>
            ) : null}

            {answer.audio?.url ? (
              <View style={styles.mediaBlock}>
                {renderAudio ? (
                  renderAudio(answer.audio)
                ) : (
                  <View style={styles.audioRow}>
                    <Text style={styles.audioLabel}>{t('share.creation.voiceAnswer')}</Text>
                    {answer.audio.duration ? (
                      <Text style={styles.meta}>{`${answer.audio.duration}s`}</Text>
                    ) : null}
                  </View>
                )}
              </View>
            ) : null}

            {lists.map((item, index) => (
              <View key={`${item.type}-${index}`} style={styles.listItem}>
                {item.type === 'image' ? (
                  <AppImage source={{ uri: item.content }} style={styles.listImage} />
                ) : item.type === 'video' ? (
                  renderVideo ? (
                    renderVideo({ url: item.content })
                  ) : (
                    <FallbackVideo video={{ url: item.content }} colorScheme={colorScheme} />
                  )
                ) : item.type === 'audio' ? (
                  renderAudio ? (
                    renderAudio({ url: item.content })
                  ) : (
                    <Text style={styles.answerText}>{item.content}</Text>
                  )
                ) : (
                  <Text style={styles.answerText}>{item.content}</Text>
                )}
              </View>
            ))}

            {answer.toolCalls && answer.toolCalls.length >= 2 && renderTraceReplay
              ? renderTraceReplay(answer.toolCalls)
              : null}
            {answer.toolCalls && answer.toolCalls.length > 0 && renderAuditReport
              ? renderAuditReport(content.question, answer.toolCalls)
              : null}
          </View>

          {footer ?? (
            <View style={styles.actions}>
              <Button style={styles.actionSlot} onPress={onRegenerate}>
                <Text style={styles.actionPrimaryText}>{t('share.creation.regenerate')}</Text>
              </Button>
              <Button variant="tertiary" style={styles.actionButton} onPress={onShareFriend}>
                <Text style={styles.actionSecondaryText}>{t('share.creation.shareFriend')}</Text>
              </Button>
            </View>
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

function FallbackVideo({
  video,
  colorScheme,
}: {
  video: ShareLandingVideo
  colorScheme: 'light' | 'dark'
}) {
  const tk = getTokens(colorScheme)
  return (
    <View style={[fallbackMediaStyles.video, { backgroundColor: tk.surface.muted }]}>
      {video.cover ? (
        <AppImage
          source={{ uri: video.cover }}
          style={fallbackMediaStyles.cover}
          resizeMode="cover"
        />
      ) : null}
      <Play size={ICON_SIZES['2xl']} color={tk.text.primary} />
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    content: {
      gap: rnSpacing.md,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    modelRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    modelIcon: { width: 32, height: 32, borderRadius: rnRadiusFor.popover },
    modelIconFallback: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    modelBody: { flex: 1, gap: rnSpacing['2xs'] },
    modelName: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    authorRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    questionRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: rnSpacing.xs },
    questionBubble: {
      maxWidth: '78%',
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.brand.cta,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    questionBubbleText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
    },
    thinkingBlock: {
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    thinkingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    thinkingLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    thinkingText: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    answerText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    imageGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.xs,
    },
    imageCell: {
      width: '31.5%',
      aspectRatio: 1,
      borderRadius: rnRadiusFor.popover,
      overflow: 'hidden',
    },
    gridImage: { width: '100%', height: '100%' },
    mediaBlock: { marginTop: rnSpacing.xs, borderRadius: rnRadiusFor.popover, overflow: 'hidden' },
    audioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    audioLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    listItem: { marginTop: rnSpacing.xs },
    listImage: { width: '100%', height: 160, borderRadius: rnRadiusFor.popover },
    actions: { flexDirection: 'row', gap: rnSpacing.md, marginTop: rnSpacing.sm },
    actionSlot: { flex: 1 },
    actionButton: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing.md,
    },
    actionPrimary: { backgroundColor: tk.brand.cta },
    actionPrimaryText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    actionSecondaryText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
  })
}

const fallbackMediaStyles = StyleSheet.create({
  video: {
    height: 180,
    borderRadius: rnRadiusFor.popover,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
