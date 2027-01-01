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
import { ScrollView, Text, View, type ViewStyle } from 'react-native'
import { Button, Refreshable } from '@ihui/ui-native'
import { Check, RefreshCw, X } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { BackChevron } from '../../components/BackChevron'
import { MasterApprovalItemCard } from './master-approvals-card'
import { createApprovalStyles } from './master-approvals-styles'
import type { MasterApprovalSummary } from './master-approvals-meta'
import { ICON_SIZES } from '@ihui/design-tokens'
import { masterPendingKindKey, type MasterPendingItem } from '@ihui/shared/utils/master-pending'

export type { MasterApprovalSummary } from './master-approvals-meta'

interface MasterApprovalsScreenProps {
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
  /**
   * Y1-Q2-01 统一待拍板队列（审批单/记忆确认/删除预检/取消定时/运行中决策）。
   * 传了它就渲染统一队列与一键确认；不传保持旧的审批单卡片形态（兼容旧宿主与测试）。
   */
  unifiedItems?: MasterPendingItem[]
  onConfirmPending?: (item: MasterPendingItem) => Promise<void> | void
  onRejectPending?: (item: MasterPendingItem) => Promise<void> | void
  onOpenRuntime?: (item: MasterPendingItem) => void
  testID?: string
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
  unifiedItems,
  onConfirmPending,
  onRejectPending,
  onOpenRuntime,
  testID,
}: MasterApprovalsScreenProps) {
  const tk = getTokens(colorScheme)
  const locale = t('masterApprovals.locale') === 'en' ? 'en' : 'zh'
  const styles = useMemo(() => createApprovalStyles(tk), [tk])
  const [openId, setOpenId] = useState('')
  const [typedName, setTypedName] = useState('')
  const [busy, setBusy] = useState('')
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null)

  const pending = useMemo(() => items.filter((item) => item.status === 'pending'), [items])
  const unifiedList = unifiedItems
  const unified = unifiedList !== undefined
  const hasAny = unified ? unifiedList.length > 0 : pending.length > 0
  const submitUnified = async (kind: 'confirm' | 'reject', item: MasterPendingItem) => {
    if (busy) return
    setBusy(`${item.id}:${kind}`)
    setFailure(null)
    try {
      if (kind === 'confirm') await onConfirmPending?.(item)
      else await onRejectPending?.(item)
    } catch {
      setFailure({ id: item.id, message: t('masterPending.failed') })
    } finally {
      setBusy('')
    }
  }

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

  if (loading && items.length === 0 && (!unified || unifiedList.length === 0)) {
    return (
      <View style={styles.container} testID={testID}>
        <ScreenSkeleton colorScheme={colorScheme} variant="list" count={3} />
      </View>
    )
  }

  if (error && items.length === 0 && (!unified || unifiedList.length === 0)) {
    return (
      <View style={styles.container} testID={testID}>
        <ErrorState
          message={error}
          onRetry={() => {
            onRefresh?.()
          }}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.header}>
        {onBack ? <BackChevron colorScheme={colorScheme} onPress={onBack} /> : null}
        <Text style={styles.headerTitle}>{title ?? t('masterApprovals.title')}</Text>
        {onRefresh ? (
          <Button
            variant="outline"
            size="xs"
            onPress={onRefresh}
            style={styles.headerAction as ViewStyle}
            accessibilityRole="button"
            accessibilityLabel={t('masterApprovals.refresh')}
          >
            <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.headerActionText}>{t('masterApprovals.refresh')}</Text>
          </Button>
        ) : null}
      </View>
      {!hasAny ? (
        <EmptyState
          glyph="✓"
          title={unified ? t('masterPending.emptyTitle') : t('masterApprovals.empty')}
          desc={unified ? t('masterPending.emptyHint') : t('masterApprovals.emptyHint')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          style={styles.list}
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
          }
        >
          {unified
            ? unifiedList.map((item) => {
                const failed = failure?.id === item.id ? failure.message : ''
                return (
                  <View key={item.id} style={styles.card} testID={`master-pending-item-${item.id}`}>
                    <Text style={styles.meta}>
                      {t(`masterPending.${masterPendingKindKey(item.kind)}`)}
                    </Text>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    {item.summary ? <Text style={styles.meta}>{item.summary}</Text> : null}
                    {item.detail ? <Text style={styles.meta}>{item.detail}</Text> : null}
                    {failed ? (
                      <Text style={styles.mismatch} accessibilityRole="alert">
                        {failed}
                      </Text>
                    ) : null}
                    <View style={styles.confirmFoot}>
                      {item.confirmable ? (
                        <>
                          <Button
                            variant="outline"
                            size="xs"
                            disabled={Boolean(busy)}
                            onPress={() => void submitUnified('reject', item)}
                          >
                            <X size={ICON_SIZES.md} color={tk.text.secondary} />
                            <Text style={styles.ghostText}>{t('masterPending.reject')}</Text>
                          </Button>
                          <Button
                            variant="default"
                            size="xs"
                            disabled={Boolean(busy)}
                            onPress={() => void submitUnified('confirm', item)}
                          >
                            <Check size={ICON_SIZES.md} color={tk.surface.onBrand} />
                            <Text style={styles.dangerText}>
                              {busy === `${item.id}:confirm`
                                ? t('masterPending.processing')
                                : t('masterPending.confirm')}
                            </Text>
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="outline"
                          size="xs"
                          onPress={() => onOpenRuntime?.(item)}
                        >
                          <Text style={styles.ghostText}>{t('masterPending.openRuntime')}</Text>
                        </Button>
                      )}
                    </View>
                  </View>
                )
              })
            : pending.map((item) => (
                <MasterApprovalItemCard
                  key={item.id}
                  item={item}
                  t={t}
                  tk={tk}
                  styles={styles}
                  locale={locale}
                  openId={openId}
                  typedName={typedName}
                  setTypedName={setTypedName}
                  busy={busy}
                  failure={failure}
                  setOpenId={setOpenId}
                  setFailure={setFailure}
                  submit={submit}
                />
              ))}
        </ScrollView>
      )}
    </View>
  )
}

export default MasterApprovalsScreen
