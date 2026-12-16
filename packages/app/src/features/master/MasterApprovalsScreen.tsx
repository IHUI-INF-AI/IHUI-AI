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
import { BrandHero } from '../../components/BrandHero'
import { ScrollView, Text, View, type ViewStyle } from 'react-native'
import { Button, Refreshable } from '@ihui/ui-native'
import { RefreshCw } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { BackChevron } from '../../components/BackChevron'
import { MasterApprovalItemCard } from './master-approvals-card'
import { createApprovalStyles } from './master-approvals-styles'
import type { MasterApprovalSummary } from './master-approvals-meta'
import { rnSpacing, ICON_SIZES } from '@ihui/design-tokens'

export type { MasterApprovalFinding, MasterApprovalSummary } from './master-approvals-meta'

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
  const locale = t('masterApprovals.locale') === 'en' ? 'en' : 'zh'
  const styles = useMemo(() => createApprovalStyles(tk), [tk])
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
            size="mini"
            onPress={onRefresh}
            style={styles.headerAction as ViewStyle}
            accessibilityRole="button"
            accessibilityLabel={t('masterApprovals.refresh')}
          >
            <RefreshCw size={ICON_SIZES.sm} color={tk.text.secondary} />
            <Text style={styles.headerActionText}>{t('masterApprovals.refresh')}</Text>
          </Button>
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
        <ScrollView
          contentContainerStyle={styles.listContent}
          style={styles.list}
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
          }
        >
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AI"
            title={title ?? t('masterApprovals.title')}
            style={{ marginBottom: rnSpacing.sm }}
          />

          {pending.map((item) => (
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
              nameFocused={nameFocused}
              setNameFocused={setNameFocused}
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
