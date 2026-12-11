// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * 「开启全自动更新」引导卡(2026-11-05 立)。
 *
 * 立因:整包更新的最后一步(系统安装器「安装/完成」)没有 API 可绕过 —— 只有无障碍服务能代点。
 * 该服务必须由用户一次性在系统设置里启用,所以这里必须**主动把入口摆到用户面前**:
 * 光在代码里注入服务而不引导,等于装了个永远没人开的开关。
 *
 * 交互:
 *   · [去开启] → 直接跳到系统无障碍列表(用户找到「IHUI 自动安装」并打开);
 *   · [我已开启] → 记确认,7 天内不再弹(拿不到真实开关状态时宁可多提醒一次,也不假装已开);
 *   · 两者都落 ack,避免每次冷启动糊脸。
 *
 * 显示时机由 UpdatePrompt 决定:只在没有别的更新卡占浮层时出现(不叠卡)。
 */

import { t as tStatic } from '../i18n'
import * as React from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'
import { AppModal } from './common/AppModal'
import { ShieldCheck, X } from 'lucide-react-native'
import {
  FONT_WEIGHTS,
  ELEVATION_STEPS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
  rnCssLight,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { modalSurfaceColor } from '../theme/glass-bar-surface'
import { GlassSheen } from './GlassSheen'
import { Tappable } from '@ihui/ui-native'
import {
  ackAutoInstallGuide,
  getAutoInstallStatus,
  grantA11yConsent,
  hasA11yConsent,
  openAutoInstallSettings,
  openAutoInstallSettingsSmart,
  shouldShowAutoInstallGuide,
  verifyAutoInstallEnabled,
  type AutoInstallStatus,
} from '../lib/auto-install'

/**
 * 右侧全局浮栏(赚米/客服/反馈)的占位宽度,卡片右缘必须让开它。
 *
 * 真机取证(2026-12-10,横屏 1640×720):引导卡右下角关闭键落在 x≈1556,而浮栏收起态
 * 占 x≈1512–1618,点击被浮栏吞掉,用户只能转竖屏才点得掉。浮栏收起 = 箭头 36dp + 右边距 10dp
 * = 46dp,再留 8dp 间隙 ⇒ 54。竖屏同样让开,免得卡片高度一变又压上。
 */
const FLOAT_BAR_CLEARANCE = 54

export function AutoInstallGuide(): React.JSX.Element | null {
  const [visible, setVisible] = React.useState(false)
  const [consentOpen, setConsentOpen] = React.useState(false)
  const [status, setStatus] = React.useState<AutoInstallStatus | null>(null)
  /** 点了「我已开启」但系统读数仍是未启用 —— 必须如实告知,不能装作开好了。 */
  const [notDetected, setNotDetected] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    void Promise.all([shouldShowAutoInstallGuide(), getAutoInstallStatus()])
      .then(([show, next]) => {
        if (!alive) return
        setStatus(next)
        setVisible(show)
      })
      .catch(() => {
        if (alive) setVisible(false)
      })
    return () => {
      alive = false
    }
  }, [])

  // 从无障碍 / 应用信息页返回时当场复检:服务真的开了就立刻收卡,不必等下次冷启动
  // (这正是"开了却还弹"的另一半成因 —— 旧实现只在挂载那一刻算一次)。
  React.useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return
      void getAutoInstallStatus().then((latest) => {
        setStatus(latest)
        if (latest.enabled === true) {
          setVisible(false)
          setNotDetected(false)
          void ackAutoInstallGuide()
        }
      })
    })
    return () => {
      sub?.remove?.()
    }
  }, [])

  // ⚠️ 两个 useCallback 必须声明在 `if (!visible) return null` **之前**(2026-11-06 真机实测):
  // 早退在前时,首帧(false)只跑 2 个 hook、可见帧(true)跑 4 个,React 直接抛
  // "Rendered more hooks than during the previous render" 并整屏崩溃(
  // expo-updates 会把它记成启动崩溃并回滚本次 OTA)。
  /**
   * 送用户去系统设置的唯一出口:
   *   · 无可达受限风险 ⇒ 直达无障碍列表并 ack(7 天降噪);
   *   · 有受限风险 ⇒ 先送「应用信息」页(只有那里有"允许受限制的设置"),**不 ack** ——
   *     卡片必须留着,用户解除受限回来还要再点一次才能进无障碍。
   */
  const revealSettings = React.useCallback(() => {
    void openAutoInstallSettingsSmart().then((route) => {
      if (route === 'accessibility') {
        setVisible(false)
        void ackAutoInstallGuide()
        return
      }
      setNotDetected(false)
    })
  }, [])

  const handleOpen = React.useCallback(() => {
    // 明示同意闸门(2026-11-18):用途说明没被用户确认过,绝不直接跳系统设置。
    void hasA11yConsent().then((ok) => {
      if (ok) {
        revealSettings()
        return
      }
      setConsentOpen(true)
    })
  }, [revealSettings])

  const handleConsentCancel = React.useCallback(() => {
    setConsentOpen(false)
  }, [])

  const handleConsentAgree = React.useCallback(() => {
    setConsentOpen(false)
    void grantA11yConsent()
    revealSettings()
  }, [revealSettings])

  /** 「我已开启」= 真实检测,不是"用户点过就算数"(2026-11-23 改)。 */
  const handleVerify = React.useCallback(() => {
    void verifyAutoInstallEnabled().then((enabled) => {
      if (enabled === true) {
        setVisible(false)
        setNotDetected(false)
        void grantA11yConsent()
        void ackAutoInstallGuide()
        return
      }
      setNotDetected(true)
    })
  }, [])

  /** 受限态的第二出口:用户可能已在别处解除了限制,直接进无障碍列表再试一次。 */
  const handleAccessibilityDirect = React.useCallback(() => {
    setVisible(false)
    void ackAutoInstallGuide()
    void openAutoInstallSettings()
  }, [])

  /**
   * 明确关闭:不是"已开启",只是用户不想现在处理。
   * 仍要落 ack(7 天降噪),否则卡片会每次冷启动继续糊在页面底部、继续挡内容。
   */
  const handleDismiss = React.useCallback(() => {
    setVisible(false)
    setNotDetected(false)
    void ackAutoInstallGuide()
  }, [])

  if (!visible) return null

  const restricted = status?.restrictedRisk === true

  return (
    <View
      style={[styles.card, { backgroundColor: modalSurfaceColor() }]}
      pointerEvents="box-none"
      accessibilityRole="alert"
      accessibilityLabel="开启全自动更新"
    >
      {/* 2026-12-11 李总报「液态玻璃样式都丢了」:浮层卡从实底 surface.card 回归玻璃介质,
          受光层(受光边/柔光/色散/底暗边)与九个弹层同一枚 GlassSheen,圆角对齐卡片 lg */}
      <GlassSheen variant="modal" radius={rnRadius.lg} />
      <View style={styles.header}>
        <View style={styles.iconBadge}>
          <ShieldCheck size={16} color={tokens.brandAccent.deep} />
        </View>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{tStatic('uiText.enableAutoUpdate')}</Text>
          <Text style={styles.body}>
            {restricted
              ? `${tStatic('uiText.autoInstallPermHint')}\n${tStatic('uiText.autoInstallRestrictedHint')}`
              : tStatic('uiText.autoInstallPermHint')}
          </Text>
          {notDetected ? (
            <Text style={styles.warning}>{tStatic('uiText.autoInstallNotDetected')}</Text>
          ) : null}
        </View>
        <Tappable
          onPress={handleDismiss}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="关闭自动更新提示"
        >
          <X size={16} color={tokens.text.secondary} />
        </Tappable>
      </View>
      <View style={styles.footer}>
        <Tappable
          onPress={handleVerify}
          style={styles.ghostBtn}
          accessibilityRole="button"
          accessibilityLabel="我已开启"
        >
          <Text style={styles.ghostText}>{tStatic('uiText.alreadyEnabled')}</Text>
        </Tappable>
        {restricted ? (
          <Tappable
            onPress={handleAccessibilityDirect}
            style={styles.ghostBtn}
            accessibilityRole="button"
            accessibilityLabel="去无障碍设置"
          >
            <Text style={styles.ghostText}>{tStatic('uiText.autoInstallToAccessibility')}</Text>
          </Tappable>
        ) : null}
        <Tappable
          onPress={handleOpen}
          style={styles.actionBtn}
          pressedStyle={styles.actionBtnPressed}
          accessibilityRole="button"
          accessibilityLabel={restricted ? '解除受限并开启' : '去开启'}
        >
          <Text style={styles.actionText}>
            {restricted
              ? tStatic('uiText.autoInstallUnlockRestricted')
              : tStatic('uiText.goEnable')}
          </Text>
        </Tappable>
      </View>
      <AppModal visible={consentOpen} variant="fade" statusBarTranslucent={false} onRequestClose={handleConsentCancel}>
        <View style={styles.modalRoot}>
          <Tappable style={StyleSheet.absoluteFill} onPress={handleConsentCancel} />
          <View style={[styles.modalCard, { backgroundColor: modalSurfaceColor() }]}>
            <GlassSheen variant="modal" radius={rnRadius.lg} />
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
                onPress={handleConsentCancel}
                style={styles.ghostBtn}
                accessibilityRole="button"
                accessibilityLabel="暂不开启"
              >
                <Text style={styles.ghostText}>暂不开启</Text>
              </Tappable>
              <Tappable
                onPress={handleConsentAgree}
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
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: rnSpacing.lg,
    // 右侧让开全局浮栏(FLOAT_BAR_CLEARANCE),否则关闭键被浮栏压住点不到
    right: rnSpacing.lg + FLOAT_BAR_CLEARANCE,
    bottom: '18%',
    gap: rnSpacing.md,
    padding: rnSpacing.lg,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    // 投影:引导浮层卡 → 档位 lg(原手写 4/.16/12 + elevation 8,收口到 ELEVATION_STEPS)
    ...ELEVATION_STEPS.lg,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.md },
  iconBadge: {
    width: rnSpacing.xl * 2,
    height: rnSpacing.xl * 2,
    borderRadius: rnRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
  },
  titleWrap: { flex: 1, minWidth: 0, gap: rnSpacing['2xs'] },
  closeBtn: {
    width: rnControlHeight.compact,
    height: rnControlHeight.compact,
    marginTop: -rnSpacing.xs,
    marginRight: -rnSpacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: tokens.text.primary,
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  body: { color: tokens.text.secondary, fontSize: rnType.label.size, lineHeight: 19 },
  warning: { color: tokens.brandAccent.deep, fontSize: rnType.label.size, lineHeight: 18 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: rnSpacing.sm,
  },
  ghostBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadius.md,
  },
  ghostText: { color: tokens.text.secondary, fontSize: rnType.bodySm.size },
  actionBtn: {
    minWidth: 88,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.medium,
    // 投影:主行动按钮(小控件)→ 档位 sm
    ...ELEVATION_STEPS.sm,
  },
  actionBtnPressed: { opacity: 0.6 },
  actionText: {
    color: tokens.brand.ctaForeground,
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: rnCssLight.black45,
    justifyContent: 'center',
    padding: rnSpacing.lg,
  },
  modalCard: {
    gap: rnSpacing.xs,
    padding: rnSpacing.lg,
    borderRadius: rnRadius.lg,
    // 2026-12-11 同步回归玻璃介质(渲染处内联 modalSurfaceColor(),见 Modal 内 GlassSheen)
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
