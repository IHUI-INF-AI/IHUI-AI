// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BottomPops 底部弹出层 (mobile-rn 端) —— 2026-12-23 起是 @ihui/ui-native `Sheet` 的薄适配层。
 *
 * 全端底部弹层唯一实现已收编到 packages/ui-native/src/sheet.tsx(layout='pops'):
 * Modal 宿主(同窗口)/ JS 驱动滑入滑出 / 遮罩淡入 / 下拉关闭 / 键盘避让 / 安全区 / 高度封顶
 * 全在 Sheet 一处;本文件只做两件事:① 把历史 props 翻译成 Sheet 参数;② 保留 appAlert 确认栈。
 *
 * 历史注释(保留):1:1 复刻历史 Uniapp bottom-pops/index.vue:
 * - 底部锚定弹出层,遮罩取通用档,点击遮罩关闭
 * - 内容卡片:顶部圆角 12,抓手条(36×4 muted 圆条)可见 affordance
 * - 顶部标题栏:paddingHorizontal 20 / paddingVertical 15,标题 17 bold,右侧 headerAction + 关闭钮
 * - 动画:translateY(100%) → 0,300ms ease-in-out,关闭时保留 300ms 下滑动画后再卸载
 *
 * 平台特有:依赖 RN 的 safe-area 与端内主题/国际化,不适合再下沉。
 */
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useI18n, tGlobal } from '../i18n'
import { rnType, rnSpacing } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { DIALOG_HEIGHT_RATIOS, type DialogHeightRatio } from '../lib/dialog-geometry'
import { useDialogMaxHeightStyle } from '../lib/use-dialog-height'
import {
  Button,
  Sheet,
  setOpenAppSettingsFailureHandler,
  setOpenExternalFailureHandler,
} from '@ihui/ui-native'

export interface BottomPopsProps {
  visible: boolean
  onClose: () => void
  children: React.ReactNode
  title?: string
  /** 内容区高度,默认 'auto'(随内容撑开)。传数字则内容区固定高度可滚动。 */
  height?: number
  /**
   * 是否由底座包一层 ScrollView 承载 children,默认 true。
   * 自带滚动容器(或固定分栏)的调用方传 false:底座只给一个受高度封顶的 View,
   * 避免两层 ScrollView 抢手势(Yoga 也不会给内层算出 viewport)。
   */
  scroll?: boolean
  /**
   * 高度档比例,取 DIALOG_HEIGHT_RATIOS 的具名档值(默认 tall .8)。
   * 调用方有既定视觉比例时按档传入,不得写裸小数(门 128 核具名常量)。
   */
  heightRatio?: DialogHeightRatio
  /**
   * 是否渲染底座标题栏(抓手 + 标题 + 关闭 X),默认 true。
   * 自己画标题的营销/介绍类弹层传 false:遮罩、300ms 滑入、高度封顶、键盘避让仍由底座统一提供。
   */
  showHeader?: boolean
  /**
   * 标题右侧动作(关闭钮左侧),如业务表单的「提交中/已批准」状态徽标。
   * 不传则标题右只剩关闭钮;与 ListDialog 的同名参数语义一致。
   */
  headerAction?: React.ReactNode
  /**
   * 固定底栏动作区(可选):渲染在滚动内容之后、安全区之上,不随内容滚动。
   * 表单类弹层用它放「取消 / 保存」这类主操作,键盘弹起时依然常驻可点。
   */
  footer?: React.ReactNode
}

export function BottomPops({
  visible,
  onClose,
  children,
  title,
  height,
  scroll = true,
  heightRatio,
  showHeader = true,
  headerAction,
  footer,
}: BottomPopsProps) {
  const { t } = useI18n()
  const insets = useSafeAreaInsets()
  // 分屏或远控横屏等窗口尺寸变化后窗口高度会变(常态永久竖屏，仅远控运行时切横屏):
  // 隐藏位移取当次窗口高度;内容区上限同样按当次窗口现算。
  const { height: windowHeight } = useWindowDimensions()
  // 承载件唯一的滚动容器必须封顶:sheet 是 absolute 且由子树撑高,ScrollView 若
  // 不拿数值上限,Yoga 测不出 viewport,长内容 / 字体放大 / 键盘弹起会裁掉底部 CTA。
  const sheetHeightStyle = useDialogMaxHeightStyle(heightRatio ?? DIALOG_HEIGHT_RATIOS.tall)
  const sheetMaxHeight = Math.min(
    sheetHeightStyle?.maxHeight ?? windowHeight,
    Math.max(0, windowHeight - insets.top - insets.bottom),
  )

  return (
    <Sheet
      layout="pops"
      open={visible}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={title}
      showHeader={showHeader}
      headerAction={headerAction}
      closeButton
      closeLabel={t('common.close')}
      overlayLabel={t('common.closeOverlay')}
      scroll={scroll}
      contentHeight={height}
      contentMaxHeight={sheetMaxHeight}
      bottomInset={insets.bottom}
      footer={footer}
    >
      {children}
    </Sheet>
  )
}

