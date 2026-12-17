// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 画布底部面板容器 —— 收口为 `@ihui/ui-native` 的 `Sheet` 薄壳(2026-12-17)。
 *
 * 收编前本文件自画一套全屏遮罩(硬编码 rgba)+ 底圆角面板 + 标题行「关闭」钮,
 * 与 ui-native `Sheet` 的遮罩色/圆角/高度档/抓手条/关闭逻辑是第二份实现;
 * 现遮罩、动画、圆角、滚动、高度封顶全部走 `Sheet`,本文件只保留画布面板的
 * 内容间距与内页样式工厂 `useCanvasSheetStyles`(消费方 import 路径不变)。
 */
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Sheet } from '@ihui/ui-native'
import { getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { useTheme } from '../../context/ThemeContext'
import { DIALOG_HEIGHT_RATIOS } from '../../lib/dialog-geometry'

type AppTokens = ReturnType<typeof getTokens>

interface CanvasSheetProps {
  title: string
  onClose: () => void
  children: ReactNode
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingBottom: rnSpacing.lg,
  },
})

export function CanvasSheet({ title, onClose, children }: CanvasSheetProps) {
  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={title}
      heightRatio={DIALOG_HEIGHT_RATIOS.tall}
      contentGap={false}
      headerAction={
        <Button variant="outline" size="sm" onPress={onClose}>
          关闭
        </Button>
      }
    >
      <View style={styles.body}>{children}</View>
    </Sheet>
  )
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
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    fieldLabel: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    field: {
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.stroke.default,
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
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
    },
    banner: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.danger,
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
