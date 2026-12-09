// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「待你确认」共享屏（2026-12-09 立）。
 *
 * 为什么要有它：总管的删除走「预检 → 审批单 → 逐字输入名称批准 → 回收站 30 天」，
 * Web 有完整审批页，RN 与小程序此前没有入口 —— 手机上看到「等你确认」却批不了。
 * 这里把审批列表整块上收成一份共享屏：卡片内联展开确认区，输对名字才放行，
 * 三端同一套交互、同一道闸，不做平台分支。
 *
 * 边界：取数、提交、刷新都归宿主；屏内只画列表与表达忙碌/失败，不猜审批影响面。
 */

import { useMemo, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native'
import { Check, RefreshCw, ShieldAlert, X } from 'lucide-react-native'
import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { BackChevron } from '../../components/BackChevron'

export interface MasterApprovalFinding {
  domain?: string
  count?: number
  hint?: string
}

/** 一条待确认申请。字段与 `/api/agent-registry/approvals` 的返回一一对应，不二次改名。 */
export interface MasterApprovalSummary {
  id: string
  /** delete / disable 等；当前后端只有删除，保留字段以便后续扩展不改契约 */
  action?: string
  status: string
  definitionName: string
  reason?: string | null
  expiresAt?: string | null
  requestedAt?: string | null
  impactFindings?: MasterApprovalFinding[]
}

export interface MasterApprovalsScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  items: MasterApprovalSummary[]
  loading?: boolean
  error?: string | null
  title?: string
  onRefresh?: () => void
  /** 页头返回键；导航栈 headerShown:false 时必须给，否则等于没有返回入口。 */
  onBack?: () => void
  /** 批准：typedName 必须与 definitionName 逐字一致（后端同一道闸） */
  onApprove: (id: string, typedName: string, reason?: string) => Promise<void> | void
  /** 驳回：不删了，原因可空 */
  onReject: (id: string, reason?: string) => Promise<void> | void
  testID?: string
}

function shortWhen(iso: string | null | undefined, locale: string): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const diff = at.getTime() - Date.now()
  const mins = Math.round(diff / 60000)
  if (mins <= 0) return locale === 'zh' ? '已到期' : 'expired'
  if (mins < 60) return locale === 'zh' ? `还剩 ${mins} 分钟` : `${mins}m left`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return locale === 'zh' ? `还剩 ${hours} 小时` : `${hours}h left`
  const days = Math.floor(hours / 24)
  return locale === 'zh' ? `还剩 ${days} 天` : `${days}d left`
}

function impactLine(findings: MasterApprovalFinding[]): string {
  const parts = findings
    .map((item) => {
      const count = typeof item.count === 'number' ? `${item.count} 项` : ''
      return [item.domain, count].filter(Boolean).join(' ')
    })
    .filter(Boolean)
  return parts.join(' · ')
}

