// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * PasswordInput — 全项目密码/密钥输入框的唯一实现(2026-11-30 统一)。
 *
 * 为什么要有这一份:
 *   - 此前登录表单、注册/找回密码、后台各处各画各的眼睛,尺寸/无障碍/交互不一致;
 *     其中登录表单还把切换按钮 tabIndex=-1(键盘不可达)。
 *   - Edge / WebView2 会给 type=password 注入原生 `::-ms-reveal` 眼睛,和自绘按钮叠成两个。
 *     原生按钮已在 globals.css 全局隐藏,本组件只保留唯一一枚自绘眼睛。
 *
 * 交互细节(按"优化到极致"逐条钉住):
 *   1. 按钮 type=button,永不触发所在表单提交;
 *   2. 键盘可达:普通 button 顺序,Enter/Space 原生触发;aria-pressed 同步状态;
 *   3. 点按钮不抢输入框焦点:onMouseDown preventDefault,光标不跳;
 *   4. 切换 type 后恢复选区:useLayoutEffect 按切换前的 selectionStart/End 还原,
 *      避免 Chromium 在 password ↔ text 切换时把光标推到末尾;
 *   5. 受控/非受控都支持:传 visible 走受控,否则 defaultVisible 管初始态;
 *   6. 标签必填:showLabel/hideLabel 由调用方注入 i18n 文案,组件内不写死中文/英文。
 */

import { Eye, EyeOff } from './icons/lucide-safe'
import * as React from 'react'


import { Button } from './button'
import { Input } from './input'
import { cn } from '../lib/utils'

export interface PasswordInputProps extends Omit<
  React.ComponentProps<typeof Input>,
  'type' | 'prefix' | 'suffix'
> {
  /** 密文态切换按钮的无障碍名称(必填,调用方注入 i18n) */
  showLabel: string
  /** 明文态切换按钮的无障碍名称(必填,调用方注入 i18n) */
  hideLabel: string
  /** 非受控初始是否明文(默认 false,按密码显示) */
  defaultVisible?: boolean
  /** 受控可见状态;传入后内部不再自管状态 */
  visible?: boolean
  /** 可见状态变化回调(受控/非受控都会触发) */
  onVisibleChange?: (visible: boolean) => void
  /**
   * 眼睛左侧的尾部操作节点(粘贴/清空等复合控件)。
   * 与眼睛同一右侧浮层;调用方需按操作数量同步放大 className 的 pr-*。
   */
  endAdornment?: React.ReactNode
}

interface PendingSelection {
  start: number | null
  end: number | null
  focused: boolean
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      className,
      showLabel,
      hideLabel,
      defaultVisible = false,
      visible: visibleProp,
      onVisibleChange,
      id,
      disabled,
      endAdornment,
      ...props
    },
    ref,
  ) => {
    const [uncontrolledVisible, setUncontrolledVisible] = React.useState(defaultVisible)
    const visible = visibleProp ?? uncontrolledVisible
    const inputRef = React.useRef<HTMLInputElement | null>(null)
    const pendingSelectionRef = React.useRef<PendingSelection | null>(null)

    // 合并外部 ref 与内部 ref:内部要用 selection,外部要能拿到 input 实例
    const setInputRef = React.useCallback(
      (node: HTMLInputElement | null) => {
        inputRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node
      },
      [ref],
    )

    const toggleVisible = React.useCallback(() => {
      const el = inputRef.current
      if (el) {
        pendingSelectionRef.current = {
          start: el.selectionStart,
          end: el.selectionEnd,
          focused: document.activeElement === el,
        }
      }
      const next = !visible
      if (visibleProp === undefined) setUncontrolledVisible(next)
      onVisibleChange?.(next)
    }, [onVisibleChange, visible, visibleProp])

    // type 切换会让 Chromium 重排 input 的选区;在提交渲染后把焦点/光标原样还回去。
    // 仅在切换前输入框本就聚焦时恢复焦点(用户从外部点眼睛,不该被强行聚焦)。
    React.useLayoutEffect(() => {
      const pending = pendingSelectionRef.current
      if (!pending) return
      pendingSelectionRef.current = null
      const el = inputRef.current
      if (!el || !pending.focused) return
      el.focus({ preventScroll: true })
      if (pending.start !== null && pending.end !== null) {
        try {
          el.setSelectionRange(pending.start, pending.end)
        } catch {
          /* type=email/number 等不支持选区的输入忽略即可 */
        }
      }
    }, [visible])

    return (
      <div className="relative w-full">
        <Input
          {...props}
          id={id}
          ref={setInputRef}
          type={visible ? 'text' : 'password'}
          disabled={disabled}
          className={cn('pr-10', className)}
        />
        {/* 32×32 是 @ihui/design-tokens 的图标按钮唯一尺寸;right-2 + 宽度 32 = pr-10 的 40px */}
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          {endAdornment}
          <Button
            size="icon"
            variant="icon-muted"
            type="button"
            aria-label={visible ? hideLabel : showLabel}
            aria-pressed={visible}
            aria-controls={id || undefined}
            data-testid="password-toggle"
            className="shrink-0"
            disabled={disabled}
            // 关键:阻止 mousedown 把焦点从输入框抢走,否则光标会跳到末尾
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleVisible}
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
      </div>
    )
  },
)
PasswordInput.displayName = 'PasswordInput'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
