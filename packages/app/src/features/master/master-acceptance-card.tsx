// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管「交付对账卡」· 共享屏版（2026-12-30，与 Web `master-acceptance-card.tsx` 同一份语义）。
 *
 * 异步派发写回时，服务端把按用户原话逐条对账的结果落在消息 metadata.acceptance；
 * 这里把 verdict / checklist / summary / next 画成一张弱对比卡片，跟消息气泡走。
 * 只画，不取数、不新增接口（数据由 master-chat-feed.ts 从 /chat/history 折出来）。
 */
import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native'
import type { MasterAcceptance } from '@ihui/shared/master/chat'
import { badgeBox, badgeTextStyle } from '@ihui/ui-native'
import { STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

const VERDICT_KEY: Record<string, string> = {
  met: 'master.acceptance.verdictMet',
  partial: 'master.acceptance.verdictPartial',
  unmet: 'master.acceptance.verdictUnmet',
  unverified: 'master.acceptance.verdictUnverified',
}

function checklistMark(status: string | undefined): string {
  if (status === 'met') return '✓'
  if (status === 'missing') return '⚠'
  return '·'
}

export function MasterAcceptanceCard({
  acceptance,
  tk,
}: {
  acceptance: MasterAcceptance
  tk: AppThemeTokens
}) {
  const t = useMasterT()
  if (!acceptance || typeof acceptance !== 'object') return null
  const verdictKey = acceptance.verdict ? VERDICT_KEY[acceptance.verdict] : undefined
  const verdictLabel = verdictKey
    ? t(verdictKey)
    : acceptance.verdictLabel || t('master.acceptance.verdictUnverified')
  const checklist = Array.isArray(acceptance.checklist) ? acceptance.checklist : []

  return (
    <View
      testID="master-acceptance-card"
      accessibilityLabel={t('master.acceptance.title')}
      style={[
        styles.card,
        {
          backgroundColor: tk.surface.muted,
          borderColor: tk.line.container,
          borderWidth: STROKE_WIDTH.hairline,
        },
      ]}
    >
      <View style={styles.head}>
        <Text style={[styles.title, { color: tk.text.primary }]}>
          {t('master.acceptance.title')}
        </Text>
        <View style={[badgeBox, { backgroundColor: tk.surface.card }]}>
          <Text style={[badgeTextStyle, { color: tk.text.secondary }]}>{verdictLabel}</Text>
        </View>
      </View>
      {checklist.length > 0 ? (
        <View style={styles.list}>
          {checklist.map((item, index) => (
            <View key={`${item.item ?? 'item'}-${index}`} style={styles.itemRow}>
              <Text style={[styles.mark, { color: tk.text.secondary }]}>
                {checklistMark(item.status)}
              </Text>
              <Text style={[styles.itemText, { color: tk.text.secondary }]}>
                {item.item}
                {item.note ? ` — ${item.note}` : ''}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {acceptance.summary ? (
        <Text style={[styles.summary, { color: tk.text.secondary }]}>{acceptance.summary}</Text>
      ) : null}
      {acceptance.next ? (
        <Text style={[styles.next, { color: tk.text.tertiary }]}>
          {t('master.acceptance.next')}
          {acceptance.next}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    maxWidth: '86%',
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    gap: rnSpacing.xs,
  },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  title: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: '600',
  },
  list: {
    gap: rnSpacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing.xs,
  },
  mark: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  itemText: {
    flexShrink: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  summary: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  next: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
