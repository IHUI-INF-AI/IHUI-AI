// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  Tappable,
  Button,
  Input as SharedInput,
  buttonVariants,
  type InputProps as SharedInputProps,
} from '@ihui/ui-native'
import {
  Button as TaroButton,
  Picker as TaroPicker,
  View,
  Text,
  ScrollView,
  type InputProps,
  type TextareaProps,
} from '@tarojs/components'
import { useState, type ComponentProps, type CSSProperties, type ReactElement } from 'react'
import { useFieldFocus } from '@/hooks/use-field-focus'
import { t, useTt, type TtFn } from '@/i18n'
import { useUiField } from '@/lib/ui-field-registry'
import { useSearchHistory } from '@/hooks/use-search-history'
import { SearchInput } from '@ihui/rn-app/components/SearchInput'
import { ICONS, type IconName } from '../components/LineIcon/icons'
import { PHONE_AREA_CODES, type PhoneAreaCodeKey } from '@ihui/types'
import { rpx } from '@/utils/rpx'
import '../components/FocusField.css'

/**
 * 带聚焦描边的输入框/多行输入 —— 小程序端的唯一实现(对位 RN 侧
 * packages/app/src/components/TextField.tsx 与 web 侧的 `focus:*` 工具类)。
 *
 * 立因(2026-09-30):端内 31 处"有描边的输入框对聚焦无反应"(wxss 不支持 `:focus`
 * 伪类,此前唯一接了聚焦态的只有登录页一行)。描边取色只有一个出处 ——
 * hooks/use-field-focus.ts 的 `var(--color-primary)` 墨档(亮纯黑/暗纯白,聚焦只换色
 * 不换宽 ⇒ 零布局跳动)。对象形态由 hook 的 `focusStyle` 内联叠加;字符串形态改由
 * FocusField.css 的 `.ihui-focus-field-focused` 类承载,类内取同一档 token(非字面值)。
 *
 * 用法:直接替换 `<Input` ⇒ `<FocusInput`、`<Textarea` ⇒ `<FocusTextarea`,
 * 其余 props 原样透传;调用方自带的 onFocus/onBlur 会被链式调用而不是覆盖。
 * 描边画在外层容器上的形态(WRAP)不用本组件:在容器组件顶部取
 * `const ff = useFieldFocus()`,Input 上铺 `{...ff.spread}`、容器上铺 `style={ff.focusStyle}`。
 */
type FocusProps<B> = Omit<B, 'style' | 'onFocus' | 'onBlur'> & {
  style?: string | CSSProperties
  onFocus?: B extends { onFocus?: infer F } ? F : never
  onBlur?: B extends { onBlur?: infer F } ? F : never
}

const FOCUS_CLASS = 'ihui-focus-field-focused'

/** 聚焦描边叠加在调用方 style 之上(调用方的其它样式字段优先,聚焦色最后落) */
function mergeStyle(
  style: string | CSSProperties | undefined,
  focusStyle: CSSProperties | undefined,
): string | CSSProperties | undefined {
  if (!focusStyle) return style
  // 字符串内联串没有 `:focus` 书写位让门 83 R8 认出聚焦例外,聚焦色改由运行时类承载
  // (FocusField.css,类名以 -focused 结尾);对象形态仍在这里内联叠加,与改前一致。
  return typeof style === 'string' ? style : { ...style, ...focusStyle }
}

/**
 * 只有字符串内联 style 的调用方才补聚焦类:此类形态无法把颜色拼进内联串而不触门 83。
 * 对象/未传 style 的调用方保持原样(命中行零变化),避免给既有 className 叠加多余类。
 */
function mergeClassName(
  className: string | undefined,
  focused: boolean,
  style: string | CSSProperties | undefined,
): string | undefined {
  if (!focused || typeof style !== 'string') return className
  return className ? `${className} ${FOCUS_CLASS}` : FOCUS_CLASS
}

type TaroFieldEvent = { detail: { value: string } }
type TaroFieldProps = (InputProps | TextareaProps) & {
  onInput?: (e: TaroFieldEvent) => void
  onConfirm?: (e: TaroFieldEvent) => void
}

function keyboardTypeOf(type: string | undefined): SharedInputProps['keyboardType'] {
  if (type === 'number') return 'number'
  if (type === 'digit') return 'decimal-pad'
  return undefined
}

function returnKeyOf(confirmType: string | undefined): SharedInputProps['returnKeyType'] {
  if (
    confirmType === 'send' ||
    confirmType === 'search' ||
    confirmType === 'next' ||
    confirmType === 'go' ||
    confirmType === 'done'
  ) {
    return confirmType
  }
  return undefined
}

