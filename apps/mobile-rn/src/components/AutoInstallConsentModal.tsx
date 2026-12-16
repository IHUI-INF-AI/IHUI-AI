// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31
/**
 * 「自动安装（无障碍服务）」用途说明与明示同意弹窗(2026-12-16 立)。
 *
 * 沿革:原「开启全自动更新」引导卡会在首次打开时主动浮在页面上(2026-11-05 立)。
 * 机主 2026-12-16 定案:首次打开自动弹窗取消,收到「设置 → 自动安装权限」单入口,
 * 由用户自己决定是否开启。本组件只承载这一步用户主动点击后的用途说明与明示同意,
 * 不再有任何自动弹出的调用方。
 */

import * as React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { AppModal } from './common/AppModal'
import {
  FONT_WEIGHTS,
  ELEVATION_STEPS,
  rnSpacing,
  rnType,
  rnCssLight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
// 2026-12-12 玻璃回退:确认弹窗回实底 surface.card(见 modal-surface 说明)
import { Tappable, cardSurfaceRaised } from '@ihui/ui-native'
import { t as tStatic } from '../i18n'

export interface AutoInstallConsentModalProps {
  visible: boolean
  /** Android 13+ 受限制设置风险：为真时在说明里补一段解除受限的引导。 */
  restricted: boolean
  onCancel: () => void
  onAgree: () => void
}

export function AutoInstallConsentModal({
  visible,
  restricted,
  onCancel,
  onAgree,
}: AutoInstallConsentModalProps): React.JSX.Element {
  return (
    <AppModal
      visible={visible}
      variant="fade"
      statusBarTranslucent={false}
      onRequestClose={onCancel}
    >
      <View style={styles.modalRoot}>
        <Tappable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>无障碍服务用途说明</Text>
          <View style={styles.modalItem}>
            <Text style={styles.modalBody}>
              用途：仅在本应用自身版本更新时，自动点击系统安装器上的「安装/继续/完成」按钮，
              省去你手动确认这一步。
            </Text>
          </View>
          <View style={styles.modalItem}>
            <Text style={styles.modalBody}>
              范围：只识别系统安装器界面，且界面出现本应用名称时才动作；不读取其他应用内容，
              不做坐标点击，不模拟手势。
            </Text>
          </View>
          <View style={styles.modalItem}>
            <Text style={styles.modalBody}>
              数据：不采集、不存储、不上传任何屏幕内容、输入内容或账号信息。
            </Text>
          </View>
          <View style={styles.modalItem}>
            <Text style={styles.modalBody}>
              控制：你可随时在「设置 → 无障碍」关闭该服务，关闭后自动安装立即失效，
              不影响下载与其他功能。
            </Text>
          </View>
          {restricted ? (
            <View style={styles.modalItem}>
              <Text style={styles.modalBody}>
                {`受限说明：${tStatic('uiText.autoInstallRestrictedHint')}`}
              </Text>
            </View>
          ) : null}
          <View style={styles.modalActions}>
            <Tappable
              onPress={onCancel}
              style={styles.ghostBtn}
              accessibilityRole="button"
              accessibilityLabel="暂不开启"
            >
              <Text style={styles.ghostText}>暂不开启</Text>
            </Tappable>
            <Tappable
              onPress={onAgree}
              style={styles.actionBtn}
              pressedStyle={styles.actionBtnPressed}
              accessibilityRole="button"
              accessibilityLabel="同意并去开启"
            >
              <Text style={styles.actionText}>同意并去开启</Text>
            </Tappable>
          </View>
        </View>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: rnCssLight.black45,
    justifyContent: 'center',
    padding: rnSpacing.lg,
  },
  modalCard: {
    ...cardSurfaceRaised(tokens, 'subtle'),
    gap: rnSpacing.xs,
    padding: rnSpacing.lg,
    // 2026-12-12 玻璃回退:回改造前实底卡
    ...ELEVATION_STEPS.lg,
  },
  modalTitle: {
    color: tokens.text.primary,
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  modalItem: { minWidth: 0 },
  modalBody: { color: tokens.text.secondary, fontSize: rnType.bodySm.size, lineHeight: 20 },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: rnSpacing.sm,
    marginTop: rnSpacing.sm,
  },
  ghostBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
  },
  ghostText: { color: tokens.text.secondary, fontSize: rnType.bodySm.size },
  // button-exempt: 弹窗主按钮叠加描边+柔和投影装饰,底色仍走品牌 CTA,描边投影不属六档基础外观
  actionBtn: {
    minWidth: 88,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.brand.cta,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.strong,
    // 投影:主行动按钮(小控件)→ 档位 sm
    ...ELEVATION_STEPS.sm,
  },
  actionBtnPressed: { opacity: 0.6 },
  actionText: {
    color: tokens.brand.ctaForeground,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
