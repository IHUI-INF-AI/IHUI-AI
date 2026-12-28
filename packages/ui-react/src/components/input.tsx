// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '../lib/utils'
import {
  INPUT_BORDER_WIDTH_PX,
  INPUT_HEIGHT_PX,
  INPUT_PADDING_X_PX,
  INPUT_RADIUS_TIER,
  INPUT_TEXT_TIER,
} from '@ihui/shared/ui/input-spec'

/**
 * 平台专属项(不下沉 input-spec,两端允许不同形,逐条登记):
 *  - `py-1` / `shadow-elevation-sm`:web 的纵向承载补偿与控件级投影通道;RN 的高度已由 INPUT_HEIGHT_PX
 *    单点定档(再给纵向内边距等于把同一段纵向空间定两次),RN 也没有控件投影通道;
 *  - `w-full`:web 的块级宽度承载;RN 的 TextInput 宽度由父容器决定,无此通道;
 *  - `transition-colors` / `focus-visible:*` / `file:*` / `disabled:*`:CSS 伪类 / 伪元素通道,仅 web;
 *  - `border-line-container`:边框**色**(web 走 CSS 变量,RN 走 nativewind 主题)⇒ 色值不下沉,只沉宽度;
 *  - 类名字面量:必须留在 ui-react 源内(本文件即三张输入基座共用承载函数所在处) —— Tailwind 只扫本仓 ui-react 源,spec 文件不在扫描面内,
 *    拼串产不出规则;且必须是标准类,调用方的 className 覆盖才能经 cn 正常生效。
 *  ⇒ 取值档一律取自 input-spec,本文件只做"档 → 本端承载类"的映射。
 */
const HEIGHT_CLASS: Record<number, string> = { 36: 'h-9' }
// 键必须与 input-spec 的档位字面量严格一致:spec 的 INPUT_RADIUS_TIER = 'md',这里只能写 md。
// 若写成 sm,RADIUS_CLASS['md'] 恒为 undefined,全站 Input 静默丢圆角,tsc 直接报 TS2353。
const RADIUS_CLASS: Record<typeof INPUT_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 12: 'px-3' }
const TEXT_CLASS: Record<typeof INPUT_TEXT_TIER, string> = { sm: 'text-sm' }
const BORDER_WIDTH_CLASS: Record<number, string> = { 1: 'border' }

/**
 * 输入壳上下文(2026-12-18 立,根治「输入壳里再套一圈输入框」):
 * 外层 InputShell 独占唯一 1px 描边、圆角与聚焦态;内部 Input/Textarea 一旦感知到
 * 自己处于输入壳内,就自动切到无描边/无阴影/无聚焦轮廓的承载形态。
 * 这样新页面只要复用 InputShell,就不需要、也不可能靠记忆手写一串 border-0 覆写。
 */
const InputShellContext = React.createContext(false)

/**
 * 调用方自行接管聚焦外观时,共享基座不得再把默认 outline 叠回去。
 * 判定按类 token 拆解,而不是死盯裸 `outline-none`:以下写法都算接管:
 *  - 裸 `outline-none` / `outline-hidden` / `outline-0`(旧代码常见);
 *  - 任意聚焦变体上的 outline 关闭(`focus:outline-none`、`focus-visible:outline-none` 等);
 *  - 任意聚焦变体上的自定义 outline/ring(`focus:outline-2`、`focus-visible:ring-2`、
 *    `focus-visible:ring-0` 等)。否则 Tailwind v4 下焦点态两条环会同时生效,出现双圈。
 */
const FOCUS_VARIANT_RE = /^(?:focus|focus-visible|focus-within)$/
const OUTLINE_OFF_UTILITY_RE = /^outline-(?:none|hidden|0)$/

function stripBang(token: string): string {
  return token.replace(/^!+/, '').replace(/!+$/, '')
}

function callerManagesFocusRing(className?: string): boolean {
  for (const raw of (className ?? '').split(/\s+/)) {
    if (!raw) continue
    const parts = stripBang(raw).split(':')
    const utility = stripBang(parts.pop() ?? '')
    const hasFocusVariant = parts.some((v) => FOCUS_VARIANT_RE.test(v))
    if (OUTLINE_OFF_UTILITY_RE.test(utility) && (parts.length === 0 || hasFocusVariant)) return true
    if (hasFocusVariant && /^(?:outline|ring)(?:-|$)/.test(utility)) return true
  }
  return false
}

function fieldFocusRingClass(className?: string): string {
  if (callerManagesFocusRing(className)) return ''
  return 'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'
}

function useInInputShell(): boolean {
  return React.useContext(InputShellContext)
}

/** 输入类控件共用的几何承载类:三张基座只取本处映射,避免各自再维护一份档位表。 */
function fieldHeightClass(): string | undefined {
  return HEIGHT_CLASS[INPUT_HEIGHT_PX]
}

function fieldPaddingXClass(): string | undefined {
  return PADDING_X_CLASS[INPUT_PADDING_X_PX]
}

function fieldTextClass(): string | undefined {
  return TEXT_CLASS[INPUT_TEXT_TIER]
}

/**
 * 输入类控件共用的边框/圆角/投影/聚焦环承载形态:
 *  - 输入壳内自动去描边与聚焦环,由外层壳独占;
 *  - 独立使用时使用统一的 1px 描边、圆角、控件投影与默认聚焦环。
 */
function fieldFrameClass(
  className: string | undefined,
  inShell: boolean,
  focusClassName: string = fieldFocusRingClass(className),
): string {
  if (inShell) return 'rounded-none border-0 shadow-none outline-none focus-visible:outline-none'
  return cn(
    RADIUS_CLASS[INPUT_RADIUS_TIER],
    BORDER_WIDTH_CLASS[INPUT_BORDER_WIDTH_PX],
    'border-line-container shadow-elevation-sm',
    focusClassName,
  )
}

/**
 * 带唯一描边/聚焦态的输入壳。所有需要「整卡可输入」的 AI 输入条/聊天输入卡都复用它,
 * 把需要输入壳的控件包进来,内部 Input/Textarea 自动去描边,结构上杜绝双圈。
 */
const InputShell = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'>>(
  ({ className, children, ...props }, ref) => {
    return (
      <InputShellContext.Provider value={true}>
        <div
          ref={ref}
          data-input-shell="true"
          data-no-hover-lift="true"
          className={cn(
            'relative rounded-xl border border-line-container bg-card shadow-elevation-sm transition-colors focus-within:border-line-focus',
            className,
          )}
          {...props}
        >
          {children}
        </div>
      </InputShellContext.Provider>
    )
  },
)
InputShell.displayName = 'InputShell'

const InputShellProvider = ({ children }: { children: React.ReactNode }) => {
  return <InputShellContext.Provider value={true}>{children}</InputShellContext.Provider>
}

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => {
    const inShell = useInInputShell()
    const focus = inShell ? '' : fieldFocusRingClass(className)
    return (
      <input
        type={type}
        className={cn(
          'flex w-full bg-transparent py-1 transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
          fieldHeightClass(),
          fieldPaddingXClass(),
          fieldTextClass(),
          fieldFrameClass(className, inShell, focus),
          className,
        )}
        ref={ref}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

export {
  Input,
  InputShell,
  InputShellProvider,
  useInInputShell,
  fieldFocusRingClass,
  fieldHeightClass,
  fieldPaddingXClass,
  fieldTextClass,
  fieldFrameClass,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