/**
 * Taro 属性契约 → 共享 Input（RN 契约）单点适配。
 * 视觉仍在 @ihui/ui-native 的 Input 内实现，本文件只负责把小程序原生事件与
 * Taro 专属能力（placeholderClass / autoHeight / 键盘高度等）桥到共享组件。
 */
function toSharedInputProps(props: Record<string, unknown>, multiline: boolean): SharedInputProps {
  const { onInput, onConfirm, type, password, maxlength, disabled, confirmType, ...rest } =
    props as TaroFieldProps & Record<string, unknown>
  const input = rest as unknown as SharedInputProps
  return {
    ...input,
    plain: true,
    multiline,
    editable: disabled !== true,
    secureTextEntry: password === true,
    keyboardType: keyboardTypeOf(typeof type === 'string' ? type : undefined),
    returnKeyType: returnKeyOf(typeof confirmType === 'string' ? confirmType : undefined),
    ...(maxlength !== undefined ? { maxLength: maxlength as number } : {}),
    ...(typeof type === 'string' && type !== 'text' ? { taroType: type } : {}),
    ...(onInput ? { onChangeText: (value: string) => onInput({ detail: { value } }) } : {}),
    ...(onConfirm
      ? {
          onSubmitEditing: (e: { nativeEvent?: { text?: string } }) =>
            onConfirm({ detail: { value: e?.nativeEvent?.text ?? '' } }),
        }
      : {}),
  } as SharedInputProps
}

function fieldValue(props: Record<string, unknown>): string {
  return typeof props.value === 'string' || typeof props.value === 'number'
    ? String(props.value)
    : ''
}

export function FocusInput({ style, className, onFocus, onBlur, ...rest }: FocusProps<InputProps>) {
  const ff = useFieldFocus()
  const value = fieldValue(rest as Record<string, unknown>)
  return (
    <SharedInput
      {...toSharedInputProps(rest as Record<string, unknown>, false)}
      className={mergeClassName(className, ff.focused, style)}
      style={mergeStyle(style, ff.focusStyle) as SharedInputProps['style']}
      onFocus={() => {
        ff.onFocus()
        onFocus?.({ detail: { value } } as never)
      }}
      onBlur={() => {
        ff.onBlur()
        onBlur?.({ detail: { value } } as never)
      }}
    />
  )
}

export function FocusTextarea({
  style,
  className,
  onFocus,
  onBlur,
  ...rest
}: FocusProps<TextareaProps>) {
  const ff = useFieldFocus()
  const value = fieldValue(rest as Record<string, unknown>)
  return (
    <SharedInput
      {...toSharedInputProps(rest as Record<string, unknown>, true)}
      className={mergeClassName(className, ff.focused, style)}
      style={mergeStyle(style, ff.focusStyle) as SharedInputProps['style']}
      onFocus={() => {
        ff.onFocus()
        onFocus?.({ detail: { value } } as never)
      }}
      onBlur={() => {
        ff.onBlur()
        onBlur?.({ detail: { value } } as never)
      }}
    />
  )
}

interface PhoneAreaCodePickerProps {
  /** 当前区号,如 "+86" */
  value: string
  /** 选择区号回调 */
  onChange: (code: string) => void
  /** 父级输入框是否聚焦(影响右边框颜色) */
  focused?: boolean
}

interface NationItem {
  title: string
  content: string
  id: number
}

const NATION_META: Record<PhoneAreaCodeKey, { titleKey: string; fallback: string }> = {
  cn: { titleKey: 'PhoneAreaCodePicker.d1', fallback: '中国' },
  us: { titleKey: 'legal.supportedRegions.regionUS', fallback: '美国' },
  tw: { titleKey: 'legal.supportedRegions.regionTaiwan', fallback: '台湾' },
  hk: { titleKey: 'legal.supportedRegions.regionHongKong', fallback: '香港' },
  mo: { titleKey: 'loginCountry.mo', fallback: '中国澳门' },
  kr: { titleKey: 'legal.supportedRegions.regionKorea', fallback: '韩国' },
  jp: { titleKey: 'legal.supportedRegions.regionJapan', fallback: '日本' },
}

const NATION_DATA = (tt: TtFn): NationItem[] =>
  PHONE_AREA_CODES.filter((item) => item.key !== 'mo').map((item) => {
    const meta = NATION_META[item.key]
    return { title: tt(meta.titleKey, meta.fallback), content: item.dialCode, id: item.id }
  })

