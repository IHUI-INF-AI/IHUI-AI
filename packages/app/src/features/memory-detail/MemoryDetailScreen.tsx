// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { Check, Pencil, Trash2, X } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'

import { badgeBox, cardSurfaceRaised, Button, Tappable } from '@ihui/ui-native'
/** 类型徽章色档(端内把 @ihui/types 的类型枚举映射成这七档) */
export type MemoryTypeTone = 'blue' | 'violet' | 'amber' | 'emerald' | 'rose' | 'cyan' | 'gray'

export interface MemoryDetailRow {
  id: string
  typeLabel: string
  typeTone: MemoryTypeTone
  scopeLabel: string
  source: string
  category: string
  text: string
  createdAtText: string
  updatedAtText: string
}

export interface MemoryDetailSaveInput {
  category: string
  text: string
}

export interface MemoryDetailScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  error: string | null
  entry: MemoryDetailRow | null
  /** 保存(Web 走 delete+create 重建,后端无 PATCH);返回 null=成功、字符串=错误文案 */
  onSave: (input: MemoryDetailSaveInput) => Promise<string | null>
  onDelete: () => Promise<string | null>
  onRetry?: () => void
}

function toneColors(tk: AppThemeTokens, tone: MemoryTypeTone): { bg: string; fg: string } {
  if (tone === 'amber') return { bg: tk.warning.amberLight, fg: tk.warning.amberText }
  if (tone === 'emerald') return { bg: tk.success.light, fg: tk.success.deepText }
  if (tone === 'rose') return { bg: tk.danger.light, fg: tk.danger.DEFAULT }
  if (tone === 'gray') return { bg: tk.surface.muted, fg: tk.text.secondary }
  return { bg: tk.surface.muted, fg: tk.brandAccent.deep }
}

/**
 * 记忆详情共享屏 — props 注入式跨端组件。
 *
 * 渲染:返回 + 标题、类型/作用域/来源徽章行、分类与正文(或编辑表单)、创建/更新时间、
 * 编辑与删除动作。编辑态与忙碌态在屏内管理,保存/删除由 platform wrapper 落 API 并回传错误文案。
 */
