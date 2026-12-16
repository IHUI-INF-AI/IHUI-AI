// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IntroducePopup 介绍弹窗(mobile-rn 端)
 *
 * 合并历史 Uniapp introduce-popup 4 变体(index / indexs / levelIndex / privateAdvisory)
 * 为单一 RN 组件,用 variant prop 区分,文案默认对齐 Uniapp 各变体默认值。
 *
 * 对齐历史项目 introduce-popup/index.vue · indexs.vue · levelIndex.vue · privateAdvisory.vue:
 * - Modal 底部上滑弹层(对齐 Uniapp translateY + rotateX 动画),最高 80% 高度
 * - 顶部标题 + 可选副标题(content),中部权益列表(ScrollView),更多权益文案,版权,底部按钮
 * - 4 变体差异:index 基础单按钮 / indexs 双按钮 / levelIndex 等级权益+levelText / privateAdvisory 5 项权益
 * - 浅色优雅风,主题 token 入口;圆角守门(AGENTS.md §4,无 rounded-full);无分割线(gap 间距)
 */
/**
 * IntroducePopup 介绍弹窗(mobile-rn 端)
 *
 * 合并历史 Uniapp introduce-popup 4 变体(index / indexs / levelIndex / privateAdvisory)
 * 为单一 RN 组件,用 variant prop 区分,文案默认对齐 Uniapp 各变体默认值。
 *
 * 2026-12-16 纯色化改造(李总「彻底摘除液态玻璃,纯色化」):
 * - 砍掉 5 张历史 uniapp 装饰图(headertitley/headertitlet 像素风 WELCOME 大图、
 *   huiyuanqy 钻石、saomaa 二维码、daixaodiming 机器人头像)—— 与全站纯色基调冲突,
 *   且占掉半屏高度把权益列表压成滚动区。
 * - 改为纯色弹层:顶部「标题 + 关闭 X」标题行(BottomPops showHeader=false 此前没有
 *   可见关闭钮,只能点遮罩),副标题 + 编号权益卡 + 底部主按钮。
 * - 「© IHUI AI ALL RIGHTS RESERVED」版权行随装饰一起移除:版权声明属于页面脚注,
 *   不该占营销弹层的视觉重心。
 */
import { t as tStatic } from '../i18n'
import { scaleText } from '@ihui/rn-app'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { X } from 'lucide-react-native'
import BottomPops from './BottomPops'
import { tokens } from '../theme/active-tokens'

