import { useI18n } from '../i18n'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// i18n-content-exempt-file: RN端组件UI文案,按AGENTS §19 RN端不强制t(),硬编码中文为历史常态(2026-11-15全量豁免清零) until 2027-05-31
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IntelligentAssistant 智汇值卡片 (mobile-rn 端)
 *
 * 对齐 Uniapp 项目 pages/table/tools/components/Intelligent-assistant.vue:
 * - 顶部悬浮装饰机器人图(原 xiaofang.png,float 动画)
 * - 欢迎文案:"Hi, 我是您的AI助手小方👋" + "用AI.找AI.学AI到AI智汇社区就够了"
 * - 底部"剩余智汇值: xxx" + 充值按钮(点击 → 充值页)
 *
 * 注意:配色遵循 web token 体系(primary 纯黑 + info 蓝),不使用原 uniapp 紫色 #517bff/#8389FF
 * (2026-08-16 定案:移动端配色 = web 端统一 token,禁 purple/indigo)。
 * 类型零 any;圆角守门;无分割线;复用 design-tokens。
 */
import { StyleSheet, Text, View } from 'react-native'
import { cardSurfaceRaised, AppImage, Tappable } from '@ihui/ui-native'
import { tokens } from '../theme/active-tokens'

import { rnSpacing, rnRadiusFor } from '@ihui/design-tokens'
import {
  IA_GREETING_FONT_PX,
  IA_GREETING_TOP_PX,
  IA_HEADING_FONT_WEIGHT,
  IA_MARGIN_PX,
  IA_PADDING_PX,
  IA_RECHARGE_CAPSULE_PAD_X_PX,
  IA_RECHARGE_CAPSULE_PAD_Y_PX,
  IA_RECHARGE_FONT_PX,
  IA_RECHARGE_GAP_PX,
  IA_RECHARGE_HIT_PX,
  IA_ROBOT_DECOR_H_PX,
  IA_ROBOT_DECOR_RIGHT_PX,
  IA_ROBOT_DECOR_TOP_PX,
  IA_ROBOT_DECOR_W_PX,
  IA_SUBTITLE_FONT_PX,
  IA_TEXT_GAP_PX,
  IA_TEXT_INDENT_PX,
  IA_TOKEN_FONT_PX,
  IA_TOKEN_ROW_GAP_PX,
} from '@ihui/shared/ui/intelligent-assistant-spec'

export interface IntelligentAssistantProps {
  /** 剩余智汇值(对齐原 tokenQuantity) */
  tokenQuantity?: number
  /** 是否已登录;false 时只显示登录引导文案并隐藏充值(与小程序端同名 prop 同义,默认 true) */
  isLoggedIn?: boolean
  /** 充值按钮点击(对齐原 topupClick → /pagesA/top-up/index) */
  onRecharge?: () => void
  /** 机器人装饰图(可选,缺省隐藏;原 xiaofang.png) */
  robotImage?: string
}

function formatTokenValue(
  value: number | undefined,
  t: (k: string, v?: Record<string, string | number>) => string,
): string {
  // 2026-12-16 真机实拍:接口未回/失败时整卡显示「剩余智汇值 0」,用户会误以为余额被清零。
  // 未加载 ≠ 余额为零,必须用占位符区分 —— 真 0 仍显示 0(那是有意义的余额)。
  if (value === undefined) return '—'
  if (!value || value <= 0) return '0'
  if (value >= 10000) return t('ranking.wanSuffix', { v: (value / 10000).toFixed(1) })
  return String(value)
}

