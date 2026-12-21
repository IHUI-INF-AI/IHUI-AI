// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { badgeTextStyle, BUTTON_DISABLED_OPACITY } from '@ihui/ui-native'
import { useMemo, useState } from 'react'
import { StyleSheet, Text, View, FlatList } from 'react-native'
import { Plus, X } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { BankCardInput, BankCardItem, BankCardScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  rnSpacing,
  rnSpacingFor,
  rnType,
  FONT_WEIGHTS,
  rnCssLight,
  rnRadiusFor,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, cardSurface, Button, Checkbox, Refreshable, Tappable } from '@ihui/ui-native'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
/** 银行卡列表共享屏 — props 注入式跨端组件 */
export type { BankCardInput, BankCardItem, BankCardScreenProps }

function maskNumber(num: string): string {
  if (!num) return ''
  if (num.includes('*')) return num
  if (num.length <= 4) return num
  return `**** **** **** ${num.slice(-4)}`
}

/**
 * 银行卡读写共享屏(2026-11-27 写闭环)。
 *
 * - 只读投影卡(`readOnly`)不渲染删除/设默认,避免把历史提现账户当成可编辑卡;
 * - 写能力由 `onAddCard` / `onDeleteCard` / `onSetDefaultCard` 注入,缺省时保持旧只读行为;
 * - 卡号只在新增表单出现,列表始终用后端掩码 DTO,不在前端还原完整卡号。
 */
