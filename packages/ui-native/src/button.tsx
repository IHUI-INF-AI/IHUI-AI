// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import { Pressable, Text } from './rn'
import type { PressableStateCallbackType, StyleProp, TextStyle, ViewStyle } from 'react-native'
import { Loading } from './loading'
import { cva, type VariantProps } from 'class-variance-authority'
import {
  STROKE_WIDTH,
  ICON_BUTTON_SIZES,
  ICON_SIZES,
  cn,
  BUTTON_HEIGHT,
  rnControlHeight,
  rnCssLight,
  rnDarkTokens,
  rnLightTokens,
  rnRadius,
  rnSpacing,
  rnTokens,
  SHARED_BUTTON_BASE_CLASS,
  SHARED_BUTTON_SIZE_CLASSES,
  SHARED_BUTTON_VARIANT_CLASSES,
  type ButtonBaseProps,
  type RnThemeTokens,
} from '@ihui/design-tokens'

import { registerUiField, type UiFieldHandle } from './field-host'
import { useAppColorScheme } from './color-scheme'

// 共享 variant/size 档位唯一源:@ihui/design-tokens 的 button-variants.ts(ui-react 同源)。
// 2026-10-10 机主拍板「统一网页端和手机端按钮样式」:底与字色此前是"RN 显式写、web 靠继承",
// 于是同一档名在两端渲染成不同串 —— 现在它们进共享基座(以 web 定稿为基准,对 web 是零观感变化),
// RN 不再追加同名原子(继续追加会与基座同族冲突,实际生效由 Tailwind 输出顺序决定,不是由我们决定)。
// hover/shadow 这类平台修饰在 RN 侧不存在,故不追加。
// default 档由共享配置给 `bg-cta text-cta-foreground`(AGENTS §4 主 CTA 唯一写法),
// 替换此前的 `bg-primary text-primary-foreground`(值全等、语义错位 —— primary 在 web 兼任墨色)。
export const buttonVariants = cva(`flex flex-row ${SHARED_BUTTON_BASE_CLASS} rounded-md`, {
  variants: {
    variant: {
      ...SHARED_BUTTON_VARIANT_CLASSES,
      // 与 buttonAppearance 六变体同一张语义表:secondary=卡底+中性描边,tertiary=灰底;
      // primary/ghost/outline/danger 分别落到共享 default/ghost/outline/destructive 档。
      // 层级铁律(R47):弹层 footer / 表单成对动作行的取消、关闭、次操作只走 tertiary(灰底无框)或 ghost,
      // 禁走 outline/任何描边;outline 仅用于工具条和独立控件,见 AGENTS「弹层/表单动作按钮层级」。
      secondary: 'border border-line-container bg-card text-foreground',
      tertiary: 'bg-muted text-foreground',
      'destructive-outline': 'border border-line-danger bg-transparent text-destructive',
      'destructive-soft': 'border border-line-danger bg-destructive/10 text-destructive',
      'brand-outline': 'border border-line-selected bg-card text-foreground',
      success: 'bg-success text-success-foreground',
      'success-soft': 'bg-success/10 text-success',
      // 警告/二次确认态统一档:替代各屏用 className 手拼 bg-warning / bg-warning/10
      warning: 'bg-warning text-warning-foreground',
      'warning-soft': 'bg-warning/10 text-warning-text',
      'success-outline': 'bg-transparent text-success',
      // 反向对比档:落在品牌实底容器(如用户消息气泡)上的按钮,底取 ctaForeground、墨取 cta。
      inverse: 'bg-cta-foreground text-cta',
      // 图标按钮弱化档(与 Web 同名同义):透明底 + 图标本体自带主题色,按压统一走 active:opacity-60。
      'icon-muted': 'shrink-0 bg-transparent',
      // VIP 身份档(金底/金描边)与媒体浮层反色档:颜色取固定 token(见下方 BUTTON_VARIANT_STYLE),
      // 不再由各页面各写一套按钮外观;放在唯一 Button 基座里,全站改一处同步。
      vip: '',
      'vip-outline': '',
      overlay: '',
      'overlay-soft': '',
      outline: SHARED_BUTTON_VARIANT_CLASSES.outline,
      ghost: SHARED_BUTTON_VARIANT_CLASSES.ghost,
      // 裸档:只负责结构与无障碍,外观全部由调用方 className/style 决定(与 Web 的 bare 同义)。
      // 小程序端本地按钮已收编到本组件,原 bare 用法需保留「无圆角/无内边距/无固定高度」。
      bare: 'bg-transparent text-foreground font-normal',
    },
    size: {
      ...SHARED_BUTTON_SIZE_CLASSES,
      // lg 已收进基座(h-10 px-8,取 web 定稿),RN 原 h-12 px-6 随本票统一 —— 现读 RN 侧 size="lg"
      // 显式传参 0 处,所以这次收敛不冲击既有布局。
      // **md 是 RN 独占档**(h-10=40),不在"同档名必须同值"的射程内,但它使 RN 的默认按钮
      // (defaultVariants size='md')仍比 web 的 default(h-9=36) 高 4px。动它等于全站 RN 按钮变矮,
      // 而 40px 是移动端触摸目标的余量 —— 属另一格决定,已登记台账,不在本票顺手改。
      // mini/regular/touch 与 rnControlHeight 24/36/44 一一对齐,sm/md 对应 compact/medium。
      // 2026-12-30 高度整合:全端按钮统一四档 28/32/36/40(旧档名保留作同高兼容别名)。
      mini: 'h-7 px-2',
      regular: 'h-9 px-4',
      lg: SHARED_BUTTON_SIZE_CLASSES.lg,
      md: 'h-9 px-4',
      touch: 'h-10 px-4',
      // 图标按钮尺寸档(与 Web icon-* 同源,全部引用 design-tokens icon-button.ts 五档表):
      // 以前 RN 侧图标按钮只能 `<Tappable style={styles.iconBtn}>` 自绘,导致关闭/工具钮尺寸散落。
      'icon-3xs': ICON_BUTTON_SIZES['3xs'].box,
      'icon-2xs': ICON_BUTTON_SIZES['2xs'].box,
      'icon-xs': ICON_BUTTON_SIZES.sm.box,
      'icon-sm': ICON_BUTTON_SIZES.sm.box,
      icon: ICON_BUTTON_SIZES.sm.box,
      'icon-lg': ICON_BUTTON_SIZES.lg.box,
      'icon-xl': ICON_BUTTON_SIZES.xl.box,
    },
  },
  defaultVariants: { variant: 'default', size: 'md' },
})

