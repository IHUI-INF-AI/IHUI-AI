// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 个人中枢共享屏(2026-12-01 立,RN 端接入)。
 *
 * 只做展示与回传:数据、提交、同步、已读全部由宿主(Web / RN)注入。
 * 这样三端可以共用同一份四档布局与文案,不会各写一套后慢慢漂移。
 *
 * 三态纪律与 Web 面板一致:
 *   读失败且没有旧数据 → 整块错误态,保留标题与输入框
 *   读失败但有旧数据   → 保留列表,只挂一条提示
 *   动作失败           → 只挂动作提示,不动列表
 */

import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import type { HubInboxView, HubWorkItem } from '@ihui/api-client'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'

import { buttonAppearance, Input, Loading, Button, Tappable, Refreshable } from '@ihui/ui-native'
type Translator = (key: string, values?: Record<string, string | number>) => string

export interface PersonalHubScreenProps {
  t: Translator
  view: HubInboxView | null
  loading: boolean
  refreshing: boolean
  syncing: boolean
  submitting: boolean
  markingId: string | null
  error: string | null
  feedback: string | null
  draft: string
  colorScheme?: 'light' | 'dark'
  onDraftChange: (value: string) => void
  onSubmit: () => void
  onSync: () => void
  onRefresh: () => void
  onMarkRead: (itemId: string) => void
  onBack: () => void
}

const GROUP_KEYS = ['needsPerson', 'working', 'idle', 'ended'] as const

const GROUP_LABEL_KEYS: Record<(typeof GROUP_KEYS)[number], string> = {
  needsPerson: 'hub.groupNeedsPerson',
  working: 'hub.groupWorking',
  idle: 'hub.groupIdle',
  ended: 'hub.groupEnded',
}

const CHANNEL_KEYS: Record<HubWorkItem['channel'], string> = {
  web: 'hub.channelWeb',
  mobile: 'hub.channelMobile',
  desktop: 'hub.channelDesktop',
  im: 'hub.channelIm',
  cron: 'hub.channelCron',
  github: 'hub.channelGithub',
  api: 'hub.channelApi',
}

