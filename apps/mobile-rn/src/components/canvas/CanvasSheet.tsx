// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 画布底部面板容器:全屏遮罩 + 底部圆角面板 + 可滚动内容。
 * 不用原生 Modal(遵守 RN UI 单源),通过绝对定位覆盖在画布屏根节点上。
 */
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Button, Tappable } from '@ihui/ui-native'
import { getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { useTheme } from '../../context/ThemeContext'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'
import { useDialogMaxHeightStyle } from '../../lib/use-dialog-height'

type AppTokens = ReturnType<typeof getTokens>

interface CanvasSheetProps {
  title: string
  onClose: () => void
  children: ReactNode
}

export function CanvasSheet({ title, onClose, children }: CanvasSheetProps) {
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const styles = useMemo(() => makeStyles(tk), [tk])
  const panelMaxHeightStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall)
  return (
    <View style={styles.backdrop}>
      <Tappable style={styles.backdropTap} onPress={onClose} accessibilityLabel="关闭面板" />
      <View style={[styles.panel, panelMaxHeightStyle]}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: tk.text.primary }]}>{title}</Text>
          <Button variant="outline" size="sm" onPress={onClose}>
            关闭
          </Button>
        </View>
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    </View>
  )
}

function makeStyles(tk: AppTokens) {
  return StyleSheet.create({
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.4)',
      justifyContent: 'flex-end',
      zIndex: 30,
    },
    backdropTap: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    panel: {
      maxHeight: undefined, // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall) 叠加
      borderTopLeftRadius: rnRadiusFor.panel,
      borderTopRightRadius: rnRadiusFor.panel,
      borderWidth: 1,
      backgroundColor: tk.surface.card,
      borderColor: tk.stroke.default,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.sm,
    },
    title: {
      ...rnType.subtitle,
      flexShrink: 1,
    },
    sheetScroll: {
      flexShrink: 1,
    },
    scrollBody: {
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.xs,
      paddingBottom: rnSpacing.xl,
    },
  })
}

/** 供各业务面板复用的画布面板内样式工厂(单一源,避免每个面板各写一套留白) */
export function useCanvasSheetStyles() {
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const styles = useMemo(() => makePanelStyles(tk), [tk])
  return { tk, styles, resolvedTheme }
}

function makePanelStyles(tk: AppTokens) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      alignItems: 'center',
    },
    groupTitle: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    hintText: {
      ...rnType.bodySm,
      color: tk.text.secondary,
    },
    itemTitle: {
      ...rnType.bodySm,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    itemMeta: {
      ...rnType.caption,
      color: tk.text.tertiary,
    },
    listCard: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    fieldLabel: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    field: {
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.stroke.field,
      color: tk.text.primary,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    fieldTall: {
      minHeight: 110,
      textAlignVertical: 'top',
    },
    fieldMono: {
      fontFamily: 'monospace',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
    },
    banner: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      borderWidth: 1,
      borderColor: tk.danger.DEFAULT,
      backgroundColor: tk.surface.card,
    },
    bannerText: {
      ...rnType.bodySm,
      color: tk.danger.deepText,
    },
    dangerDot: {
      width: 6,
      height: 6,
      borderRadius: rnRadiusFor.full,
      backgroundColor: tk.danger.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