// ─────────────────────────────────────────────────────────────
// AppConfirm: shared confirm sheet (replaces native Alert.alert; AGENTS §4 forbids native prompt windows).
// Imperative appAlert(title, message?, buttons?) mirrors the RN Alert.alert signature,
// reusing this file's BottomPops (inherits the grabber + branded overlay) — zero behavior change, visual unification only.
// A single <AppConfirmHost/> mounts at the App.tsx root; any caller anywhere can invoke appAlert to pop it.
// Button semantics align with RN: style 'destructive' -> danger color, 'cancel' -> secondary, others -> primary.
// ─────────────────────────────────────────────────────────────
export type AppConfirmButton = {
  text: string
  onPress?: () => void
  style?: 'default' | 'cancel' | 'destructive'
}

type AppConfirmSpec = {
  title: string
  message?: string
  buttons?: AppConfirmButton[]
}

let confirmSpec: AppConfirmSpec | null = null
let confirmListeners: Array<() => void> = []

function emitConfirm(): void {
  for (const listener of confirmListeners) listener()
}

/** Imperative confirm sheet aligned to RN Alert.alert(title, message?, buttons?) — appAlert. */
export function appAlert(title: string, message?: string, buttons?: AppConfirmButton[]): void {
  confirmSpec = {
    title,
    message,
    buttons: buttons && buttons.length > 0 ? buttons : undefined,
  }
  emitConfirm()
}

/**
 * 外链打不开的全局兜底(2026-12-11,R18)。
 *
 * 为什么注册在这里:`packages/app` 的共享屏调 `openExternal(url)` 时不传文案(共享层
 * 不该知道端用的是什么提示栈),由端注册一处默认兜底。本文件是 `appAlert` 的家,
 * 注册点贴着实现放,改提示栈只动这一处。
 * 文案走 `tGlobal`(组件树外翻译),随用户语言变。
 *
 * 为什么放在 AppConfirmHost 挂载期而不是模块顶层:模块级副作用会让**每个**
 * `vi.mock('@ihui/ui-native')` 的套件都被迫给 `setOpenExternalFailureHandler` 补键,
 * 哪怕它根本不渲染提示栈。挂载期注册语义也更准 —— "提示栈就绪后才接管兜底",
 * 宿主没挂时 openExternal 保持静默(= 改造前行为,不倒退)。
 */
export function AppConfirmHost() {
  const [spec, setSpec] = useState<AppConfirmSpec | null>(confirmSpec)
  // 2026-12-11 真机缺陷(「弹层里再弹提示 → 按钮点不动」的通用根因):
  // Android 上每个 RN Modal 各占一个独立 Window,层级按创建顺序排 ——
  // 业务 Modal(隐私政策/抽屉/底部弹层)先打开时,本确认层后开也拿不到最上层
  // Window(实测:隐私政策页点「不同意」弹出的提示可从卡片下缘看到,但触摸被
  // 上层 Modal 的遮罩吃掉,只有系统返回键有效)。每次唤醒换一次 key 强制重建
  // Modal,使本层永远成为「最新创建」的 Window,从而压在任何已打开弹层之上。
  const [seq, setSeq] = useState(0)
  // 提示栈就绪 ⇒ 接管外链 / 系统设置页失败的全局兜底;卸载时摘掉,回到"共享屏自己传文案"的语义。
  useEffect(() => {
    setOpenExternalFailureHandler(() => appAlert(tGlobal('common.cannotOpenLink')))
    setOpenAppSettingsFailureHandler(() => appAlert(tGlobal('common.cannotOpenSettings')))
    return () => {
      setOpenExternalFailureHandler(null)
      setOpenAppSettingsFailureHandler(null)
    }
  }, [])
  useEffect(() => {
    const listener = (): void => {
      setSpec(confirmSpec)
      setSeq((s) => s + 1)
    }
    confirmListeners.push(listener)
    return () => {
      confirmListeners = confirmListeners.filter((l) => l !== listener)
    }
  }, [])

  const close = (): void => {
    confirmSpec = null
    emitConfirm()
  }

  const { t } = useI18n()
  const btns = spec?.buttons ?? [{ text: t('common.confirm') }]

  const handlePress = (btn: AppConfirmButton): void => {
    close()
    btn.onPress?.()
  }

  return (
    <BottomPops key={seq} visible={spec !== null} onClose={close} title={spec?.title ?? ''}>
      {spec?.message ? <Text style={styles.confirmMessage}>{spec.message}</Text> : null}
      <View style={styles.confirmActions}>
        {btns.map((btn, i) => {
          const isDanger = btn.style === 'destructive'
          const isCancel = btn.style === 'cancel'
          return (
            <Button
              key={i}
              style={{ flex: 1 }}
              variant={isDanger ? 'destructive' : isCancel ? 'tertiary' : 'default'}
              size="touch"
              onPress={() => handlePress(btn)}
              accessibilityLabel={btn.text}
            >
              {btn.text}
            </Button>
          )
        })}
      </View>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  // ── AppConfirm 确认弹层(共享,替代原生 Alert) ──
  confirmMessage: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.size + 6,
    color: tokens.text.secondary,
    paddingTop: rnSpacing.xs,
    paddingBottom: rnSpacing.xl,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: rnSpacing.md,
  },
})

export default BottomPops
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
