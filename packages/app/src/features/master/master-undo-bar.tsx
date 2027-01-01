// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管「撤回条」· 共享屏版（2026-12-30，与 Web `master-undo-bar.tsx` 同一份语义）。
 *
 * 此前撤回只能靠对话里说一句「撤回刚才那步」；这里把同一份 /chat/undo 台账
 * 在输入区上方露出一条：最近一条可撤回改动写清改了什么，点一下即撤回。
 * 失败原因原样回显（版本已变 / 已撤过 / 没有可撤的），不假装成功。
 */
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Info, RotateCcw } from 'lucide-react-native'
import type { MasterUndoChange } from '@ihui/shared/master/chat'
import { ICON_SIZES, STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import { ErrorToast } from '../../components/ErrorToast'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

export function MasterUndoBar({
  changes,
  manual,
  undoing,
  onUndo,
  onOpenManual,
  tk,
}: {
  changes: MasterUndoChange[]
  manual?: MasterUndoChange | null
  undoing: boolean
  onUndo: (changeId?: string) => Promise<{ ok: boolean; message: string }>
  onOpenManual?: (href: string) => void
  tk: AppThemeTokens
}) {
  const t = useMasterT()
  const [error, setError] = useState('')
  const latest = Array.isArray(changes) ? changes[0] : undefined
  const manualHref = String(manual?.manual?.href || '').trim()
  if (!latest && manualHref && onOpenManual) {
    const manualSummary = String(manual?.summary || t('master.undo.fallbackSummary'))
    const manualLabel = String(manual?.manual?.label || t('master.undo.manualAction'))
    return (
      <View style={styles.wrap}>
        <Tappable
          testID="master-undo-manual-bar"
          style={[
            styles.bar,
            {
              backgroundColor: tk.surface.muted,
              borderColor: tk.line.container,
              borderWidth: STROKE_WIDTH.hairline,
            },
          ]}
          onPress={() => onOpenManual(manualHref)}
          accessibilityRole="button"
          accessibilityLabel={`${t('master.undo.manualLatest', { summary: manualSummary })}；${manualLabel}`}
        >
          <Info size={ICON_SIZES.sm} color={tk.text.secondary} />
          <Text numberOfLines={1} style={[styles.summary, { color: tk.text.secondary }]}>
            {t('master.undo.manualLatest', { summary: manualSummary })}
          </Text>
          <Text style={[styles.action, { color: tk.text.primary }]}>{manualLabel}</Text>
        </Tappable>
      </View>
    )
  }
  if (!latest) return null
  const summary = String(latest.summary || t('master.undo.fallbackSummary'))

  async function handleUndo() {
    if (undoing) return
    setError('')
    const result = await onUndo(latest?.changeId ?? undefined)
    if (!result.ok) setError(result.message || t('master.undo.failed'))
  }

  return (
    <View style={styles.wrap}>
      <Tappable
        testID="master-undo-bar"
        style={[
          styles.bar,
          {
            backgroundColor: tk.surface.muted,
            borderColor: tk.line.container,
            borderWidth: STROKE_WIDTH.hairline,
          },
        ]}
        onPress={() => void handleUndo()}
        accessibilityRole="button"
        accessibilityLabel={`${t('master.undo.latest', { summary })}；${
          undoing ? t('master.undo.undoing') : t('master.undo.action')
        }`}
      >
        <RotateCcw size={ICON_SIZES.sm} color={tk.text.secondary} />
        <Text numberOfLines={1} style={[styles.summary, { color: tk.text.secondary }]}>
          {t('master.undo.latest', { summary })}
        </Text>
        {changes.length > 1 ? (
          <Text style={[styles.more, { color: tk.text.tertiary }]}>
            {t('master.undo.more', { count: changes.length - 1 })}
          </Text>
        ) : null}
        <Text style={[styles.action, { color: tk.text.primary }]}>
          {undoing ? t('master.undo.undoing') : t('master.undo.action')}
        </Text>
      </Tappable>
      <ErrorToast message={error} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    gap: rnSpacing.xs,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  summary: {
    flexShrink: 1,
    flexGrow: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  more: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  action: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: '600',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