import {
  rnType,
  FONT_WEIGHTS,
  ELEVATION_STEPS,
  rnGeometry,
  rnSpacing,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { badgeTextStyle, badgeBox, Tappable } from '@ihui/ui-native'

export type IntroducePopupVariant = 'index' | 'indexs' | 'levelIndex' | 'privateAdvisory'

export interface IntroducePopupProps {
  visible: boolean
  onClose: () => void
  variant: IntroducePopupVariant
  /** VIP 等级信息(levelIndex 用) */
  level?: number
  /** 标题(可选,默认用 variant 对应的 Uniapp 默认文案) */
  title?: string
  /** 内容(可选,作为副标题渲染于标题下方) */
  content?: string
  /** 列表文案(可选,覆盖 variant 默认权益列表;用于页面级说明如充值说明/常见问题) */
  benefits?: string[]
  /** 更多列表文案(可选,覆盖 variant 默认;传空串隐藏该行) */
  moreBenefits?: string
  /** 主按钮文案(可选,覆盖 variant 默认) */
  confirmText?: string
  /** 主按钮确认回调 */
  onConfirm?: () => void
}

type ButtonAction = 'confirm' | 'close'

interface ButtonConfig {
  /** i18n key(§19):按钮文案不再硬编码,由渲染处 tStatic(`introducePopup.${btn.key}`) 解析 */
  key: string
  primary: boolean
  action: ButtonAction
}

interface VariantConfig {
  /** i18n key 段名:渲染处 tStatic(`introducePopup.${seg}.title`) 解析 */
  seg: string
  benefits: string[]
  moreBenefits: string
  buttons: ButtonConfig[]
  levelText?: string
}

const VARIANT_CONFIG: Record<IntroducePopupVariant, VariantConfig> = {
  index: {
    seg: 'index',
    benefits: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10'],
    moreBenefits: 'moreBenefits',
    buttons: [{ key: 'btnConfirm', primary: true, action: 'confirm' }],
  },
  indexs: {
    seg: 'indexs',
    benefits: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10'],
    moreBenefits: 'moreBenefits',
    buttons: [
      { key: 'btnConfirm', primary: true, action: 'confirm' },
      { key: 'btnClose', primary: false, action: 'close' },
    ],
  },
  levelIndex: {
    seg: 'levelIndex',
    benefits: ['lv1', 'lv2', 'lv3', 'lv4', 'lv5', 'lv6', 'lv7', 'lv8', 'lv9', 'lv10'],
    moreBenefits: '',
    levelText: 'levelText',
    buttons: [{ key: 'btnConfirm', primary: true, action: 'confirm' }],
  },
  privateAdvisory: {
    seg: 'privateAdvisory',
    benefits: ['b1', 'b2', 'b3', 'b4', 'b5'],
    moreBenefits: '',
    buttons: [{ key: 'btnConfirm', primary: true, action: 'confirm' }],
  },
}

// 高度上限由底座承接(showHeader=false + heightRatio=DIALOG_HEIGHT_RATIOS.tall =.8):
// 原 SHEET_MAX_HEIGHT_PERCENT='80%' 已删——同一比例写两处必然漂移。
const SHEET_PADDING_HORIZONTAL = rnSpacing.lg
const SHEET_PADDING_VERTICAL = rnSpacing.xl

const TITLE_FONT_SIZE = rnType.subtitle.size
const SUBTITLE_FONT_SIZE = rnType.bodySm.size
const LEVEL_BADGE_FONT_SIZE = rnType.label.size
const LEVEL_TEXT_FONT_SIZE = rnType.label.size
const BENEFIT_FONT_SIZE = rnType.bodySm.size
const MORE_FONT_SIZE = rnType.label.size

const BENEFIT_GAP = rnSpacing.sm

const BUTTON_HEIGHT = 40
const BUTTON_RADIUS = rnRadiusFor.panel
const BUTTON_FONT_SIZE = rnType.strong.size

// 关闭钮与左侧占位同宽,保证居中标题不被它推偏
const CLOSE_HIT_SIZE = 32

export function IntroducePopup({
  visible,
  onClose,
  variant,
  level,
  title,
  content,
  benefits,
  moreBenefits,
  confirmText,
  onConfirm,
}: IntroducePopupProps) {
  const config = VARIANT_CONFIG[variant]
  // VARIANT_CONFIG 存的是 i18n key 后缀(§19),渲染处统一经 tStatic 解析;
  // 外部传入的 benefits / moreBenefits / title / confirmText props 已是成品字符串,不经解析。
  const listItems =
    benefits ?? config.benefits.map((k) => tStatic(`introducePopup.${config.seg}.${k}`))
  const moreBenefitsText =
    moreBenefits ??
    (config.moreBenefits ? tStatic(`introducePopup.${config.seg}.${config.moreBenefits}`) : '')
  // 关闭动画(原 scheduleClose 的 200ms 延迟 + 自持定时器)已由 BottomPops 底座的 300ms
  // 下滑统一承担:onClose 交给底座后,底座播完动画再卸载,件内不再需要第二套关闭时序。
  const handleButton = (action: ButtonAction) => {
    if (action === 'confirm') {
      onConfirm?.()
      return
    }
    onClose()
  }

  const requestClose = onClose

  const renderButtons = () => {
    const showLevelBadge = variant === 'levelIndex' && typeof level === 'number'

    return (
      <View style={styles.footer}>
        {showLevelBadge ? (
          <View style={styles.levelBadge}>
            <Text
              style={[styles.levelBadgeText, scaleText(styles.levelBadgeText)]}
              allowFontScaling={false}
            >
              {tStatic('uiText.currentLevel')}
              {level}
            </Text>
          </View>
        ) : null}
        <View style={styles.buttonRow}>
          {config.buttons.map((btn) => {
            const fallback = tStatic(`introducePopup.${config.seg}.${btn.key}`)
            const btnText = btn.primary && confirmText ? confirmText : fallback
            return (
              // 按压态不得写成「函数形态 style」挂在 Pressable 上:Pressable 注册过 cssInterop,
              // interop 对非数组声明执行「展开函数」得到空对象 ⇒ 整份内联 style 静默消失
              // (守门 131 那一型)。外框拿盒与布局,面层只拿 pressed。
              <Tappable
                key={btn.key}
                style={btn.primary ? styles.primaryButton : styles.secondaryButton}
                onPress={() => handleButton(btn.action)}
                accessibilityRole="button"
                accessibilityLabel={btnText}
              >
                {({ pressed }) => (
                  <View style={[styles.buttonFace, pressed ? styles.buttonPressed : null]}>
                    <Text
                      style={[
                        btn.primary ? styles.primaryButtonText : styles.secondaryButtonText,
                        scaleText(
                          btn.primary ? styles.primaryButtonText : styles.secondaryButtonText,
                        ),
                      ]}
                      allowFontScaling={false}
                    >
                      {btnText}
                    </Text>
                  </View>
                )}
              </Tappable>
            )
          })}
        </View>
      </View>
    )
  }

  return (
    <BottomPops
      visible={visible}
      onClose={requestClose}
      showHeader={false}
      scroll={false}
      heightRatio={DIALOG_HEIGHT_RATIOS.tall}
    >
      <View style={styles.contentPad}>
        {/* 标题行:居中标题 + 右侧关闭钮(左侧同宽占位,标题不偏) */}
        <View style={styles.headerRow}>
          <View style={styles.closeSpacer} />
          <Text style={styles.title} numberOfLines={2}>
            {title ?? tStatic(`introducePopup.${config.seg}.title`)}
          </Text>
          <Tappable
            style={styles.closeButton}
            hitSlop={8}
            onPress={requestClose}
            accessibilityRole="button"
            accessibilityLabel={tStatic('common.close')}
          >
            <X size={rnGeometry.glyphMd} color={tokens.text.secondary} />
          </Tappable>
        </View>

        {content ? <Text style={styles.subtitle}>{content}</Text> : null}

        {variant === 'levelIndex' && config.levelText ? (
          <Text style={styles.levelText}>
            {tStatic(`introducePopup.${config.seg}.${config.levelText}`)}
          </Text>
        ) : null}

        <ScrollView style={styles.benefitsScroll} contentContainerStyle={styles.benefitsContent}>
          {listItems.map((text, idx) => (
            <View key={idx} style={styles.benefitItem}>
              <Text
                style={[styles.benefitNumber, scaleText(styles.benefitNumber)]}
                allowFontScaling={false}
              >
                {idx + 1}.
              </Text>
              <Text style={styles.benefitText}>{text}</Text>
            </View>
          ))}
        </ScrollView>

        {moreBenefitsText ? <Text style={styles.moreBenefits}>{moreBenefitsText}</Text> : null}

        {renderButtons()}
      </View>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  // 内容内边距:底座(scroll=false)只给受高度封顶的 View,内边距由本件自管。
  contentPad: {
    paddingHorizontal: SHEET_PADDING_HORIZONTAL,
    paddingTop: SHEET_PADDING_VERTICAL,
    paddingBottom: SHEET_PADDING_VERTICAL,
  } as ViewStyle,
  // 标题行:左占位 + 居中标题 + 右关闭钮(两侧同宽 ⇒ 标题居中)
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  } as ViewStyle,
  closeSpacer: {
    width: CLOSE_HIT_SIZE,
    height: CLOSE_HIT_SIZE,
  } as ViewStyle,
  closeButton: {
    width: CLOSE_HIT_SIZE,
    height: CLOSE_HIT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  title: {
    flex: 1,
    fontSize: TITLE_FONT_SIZE,
    lineHeight: TITLE_FONT_SIZE + 6,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    textAlign: 'center',
  } as TextStyle,
  subtitle: {
    marginTop: rnSpacing.sm,
    fontSize: SUBTITLE_FONT_SIZE,
    lineHeight: SUBTITLE_FONT_SIZE + 6,
    color: tokens.text.secondary,
    textAlign: 'center',
  } as TextStyle,
  levelText: {
    marginTop: rnSpacing.sm,
    fontSize: LEVEL_TEXT_FONT_SIZE,
    lineHeight: LEVEL_TEXT_FONT_SIZE + 6,
    color: tokens.brandAccent.deep,
    textAlign: 'center',
  } as TextStyle,
  benefitsScroll: {
    // 弹层自身是内容高度 + maxHeight，flex:1 在这种父级里会塌成 0，权益列表整段看不见。
    // 改成按内容增高、到上限再滚动：短列表不撑空，长列表仍可滚。
    flexShrink: 1,
    maxHeight: 320,
    marginTop: rnSpacing.md,
  } as ViewStyle,
  benefitsContent: {
    gap: BENEFIT_GAP,
    paddingBottom: rnSpacing.sm,
  } as ViewStyle,
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.sm,
    paddingHorizontal: rnSpacing.md,
  } as ViewStyle,
  benefitNumber: {
    fontWeight: FONT_WEIGHTS.bold,
    fontSize: BENEFIT_FONT_SIZE,
    lineHeight: BENEFIT_FONT_SIZE + 6,
    color: tokens.text.primary,
    marginRight: rnSpacing['xs-loose'],
  } as TextStyle,
  benefitText: {
    flex: 1,
    fontSize: BENEFIT_FONT_SIZE,
    lineHeight: BENEFIT_FONT_SIZE + 6,
    color: tokens.text.medium,
  } as TextStyle,
  moreBenefits: {
    marginTop: rnSpacing['sm-loose'],
    fontSize: MORE_FONT_SIZE,
    lineHeight: MORE_FONT_SIZE + 4,
    color: tokens.danger.deepText,
    textAlign: 'center',
  } as TextStyle,
  footer: {
    marginTop: rnSpacing.md,
  } as ViewStyle,
  levelBadge: {
    ...badgeBox,
    alignSelf: 'center',
    backgroundColor: tokens.surface.muted,
    marginBottom: rnSpacing['sm-loose'],
  } as ViewStyle,
  levelBadgeText: {
    ...badgeTextStyle,
    lineHeight: LEVEL_BADGE_FONT_SIZE + 2,
    color: tokens.brandAccent.deep,
  } as TextStyle,
  buttonRow: {
    flexDirection: 'row',
    gap: rnSpacing.md,
  } as ViewStyle,
  // 面层:撑满外框内容盒,承载按压态(见 renderButtons 上方守门 131 说明)。
  buttonFace: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  // button-exempt: 推广弹窗主钮沿用 panel 圆角(xl,守门 150 旧锚点)+ 1px 描边 + 投影 md,六变体无此外观
  primaryButton: {
    flex: 1,
    height: BUTTON_HEIGHT,
    borderRadius: BUTTON_RADIUS,
    backgroundColor: tokens.brand.cta,
    borderWidth: 1,
    borderColor: tokens.stroke.default,
    alignItems: 'center',
    justifyContent: 'center',
    // 投影:弹层内行动按钮 → 档位 md(原 2/.1/6 + elevation 3)
    ...ELEVATION_STEPS.md,
  } as ViewStyle,
  // button-exempt: 推广弹窗副钮为 gray800 深色底 + panel 圆角(xl)且无描边,六变体(card 底描边)无此行
  secondaryButton: {
    flex: 1,
    height: BUTTON_HEIGHT,
    borderRadius: BUTTON_RADIUS,
    backgroundColor: tokens.gray[800],
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  buttonPressed: {
    opacity: 0.6,
  } as ViewStyle,
  primaryButtonText: {
    fontSize: BUTTON_FONT_SIZE,
    lineHeight: BUTTON_FONT_SIZE + 2,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  secondaryButtonText: {
    fontSize: BUTTON_FONT_SIZE,
    lineHeight: BUTTON_FONT_SIZE + 2,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
})

export default IntroducePopup
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