export function PhoneAreaCodePicker({
  value,
  onChange,
  focused = false,
}: PhoneAreaCodePickerProps): ReactElement {
  const tt = useTt()
  const [nationShow, setNationShow] = useState(false)

  function selectnati(code: string): void {
    onChange(code)
    setNationShow(false)
  }

  return (
    <>
      <Tappable
        className={`xiaicc ${focused ? 'xiaicc-focused' : ''}`}
        onClick={() => setNationShow((v) => !v)}
        hoverClass="opacity-60"
      >
        <Text className="input-area-code">{value}</Text>
        <View className="xiaicc-img" />
      </Tappable>
      {nationShow ? (
        <View className="nation-box" catchMove>
          <View className="nation-boo">
            <ScrollView scrollY style={{ height: `${rpx(280)}` }}>
              {NATION_DATA(tt).map((item) => (
                <View className="nationInfo" key={item.id}>
                  <Tappable
                    className="nation-info1"
                    onClick={() => selectnati(item.content)}
                    hoverClass="opacity-60"
                  >
                    <Text className="nation-name">{item.title}</Text>
                    <Text className="nation-code">{item.content}</Text>
                  </Tappable>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : null}
    </>
  )
}

/**
 * LineIcon — 跨平台线性图标(对齐 RN 端 lucide + token 着色)
 *
 * 背景:小程序端此前用 <Image src="静态svg">,描边写死、无法随浅/深主题换色,
 * 与 RN 端(rn-tokens:浅色 text.secondary=#666 深色=#999、选中态 brand)不一致。
 *
 * 方案:CSS mask 渲染。以 SVG 为 mask(只取 alpha),实际颜色由 background 决定
 * → 一个组件在 weapp 原生 & H5 都能随主题换色、可用 token 精确着色。
 * - 默认色 var(--color-muted-foreground)(≈RN text.secondary)
 * - 选中/强调态由调用方传 brand 色,与 RN 端 brand.DEFAULT 对齐
 *
 * 用法:<LineIcon name="heart" size={32} color="var(--color-brand)" />
 */

export type { IconName } from '../components/LineIcon/icons'

/** 判断任意字符串是否为已注册的图标键，供动态图标名在调用点收窄，避免类型断言。 */
export function isIconName(value: string): value is IconName {
  return Object.prototype.hasOwnProperty.call(ICONS, value)
}

export interface LineIconProps {
  /** 图标名,见 icons.ts */
  name: IconName
  /** 边长,数字按 rpx 处理,也支持字符串(如 '32rpx') */
  size?: number | string
  /** 图标颜色,CSS color。默认随主题 muted-foreground */
  color?: string
  /** 描边宽度(逻辑 px,如共享 spec 的 1.75);不传沿用生成图标自带的 2 */
  strokeWidth?: number
  className?: string
  style?: CSSProperties
  /**
   * 纯图标组件:不承载点击/无障碍角色。
   * 需要可点击时必须由调用方包共享 @ihui/ui-native Button(variant="bare"),
   * 由 Button 统一按压反馈、无障碍名与点击事件,禁止在图标上另起按钮语义。
   */
}

export function LineIcon({
  name,
  size = 40,
  color = 'var(--color-muted-foreground)',
  strokeWidth,
  className,
  style,
}: LineIconProps) {
  const raw = ICONS[name]
  if (!raw) return null
  // 跨端尺寸:H5 内联样式不识别 rpx,需按 750 设计稿×视口宽度转 px;原生端直接用 rpx。
  let dim: string | undefined
  if (typeof size === 'number') {
    if (process.env.TARO_ENV === 'h5') {
      const vw = typeof window !== 'undefined' ? window.innerWidth || 375 : 375
      dim = `${(size * (vw / 750)).toFixed(1)}px`
    } else {
      dim = `${size}rpx`
    }
  } else {
    dim = size
  }
  const svg =
    strokeWidth === undefined
      ? raw
      : raw.replace(/stroke-width="[^"]*"/g, `stroke-width="${strokeWidth}"`)
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

  return (
    <View
      className={className}
      style={{
        width: dim,
        height: dim,
        background: color,
        display: 'inline-block',
        maskImage: `url("${uri}")`,
        WebkitMaskImage: `url("${uri}")`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskSize: '100% 100%',
        WebkitMaskSize: '100% 100%',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        ...style,
      }}
    />
  )
}

interface SearchBarProps {
  value?: string
  placeholder?: string
  onInput?: (value: string) => void
  onSearch?: () => void
  onClear?: () => void
  /** 键盘确认键类型，保留兼容位；共享 SearchInput 固定使用 search 确认键 */
  confirmType?: 'search' | 'send' | 'next' | 'go' | 'done'
  /**
   * 外层容器附加类。圆角输入井本体（bg-muted rounded-md border + 聚焦变色）始终保留；
   * 提供本属性时不再追加默认外边距 mx-3 my-2，用于嵌入 flex 行（如 flex-1 / mx-0）。
   */
  className?: string
}

/**
 * 小程序页内搜索栏：输入井、清除钮与聚焦态全部委托全端唯一 SearchInput（inline 档），
 * 本文件只保留页面级搜索历史下拉这段业务交互。
 */
export function SearchBar({
  value = '',
  placeholder = t('course.list.search'),
  onInput,
  onSearch,
  onClear,
  className,
}: SearchBarProps) {
  const { history, addHistory, clearHistory } = useSearchHistory()
  const [historyOpen, setHistoryOpen] = useState(false)
  /** 历史点击后面板先关；延迟 180ms 让输入框 blur 不抢在点击事件前把面板拆掉 */
  const closeHistorySoon = (): void => {
    setTimeout(() => setHistoryOpen(false), 180)
  }
  /** 提交：先落一次历史（本地 + 后端），再交给页面执行搜索 */
  const submit = (): void => {
    const query = value.trim()
    if (query) addHistory(query)
    setHistoryOpen(false)
    onSearch?.()
  }
  const chooseHistory = (query: string): void => {
    onInput?.(query)
    addHistory(query)
    setHistoryOpen(false)
    // 受控 value 的 state 更新在下一拍生效，等一拍再触发页面搜索。
    setTimeout(() => onSearch?.(), 80)
  }
  // AI 操控通道：只有父组件真的给了 onInput 才登记写通道 —— 没有 onInput 时"填进去"
  // 改变不了任何状态，登记了就是假成功。onConfirm（键盘搜索键）作为 onPress 一并交出。
  useUiField(
    onInput
      ? {
          kind: 'input',
          label: placeholder,
          placeholder,
          readValue: () => value,
          setValue: (next) => onInput(next),
          ...(onSearch ? { onPress: () => submit() } : {}),
        }
      : null,
  )
  return (
    <View className={`relative ${className ?? 'mx-md my-sm'}`}>
      <SearchInput
        inline
        value={value}
        onChangeText={(text) => {
          onInput?.(text)
          if (text === '') onClear?.()
        }}
        placeholder={placeholder}
        onSubmit={submit}
        onFocus={() => setHistoryOpen(true)}
        onBlur={closeHistorySoon}
      />
      {historyOpen && !value.trim() && history.length > 0 ? (
        <View
          className="bg-card border border-line-container ui-panel rounded-xl p-md"
          style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4, zIndex: 20 }}
        >
          <View className="flex items-center justify-between mb-sm">
            <Text className="text-caption text-muted-foreground">
              {t('searchHistoryPage.title')}
            </Text>
            <Button size="xs" variant="ghost" hoverClass="opacity-60" onClick={() => clearHistory()}>
              <Text className="text-caption text-muted-foreground">
                {t('searchHistoryPage.clearAll')}
              </Text>
            </Button>
          </View>
          <View className="flex flex-wrap gap-sm">
            {history.map((item) => (
              <Button
                size="xs"
                variant="tertiary"
                key={item}
                hoverClass="opacity-60"
                onClick={() => chooseHistory(item)}
              >
                {item}
              </Button>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

type FormPickerProps = ComponentProps<typeof TaroPicker>

/**
 * 小程序原生选择器统一出口(selector / date / time 等必须走微信原生 Picker)。
 * 这是宿主能力壳而非视觉第二实现:外观由调用方 className/style 与子节点决定,
 * 页面不得再直接 import Taro Picker。
 */
export function FormPicker(props: FormPickerProps) {
  return <TaroPicker {...props} />
}

type ButtonVariantProps = NonNullable<Parameters<typeof buttonVariants>[0]>
type OpenTypeButtonProps = ComponentProps<typeof TaroButton> & {
  size?: ButtonVariantProps['size']
  variant?: ButtonVariantProps['variant']
}

/**
 * 小程序原生 openType 能力按钮统一出口(客服/分享/头像/手机号授权等必须走微信原生 Button)。
 * 传入 size/variant 时复用 @ihui/ui-native 的同一张按钮档位表;不传时保留宿主原样(头像等非按钮壳)。
 */
export function OpenTypeButton({
  size,
  variant,
  className,
  hoverClass,
  ...props
}: OpenTypeButtonProps) {
  const styled = size !== undefined || variant !== undefined
  const cls = styled
    ? buttonVariants({
        size,
        variant,
        className: ['ui-opentype-btn', className].filter(Boolean).join(' '),
      })
    : className
  const resolvedHoverClass = hoverClass ?? (styled ? 'opacity-60' : undefined)
  return (
    <TaroButton
      {...props}
      className={cls}
      {...(resolvedHoverClass ? { hoverClass: resolvedHoverClass } : {})}
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