/* datetime-exempt: `M/D HH:mm` 与历史记录列表列宽绑定,同 SubagentDispatchDetail */
function formatWhen(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  return `${at.getMonth() + 1}/${at.getDate()} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
}

export function PersonalHubScreen({
  t,
  view,
  loading,
  refreshing,
  syncing,
  submitting,
  markingId,
  error,
  feedback,
  draft,
  colorScheme = 'light',
  onDraftChange,
  onSubmit,
  onSync,
  onRefresh,
  onMarkRead,
  onBack,
}: PersonalHubScreenProps) {
  const tk = getTokens(colorScheme)
  const [composerFocused, setComposerFocused] = useState(false)
  const styles = useMemo(() => createStyles(tk), [tk])
  const canSubmit = draft.trim().length > 0 && !submitting

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{t('hub.title')}</Text>
            <Text style={styles.subtitle}>{t('hub.subtitle')}</Text>
          </View>
          <Tappable
            accessibilityRole="button"
            style={styles.syncButton}
            onPress={onSync}
            disabled={syncing}
            hitSlop={styles.hitSlop}
          >
            {syncing ? (
              <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} />
            ) : (
              <Text style={styles.syncText}>{t('hub.sync')}</Text>
            )}
          </Tappable>
        </PageShell.Header>
      }
    >
      <ScrollView
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.composer}>
          <Input
            plain
            style={[styles.input, composerFocused && styles.inputFocused]}
            value={draft}
            onChangeText={onDraftChange}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            placeholder={t('hub.placeholder')}
            placeholderTextColor={tk.text.secondary}
            multiline
            maxLength={8000}
          />
          <View style={styles.composerRow}>
            <Button
              variant="default"
              style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
              onPress={onSubmit}
              disabled={!canSubmit}
              hitSlop={styles.hitSlop}
            >
              {submitting ? (
                <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} />
              ) : (
                <Text style={styles.submitText}>{t('hub.submit')}</Text>
              )}
            </Button>
            <Text style={styles.hint}>{t('hub.submitHint')}</Text>
          </View>
        </View>

        {feedback !== null ? (
          <View style={styles.feedbackBar}>
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        ) : null}

        {error !== null && view !== null ? (
          <View style={styles.staleBar}>
            <Text style={styles.staleText}>{t('hub.staleWarning', { message: error })}</Text>
          </View>
        ) : null}

        {error !== null && view === null && !loading ? (
          <View style={styles.errorBlock}>
            <Text style={styles.errorText}>{t('hub.readFailed', { message: error })}</Text>
            <Tappable accessibilityRole="button" onPress={onRefresh} hitSlop={styles.hitSlop}>
              <Text style={styles.retryText}>{t('common.retry')}</Text>
            </Tappable>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingBlock}>
            <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
            <Text style={styles.mutedText}>{t('hub.loading')}</Text>
          </View>
        ) : null}

        {view !== null && view.counts.total === 0 ? (
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyTitle}>{t('hub.emptyTitle')}</Text>
            <Text style={styles.mutedText}>{t('hub.emptyBody')}</Text>
          </View>
        ) : null}

        {view !== null && view.counts.total > 0 ? (
          <View style={styles.groups}>
            {GROUP_KEYS.map((key) => {
              const rows = view[key]
              if (rows.length === 0) return null
              return (
                <View key={key} style={styles.group}>
                  <Text style={styles.groupTitle}>
                    {t(GROUP_LABEL_KEYS[key])} ({rows.length})
                  </Text>
                  {rows.map((item) => (
                    <View key={item.id} style={styles.item}>
                      <View
                        style={[
                          styles.dot,
                          key === 'needsPerson'
                            ? styles.dotDanger
                            : key === 'working'
                              ? styles.dotActive
                              : key === 'idle'
                                ? styles.dotIdle
                                : styles.dotEnded,
                        ]}
                      />
                      <View style={styles.itemBody}>
                        <Text style={styles.itemTitle}>{item.title}</Text>
                        <Text style={styles.itemMeta}>
                          {t(CHANNEL_KEYS[item.channel])} · {formatWhen(item.createdAt)}
                          {item.resultSummary ? ` · ${item.resultSummary}` : ''}
                        </Text>
                      </View>
                      {item.unread ? (
                        <Tappable
                          accessibilityRole="button"
                          onPress={() => onMarkRead(item.id)}
                          disabled={markingId === item.id}
                          hitSlop={styles.hitSlop}
                        >
                          <Text style={styles.markRead}>
                            {markingId === item.id ? t('common.loading') : t('hub.markRead')}
                          </Text>
                        </Tappable>
                      ) : null}
                    </View>
                  ))}
                </View>
              )
            })}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    hitSlop: { top: 4, bottom: 4, left: 4, right: 4 },
    container: { flex: 1, backgroundColor: tk.surface.bg },
    back: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    titleRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    titleBlock: { flex: 1, gap: rnSpacing['2xs'] },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    syncButton: {
      minHeight: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    syncText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    composer: {
      marginTop: rnSpacing.sm,
      gap: rnSpacing.xs,
    },
    input: {
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      textAlignVertical: 'top',
    },
    inputFocused: { borderColor: tk.brand.cta },
    composerRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    submitButton: {
      ...buttonAppearance(tk, 'primary', 'medium'),
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    submitButtonDisabled: { opacity: 0.5 },
    submitText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    hint: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    feedbackBar: {
      marginTop: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.success.light,
    },
    feedbackText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
    staleBar: {
      marginTop: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.warning.amberLight,
    },
    staleText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.warning.amberText,
    },
    errorBlock: {
      marginTop: rnSpacing.sm,
      padding: rnSpacing.lg,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.danger.DEFAULT,
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      textAlign: 'center',
    },
    retryText: {
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    loadingBlock: { padding: rnSpacing.lg, alignItems: 'center', gap: rnSpacing.sm },
    emptyBlock: {
      marginTop: rnSpacing.sm,
      padding: rnSpacing.lg,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      gap: rnSpacing.xs,
    },
    emptyTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    mutedText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    groups: {
      marginTop: rnSpacing.sm,
      paddingBottom: rnSpacing.xl,
      gap: rnSpacing.sm,
    },
    group: {
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
      padding: rnSpacing.sm,
      gap: rnSpacing.xs,
    },
    groupTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    dot: {
      width: rnSpacing.sm,
      height: rnSpacing.sm,
      borderRadius: rnRadiusFor.tiny,
      marginTop: rnSpacing.xs,
    },
    dotDanger: { backgroundColor: tk.danger.DEFAULT },
    dotActive: { backgroundColor: tk.brandAccent.deep },
    dotIdle: { backgroundColor: tk.warning.amber },
    dotEnded: { backgroundColor: tk.text.tertiary },
    itemBody: { flex: 1, gap: rnSpacing['2xs'] },
    itemTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    itemMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    markRead: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
