// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: RN端组件UI文案,按AGENTS §19 RN端不强制t(),硬编码中文为历史常态(2026-11-15全量豁免清零) until 2027-05-31

/**
 * DevErrorToast — dev 专用报错悬浮条(替换 RN 内核 LogBox,2026-09-22 用户定稿)
 *
 * 背景:RN 内核 LogBox 折叠态只有红色计数徽标——无文字、无投影、左右贴满屏幕,
 * 与项目统一悬浮条风格不符且无样式 API → 自研替换。
 * 样式对齐 web 端 Toaster(web/src/components/common/Toaster.tsx,sonner):
 * - position top-center:顶部中央(StatusBar 下方),左右内收 16
 * - richColors:error 语义红底(danger token)白字,无装饰边条
 * - 圆角 8(rounded-lg)、投影、右上 closeButton、4s 自动消失
 * - 点击展开完整 message + 堆栈(可选中复制);展开态暂停自动消失
 * - 包装 console.error 收集报错:未处理错误/未处理 promise 拒绝经
 *   ExceptionsManager 最终都走 console.error,统一在此捕获
 * 仅 __DEV__ 生效:release 包 LogBox 本就不渲染,本组件同样不挂载。
 * 堆栈面板为简版(纯文本可选中),完整符号化堆栈仍看 metro 终端输出。
 */
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { tokens } from '../theme/active-tokens'
import { X } from 'lucide-react-native'

import { ICON_SIZES, ELEVATION_STEPS, rnRadiusFor, rnSpacing, rnType, rnCssLight } from '@ihui/design-tokens'
import { badgeTextStyle, Tappable } from '@ihui/ui-native'
import { t as tStatic } from '../i18n'

interface DevErrorEntry {
  id: number
  message: string
  stack: string | null
}

/** 模块级错误环形缓冲 + 订阅者(hook console.error 的安装早于组件挂载,不丢错) */
const errorLog: DevErrorEntry[] = []
const listeners = new Set<(snapshot: DevErrorEntry[]) => void>()
let nextId = 1

const MAX_ERRORS = 10
const MESSAGE_MAX_CHARS = 500
const SIDE_INSET = rnSpacing.lg
/** 顶部中央对齐 web position="top-center":StatusBar 下方 12dp */
const TOP_INSET = rnSpacing.md
const AUTO_DISMISS_MS = 4000
const Z_INDEX = 9999
/** 圆角 8 对齐 web toastOptions borderRadius 8px(rounded-lg) */
const BAR_PADDING_H = rnSpacing.md
const BAR_PADDING_V = rnSpacing['sm-loose']
const FONT_SIZE = rnType.bodySm.size
const LINE_HEIGHT = 18
const STACK_FONT_SIZE = rnType.caption.size
const STACK_MAX_HEIGHT = 220
const BADGE_SIZE = 18
/** richColors:error 语义红底白字(danger token 对齐 web --color-danger #dc2626) */
const BG_COLOR = tokens.danger.DEFAULT
const TEXT_COLOR = tokens.surface.light

function notifyListeners(): void {
  const snapshot = [...errorLog]
  // 必须异步通知。console.error 完全可能在某组件的渲染阶段被触发(典型如 ScrollView 的
  // "VirtualizedLists should never be nested…" 这类渲染期告警),同步回调会让 DevErrorToast
  // 在别人的 render 里 setState,React 直接报
  // "Cannot update a component (DevErrorToast) while rendering a different component" ——
  // 真实报错被这条假红框顶掉,验收截图就没法看了。
  setTimeout(() => {
    for (const listener of listeners) listener(snapshot)
  }, 0)
}

function pushError(message: string, stack: string | null): void {
  errorLog.unshift({ id: nextId++, message, stack })
  if (errorLog.length > MAX_ERRORS) errorLog.pop()
  notifyListeners()
}

function clearErrors(): void {
  errorLog.length = 0
  notifyListeners()
}

/** 全局只安装一次(热重载/多 import 安全),标记挂 globalThis 防重复包装 */
const HOOK_FLAG = '__IHUI_DEV_ERROR_HOOKED__'
if (__DEV__ && !(globalThis as Record<string, unknown>)[HOOK_FLAG]) {
  ;(globalThis as Record<string, unknown>)[HOOK_FLAG] = true
  const origError = console.error.bind(console)
  console.error = (...args: unknown[]) => {
    try {
      const message = args
        .map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : ''))
        .filter((s) => s.length > 0)
        .join(' ')
        .slice(0, MESSAGE_MAX_CHARS)
      const err = args.find((a): a is Error => a instanceof Error)
      pushError(message.length > 0 ? message : 'Unknown console.error', err?.stack ?? null)
    } catch {
      // 收集器自身异常绝不影响原 console.error 链路
    }
    origError(...args)
  }
}

export function DevErrorToast() {
  const [errors, setErrors] = useState<DevErrorEntry[]>([])
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    if (!__DEV__) return
    const listener = (snapshot: DevErrorEntry[]): void => setErrors(snapshot)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  // 自动消失对齐 web duration=4000:折叠态 4s 清屏;展开态(用户在看堆栈)暂停
  useEffect(() => {
    if (errors.length === 0 || expanded) return
    const timer = setTimeout(clearErrors, AUTO_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [errors, expanded])

  if (!__DEV__ || errors.length === 0) return null

  const latest = errors[0]
  if (!latest) return null
  const count = errors.length

  return (
    <View pointerEvents="box-none" style={styles.wrapper}>
      <Tappable
        style={styles.bar}
        accessibilityRole="alert"
        accessibilityLabel={`开发报错 ${count} 条: ${latest.message}`}
        onPress={() => setExpanded((v) => !v)}
      >
        <View style={styles.textCol}>
          <Text style={styles.title} numberOfLines={expanded ? undefined : 3}>
            {latest.message}
          </Text>
          {expanded && latest.stack ? (
            <ScrollView style={styles.stackBox} nestedScrollEnabled>
              <Text style={styles.stackText} selectable>
                {latest.stack}
              </Text>
            </ScrollView>
          ) : null}
        </View>
        {count > 1 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{count}</Text>
          </View>
        ) : null}
        <Tappable
          hitSlop={8}
          onPress={clearErrors}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel={tStatic('common.close')}
        >
          <X size={ICON_SIZES.md} color={TEXT_COLOR} />
        </Tappable>
      </Tappable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: SIDE_INSET,
    right: SIDE_INSET,
    /* 顶距已由 App.tsx 的 SafeAreaView 单点注入;absolute 相对其 padding 盒定位,再加一次会把浮窗推出 */
    top: TOP_INSET,
    zIndex: Z_INDEX,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    backgroundColor: BG_COLOR,
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: BAR_PADDING_H,
    paddingVertical: BAR_PADDING_V,
    // 投影:错误 Toast 浮层 → 档位 lg
    ...ELEVATION_STEPS.lg,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: FONT_SIZE,
    lineHeight: LINE_HEIGHT,
    color: TEXT_COLOR,
  },
  stackBox: {
    maxHeight: STACK_MAX_HEIGHT,
    marginTop: rnSpacing.sm,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.popover,
    backgroundColor: rnCssLight.white15,
  },
  stackText: {
    fontSize: STACK_FONT_SIZE,
    lineHeight: 15,
    color: TEXT_COLOR,
  },
  badge: {
    minWidth: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: rnRadiusFor.chip,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.xs,
  },
  badgeText: {
    ...badgeTextStyle,
    lineHeight: 13,
    color: TEXT_COLOR,
  },
  closeBtn: {
    width: ICON_SIZES.md + 8,
    height: ICON_SIZES.md + 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