export function MasterApprovalsScreen({
  t,
  colorScheme,
  items,
  loading = false,
  error = null,
  title,
  onRefresh,
  onBack,
  onApprove,
  onReject,
  testID,
}: MasterApprovalsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const locale = t('masterApprovals.locale') === 'en' ? 'en' : 'zh'
  const [openId, setOpenId] = useState('')
  const [typedName, setTypedName] = useState('')
  const [busy, setBusy] = useState('')
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null)
  // 裸 TextInput 必须给出可见聚焦反馈(G-978007 普查锁):聚焦时换品牌色描边。
  const [nameFocused, setNameFocused] = useState(false)

  const pending = useMemo(() => items.filter((item) => item.status === 'pending'), [items])

  const submit = async (kind: 'approve' | 'reject', item: MasterApprovalSummary) => {
    if (busy) return
    if (kind === 'approve' && typedName.trim() !== item.definitionName) return
    setBusy(`${item.id}:${kind}`)
    setFailure(null)
    try {
      if (kind === 'approve') {
        await onApprove(item.id, item.definitionName, t('masterApprovals.approveReason'))
      } else {
        await onReject(item.id, t('masterApprovals.rejectReason'))
      }
      setOpenId('')
      setTypedName('')
    } catch {
      setFailure({ id: item.id, message: t('masterApprovals.failed') })
    } finally {
      setBusy('')
    }
  }

  if (loading && items.length === 0) {
    return (
      <View style={styles.container} testID={testID}>
        <ScreenSkeleton colorScheme={colorScheme} variant="list" count={3} />
      </View>
    )
  }

  if (error && items.length === 0) {
    return (
      <View style={styles.container} testID={testID}>
        <ErrorState message={error} onRetry={onRefresh} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.header}>
        {onBack ? <BackChevron colorScheme={colorScheme} onPress={onBack} /> : null}
        <Text style={styles.headerTitle}>{title ?? t('masterApprovals.title')}</Text>
        {onRefresh ? (
          <Pressable
            onPress={onRefresh}
            style={styles.headerAction as ViewStyle}
            accessibilityRole="button"
            accessibilityLabel={t('masterApprovals.refresh')}
          >
            <RefreshCw size={14} color={tk.text.secondary} />
            <Text style={styles.headerActionText}>{t('masterApprovals.refresh')}</Text>
          </Pressable>
        ) : null}
      </View>
      {pending.length === 0 ? (
        <EmptyState
          glyph="✓"
          title={t('masterApprovals.empty')}
          desc={t('masterApprovals.emptyHint')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} style={styles.list}>
          {pending.map((item) => {
            const open = openId === item.id
            const matched = typedName.trim() === item.definitionName
            const when = shortWhen(item.expiresAt, locale)
            const impact = impactLine(item.impactFindings ?? [])
            return (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <ShieldAlert size={14} color={tk.warning.amberText} />
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {t('masterApprovals.deleteTitle', { name: item.definitionName })}
                  </Text>
                </View>

                {impact ? <Text style={styles.meta}>{impact}</Text> : null}
                {when ? <Text style={styles.meta}>{when}</Text> : null}
                {item.reason ? (
                  <Text style={styles.meta} numberOfLines={2}>
                    {t('masterApprovals.reasonLabel')}
                    {item.reason}
                  </Text>
                ) : null}

                {failure?.id === item.id ? (
                  <Text style={styles.error}>{failure.message}</Text>
                ) : null}

                {open ? (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmHint}>
                      {t('masterApprovals.confirmHint', { name: item.definitionName })}
                    </Text>
                    <TextInput
                      value={typedName}
                      onChangeText={setTypedName}
                      placeholder={item.definitionName}
                      placeholderTextColor={tk.text.tertiary}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[styles.input, nameFocused ? styles.inputFocused : null] as never}
                      onFocus={() => setNameFocused(true)}
                      onBlur={() => setNameFocused(false)}
                      accessibilityLabel={t('masterApprovals.confirmHint', {
                        name: item.definitionName,
                      })}
                    />
                    {typedName.length > 0 && !matched ? (
                      <Text style={styles.mismatch}>{t('masterApprovals.mismatch')}</Text>
                    ) : null}
                    <View style={styles.confirmFoot}>
                      <Pressable
                        onPress={() => void submit('reject', item)}
                        disabled={busy !== ''}
                        style={styles.ghostButton as ViewStyle}
                        accessibilityRole="button"
                      >
                        <X size={13} color={tk.text.secondary} />
                        <Text style={styles.ghostText}>{t('masterApprovals.reject')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void submit('approve', item)}
                        disabled={!matched || busy !== ''}
                        style={[
                          styles.dangerButton,
                          !matched || busy !== '' ? styles.disabled : null,
                        ]}
                        accessibilityRole="button"
                      >
                        <Check size={13} color="#fff" />
                        <Text style={styles.dangerText}>
                          {busy === `${item.id}:approve`
                            ? t('masterApprovals.busy')
                            : t('masterApprovals.approve')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.cardFoot}>
                    <Pressable
                      onPress={() => {
                        setOpenId(item.id)
                        setTypedName('')
                        setFailure(null)
                      }}
                      style={styles.ghostButton as ViewStyle}
                      accessibilityRole="button"
                    >
                      <Text style={styles.ghostText}>{t('masterApprovals.review')}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )
          })}
        </ScrollView>
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    headerAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    headerActionText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    list: { flex: 1 },
    listContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.xl,
      gap: rnSpacing.sm,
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
    cardTitle: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    meta: { fontSize: rnType.caption.size, color: tk.text.tertiary },
    error: { fontSize: rnType.caption.size, color: tk.danger.deepText },
    confirmBox: {
      marginTop: rnSpacing.xs,
      paddingTop: rnSpacing.sm,
      borderTopWidth: 1,
      borderTopColor: tk.border.light,
      gap: rnSpacing.xs,
    },
    confirmHint: { fontSize: rnType.caption.size, color: tk.text.secondary },
    input: {
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      height: rnControlHeight.mini,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    inputFocused: { borderColor: tk.brand.cta },
    mismatch: { fontSize: rnType.badge.size, color: tk.warning.amberText },
    confirmFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    cardFoot: { flexDirection: 'row', justifyContent: 'flex-end' },
    ghostButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    ghostText: { fontSize: rnType.badge.size, color: tk.text.secondary },
    dangerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.danger.deepText,
    },
    dangerText: { fontSize: rnType.badge.size, fontWeight: FONT_WEIGHTS.medium, color: '#fff' },
    disabled: { opacity: 0.45 },
  })
}

export default MasterApprovalsScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