export interface ButtonProps
  extends ComponentProps<typeof Pressable>, Omit<ButtonBaseProps, 'variant' | 'size'> {
  /**
   * 共享档 sm/lg + RN 独占 md(h-10=40,默认档)。
   *
   * 2026-12-14 修:此前直接 extends ButtonBaseProps,其 size 只有 'sm'|'lg',
   * 而 cva 的 sizes 里 md 是 RN 独占档且是默认档 —— 运行时一直能传,
   * 类型上却报「Type '"md"' is not assignable to type 'ButtonBaseSize'」(实测 11 个文件)。
   * 现在 size/variant 改从 cva 的 VariantProps 取,类型与运行时同一份档位表。
   */
  variant?: VariantProps<typeof buttonVariants>['variant']
  size?: VariantProps<typeof buttonVariants>['size']
  loading?: boolean
  children?: ReactNode
  /**
   * 按下时追加的样式（与 `Tappable` 同名同义）。
   *
   * 2026-12-14 加：项目正在把散落各处的 `<Tappable>` 收编成 `<Button>`，而 Tappable 一直
   * 带 `pressedStyle`（"该元素自己的设计档按压样式"，如 `textBtnPressed` 换底色）。Button
   * 只有 `active:opacity-60` 这一层，调用方原样搬过来就报
   * 「Property 'pressedStyle' does not exist on type ButtonProps」（实测 5 处）。
   * 与其让每一处调用方各写一套按下态，不如把这一档收进基座 —— 按下态的写法只有一份。
   */
  pressedStyle?: StyleProp<ViewStyle>
}

/** 标签取 children 的纯文本(可能是 ['保存', <Icon/>] 这类混合数组,也支持 <Text> 包裹的嵌套文字) */
function textOfChildren(node: ReactNode): string {
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map((child) => textOfChildren(child)).join('')
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode }
    return textOfChildren(props.children)
  }
  return ''
}

function isRawText(node: ReactNode): node is string | number {
  return typeof node === 'string' || typeof node === 'number'
}