export function BankCardScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onBack,
  onAddCard,
  onDeleteCard,
  onSetDefaultCard,
  colorScheme = 'light',
}: BankCardScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [adding, setAdding] = useState(false)
  const [bankName, setBankName] = useState('')
  const [holder, setHolder] = useState('')
  const [number, setNumber] = useState('')
  const [formDefault, setFormDefault] = useState(false)
  const [formBusy, setFormBusy] = useState(false)
  const [formFieldError, setFormFieldError] = useState('')
  const [formToastError, setFormToastError] = useState('')
  const [rowBusy, setRowBusy] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')

  const resetForm = () => {
    setBankName('')
    setHolder('')
    setNumber('')
    setFormDefault(false)
    setFormFieldError('')
    setFormToastError('')
    setAdding(false)
  }

  const submitAdd = async () => {
    if (!onAddCard || formBusy) return
    const digits = number.replace(/[\s-]/g, '')
    if (!bankName.trim() || !holder.trim()) {
      setFormFieldError(t('bankCard.formIncomplete'))
      return
    }
    if (!/^\d{12,19}$/.test(digits)) {
      setFormFieldError(t('bankCard.invalidNumber'))
      return
    }
    setFormBusy(true)
    setFormFieldError('')
    setFormToastError('')
    try {
      await onAddCard({
        number: digits,
        holder: holder.trim(),
        bankName: bankName.trim(),
        isDefault: formDefault,
      })
      resetForm()
    } catch {
      setFormToastError(t('bankCard.addFailed'))
    } finally {
      setFormBusy(false)
    }
  }

  const submitDelete = async (id: string) => {
    if (!onDeleteCard || rowBusy) return
    setRowBusy(id)
    setActionError('')
    try {
      await onDeleteCard(id)
      setConfirmId(null)
    } catch {
      setActionError(t('bankCard.deleteFailed'))
    } finally {
      setRowBusy(null)
    }
  }

  const submitDefault = async (id: string) => {
    if (!onSetDefaultCard || rowBusy) return
    setRowBusy(id)
    setActionError('')
    try {
      await onSetDefaultCard(id)
    } catch {
      setActionError(t('bankCard.setDefaultFailed'))
    } finally {
      setRowBusy(null)
    }
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('bankCard.title')}</Text>
          {onAddCard ? (
            <HeaderIconButton
              icon={adding ? X : Plus}
              onPress={() => (adding ? resetForm() : setAdding(true))}
              disabled={formBusy}
              accessibilityLabel={adding ? t('common.cancel') : t('bankCard.add')}
              testID="bank-card-add"
              colorScheme={colorScheme}
            />
          ) : null}
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('bankCard.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="bank-card-hero"
      />
      {error ? <ErrorToast message={error} /> : null}
      {actionError ? <ErrorToast message={actionError} /> : null}
      {formToastError ? <ErrorToast message={formToastError} /> : null}

      {adding && onAddCard ? (
        <View style={styles.form}>
          <Text style={styles.formTitle}>{t('bankCard.add')}</Text>

          <View style={styles.field}>
            <Text style={styles.label}>{t('bankCard.bankName')}</Text>
            <TextField
              colorScheme={colorScheme}
              testID="bank-card-bank-name"
              style={styles.input}
              value={bankName}
              onChangeText={setBankName}
              placeholder={t('bankCard.bankNamePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              maxLength={40}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('bankCard.holder')}</Text>
            <TextField
              colorScheme={colorScheme}
              testID="bank-card-holder"
              style={styles.input}
              value={holder}
              onChangeText={setHolder}
              placeholder={t('bankCard.holderPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              maxLength={40}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('bankCard.number')}</Text>
            <TextField
              colorScheme={colorScheme}
              testID="bank-card-number"
              style={styles.input}
              value={number}
              onChangeText={setNumber}
              placeholder={t('bankCard.numberPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="number-pad"
              maxLength={23}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Tappable
            style={styles.toggleRow}
            onPress={() => setFormDefault((value) => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: formDefault }}
            accessibilityLabel={t('bankCard.formDefault')}
            testID="bank-card-form-default"
          >
            <Checkbox checked={formDefault} />
            <Text style={styles.toggleLabel}>{t('bankCard.formDefault')}</Text>
          </Tappable>

          {formFieldError ? (
            <FieldError message={formFieldError} colorScheme={colorScheme} />
          ) : null}

          <View style={styles.formActions}>
            <Button
              variant="tertiary"
              style={formBusy ? styles.disabled : undefined}
              onPress={resetForm}
              disabled={formBusy}
            >
              <Text style={styles.ghostBtnText}>{t('common.cancel')}</Text>
            </Button>
            <Button onPress={() => void submitAdd()} disabled={formBusy} testID="bank-card-save">
              {formBusy ? t('bankCard.saving') : t('common.save')}
            </Button>
          </View>
        </View>
      ) : null}

      <FlatList<BankCardItem>
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('bankCard.empty')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => {
          const busy = rowBusy === item.id
          const editable = !item.readOnly
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.bankName}>{item.bankName}</Text>
                <View style={styles.badgeRow}>
                  {item.readOnly ? (
                    <View style={styles.readOnlyBadge}>
                      <Text style={styles.badgeText}>{t('bankCard.readOnly')}</Text>
                    </View>
                  ) : null}
                  {item.isDefault ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{t('bankCard.default')}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <Text style={styles.cardNumber}>{maskNumber(item.number)}</Text>
              <Text style={styles.holder}>
                {t('bankCard.holder')}: {item.holder}
              </Text>
              {item.readOnly ? (
                <Text style={styles.readOnlyHint}>{t('bankCard.readOnlyHint')}</Text>
              ) : null}

              {editable && (onDeleteCard || onSetDefaultCard) ? (
                confirmId === item.id ? (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmText}>{t('bankCard.deleteConfirm')}</Text>
                    <View style={styles.confirmActions}>
                      <Button
                        variant="ghost"
                        size="mini"
                        style={styles.confirmCancel}
                        onPress={() => setConfirmId(null)}
                        disabled={busy}
                      >
                        <Text style={styles.actionText}>{t('common.cancel')}</Text>
                      </Button>
                      <Button
                        variant="overlay-soft"
                        size="mini"
                        onPress={() => void submitDelete(item.id)}
                        disabled={busy}
                        accessibilityRole="button"
                        testID={`bank-card-delete-confirm-${item.id}`}
                      >
                        <Text style={styles.confirmDeleteText}>
                          {busy ? t('bankCard.deleting') : t('common.delete')}
                        </Text>
                      </Button>
                    </View>
                  </View>
                ) : (
                  <View style={styles.cardActions}>
                    {!item.isDefault && onSetDefaultCard ? (
                      <Button
                        variant="ghost"
                        size="mini"
                        style={styles.actionBtn}
                        onPress={() => void submitDefault(item.id)}
                        disabled={busy}
                        testID={`bank-card-default-${item.id}`}
                      >
                        <Text style={styles.actionText}>
                          {busy ? t('bankCard.saving') : t('bankCard.setDefault')}
                        </Text>
                      </Button>
                    ) : null}
                    {onDeleteCard ? (
                      <Button
                        variant="ghost"
                        size="mini"
                        style={styles.actionBtn}
                        onPress={() => {
                          setActionError('')
                          setConfirmId(item.id)
                        }}
                        disabled={busy}
                        testID={`bank-card-delete-${item.id}`}
                      >
                        <Text style={styles.actionDeleteText}>{t('common.delete')}</Text>
                      </Button>
                    ) : null}
                  </View>
                )
              ) : null}
            </View>
          )
        }}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    addBtn: {
      paddingHorizontal: rnSpacing.md,
    },
    addBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    form: {
      ...cardSurface(tk),
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    formTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    field: { gap: rnSpacing['2xs'] },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    input: { color: tk.text.primary, backgroundColor: tk.surface.inputBg },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
    },
    toggleLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    formActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    ghostBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    disabled: { opacity: BUTTON_DISABLED_OPACITY },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.brand.cta,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    bankName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    badge: {
      ...badgeBox,
      backgroundColor: rnCssLight.white30,
    },
    readOnlyBadge: {
      ...badgeBox,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.inverse,
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.brand.ctaForeground,
    },
    cardNumber: {
      marginTop: rnSpacing['sm-loose'],
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
      letterSpacing: TYPE_TRACKING.stamp,
    },
    holder: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: rnCssLight.white85,
    },
    readOnlyHint: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: rnCssLight.white70,
    },
    cardActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.md,
      marginTop: rnSpacing.md,
    },
    actionBtn: { paddingVertical: rnSpacing['2xs'] },
    actionText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
    },
    actionDeleteText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.light,
    },
    confirmBox: {
      marginTop: rnSpacing.md,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: rnCssLight.white12,
      gap: rnSpacing.sm,
    },
    confirmText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
    },
    confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.md },
    confirmCancel: { paddingVertical: rnSpacing['2xs'], paddingHorizontal: rnSpacing.sm },
    confirmDeleteText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