export function MemoryDetailScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  entry,
  onSave,
  onDelete,
  onRetry,
}: MemoryDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [editing, setEditing] = useState(false)
  const [editCategory, setEditCategory] = useState('')
  const [editText, setEditText] = useState('')
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [actionErr, setActionErr] = useState<string | null>(null)

  if (loading) return <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />

  if (error || !entry)
    return (
      <ErrorState
        message={error || t('memoryDetail.notFound')}
        onRetry={onRetry}
        retryLabel={t('common.retry')}
        colorScheme={colorScheme}
      />
    )

  const startEdit = () => {
    setEditCategory(entry.category)
    setEditText(entry.text)
    setActionErr(null)
    setEditing(true)
  }

  const handleSave = async () => {
    if (!editText.trim()) {
      setActionErr(t('memoryDetail.contentRequired'))
      return
    }
    setBusy('save')
    setActionErr(null)
    const err = await onSave({ category: editCategory.trim(), text: editText.trim() })
    setBusy(null)
    if (err) setActionErr(err)
    else setEditing(false)
  }

  const handleDelete = async () => {
    setBusy('delete')
    setActionErr(null)
    const err = await onDelete()
    setBusy(null)
    if (err) setActionErr(err)
  }

  const tc = toneColors(tk, entry.typeTone)

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('memoryDetail.title')}</Text>
        </PageShell.Header>
      }
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contentWrap}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: tc.bg }]}>
              <Text style={[styles.badgeText, { color: tc.fg }]}>{entry.typeLabel}</Text>
            </View>
            <View style={styles.badgeMuted}>
              <Text style={styles.badgeMutedText}>{entry.scopeLabel}</Text>
            </View>
            <Text style={styles.sourceText}>{`${t('memoryDetail.source')}: ${entry.source}`}</Text>
          </View>

          {editing ? (
            <View style={styles.form}>
              <Text style={styles.fieldLabel}>{t('memoryDetail.category')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.input}
                value={editCategory}
                onChangeText={setEditCategory}
                placeholder={t('memoryDetail.categoryPlaceholder')}
                placeholderTextColor={tk.text.secondary}
              />
              <Text style={styles.fieldLabel}>{t('memoryDetail.content')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={[styles.input, styles.textArea]}
                value={editText}
                onChangeText={setEditText}
                multiline
                autoCorrect={false}
                placeholder={t('memoryDetail.contentPlaceholder')}
                placeholderTextColor={tk.text.secondary}
              />
            </View>
          ) : (
            <View style={styles.readBlock}>
              <Text style={styles.categoryText}>{entry.category}</Text>
              <Text style={styles.bodyText}>{entry.text}</Text>
            </View>
          )}

          <View style={styles.timeRow}>
            <Text style={styles.timeText}>
              {`${t('memoryDetail.createdAt')}: ${entry.createdAtText}`}
            </Text>
            <Text style={styles.timeText}>
              {`${t('memoryDetail.updatedAt')}: ${entry.updatedAtText}`}
            </Text>
          </View>

          {actionErr ? <Text style={styles.errorText}>{actionErr}</Text> : null}

          <View style={styles.actionRow}>
            {editing ? (
              <>
                <Button
                  variant="outline"
                  disabled={busy !== null}
                  onPress={() => {
                    setEditing(false)
                    setActionErr(null)
                  }}
                >
                  <X size={ICON_SIZES.sm} color={tk.text.medium} strokeWidth={2.2} />
                  <Text style={styles.outlineBtnText}>{t('memoryDetail.cancel')}</Text>
                </Button>
                <Button
                  variant="default"
                  style={[styles.primaryBtn, busy !== null && styles.btnDisabled]}
                  disabled={busy !== null}
                  onPress={() => void handleSave()}
                >
                  <Check size={ICON_SIZES.sm} color={tk.brand.ctaForeground} strokeWidth={2.2} />
                  <Text style={styles.primaryBtnText}>
                    {busy === 'save' ? t('memoryDetail.saving') : t('memoryDetail.save')}
                  </Text>
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" disabled={busy !== null} onPress={startEdit}>
                  <Pencil size={ICON_SIZES.sm} color={tk.text.medium} strokeWidth={2.2} />
                  <Text style={styles.outlineBtnText}>{t('memoryDetail.edit')}</Text>
                </Button>
                <Tappable
                  style={styles.dangerBtn}
                  accessibilityRole="button"
                  disabled={busy !== null}
                  onPress={() => void handleDelete()}
                >
                  <Trash2 size={ICON_SIZES.sm} color={tk.danger.DEFAULT} strokeWidth={2.2} />
                  <Text style={styles.dangerBtnText}>
                    {busy === 'delete' ? t('memoryDetail.deleting') : t('memoryDetail.delete')}
                  </Text>
                </Tappable>
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: { flex: 1 },
    contentWrap: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    title: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing['sm-loose'],
    },
    badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: rnSpacing.sm },
    badge: { paddingHorizontal: rnSpacing.sm, paddingVertical: 3, borderRadius: rnRadius.md },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    badgeMuted: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    badgeMutedText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    sourceText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    readBlock: { gap: rnSpacing.sm },
    categoryText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    bodyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    form: { gap: rnSpacing.sm },
    fieldLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      borderWidth: 1,
      borderColor: tk.stroke.field,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    textArea: { minHeight: 120, textAlignVertical: 'top' },
    timeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    timeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    errorText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    actionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.sm },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    primaryBtnText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    btnDisabled: { opacity: 0.6 },
    outlineBtnText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    dangerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.danger,
    },
    dangerBtnText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