/**
 * 只传文字(字符串 / 数字 / 纯文字数组)时,整段仍包进同一枚 Text,
 * class 与修前逐字相同,已有调用的字号字重不变。
 * 图标、已写好的 Text、或「图标 + 文字」里的元素不再塞进这枚 Text ——
 * RN 里 View/图标放进 Text 会被当成行内文字,尺寸和基线都会坏。
 * 混合子节点里的裸字符串仍各自包进同款 Text,避免 Pressable 下出现裸文本。
 */
function labelIsRawText(node: ReactNode): boolean {
  if (node === null || node === undefined || typeof node === 'boolean') return true
  if (isRawText(node)) return true
  const list = Children.toArray(node)
  return list.length > 0 && list.every((child) => isRawText(child))
}

/**
 * 按钮文字色:必须按变体**显式**落在 Text 上。
 *
 * 2026-12-15 真机实证(远程控制屏「开启」):`text-cta-foreground` 写在 Pressable 的
 * className 上不会传给子 Text —— RN 的 View 没有 CSS 继承,Text 取的是自身默认黑,
 * 于是 default(黑底)档的按钮在亮档是「黑底黑字」,整块看起来就是一枚无字黑方块。
 * 首页「充值」当时看得见,是因为它用的是自带 Text 颜色的旧 Pressable,不是本组件。
 *
 * 四档与 buttonVariants 的 `text-*` 一一对应,两处必须同改。
 */
const BUTTON_LABEL_TONE: Record<string, string> = {
  default: 'text-cta-foreground',
  destructive: 'text-destructive-foreground',
  secondary: 'text-foreground',
  tertiary: 'text-foreground',
  outline: 'text-foreground',
  ghost: 'text-foreground',
  bare: '',
  'destructive-outline': 'text-destructive',
  'destructive-soft': 'text-destructive',
  'brand-outline': 'text-foreground',
  success: 'text-success-foreground',
  'success-soft': 'text-success',
  warning: 'text-warning-foreground',
  'warning-soft': 'text-warning-text',
  'success-outline': 'text-success',
  inverse: 'text-cta',
  // 图标档文字色由内部矢量图标自带 color 决定,不给文本着色覆盖。
  'icon-muted': '',
  // vip / overlay 档的文字色由 BUTTON_VARIANT_LABEL_STYLE 以固定 token 给(不随主题翻转),
  // 这里留空避免 className 颜色盖掉内联 style。
  vip: '',
  'vip-outline': 'text-foreground',
  overlay: '',
  'overlay-soft': '',
}

/**
 * 品类/浮层固定色变体的容器样式(内联 token,统一在基座维护)。
 * - vip:金底 + 固定深字(亮暗同值,比白字在金色上可读)
 * - vip-outline:透明底 + 1px 金描边,文字随主题用 vip.goldText
 * - overlay:相机取景层/深色画面上的半透明黑底 + 白描边
 * - overlay-soft:图片/视频浮层上的白色半透明底
 */
const VIP_GOLD = rnTokens.vip.gold
const VIP_INK = rnTokens.gray['800']
const BUTTON_VARIANT_STYLE: Partial<Record<string, ViewStyle>> = {
  vip: { backgroundColor: VIP_GOLD },
  'vip-outline': {
    backgroundColor: 'transparent',
    borderWidth: STROKE_WIDTH.base,
    borderColor: VIP_GOLD,
  },
  overlay: {
    backgroundColor: rnCssLight.black40,
    borderWidth: STROKE_WIDTH.base,
    borderColor: rnCssLight.lineInverse,
  },
  'overlay-soft': { backgroundColor: rnCssLight.white18 },
}
const BUTTON_VARIANT_LABEL_STYLE: Partial<Record<string, TextStyle>> = {
  vip: { color: VIP_INK },
  overlay: { color: rnCssLight.white98 },
  'overlay-soft': { color: rnCssLight.white98 },
}

type ButtonThemeVariantStyle = { container?: ViewStyle; label?: TextStyle }

/**
 * 共享 Button 核心档的内联主题样式兜底。
 *
 * Web 端经 react-native-web 承载共享屏时，NativeWind 工具类不会落到 DOM，
 * 仅靠 className 的底色/字色会丢失（2026-12-19 实测主按钮白字落白卡「消失」）。
 * 这里按与 SHARED_BUTTON_VARIANT_CLASSES/BUTTON_LABEL_TONE 同一档位给内联 token，
 * RN 端 NativeWind 仍以同名原子类为准（值与基座一致），不再由各页面手写 Button 视觉覆盖。
 */
