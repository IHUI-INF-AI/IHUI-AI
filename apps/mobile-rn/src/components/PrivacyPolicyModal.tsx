// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PrivacyPolicyModal 隐私政策弹窗(mobile-rn 端)
 *
 * 视觉对齐 web 端登录协议弹窗(AgreementNoticeDialog):
 * - 顶部居中 shield 图标(48px 圆角方块,主题色浅背景 + 描边)+ 标题 + 副标题
 * - 安全提示条(Lock 图标 + 加密说明)
 * - 隐私政策全文 ScrollView(移动端合规必需,保留 1:1 复刻 Uniapp 全文)
 * - 底部双按钮:不同意(灰)/ 同意并继续(黑底白字 + Check 图标)
 *
 * 布局关键:card 用「固定高度」(非 maxHeight),内部 flexbox 明确分配:
 *   header/safeBar/buttonRow 设 flexShrink:0 固定,ScrollView flex:1 独占中间剩余空间。
 *   这样 ScrollView 内容再多也只在分配空间内滚动,按钮永远在底部可见。
 *
 * 小米平台要求:隐私政策弹窗必须显示在最顶层,不可绕过,必须用户同意后才能继续使用。
 * 故 onRequestClose 返回空函数,阻止 Android 返回键关闭弹窗。
 */
