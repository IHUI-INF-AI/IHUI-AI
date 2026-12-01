import { t as tStatic } from '../i18n'
import { useI18n } from '../i18n'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GlobalFloatBox 全局浮窗(mobile-rn 端)
 *
 * 对齐历史 Uniapp 项目 src/components/FloatBox.vue:
 * - 靠右的白色圆角容器 + 左侧竖线 + 双箭头(2026-09-04 起箭头为 lucide 图标按状态换向,
 *   竖线独立 View;原静态图 zhankaiH.png 弃用),不是上下箭头按钮
 * - 收起时浮窗滑出屏幕右侧,只露出左侧竖条;点竖条 → 浮窗向左滑入
 * - 3 个按钮竖排:赚米(红字)/客服/反馈,图标用原 uniapp 图片
 * - 滑动动画:Animated translateX(对齐 uniapp transition right 0.35s)
 *
 * 尺寸对齐(2rpx=1dp):
 * - 浮窗宽 118rpx=59dp,圆角 30rpx=15dp,right 20rpx=10dp,bottom 9%
 * - 竖条 40rpx=20dp 宽 × 100rpx=50dp 高
 * - 图标 72rpx=36dp,文字 28rpx=14dp 加粗(text.primary)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Image, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { ChevronsLeft, ChevronsRight } from 'lucide-react-native'
import { tokens } from '../theme/active-tokens'
import { useAuthStore, selectIsAuthenticated } from '../stores/auth-store'
import { navigationRef } from '../navigation/navigation-ref'

import { rnType, FONT_WEIGHTS, ELEVATION_STEPS, rnRadius, rnSpacing } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

export interface GlobalFloatBoxProps {
  /** 赚米按钮回调(分享/推广) */
  onPromote?: () => void
  /** 客服按钮回调 */
  onConsult?: () => void
  /** 反馈按钮回调 */
  onFeedback?: () => void
}

// 图标资源(位于 apps/mobile-rn/assets/images/common/,原 uniapp static/images 迁移)
// 2026-08-17 修复:原路径 src/assets/images/floatbox/ 不存在(资源在仓库根 assets/images/common/),
// CI Metro bundle 报 Unable to resolve module → iOS/Android 构建失败
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON_TUIGUANG = require('../../assets/images/common/tuiguang.png')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON_KF = require('../../assets/images/common/kf.png')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ICON_FANKUI = require('../../assets/images/common/yijianfankui.png')

const FLOAT_BOX_WIDTH = 59 // 118rpx
const ARROW_WIDTH = 36 // 2026-09-04:双箭头 30dp + gap + 竖线 3dp,原 20 放不下大箭头
const ARROW_HEIGHT = 50 // 100rpx
const BORDER_RADIUS = rnRadius['2xl'] // 原 30rpx(15),吸附 16dp 档位
const ICON_SIZE = 36 // 72rpx
const LABEL_FONT_SIZE = rnType.body.size // 28rpx
const ITEM_MARGIN = 2 // 5rpx
const CONTENT_PADDING = 7 // 14rpx
const RIGHT = 10 // 20rpx
// 收起时只把面板本体滑出屏幕，保留完整 36dp 抽屉把手：
// 旧值 59+10 把把手也裁掉一半，真机只剩一条 7px 的灰边，点按目标不可见。
const COLLAPSE_DISTANCE = FLOAT_BOX_WIDTH
/** 箭头灰色(取自原 zhankaiH.png 的 #8A8A8A,统一为 gray.400) */
const ARROW_GRAY = tokens.gray[400]