function themeButtonVariantStyle(variant: string, tk: RnThemeTokens): ButtonThemeVariantStyle {
  switch (variant) {
    case 'default':
      return {
        container: { backgroundColor: tk.brand.cta },
        label: { color: tk.brand.ctaForeground },
      }
    case 'destructive':
      return {
        container: { backgroundColor: tk.danger.DEFAULT },
        label: { color: tk.surface.light },
      }
    case 'secondary':
      return {
        container: {
          backgroundColor: tk.surface.card,
          borderWidth: STROKE_WIDTH.base,
          borderColor: tk.line.container,
        },
        label: { color: tk.text.primary },
      }
    case 'tertiary':
      return {
        container: { backgroundColor: tk.surface.muted },
        label: { color: tk.text.primary },
      }
    case 'outline':
      return {
        container: {
          backgroundColor: tk.surface.bg,
          borderWidth: STROKE_WIDTH.base,
          borderColor: tk.line.container,
        },
        label: { color: tk.text.primary },
      }
    case 'ghost':
      return {
        container: { backgroundColor: 'transparent' },
        label: { color: tk.text.primary },
      }
    case 'destructive-outline':
      return {
        container: {
          backgroundColor: 'transparent',
          borderWidth: STROKE_WIDTH.base,
          borderColor: tk.line.danger,
        },
        label: { color: tk.danger.DEFAULT },
      }
    case 'destructive-soft':
      return {
        container: {
          backgroundColor: tk.danger.light,
          borderWidth: STROKE_WIDTH.base,
          borderColor: tk.line.danger,
        },
        label: { color: tk.danger.DEFAULT },
      }
    case 'brand-outline':
      return {
        container: {
          backgroundColor: tk.surface.card,
          borderWidth: STROKE_WIDTH.base,
          borderColor: tk.line.selected,
        },
        label: { color: tk.text.primary },
      }
    case 'success':
      return {
        container: { backgroundColor: tk.success.DEFAULT },
        label: { color: tk.surface.light },
      }
    case 'success-soft':
      return {
        container: { backgroundColor: tk.success.light },
        label: { color: tk.success.deepText },
      }
    case 'success-outline':
      return {
        container: { backgroundColor: 'transparent' },
        label: { color: tk.success.DEFAULT },
      }
    case 'warning':
      return {
        container: { backgroundColor: tk.warning.DEFAULT },
        label: { color: tk.warning.onAmber },
      }
    case 'warning-soft':
      return {
        container: { backgroundColor: tk.warning.light },
        label: { color: tk.warning.amberText },
      }
    case 'inverse':
      return {
        container: { backgroundColor: tk.brand.ctaForeground },
        label: { color: tk.brand.cta },
      }
    case 'icon-muted':
      return { container: { backgroundColor: 'transparent' } }
    default:
      return {}
  }
}

/** 按钮档位对应文字/图标颜色(与 Button 内部同一份主题表,供包装组件复用) */
export function buttonLabelColor(tk: RnThemeTokens, variant?: string): string {
  const key = variant ?? 'default'
  const raw =
    themeButtonVariantStyle(key, tk).label?.color ??
    BUTTON_VARIANT_LABEL_STYLE[key]?.color ??
    tk.text.primary
  return typeof raw === 'string' ? raw : tk.text.primary
}

/**
 * 禁用/加载态的唯一透明度。必须与 className `opacity-50` 同值:
 * 业务页面常把 `styles.btnDisabled`(0.4/0.45/0.6 等)混进 `style` 数组,
 * 而内联 style 的优先级高于 className;这里在 style 数组最后一档再压一次,
 * 保证任何页面/共享屏的禁用观感恒为 0.5,不再出现第二档。
 */
export const BUTTON_DISABLED_OPACITY = 0.5

const BUTTON_PADDING_X: Record<string, number> = {
  mini: rnSpacing.sm,
  sm: rnSpacing.md,
  regular: rnSpacing.lg,
  lg: rnSpacing['3xl'],
  md: rnSpacing.lg,
  touch: rnSpacing.lg,
}

/** 尺寸档到控件高度真相源 rnControlHeight 的映射；minHeight 兜底 h-auto/自定义高度覆盖时仍守住统一档位。 */
const BUTTON_MIN_HEIGHT: Record<string, number> = {
  mini: BUTTON_HEIGHT.xs,
  sm: BUTTON_HEIGHT.sm,
  lg: BUTTON_HEIGHT.lg,
  md: BUTTON_HEIGHT.default,
  regular: BUTTON_HEIGHT.default,
  touch: BUTTON_HEIGHT.lg,
}

