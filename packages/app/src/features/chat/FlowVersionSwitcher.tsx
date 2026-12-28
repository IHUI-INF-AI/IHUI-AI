// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 消息版本切换器（画布输出首框与经典消息列表共用唯一组件）。
 *
 * 判族、版本位置与投影全部由 @ihui/shared/chat/message-version-family-index 提供，
 * 本组件只负责：读数 n/N → 点开历史版本列表 → 回调宿主切换读投影（不写库、不发请求）。
 * 视觉形态对齐 Web MessageVersionMenu，移动端用 AppModal 承载版本列表。
 */
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Check, ChevronDown } from 'lucide-react-native'
import type { MessageVersionInfo } from '@ihui/types'
import {
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnCssLight,
  STROKE_WIDTH,
} from '@ihui/design-tokens'
import {
  AppModal,
  Button,
  DIALOG_HEIGHT_RATIOS,
  Tappable,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

export interface FlowVersionSwitcherProps {
  t: TFunction
  info: MessageVersionInfo
  colorScheme?: 'light' | 'dark'
  onSelect: (rootId: string, messageId: string) => void
  testID?: string
}

export function FlowVersionSwitcher({
  t,
  info,
  colorScheme = 'light',
  onSelect,
  testID = 'flow-version-menu',
}: FlowVersionSwitcherProps) {
  const [open, setOpen] = useState(false)
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.standard)
  if (info.total < 2) return null
  const activeId = info.entries[info.index]?.id

  return (
    <>
      <Button
        variant="ghost"
        size="mini"
        accessibilityLabel={t('ai.messageVersion.history')}
        testID={testID}
        onPress={() => setOpen(true)}
      >
        <View style={styles.triggerLabel}>
          <Text style={[styles.triggerText, { color: tk.text.secondary }]}>
            {info.index + 1}/{info.total}
          </Text>
          <ChevronDown size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={1.8} />
        </View>
      </Button>
      <AppModal visible={open} variant="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            feedback={false}
            style={[StyleSheet.absoluteFill, { backgroundColor: rnCssLight.black20 }]}
            onPress={() => setOpen(false)}
            testID={`${testID}-backdrop`}
          />
          <View style={[styles.sheet, sheetMaxStyle]}>
            <Text style={[styles.sheetTitle, { color: tk.text.primary }]}>
              {t('ai.messageVersion.history')}
            </Text>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {info.entries.map((entry) => {
                const selected = entry.id === activeId
                return (
                  <Button
                    key={entry.id}
                    variant="ghost"
                    size="sm"
                    style={styles.item}
                    accessibilityLabel={`${entry.ordinal}/${info.total} ${entry.summary}`}
                    accessibilityState={{ selected }}
                    testID={`flow-version-item-${entry.id}`}
                    onPress={() => {
                      setOpen(false)
                      onSelect(info.rootId, entry.id)
                    }}
                  >
                    <View style={styles.itemRow}>
                      <Text style={[styles.itemOrdinal, { color: tk.text.secondary }]}>
                        {entry.ordinal}/{info.total}
                      </Text>
                      <Text
                        style={[
                          styles.itemSummary,
                          { color: selected ? tk.text.primary : tk.text.secondary },
                        ]}
                        numberOfLines={2}
                      >
                        {entry.summary || '—'}
                      </Text>
                      {selected ? (
                        <Check size={ICON_SIZES.md} color={tk.brand.DEFAULT} strokeWidth={2} />
                      ) : null}
                    </View>
                  </Button>
                )
              })}
            </ScrollView>
          </View>
        </View>
      </AppModal>
    </>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    triggerLabel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacingFor.gapTight,
    },
    triggerText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontVariant: ['tabular-nums'],
    },
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      padding: rnSpacingFor.gap,
    },
    sheet: {
      borderWidth: STROKE_WIDTH.base,
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing.md,
      // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.standard) 叠加数值上限
      maxHeight: undefined,
      backgroundColor: tk.surface.card,
      borderColor: tk.line.divider, // stroke-exempt: 版本切换弹层边界，属浮层非静息卡面
    },
    sheetTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      marginBottom: rnSpacing.xs,
    },
    list: {
      flexGrow: 0,
    },
    listContent: {
      gap: rnSpacingFor.gapTight,
    },
    item: {
      justifyContent: 'flex-start',
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacingFor.gapTight,
    },
    itemOrdinal: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontVariant: ['tabular-nums'],
    },
    itemSummary: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