export function GlobalFloatBox({ onPromote, onConsult, onFeedback }: GlobalFloatBoxProps) {
  const { t } = useI18n()
  // 2026-11-30 真机:登录页右侧仍露出收起把手,压在第三方登录图标上。
  // App.tsx 把本组件挂在 AuthProvider 之外,拿不到 useAuth;直接订阅同一份 zustand
  // auth store(登录态唯一判据 selectIsAuthenticated,与 AuthContext 同源),未登录整块不渲染。
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  // 2026-11-30 真机:AI 助手页收起把手正好压在「模型:auto ›」行上,
  // 与模型选择/齿轮抢点击。对话类页面底部本身有输入区与操作条,全局浮窗是冗余的,
  // 按当前路由名直接不渲染;其他页面保持原样。
  const [routeName, setRouteName] = useState<string | undefined>(
    () => navigationRef.getCurrentRoute()?.name,
  )
  useEffect(() => {
    const syncRoute = (): void => setRouteName(navigationRef.getCurrentRoute()?.name)
    syncRoute()
    return navigationRef.addListener('state', syncRoute)
  }, [])
  // 2026-11-30: getCurrentRoute() 在主 Tab 返回叶子路由(AiMain/PlazaMain/HomeMain/NewsMain/ProfileMain)。
  // 只在这 5 个主 Tab 保留浮窗;Wallet/TokenValue/ProfileAllFunctions 等二级页一律不渲染,
  // 避免右侧把手压住「收益明细」、套餐卡和列表行尾箭头。
  const MAIN_TAB_ROUTES = new Set(['AiMain', 'PlazaMain', 'HomeMain', 'NewsMain', 'ProfileMain'])
  // isOpen = true 展开(浮窗在屏幕内);false 收起(浮窗滑出,只露竖条)
  // 默认收起(false),对齐 uniapp 侧边栏初始为收回状态
  const [isOpen, setIsOpen] = useState(false)
  // 收起时面板已完全滑出屏幕右缘,初始即收起态,避免刷新瞬间闪出
  const translateX = useRef(new Animated.Value(COLLAPSE_DISTANCE)).current

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: isOpen ? 0 : COLLAPSE_DISTANCE,
      duration: 350,
      useNativeDriver: true,
    }).start()
  }, [isOpen, translateX])

  const toggleBox = useCallback(() => {
    setIsOpen((prev) => !prev)
  }, [])

  const handlePromote = useCallback(() => {
    onPromote?.()
  }, [onPromote])

  const handleConsult = useCallback(() => {
    onConsult?.()
  }, [onConsult])

  const handleFeedback = useCallback(() => {
    onFeedback?.()
  }, [onFeedback])

  const isComposerRoute =
    routeName === 'Chat' || routeName === 'Assistant' || routeName === 'AiAssistantN8n'
  // 2026-11-30 真机:二级页(钱包/智汇值/全部功能/消息/收藏等)右侧把手会压住
  // 「收益明细」按钮、套餐卡和列表行尾箭头。二级页本身已有返回键,浮窗不是唯一入口;
  // 只保留在 5 个主 Tab,别的一律不渲染。
  const isSecondaryRoute = routeName !== undefined && !MAIN_TAB_ROUTES.has(routeName)

  if (!isAuthenticated || isComposerRoute || isSecondaryRoute) return null

  return (
    <Animated.View pointerEvents="box-none" style={[styles.root, { transform: [{ translateX }] }]}>
      {/* 竖条:点击展开/收起(对齐 uniapp float-arrow)。
          2026-09-04:双箭头按状态翻转 —— 展开(拉出)时朝右(提示点击收起),
          收起时朝左(提示点击拉出);竖线为独立 View 恒定在右侧不动。
          原静态图 zhankaiH.png 无法换向,弃用。 */}
      <Tappable
        style={styles.arrow}
        onPress={toggleBox}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={isOpen ? t('globalBox.collapse') : t('globalBox.expand')}
      >
        {isOpen ? (
          <ChevronsRight size={30} strokeWidth={2.75} color={ARROW_GRAY} style={styles.arrowIcon} />
        ) : (
          <ChevronsLeft size={30} strokeWidth={2.75} color={ARROW_GRAY} style={styles.arrowIcon} />
        )}
        <View style={styles.arrowBar} />
      </Tappable>

      {/* 浮窗内容:三个按钮竖排(赚米/客服/反馈) */}
      <View style={styles.floatBox}>
        <Tappable
          style={styles.item}
          onPress={handlePromote}
          accessibilityRole="button"
          accessibilityLabel={t('globalBox.earn')}
        >
          <Image source={ICON_TUIGUANG} style={styles.icon} resizeMode="contain" />
          <Text style={[styles.label, styles.labelPromote]}>{tStatic('uiText.earnMoney')}</Text>
        </Tappable>
        <Tappable
          style={styles.item}
          onPress={handleConsult}
          accessibilityRole="button"
          accessibilityLabel={t('globalBox.support')}
        >
          <Image source={ICON_KF} style={styles.icon} resizeMode="contain" />
          <Text style={styles.label}>{tStatic('uiText.customerService')}</Text>
        </Tappable>
        <Tappable
          style={styles.item}
          onPress={handleFeedback}
          accessibilityRole="button"
          accessibilityLabel={t('globalBox.feedback')}
        >
          <Image source={ICON_FANKUI} style={styles.icon} resizeMode="contain" />
          <Text style={styles.label}>{tStatic('uiText.feedback')}</Text>
        </Tappable>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    right: RIGHT,
    bottom: '9%',
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1000,
  } as ViewStyle,
  arrow: {
    width: ARROW_WIDTH,
    height: ARROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.none,
    // 图标盒自带约 5.8 的右侧死空(lucide viewBox),居中排布会把可见墨迹整体往左带;
    // 用左内边距把整组(箭头+竖线)往右推 5.0,让竖线右缘离竖条右缘 0.4(2026-11-24 对齐 sm-loose 档)。
    // 宽度仍是 ARROW_WIDTH,命中区不变。
    paddingLeft: rnSpacing['sm-loose'],
  } as ViewStyle,
  // lucide 图标 viewBox 自带内边距,负 margin 抵消,让双箭头紧贴竖线
  // -6 → -7.8(2026-09-29 用户定档):图标盒右缘离竖条右缘从 1.5 收到 0.6
  // (竖条本身已贴屏幕边,这一档只调图标在竖条内的位置)
  arrowIcon: {
    marginRight: -7.8,
  },
  // 竖线(原图片右侧的竖条,独立渲染保证翻转箭头时位置不动)
  arrowBar: {
    width: 3,
    height: 40,
    borderRadius: rnRadius.xs,
    backgroundColor: ARROW_GRAY,
  },
  floatBox: {
    width: FLOAT_BOX_WIDTH,
    backgroundColor: tokens.surface.card,
    borderRadius: BORDER_RADIUS,
    paddingVertical: CONTENT_PADDING,
    alignItems: 'center',
    justifyContent: 'center',
    // 投影:小浮层 → 档位 sm(对齐 uniapp box-shadow 0 1px 3px rgba(0,0,0,0.06))
    ...ELEVATION_STEPS.sm,
  } as ViewStyle,
  item: {
    alignItems: 'center',
    marginVertical: ITEM_MARGIN,
  } as ViewStyle,
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    marginBottom: 3,
  },
  label: {
    fontSize: LABEL_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    letterSpacing: 1,
  },
  labelPromote: {
    color: tokens.danger.deepText,
  },
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