/**
 * 调用方 `style` 覆盖了哪几组外观 → 从 className 里摘掉对应工具类。
 *
 * 2026-12-17 立因(NativeWind 合并顺序实证):react-native-css-interop 把 className 样式
 * 以 `[styleProp, classNameStyle]` 追加在 `style` 之后,同名属性 className 永远胜出。
 * 于是此前 118 处 `className="h-auto px-0" + style={{ paddingHorizontal: 18 }}` 的按钮
 * 横向内边距被 px-0 吃成 0(真机「重试」二字贴边裁字),历史上的 button-exempt 品类身份色
 * (VIP 金/微信绿)也被 variant 的 bg-* 盖掉 —— 作者写的 style 全部静默失效。
 * 现在按「style 里有哪组属性,className 就让位」处理:style 成为最终权威,
 * Button 基座的 variant/size 只在调用方没覆盖时生效。
 */
function stripOverriddenButtonClasses(cls: string, flatStyle: Record<string, unknown>): string {
  if (!flatStyle || Object.keys(flatStyle).length === 0) return cls
  const drop: RegExp[] = []
  if ('backgroundColor' in flatStyle) drop.push(/^bg-/)
  if ('borderColor' in flatStyle) drop.push(/^border-(?!0$|2$|4$|8$|\[)/)
  if ('borderWidth' in flatStyle) drop.push(/^border(?:-[0-9]+)?$/)
  if ('borderRadius' in flatStyle) drop.push(/^rounded/)
  if ('paddingHorizontal' in flatStyle || 'padding' in flatStyle) drop.push(/^px-/, /^p-/)
  if ('paddingVertical' in flatStyle || 'padding' in flatStyle) drop.push(/^py-/, /^p-/)
  if ('paddingTop' in flatStyle) drop.push(/^pt-/, /^p-/)
  if ('paddingBottom' in flatStyle) drop.push(/^pb-/, /^p-/)
  if ('paddingLeft' in flatStyle || 'paddingStart' in flatStyle) drop.push(/^pl-/, /^p-/)
  if ('paddingRight' in flatStyle || 'paddingEnd' in flatStyle) drop.push(/^pr-/, /^p-/)
  if ('height' in flatStyle || 'minHeight' in flatStyle) drop.push(/^h-/)
  if ('width' in flatStyle || 'minWidth' in flatStyle) drop.push(/^w-/)
  if (drop.length === 0) return cls
  return cls
    .split(/\s+/)
    .filter((t) => t.length > 0 && !drop.some((re) => re.test(t)))
    .join(' ')
}

/** 把 style / style 数组展平成普通对象;函数式 style 无法预读,原样跳过(交回 className 默认档)。 */
function flattenButtonStyle(style: unknown): Record<string, unknown> {
  if (!style || typeof style === 'function') return {}
  if (Array.isArray(style)) {
    const out: Record<string, unknown> = {}
    for (const item of style) Object.assign(out, flattenButtonStyle(item))
    return out
  }
  return typeof style === 'object' ? (style as Record<string, unknown>) : {}
}

function renderButtonLabel(
  children: ReactNode,
  variant: string,
  labelStyle?: TextStyle,
): ReactNode {
  const bare = variant === 'bare'
  const tone = BUTTON_LABEL_TONE[variant] ?? BUTTON_LABEL_TONE.outline
  const labelClass = bare ? '' : cn('text-sm font-medium leading-none', tone)
  const resolvedLabelStyle = bare ? undefined : (labelStyle ?? BUTTON_VARIANT_LABEL_STYLE[variant])
  if (labelIsRawText(children)) {
    return (
      <Text className={labelClass} style={resolvedLabelStyle}>
        {children}
      </Text>
    )
  }
  return Children.map(children, (child) => {
    if (isRawText(child)) {
      return (
        <Text className={labelClass} style={resolvedLabelStyle}>
          {child}
        </Text>
      )
    }
    return child
  })
}

/**
 * 可被 AI 点击的按钮(2026-09-21 接入控件注册表)。
 *
 * 只交出**真实存在**的通道:没传 `onPress` 就不注册(不去"模拟"一个谁也看不见的事件),
 * 删除 / 支付 / 注销类由注册表按标签文本一律拒绝入表 —— 误触即不可逆损失,收益为零。
 */
export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  accessibilityLabel,
  onPress,
  style,
  pressedStyle,
  ...props
}: ButtonProps) {
  // 注册一次(deps []),故 onPress/label 必须经 ref 读当下,否则会一直点到首次渲染的旧闭包
  const liveRef = useRef({ onPress, label: '', busy: false, disabled: false })
  liveRef.current = {
    onPress,
    label: textOfChildren(accessibilityLabel) || textOfChildren(children),
    busy: loading === true,
    disabled: disabled === true,
  }

  const register = useCallback((): UiFieldHandle | null => {
    const press = liveRef.current.onPress
    if (typeof press !== 'function') return null
    return registerUiField({
      kind: 'button',
      label: () => liveRef.current.label,
      disabled: () => liveRef.current.disabled || liveRef.current.busy,
      // RN 的类型签名要求传 GestureResponderEvent,注册表触发时并没有真实手势事件:
      // 界面里的 onPress 绝大多数忽略入参,极少数读 e.nativeEvent 的会抛错,
      // 由注册表如实回 EXECUTION_FAILED —— 不伪造一个假事件
      press: () => (liveRef.current.onPress as ((e?: unknown) => void) | undefined)?.(),
    })
  }, [])

  useEffect(() => {
    const handle = register()
    if (!handle) return
    return () => handle.dispose()
  }, [register])

  const variantKey = variant ?? 'default'
  const isBare = variantKey === 'bare'
  const flatStyle = flattenButtonStyle(style)
  const ownHeight = 'height' in flatStyle || 'minHeight' in flatStyle
  const minHeight = isBare ? undefined : BUTTON_MIN_HEIGHT[size ?? 'md']
  const paddingHorizontal = isBare ? undefined : BUTTON_PADDING_X[size ?? 'md']
  // 图标档的高度由 h-*/w-* 尺寸类直接给,不落 minHeight(免与固定方形盒互相撑高)。
  // bare 档不注入任何基座样式,否则会盖掉调用方 className/style 的 flex 方向与盒模型。
  const baseStyle: ViewStyle = isBare
    ? {}
    : {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: rnRadius.md,
        ...(paddingHorizontal === undefined ? {} : { paddingHorizontal }),
        ...(ownHeight || minHeight === undefined ? {} : { minHeight }),
      }
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  const themedStyle = isBare ? {} : themeButtonVariantStyle(variantKey, tk)
  const fixedVariantStyle = BUTTON_VARIANT_STYLE[variantKey]
  const variantStyle =
    themedStyle.container || fixedVariantStyle
      ? { ...themedStyle.container, ...fixedVariantStyle }
      : undefined
  const staticLabelStyle = BUTTON_VARIANT_LABEL_STYLE[variantKey]
  const labelStyle =
    themedStyle.label || staticLabelStyle
      ? { ...themedStyle.label, ...staticLabelStyle }
      : undefined
  const disabledOpacityStyle = disabled || loading ? { opacity: BUTTON_DISABLED_OPACITY } : null
  const resolvedStyle =
    typeof style === 'function'
      ? (state: PressableStateCallbackType) => [
          baseStyle,
          variantStyle,
          style(state),
          disabledOpacityStyle,
        ]
      : [baseStyle, variantStyle, style, disabledOpacityStyle]
  // 按压反馈字面量留在 JSX 的 className 上(而非只埋进 boxClassName 变量):
  // 交互卫生守门 H2 只读标签自己的 props 区,埋进变量会让它看不见 active:opacity-60。
  const baseClassName = isBare
    ? `flex flex-row ${SHARED_BUTTON_BASE_CLASS}`
    : buttonVariants({ variant, size })
  const boxClassName = stripOverriddenButtonClasses(
    cn(baseClassName, disabled && 'opacity-50', className),
    flatStyle,
  )

  return (
    <Pressable
      className={cn(boxClassName, 'active:opacity-60')}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading }}
      style={
        pressedStyle
          ? (state) => [
              baseStyle,
              variantStyle,
              typeof style === 'function' ? style(state) : style,
              state.pressed ? pressedStyle : null,
              disabledOpacityStyle,
            ]
          : resolvedStyle
      }
      onPress={onPress}
      {...props}
    >
      {loading ? (
        <Loading size={ICON_SIZES.xl} />
      ) : (
        renderButtonLabel(children, variantKey, labelStyle)
      )}
    </Pressable>
  )
}