export default function IntelligentAssistant({
  tokenQuantity,
  isLoggedIn = true,
  onRecharge,
  robotImage,
}: IntelligentAssistantProps) {
  const { t } = useI18n()
  return (
    <View style={styles.container}>
      {robotImage ? (
        <AppImage
          source={{ uri: robotImage }}
          style={styles.floatingDecoration}
          resizeMode="contain"
        />
      ) : null}
      <View style={styles.welcomeCard}>
        <View style={styles.welcomeContent}>
          <View style={styles.welcomeMessage}>
            <Text style={styles.welcomeIntro}>{'Hi, 我是您的AI助手小方'}</Text>
            <Text style={styles.welcomeAction}>{'用AI.找AI.学AI到AI智汇社区就够了'}</Text>
          </View>
        </View>
        <View style={styles.limitInfo}>
          <View style={styles.limitContent}>
            <View style={styles.limitText}>
              {isLoggedIn ? (
                <>
                  {/* 2026-11-26:此前 label 后面硬拼半角 `':'`,与紧跟的数值挤成「剩余智汇值:0」
                   *  (实拍)。冒号改由间距表达 —— 中/英/日/韩都不必迁就某一种标点形态;
                   *  间距走 rnSpacing 档(limitText.gap),不写字面量。 */}
                  <Text style={styles.limitLabel}>{t('ia.remainingPoints')}</Text>
                  <Text style={styles.limitCount}>{formatTokenValue(tokenQuantity, t)}</Text>
                </>
              ) : (
                <Text style={styles.limitCount}>{t('ia.loginRequired')}</Text>
              )}
            </View>
            {isLoggedIn && onRecharge ? (
              <Tappable
                style={styles.rechargeAction}
                onPress={onRecharge}
                accessibilityRole="button"
                accessibilityLabel={t('ia.recharge')}
              >
                <View style={styles.tokenButton}>
                  <Text style={styles.tokenButtonText}>{t('ia.recharge')}</Text>
                </View>
              </Tappable>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    // 水平留白由宿主页面统一承担(页面留白单一角色),本卡片不再自带外边距,
    // 否则 16(宿主)+8(IA_MARGIN_PX) 叠成 24,比同屏其它卡片靠内 8dp(真机实拍错位)。
    marginTop: IA_MARGIN_PX,
    marginBottom: IA_MARGIN_PX,
  },
  floatingDecoration: {
    // 位图装饰(小程序是行内矢量墨迹,不同媒介)—— 布局盒与位置是单端档,数字住 spec
    // (裁决与"机制差异,非取值分叉"的依据写在 IA_ROBOT_DECOR_* 注释)
    position: 'absolute',
    top: IA_ROBOT_DECOR_TOP_PX,
    right: IA_ROBOT_DECOR_RIGHT_PX,
    width: IA_ROBOT_DECOR_W_PX,
    height: IA_ROBOT_DECOR_H_PX,
    zIndex: 2,
  },
  welcomeCard: {
    ...cardSurfaceRaised(tokens, 'subtle'),
    // 卡片按 2026-09-27 角色表收 card 档 lg(8)(旧裁决取 2xl 与小程序同档,卡片类已由用户定档统一为 lg)
    padding: IA_PADDING_PX,
    overflow: 'hidden',
  },
  welcomeContent: {
    flexDirection: 'row',
  },
  welcomeMessage: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    // 左缩进:装饰走 absolute 不占流,文本左缘靠它避让(单端档,依据见 IA_TEXT_INDENT_PX);
    // 顶偏移两端同档(小程序 .ia-content 补同值,依据见 IA_GREETING_TOP_PX)
    paddingLeft: IA_TEXT_INDENT_PX,
    paddingTop: IA_GREETING_TOP_PX,
  },
  welcomeIntro: {
    fontSize: IA_GREETING_FONT_PX,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    color: tokens.brand.DEFAULT,
  },
  welcomeAction: {
    fontSize: IA_SUBTITLE_FONT_PX,
    color: tokens.text.secondary,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    marginTop: IA_TEXT_GAP_PX,
  },
  limitInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  limitContent: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: IA_TOKEN_ROW_GAP_PX,
    // 与上方文本块同档(两行左缘必须对齐,裁决依据见 IA_TEXT_INDENT_PX)
    marginLeft: IA_TEXT_INDENT_PX,
  },
  limitText: {
    flexDirection: 'row',
    alignItems: 'center',
    // label 与数值的分隔(取代旧代码里硬拼的半角冒号,见渲染处注释)
    gap: rnSpacing['2xs'],
  },
  limitLabel: {
    fontSize: IA_TOKEN_FONT_PX,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    color: tokens.text.primary,
  },
  limitCount: {
    fontSize: IA_TOKEN_FONT_PX,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    color: tokens.text.primary,
  },
  rechargeAction: {
    // 命中块 ≥44 走 minHeight(可见胶囊不放大);小程序端同档同通道(充值外壳 minHeight,2026-09-27 收口)
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: IA_RECHARGE_HIT_PX,
    // 胶囊与值文本的间距:RN 值行左聚拢、靠本档留距;小程序 space-between 无固定档
    // (机制差异,非取值分叉 —— 依据见 IA_RECHARGE_GAP_PX)
    marginLeft: IA_RECHARGE_GAP_PX,
  },
  // button-exempt: 充能胶囊内衬由 intelligent-assistant-spec 的 IA_RECHARGE_CAPSULE_PAD_* 钉死,小程序端为纯文字链无胶囊本体
  tokenButton: {
    backgroundColor: tokens.brand.cta,
    // 胶囊可见内衬:小程序是纯文字链、无胶囊本体,单端档(依据见 IA_RECHARGE_CAPSULE_PAD_*)
    paddingHorizontal: IA_RECHARGE_CAPSULE_PAD_X_PX,
    paddingVertical: IA_RECHARGE_CAPSULE_PAD_Y_PX,
    borderRadius: rnRadiusFor.control,
  },
  tokenButtonText: {
    fontSize: IA_RECHARGE_FONT_PX,
    color: tokens.brand.ctaForeground,
    fontWeight: IA_HEADING_FONT_WEIGHT,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