import { useEffect, useState } from 'react'
import { BackHandler, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { AppModal } from './common/AppModal'
import { Shield, Lock, Check } from 'lucide-react-native'
import { tokens } from '../theme/active-tokens'
import { PRIVACY_POLICY_PARAGRAPHS, PRIVACY_POLICY_TITLE } from '../constants/privacyPolicy'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  ELEVATION_STEPS,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { useI18n, t as tStatic } from '../i18n'
import { Tappable } from '@ihui/ui-native'
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { useDialogHeightStyle } from '../lib/use-dialog-height'

export interface PrivacyPolicyModalProps {
  /** 是否显示弹窗 */
  visible: boolean
  /** 用户点击"同意"回调(由父组件写 storage + 关闭弹窗 + 触发后续初始化) */
  onAgree: () => void
}

// 视觉对齐 web 端 AgreementNoticeDialog:同意按钮 = brand.DEFAULT(黑底白字),非历史 Uniapp 蓝 #5088fa
const AGREE_BUTTON_COLOR = tokens.brand.DEFAULT
const OVERLAY_BG = tokens.overlay.modal
const CARD_WIDTH_RATIO = '88%'
const CARD_PADDING_HORIZONTAL = rnSpacing.xl
const CARD_PADDING_VERTICAL = 16
const SHIELD_SIZE = 44
const SHIELD_BG = 'rgba(0,0,0,0.08)'
const SHIELD_RING = 'rgba(0,0,0,0.12)'
const TITLE_FONT_SIZE = rnType.titleLg.size
const SUBTITLE_FONT_SIZE = rnType.label.size
const SAFE_BAR_BG = 'rgba(0,0,0,0.04)'
const SAFE_BAR_FONT_SIZE = rnType.caption.size
const PARAGRAPH_FONT_SIZE = rnType.bodySm.size
const PARAGRAPH_LINE_HEIGHT = 20
const PARAGRAPH_MARGIN_BOTTOM = 8
const HEADING_FONT_SIZE = rnType.body.size
const HEADING_MARGIN_TOP = 4
const BUTTON_HEIGHT = 44
const BUTTON_FONT_SIZE = rnType.strong.size
const BUTTON_GAP = 8

export function PrivacyPolicyModal({ visible, onAgree }: PrivacyPolicyModalProps) {
  const { t } = useI18n()
  // 卡片高度取六档真相源的 tall 档({height,maxHeight} 恒等),不再手抄第七份 0.8。
  const cardHeightStyle = useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.tall)

  /**
   * 本地收起兜底(2026-12-11 真机「同意并继续」连点两次无反应)。
   *
   * 本组件是受控的(visible 来自父组件),若 onAgree 内部任何一环抛错/挂起,
   * 父组件的 setPrivacyVisible(false) 就轮不到执行,弹窗纹丝不动、用户以为卡死。
   * 这里加一层本地 dismissed:点击瞬间先把自己从渲染里摘掉(用户立刻看到进入登录页),
   * 再由父组件持久化;父组件若恢复 visible,本层自动复位。
   */
  const [selfDismissed, setSelfDismissed] = useState(false)
  useEffect(() => {
    if (!visible) setSelfDismissed(false)
  }, [visible])

  const handleDisagree = () => {
    // 2026-12-11 真机缺陷修复(原实现 = appAlert 二层弹窗,按钮点不动):
    // 本组件自身就是一个 RN Modal(独立 Window),原实现在它之上再弹 appAlert 的
    // BottomPops Modal。Android 上两个平级 Modal 抢 Window 层级:提示层虽然可见
    // (从本层卡片下方的空白区露出来),但触摸事件被本层遮罩吃掉 —— 点「知道了」
    // 等于点遮罩(又触发一次 handleDisagree),视觉毫无变化,用户只能按系统返回键,
    // 且提示层关掉后仍停在隐私页,误以为卡死。
    // 语义正解 = 不同意即退出应用(微信/支付宝同款合规做法),不再叠第二层弹窗。
    BackHandler.exitApp()
  }

  const handleAgree = () => {
    // 先本地收起,再交给父组件持久化 —— 顺序不可倒:父组件回调若抛错也不能让用户卡住。
    setSelfDismissed(true)
    onAgree()
  }

  // 空函数阻止 Android 返回键关闭(复刻 Uniapp preventClose 不可绕过语义)
  return (
    <AppModal visible={visible && !selfDismissed} variant="fade" onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <View style={[styles.card, cardHeightStyle]}>
          {/* 顶部:shield 图标 + 标题 + 副标题(对齐 web 端) */}
          <View style={styles.header}>
            <View style={styles.shieldWrap}>
              <Shield size={ICON_SIZES['2xl']} color={AGREE_BUTTON_COLOR} strokeWidth={2} />
            </View>
            <Text style={styles.title}>{PRIVACY_POLICY_TITLE}</Text>
            <Text style={styles.subtitle}>{tStatic('uiText.pleaseReadAndAgree')}</Text>
          </View>

          {/* 安全提示条(对齐 web 端) */}
          <View style={styles.safeBar}>
            <Lock size={ICON_SIZES.xs} color={tokens.text.secondary} strokeWidth={2} />
            <Text style={styles.safeBarText}>{tStatic('uiText.encryptedInfoNotice')}</Text>
          </View>

          {/* 隐私政策全文滚动区:flex:1 独占中间剩余空间 */}
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator>
            {PRIVACY_POLICY_PARAGRAPHS.map((para, index) => (
              <Text key={index} style={para.isHeading ? styles.heading : styles.paragraph}>
                {para.text}
              </Text>
            ))}
          </ScrollView>

          {/* 双按钮(对齐 web 端:不同意灰 / 同意并继续黑) */}
          <View style={styles.buttonRow}>
            <Tappable
              style={styles.disagreeButton}
              onPress={handleDisagree}
              // 触控热区外扩 10:真机「同意并继续」连点无反应的排查中,先排除"手指落在
              // 按钮描边外 1-2px"这一类坐标问题;两个按钮同档,不改变视觉。
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={t('privacy.disagreeA11y')}
            >
              <Text style={styles.disagreeText}>{tStatic('auth.agreementNoticeDisagree')}</Text>
            </Tappable>
            <Tappable
              style={styles.agreeButton}
              onPress={handleAgree}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel={t('privacy.agreeA11y')}
            >
              <Check size={ICON_SIZES.sm} color={tokens.surface.light} strokeWidth={2.25} />
              <Text style={styles.agreeText}>{tStatic('auth.agreementNoticeAgree')}</Text>
            </Tappable>
          </View>
        </View>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing['2xl'],
    paddingVertical: rnSpacing.xl,
    backgroundColor: OVERLAY_BG,
  } as ViewStyle,
  card: {
    width: CARD_WIDTH_RATIO,
    backgroundColor: tokens.surface.card,
    borderWidth: 1,
    borderColor: tokens.stroke.subtle,
    // 角色档 panel(弹窗体)→ xl(12)
    borderRadius: rnRadiusFor.panel,
    paddingHorizontal: CARD_PADDING_HORIZONTAL,
    paddingTop: CARD_PADDING_VERTICAL,
    paddingBottom: CARD_PADDING_VERTICAL,
    // 投影:隐私政策弹窗体 → 档位 lg(原 4/.2/12 + elevation 8;iOS/Android 同档由 ELEVATION_STEPS 携带)
    ...ELEVATION_STEPS.lg,
  } as ViewStyle,
  // 头部/安全条/按钮区:flexShrink 0 固定高度,不被 ScrollView 压缩
  header: {
    flexShrink: 0,
    alignItems: 'center',
  } as ViewStyle,
  shieldWrap: {
    width: SHIELD_SIZE,
    height: SHIELD_SIZE,
    borderRadius: rnRadiusFor.panel,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SHIELD_BG,
    borderWidth: 1,
    borderColor: SHIELD_RING,
  } as ViewStyle,
  title: {
    fontSize: TITLE_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    textAlign: 'center',
    marginTop: rnSpacing['sm-loose'],
    marginBottom: rnSpacing.xs,
  },
  subtitle: {
    fontSize: SUBTITLE_FONT_SIZE,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.secondary,
    textAlign: 'center',
  },
  safeBar: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
    backgroundColor: SAFE_BAR_BG,
    // 角色档 chip(提示条 = 中等元素/chip 族)→ md(6)
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
    marginTop: rnSpacing['sm-loose'],
    marginBottom: rnSpacing.sm,
  } as ViewStyle,
  safeBarText: {
    fontSize: SAFE_BAR_FONT_SIZE,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
  // 关键:flex:1 独占 header/safeBar 与 buttonRow 之间的所有剩余空间,
  // 配合 card 固定高度,ScrollView 内容再多也只在这块空间内滚动,绝不撑爆卡片。
  scroll: {
    flex: 1,
    overflow: 'hidden',
  } as ViewStyle,
  paragraph: {
    fontSize: PARAGRAPH_FONT_SIZE,
    lineHeight: PARAGRAPH_LINE_HEIGHT,
    color: tokens.text.secondary,
    marginBottom: PARAGRAPH_MARGIN_BOTTOM,
  },
  heading: {
    fontSize: HEADING_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.semibold,
    lineHeight: PARAGRAPH_LINE_HEIGHT,
    color: tokens.text.primary,
    marginTop: HEADING_MARGIN_TOP,
    marginBottom: PARAGRAPH_MARGIN_BOTTOM,
  },
  buttonRow: {
    flexShrink: 0,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: BUTTON_GAP,
    // 2× 字号下正文滚动区被头部挤到只剩几行，滚动内容会从按钮行透明区透出来
    // （2026-12-01 首启实拍「不同意」压着正文）。按钮行铺同卡片底色并留出上内边距，
    // 正文严格止于按钮区上沿，滚动条只在文字区可见。
    backgroundColor: tokens.surface.card,
    paddingTop: rnSpacing.sm,
  } as ViewStyle,
  disagreeButton: {
    height: BUTTON_HEIGHT,
    // 角色档 control(按钮)→ sm(4),与 web @ihui/ui-react Button 基座同档
    borderRadius: rnRadiusFor.control,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.card,
  } as ViewStyle,
  agreeButton: {
    height: BUTTON_HEIGHT,
    // 角色档 control(按钮)→ sm(4)
    borderRadius: rnRadiusFor.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['xs-loose'],
    backgroundColor: AGREE_BUTTON_COLOR,
  } as ViewStyle,
  disagreeText: {
    fontSize: BUTTON_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.medium,
    textAlign: 'center',
  },
  agreeText: {
    fontSize: BUTTON_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.surface.light,
    textAlign: 'center',
  },
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
