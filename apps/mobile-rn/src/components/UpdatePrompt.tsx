// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OTA 更新提示卡(2026-10-27 立,与 web 端同一版式)。
 *
 * 视觉单一真相源 = web 的 components/common/UpdateNoticeCard.tsx:
 *   RefreshCw 图标(brand) + 「有新版本可用」+「刷新页面以获取最新版本」+ [更新] cta + 关闭 X。
 * 文案单一真相源 = packages/i18n 的 appUpdate 命名空间(与 web 逐字同值,有结构锁测试钉住)。
 *
 * 职责边界:本组件**只负责呈现**,检查/下载/重启全在 lib/ota-update.ts 的状态机里
 * (设置页的「检查更新」调的是同一个入口,所以那边查到的更新这里立刻能看到卡片)。
 * 只在 ready 时弹:静默检查 → 静默下载 → 就绪才打扰用户,点[更新]立即重启生效。
 */

import * as React from 'react'
import {
  Animated,
  AppState,
  Easing,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { RefreshCw, Sparkles, X } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TAB_BAR_GAP_TOP_PX, TAB_BAR_MARGIN_H_PX } from '@ihui/shared/ui/tab-bar-spec'
import { NAVBAR_SIDE_PADDING_PX } from '@ihui/shared/ui/navbar-spec'
import { GLASS_HEADER_HEIGHT_PX } from '@ihui/rn-app'
import {
  FONT_WEIGHTS,
  ELEVATION_STEPS,
  UPDATE_PROMPT,
  rnRadius,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { appAlert } from './BottomPops'
import {
  applyOtaUpdate,
  checkOtaUpdate,
  dismissOtaPrompt,
  shouldAutoRecheck,
  useOtaUpdate,
} from '../lib/ota-update'
import {
  checkApkUpdate,
  onApkAppForeground,
  shouldAutoRecheckApk,
  useApkUpdate,
} from '../lib/apk-update'
import { tryAutoApplyApk } from '../lib/auto-install'
import { AutoInstallGuide } from './AutoInstallGuide'
import { ApkUpdatePromptView, isApkPromptVisible } from './ApkUpdatePrompt'
import { UPDATE_CARD_STYLES } from './update-card-styles'
import { modalSurfaceColor } from '../theme/glass-bar-surface'
import { UpdateCardGlow } from './update-card-glow'
import { hideUpdateMini, showUpdateMini } from '../lib/update-mini'
import { Loading, Tappable } from '@ihui/ui-native'
import { selectIsAuthenticated, useAuthStore } from '../stores/auth-store'

/** 挂载后延迟检查的毫秒数:首屏资源/请求优先,更新检查让路。 */
const CHECK_DELAY_MS = 3000
/** 回到前台补查的最小间隔:切一次前台就查一次太吵,expo-updates 也没必要。 */
const RECHECK_MIN_INTERVAL_MS = 30 * 60 * 1000

export function UpdatePrompt(): React.JSX.Element | null {
  const { t } = useI18n()
  const { state, dismissed, downloadProgress: progress, mandatory } = useOtaUpdate()
  // 整包(APK)通道的状态;与 OTA 是两份独立 store,由下面的渲染顺序决定谁占浮层
  const apk = useApkUpdate()
  /**
   * 登录页不挂任何更新浮层：2× 字号下「开启全自动更新」卡会把账号/密码/登录按钮整块盖住，
   * 首次安装的用户连登录都完成不了（2026-12-01 真机复现）。更新检查同样推迟到登录后，
   * 避免未登录时在后台下载整包 APK。登录成功 → isAuthenticated 变 true → effect 自动补查。
   */
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  // 2026-11-23:绝对定位浮层不吃父级 SafeAreaView 的 paddingTop,顶部卡片会压住状态栏。
  // 顶部横幅的 top 一律 = insets.top + 间距(与 AutoInstallGuide 同一口径)。
  const insets = useSafeAreaInsets()

  // APK 卡的挂载保持:isApkPromptVisible 变 false(关闭/状态推进)后,APK 卡要播完滑出动画才能卸载,
  // 否则看不到"滑回去"。apkRender 在可见时为 true、退场结束(onExited)才置 false(与 OTA 卡的 render 对称)。
  const [apkRender, setApkRender] = React.useState(isApkPromptVisible(apk))
  const handleApkExited = React.useCallback(() => setApkRender(false), [])
  React.useEffect(() => {
    // 与 isApkPromptVisible 同判据但内联,避免把整个 apk 对象塞进依赖数组(exhaustive-deps)
    const visible =
      apk.state === 'available' || apk.state === 'downloading' || apk.state === 'installing'
    if (visible && !apk.dismissed) setApkRender(true)
  }, [apk.state, apk.dismissed])

  React.useEffect(() => {
    if (!isAuthenticated) return
    const timer = setTimeout(() => {
      void checkOtaUpdate()
      // 整包:查到就自动开始下载并拉起安装器(2026-11-05「完全自动」)。
      // 下载体积较大,节流与"OTA 已就绪则不整包"的判断在 lib/auto-install.ts 统一收口。
      void checkApkUpdate()
        .then(() => {
          void tryAutoApplyApk()
        })
        .catch(() => {
          /* 整包检查失败:保留现有卡片状态 */
        })
    }, CHECK_DELAY_MS)
    return () => clearTimeout(timer)
  }, [isAuthenticated])

  // 冷启动只查一次是不够的:app 长期挂在后台,OTA 推了也不会被看见。
  // 回到前台且距上次检查超过 30 分钟就补查一次(已有 ready 在等用户时跳过,见 shouldAutoRecheck)。
  React.useEffect(() => {
    if (!isAuthenticated) return
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return
      // 从系统安装器返回(取消/解析失败):把无结果的 installing 复位成可重试,
      // 别让首页那张「正在打开安装程序…」一直转圈(2026-11-11 真机事故)
      onApkAppForeground()
      // 两条通道各自判"该不该补查":OTA 看 ready/下载中,APK 看是否已有可点卡片
      if (shouldAutoRecheck(RECHECK_MIN_INTERVAL_MS)) void checkOtaUpdate()
      if (shouldAutoRecheckApk(RECHECK_MIN_INTERVAL_MS)) {
        void checkApkUpdate()
          .then(() => {
            void tryAutoApplyApk()
          })
          .catch(() => {
            /* 前台补查失败:等下一轮再试 */
          })
      }
    })
    return () => sub.remove()
  }, [isAuthenticated])

  // 点击后到 reload 之间必须先让遮罩真正画出来(2026-10-27 机主「点完更新直接跳到灰屏页」):
  // reloadAsync 会当场拆掉当前 JS 面,不等这一拍用户看到的就是"点完就消失",而不是"正在更新"。
  const [starting, setStarting] = React.useState(false)

  const handleUpdate = React.useCallback(async () => {
    setStarting(true)
    await new Promise<void>((resolve) => setTimeout(resolve, 600))
    const ok = await applyOtaUpdate()
    // 失败不静默:卡片已回到 ready(可再点一次重试),但必须如实告诉用户刚才没成功
    if (!ok) {
      setStarting(false)
      appAlert(t('appUpdate.error'), t('appUpdate.errorDesc'))
    }
  }, [t])

  // installing 也要继续显示:点了更新到进程重启之间有一段窗口,卡片突然消失会让人以为没反应;
  // downloading 同理:静默检查开始下载后立刻出卡片 + 读条,别让用户对着黑盒等(对齐
  // 应用商店式「下载读条 → 安装」的可见链路,机主 2026-10-27 反馈「不像 web 一样有读条」)。
  const applying = state === 'installing' || starting
  const downloading = state === 'downloading'

  // 顶部下滑横幅(2026-11-13 改):原实现是 bottom:18% 浮层、无滑入动画,机主反馈"应该在顶部滑下来挂住"。
  // 这里把定位改到顶部,并用 Animated 做下滑入场 / 上滑退场。render 控制挂载:退场动画结束前不卸载,
  // 否则 dismissed 一变 true 卡片会瞬间消失,看不到"滑回去"。
  const [minimized, setMinimized] = React.useState(false)
  const shouldShow = (state === 'ready' || downloading) && !dismissed && !minimized
  const [render, setRender] = React.useState(shouldShow)
  const [cardHeight, setCardHeight] = React.useState(0)
  const { width: windowWidth } = useWindowDimensions()
  // 初始即置于屏幕外上方:首帧就不会在屏幕内闪一下,再滑入挂住
  const slideAnim = React.useRef(new Animated.Value(-320)).current
  // “一会再说”缩成左上角蓝色小钮：只动 x/y/scale/opacity，低端机也不重排。
  const miniX = React.useRef(new Animated.Value(0)).current
  const miniY = React.useRef(new Animated.Value(0)).current
  const miniScale = React.useRef(new Animated.Value(1)).current
  const miniOpacity = React.useRef(new Animated.Value(1)).current
  const minimizingRef = React.useRef(false)
  const cardH = React.useRef(0)
  React.useEffect(() => {
    if (shouldShow) setRender(true)
  }, [shouldShow])
  React.useEffect(() => {
    if (!render) return
    if (minimized) {
      setRender(false)
      return
    }
    const off = -(cardH.current || 320)
    if (shouldShow) {
      slideAnim.setValue(off)
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
    } else {
      Animated.timing(slideAnim, { toValue: off, duration: 200, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) setRender(false)
        },
      )
    }
  }, [render, shouldShow, slideAnim, minimized])

  // 更新结束/被关闭时收起迷你钮；只有“就绪且用户主动稍后”才保留。
  React.useEffect(() => {
    if (state !== 'ready' || dismissed) {
      setMinimized(false)
      hideUpdateMini()
    }
  }, [state, dismissed])
  React.useEffect(() => {
    if (!minimized) {
      miniX.setValue(0)
      miniY.setValue(0)
      miniScale.setValue(1)
      miniOpacity.setValue(1)
      hideUpdateMini()
    }
  }, [minimized, miniX, miniY, miniScale, miniOpacity])
  React.useEffect(() => () => hideUpdateMini(), [])

  const handleLater = React.useCallback(() => {
    if (minimizingRef.current) return
    minimizingRef.current = true
    const cardWidth = Math.max(1, windowWidth - UPDATE_PROMPT.mobile.side * 2)
    const menuRight = TAB_BAR_MARGIN_H_PX + NAVBAR_SIDE_PADDING_PX + 34 + rnSpacing['xs-loose']
    const targetCenterX = menuRight + UPDATE_PROMPT.mini.width / 2
    const targetCenterY = insets.top + TAB_BAR_GAP_TOP_PX + GLASS_HEADER_HEIGHT_PX / 2
    const cardCenterY = insets.top + UPDATE_PROMPT.mobile.top + (cardH.current || 80) / 2
    const scale = Math.max(0.12, UPDATE_PROMPT.mini.width / cardWidth)
    const dx = targetCenterX - windowWidth / 2
    const dy = targetCenterY - cardCenterY
    Animated.parallel([
      Animated.timing(miniX, {
        toValue: dx,
        duration: 360,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(miniY, {
        toValue: dy,
        duration: 360,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(miniScale, {
        toValue: scale,
        duration: 360,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(198),
        Animated.timing(miniOpacity, {
          toValue: 0,
          duration: 162,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      minimizingRef.current = false
      setMinimized(true)
      showUpdateMini(() => {
        void handleUpdate()
      })
    })
  }, [windowWidth, insets.top, miniX, miniY, miniScale, miniOpacity, handleUpdate])

  // 重启窗口(2026-10-27 机主实拍「点完更新直接调到灰屏页,一直不动」):
  // 未登录一律不渲染：更新卡/自动安装引导不得遮挡登录表单（2026-12-01 2× 真机事故）。
  if (!isAuthenticated) return null

  // 进程重启前有一段空白,没有任何反馈 ⇒ 被当成卡死。改成整幅「正在重启…」遮罩,
  // 点下去必须有反应,直到新包接管(常驻上限见 ota-update 的 reload 看门狗)。
  if (applying) {
    return (
      <View
        style={styles.applyingOverlay}
        accessibilityRole="alert"
        accessibilityLabel={t('appUpdate.installing')}
      >
        <View style={styles.applyingCard}>
          <Loading size={20} color={tokens.brandAccent.deep} />
          <Text style={styles.applyingText}>{t('appUpdate.installing')}</Text>
        </View>
      </View>
    )
  }

  // 整包更新优先于热更(2026-11-04):APK 能带新的原生面,热更只能改 JS。
  // 两者**互斥显示** —— 同一处浮层位置不能叠两张卡(见 components/ApkUpdatePrompt.tsx 头注)。
  // apkRender 保持挂载:退场滑出动画播放期间仍渲染,结束后由 onExited 解除(与 OTA 卡的 render 对称)。
  if (apkRender || isApkPromptVisible(apk)) {
    return <ApkUpdatePromptView apk={apk} onExited={handleApkExited} />
  }

  // 服务端下发的强制更新(RN 服务端开关驱动,2026-11-13 立):非关闭全屏阻塞。
  // 默认 mandatory=false 永远走上面的顶部横幅(可关闭);仅当后端把本次更新标记为 mandatory,
  // 才升级为盖满窗口的阻塞层 —— 没有关闭 X、[更新] 是唯一出口,用户不能绕过强制生效。
  // 行为零副作用:不接后端的项目 mandatory 恒为 false,这里分支永不进入。
  // (仅当 ready 才阻塞;downloading 阶段仍用上面的顶部横幅带读条,避免下载途中就把人卡死。)
  if (mandatory && state === 'ready') {
    return (
      <View
        style={styles.mandatoryOverlay}
        accessibilityRole="alert"
        accessibilityLabel={t('appUpdate.title')}
      >
        <View style={styles.mandatoryCard}>
          <View style={UPDATE_CARD_STYLES.iconBadge}>
            <RefreshCw size={28} color={tokens.brandAccent.deep} />
          </View>
          <Text style={styles.mandatoryTitle}>{t('appUpdate.title')}</Text>
          <Text style={styles.mandatoryBody}>{t('appUpdate.readyBody')}</Text>
          <Tappable
            onPress={() => void handleUpdate()}
            style={UPDATE_CARD_STYLES.actionBtn}
            pressedStyle={UPDATE_CARD_STYLES.btnPressed}
            accessibilityRole="button"
            accessibilityLabel={t('appUpdate.restartNow')}
          >
            <Text style={UPDATE_CARD_STYLES.actionText}>{t('appUpdate.restartNow')}</Text>
          </Tappable>
        </View>
      </View>
    )
  }

  // 没有更新卡占浮层时,提醒一次"开启自动安装"(一次性动作,开了之后整条链才真正 0 点击)
  if (state !== 'ready' && !downloading) return <AutoInstallGuide />

  // 退场动画播放期间 render 仍为 true,待滑出结束才卸载;此处据此放行 OTA 卡
  if (!render) return null

  // 当前跑的是哪个包(内置/热更 + 短 id)只留在诊断层,不再塞进用户卡片;
  // 卡片信息层级 = 图标 + 标题/状态 + 关闭 + 主行动,包身份胶囊已移除(2026-11-23)。

  /**
   * 版式(2026-10-27 二稿,机主反馈「更新两个字看不清、跟背景色一样、太难看了」):
   * 旧稿把图标/文字/按钮平铺成一行,按钮只靠 brand.cta 裸色块区分,卡片与页面又同是 surface 档
   * ⇒ 在浅色页上整块糊成一片。新稿给出明确层级:
   *   ① 图标收进强调档圆角底(视觉锚点)  ② 标题/正文分行,字号拉开
   *   ③ 按钮独立成行、加高加宽 + 描边(可点区域 ≥ 32dp)  ④ 关闭钮做成独立圆角块
   * 2026-11-23 收口:去掉「当前运行」胶囊与按钮自身投影,卡片只保留一条主行动。
   * 配色仍全部取 token:品牌实底只出现在主钮(`brand.cta` ↔ `brand.ctaForeground` 成对)。
   */
  return (
    <View pointerEvents="box-none" style={styles.layer}>
      {/* 辉光层与卡片共用同一个 translateY：滑入/滑出时光圈不能先一步挂在顶部。 */}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.slide, { transform: [{ translateY: slideAnim }] }]}
      >
        {/* 辉光层由 UpdateCardGlow 统一负责：下载过程做微弱呼吸，静止态满强度。 */}
        <UpdateCardGlow
          top={insets.top + UPDATE_PROMPT.mobile.top}
          height={cardHeight}
          active={downloading}
        />
        <Animated.View
          style={[
            styles.card,
            UPDATE_CARD_STYLES.cardSurface,
            // 2026-12-11 李总「液态玻璃样式都丢了」:OTA 浮卡从实底 surface.card 回归
            // 玻璃介质(与九个弹层同一枚 modalSurfaceColor,按主题渲染时求值)
            { backgroundColor: modalSurfaceColor() },
            { top: insets.top + UPDATE_PROMPT.mobile.top },
            {
              transform: [{ translateX: miniX }, { translateY: miniY }, { scale: miniScale }],
              opacity: miniOpacity,
            },
          ]}
          onLayout={(e) => {
            const height = e.nativeEvent.layout.height
            cardH.current = height
            setCardHeight((prev) => (prev === height ? prev : height))
          }}
          accessibilityRole="alert"
          accessibilityLabel={t('appUpdate.title')}
        >
          <View style={UPDATE_CARD_STYLES.header}>
            <View style={UPDATE_CARD_STYLES.iconBadge}>
              {state === 'ready' ? (
                <Sparkles size={UPDATE_PROMPT.icon.glyph} color={tokens.brandAccent.deep} />
              ) : (
                <RefreshCw size={UPDATE_PROMPT.icon.glyph} color={tokens.brandAccent.deep} />
              )}
            </View>
            <View style={UPDATE_CARD_STYLES.headerMain}>
              <View style={UPDATE_CARD_STYLES.titleRow}>
                <Text style={UPDATE_CARD_STYLES.title} numberOfLines={1}>
                  {t('appUpdate.title')}
                </Text>
                <Tappable
                  onPress={dismissOtaPrompt}
                  hitSlop={4}
                  style={UPDATE_CARD_STYLES.closeBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t('appUpdate.close')}
                >
                  <X size={16} color={tokens.text.secondary} />
                </Tappable>
              </View>
              <View style={UPDATE_CARD_STYLES.infoRow}>
                <Text style={UPDATE_CARD_STYLES.body} numberOfLines={2}>
                  {downloading
                    ? `${t('appUpdate.downloading')} ${progress}%`
                    : t('appUpdate.readyBody')}
                </Text>
              </View>
            </View>
          </View>
          {downloading ? (
            <View style={UPDATE_CARD_STYLES.track}>
              <View style={[UPDATE_CARD_STYLES.trackBar, { width: `${progress}%` }]} />
            </View>
          ) : (
            <View style={UPDATE_CARD_STYLES.actionsRow}>
              <Tappable
                onPress={handleLater}
                hitSlop={4}
                style={UPDATE_CARD_STYLES.laterBtn}
                pressedStyle={UPDATE_CARD_STYLES.btnPressed}
                accessibilityRole="button"
                accessibilityLabel={t('appUpdate.later')}
              >
                <Text style={UPDATE_CARD_STYLES.laterText}>{t('appUpdate.later')}</Text>
              </Tappable>
              <Tappable
                onPress={() => void handleUpdate()}
                hitSlop={4}
                style={UPDATE_CARD_STYLES.actionBtn}
                pressedStyle={UPDATE_CARD_STYLES.btnPressed}
                accessibilityRole="button"
                accessibilityLabel={t('appUpdate.restartNow')}
              >
                <Text style={UPDATE_CARD_STYLES.actionText}>{t('appUpdate.restartNow')}</Text>
              </Tappable>
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // 辉光与卡片共用的滑动容器：同一 translateY，避免光圈先露出再等卡片。
  slide: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // 辉光层已抽到 UpdateCardGlow，卡片只保留自身定位。
  card: {
    position: 'absolute',
    top: UPDATE_PROMPT.mobile.top,
    left: UPDATE_PROMPT.mobile.side,
    right: UPDATE_PROMPT.mobile.side,
    zIndex: 2,
    // 2026-11-13:从 bottom:18% 浮层改为顶部横幅 —— 机主期望"从顶部滑下来挂住"。
    // 顶部绝对定位相对 App.tsx 的 SafeAreaView(edges=['top']),top 已是状态栏下沿,无需再加 safe area。
    // 滑入/滑出动画由组件内的 Animated translateY 驱动(初始在屏幕外上方,滑到 0 挂住)。
    // 卡片皮肤(圆角/内边距/间距/边框)统一取 UPDATE_CARD_STYLES.cardSurface。
  },
  // 重启遮罩:盖满窗口,中途不再出现"无内容的灰屏"
  applyingOverlay: {
    position: 'absolute',
    top: rnSpacing.none,
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.overlay.loading,
  },
  applyingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.md,
    paddingHorizontal: rnSpacing.xl,
    paddingVertical: rnSpacing.md,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    // 投影:重启遮罩上的提示卡 → 档位 lg
    ...ELEVATION_STEPS.lg,
  },
  applyingText: {
    color: tokens.text.primary,
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.medium,
  },
  // 强制更新全屏阻塞(服务端 mandatory 开关驱动):盖满窗口、无关闭钮、[更新] 是唯一出口
  mandatoryOverlay: {
    position: 'absolute',
    top: rnSpacing.none,
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.overlay.loading,
    padding: rnSpacing.lg,
  },
  mandatoryCard: {
    width: '100%',
    maxWidth: 360,
    gap: rnSpacing.lg,
    alignItems: 'center',
    padding: rnSpacing.xl,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    // 投影:强制阻塞卡片 → 档位 lg
    ...ELEVATION_STEPS.lg,
  },
  mandatoryTitle: {
    color: tokens.text.primary,
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.bold,
    textAlign: 'center',
  },
  mandatoryBody: {
    color: tokens.text.secondary,
    fontSize: rnType.body.size,
    textAlign: 'center',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
