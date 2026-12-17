// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { X } from 'lucide-react-native'
import { ICON_SIZES, FONT_WEIGHTS, rnType, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { KeyboardAware, Tappable } from '@ihui/ui-native'
import { DIALOG_HEIGHT_RATIOS, type DialogHeightRatio } from '../../lib/dialog-geometry'
import { useDialogHeightStyle, useDialogMaxHeightStyle } from '../../lib/use-dialog-height'
import { tokens } from '../../theme/active-tokens'
import { AppModal } from './AppModal'

/**
 * ListDialog —— 居中列表对话框唯一底座(2026-12-12 立)
 *
 * 收编前这套容器在五处各抄一份(modalMask / listDialogContent / listDialogHeader /
 * listDialogTitle / listDialogClose 逐字同值):
 * AgentSelector、SlashCommandPalette、NotesPanel、VoicePanel、ChatScreen(素材库/模型/
 * 文件上传/二维码四处)。任一处改圆角或内距都要同步五遍,必然漂移 —— 故收成唯一出口。
 *
 * 形态 = 全屏遮罩(点遮罩关闭) + 居中卡片(宽 88% / xl 圆角 / 卡片底 / 裁切) +
 *        固定高度档(默认 standard .7;内容是滚动列表,必须有确定测量边界) +
 *        header(标题 + 可选右动作 + 关闭钮) + 内容区(flex:1,内部滚动由调用方决定)。
 *
 * 与 BottomPops 的分工(不是同一形态,不得互相替代):
 * - BottomPops:贴底滑入(justifyContent flex-end、底部圆角、抓手、高度封顶)
 * - ListDialog:居中弹出(justifyContent center、四角 xl)
 */

export interface ListDialogProps {
  visible: boolean
  onClose: () => void
  /** 标题文案(调用方走 i18n,件内零硬编码) */
  title: string
  /** 关闭钮无障碍文案(必填:件内不落中文/英文常量) */
  closeLabel: string
  /** 标题右侧动作(如「清空历史」);不传则只有关闭钮 */
  headerAction?: ReactNode
  /** 高度档,取 DIALOG_HEIGHT_RATIOS 具名档(默认 standard .7,与收编前无参调用同值) */
  heightRatio?: DialogHeightRatio
  /**
   * 卡片高度模式(2026-12-12 增,收编「确认卡」族时加的档):
   * - 'fixed'(默认):固定为该档高度。内容是滚动列表,必须有确定的测量边界。
   * - 'auto':只封顶不钉高。内容是短表单/确认文案(验证码、2FA、协议二次确认),
   *   钉死高度会让短内容留出大片空白。
   * 两档共用同一份 DIALOG_HEIGHT_RATIOS,不新增第七份比例。
   */
  heightMode?: 'fixed' | 'auto'
  /** 底部固定动作行(如「取消 / 同意」「确认」);不传则内容独占卡片 */
  footer?: ReactNode
  /** 卡片宽度占屏比例(默认 88%,与收编前逐字同值) */
  widthPercent?: number
  children: ReactNode
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    // H5/Taro 的 Modal 宿主会把内容层 shrink-wrap,与 BottomPops 同一处坑
    width: '100%',
  },
  mask: {
    flex: 1,
    backgroundColor: tokens.overlay.modal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadiusFor.panel,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing['sm-loose'],
    // region-bg-exempt: 弹窗内头条随弹窗卡面(外层 card 已是 surface.card)
    backgroundColor: tokens.surface.card,
  },
  title: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  close: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: rnSpacing.lg,
    paddingBottom: rnSpacing.sm,
    // region-bg-exempt: 弹窗内底条随弹窗卡面(外层 card 已是 surface.card)
    backgroundColor: tokens.surface.card,
  },
})

export function ListDialog({
  visible,
  onClose,
  title,
  closeLabel,
  headerAction,
  heightRatio,
  heightMode = 'fixed',
  footer,
  widthPercent = 88,
  children,
}: ListDialogProps) {
  const ratio = heightRatio ?? DIALOG_HEIGHT_RATIOS.standard
  // 两个 hook 都是无条件的(不能在 visible 早退之后调);未使用的那一路结果丢弃。
  const fixedStyle = useDialogHeightStyle(ratio)
  const autoStyle = useDialogMaxHeightStyle(ratio)
  const heightStyle = heightMode === 'auto' ? autoStyle : fixedStyle
  if (!visible) return null
  return (
    <AppModal
      visible={visible}
      variant="fade"
      statusBarTranslucent={false}
      onRequestClose={onClose}
    >
      {/* 键盘避让住在这一层:Modal 是独立原生窗,挂在 Modal 外的避让对它不生效。
          本底座承载过搜索框(SlashCommandPalette)、URL 输入与笔记输入,不给避让会被键盘整个盖住。 */}
      <KeyboardAware style={styles.root}>
        <Tappable style={styles.mask} onPress={onClose}>
          <Tappable
            style={[styles.card, { width: `${widthPercent}%` }, heightStyle]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.header}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.headerRight}>
                {headerAction}
                <Tappable
                  hitSlop={8}
                  onPress={onClose}
                  style={styles.close}
                  accessibilityRole="button"
                  accessibilityLabel={closeLabel}
                >
                  <X size={ICON_SIZES.xl} color={tokens.text.primary} />
                </Tappable>
              </View>
            </View>
            <View style={styles.body}>{children}</View>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </Tappable>
        </Tappable>
      </KeyboardAware>
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
