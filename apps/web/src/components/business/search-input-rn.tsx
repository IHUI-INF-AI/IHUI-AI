// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// Web 侧的 RN 搜索输入适配壳。
//
// 目的:搜索框本体只有一份实现 —— @ihui/rn-app/components/SearchInput。
// Web 经 react-native-web 承载(Next 的 turbopack/webpack 两条腿已配 react-native→react-native-web
// 与 lucide 同名替换,见 apps/web/next.config.ts),本文件只补齐 DOM 侧两件事:
//   1) next-themes 明暗 → RN Token 的 colorScheme;
//   2) Enter 提交去重(RNW 的 onSubmitEditing 与 form submit 可能各来一次);中文 IME 组合期
//      由本壳监听底层 input 的 compositionstart/end 拦住,避免选词回车误提交。
// 组件视觉/高度/圆角/聚焦描边/清空按钮全部由共享 SearchInput 负责,web 不再维护第二套。

import * as React from 'react'
import { useTheme } from 'next-themes'
import { SearchInput as RnSearchInput } from '@ihui/rn-app/components/SearchInput'

export interface SearchInputRnProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  onFocus?: () => void
  placeholder?: string
  /** 挂载后聚焦底层 input(替代 jsx-a11y/no-autofocus 禁止的 autoFocus 属性) */
  focusOnMount?: boolean
}

export function SearchInputRn({
  value,
  onChange,
  onSubmit,
  onFocus,
  placeholder,
  focusOnMount = false,
}: SearchInputRnProps) {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  const lastSubmitAtRef = React.useRef(0)
  const composingRef = React.useRef(false)
  const lastCompositionEndAtRef = React.useRef(0)
  const wrapperRef = React.useRef<HTMLFormElement>(null)

  React.useEffect(() => setMounted(true), [])

  // 中文输入法在选词阶段按 Enter 是"确认候选词",不是"提交搜索";
  // RNW 的 onSubmitEditing 不带可靠的 isComposing,直接在底层 input 上记组合态。
  React.useEffect(() => {
    const input = wrapperRef.current?.querySelector('input')
    if (!input) return
    const handleCompositionStart = () => {
      composingRef.current = true
    }
    const handleCompositionEnd = () => {
      composingRef.current = false
      lastCompositionEndAtRef.current = Date.now()
    }
    input.addEventListener('compositionstart', handleCompositionStart)
    input.addEventListener('compositionend', handleCompositionEnd)
    return () => {
      input.removeEventListener('compositionstart', handleCompositionStart)
      input.removeEventListener('compositionend', handleCompositionEnd)
    }
  }, [mounted])

  React.useEffect(() => {
    if (!focusOnMount) return
    const id = window.setTimeout(() => {
      wrapperRef.current?.querySelector('input')?.focus()
    }, 0)
    return () => window.clearTimeout(id)
  }, [focusOnMount])

  const submit = React.useCallback(() => {
    if (composingRef.current) return
    // 选词确认那一下 Enter 的 keydown 早于 compositionend,按"刚结束组合"再挡 150ms,
    // 避免中文输入法选词时误触发搜索;真正要搜,用户再按一次回车。
    if (Date.now() - lastCompositionEndAtRef.current < 150) return
    const now = Date.now()
    if (now - lastSubmitAtRef.current < 120) return
    lastSubmitAtRef.current = now
    onSubmit?.()
  }, [onSubmit])

  return (
    <form
      ref={wrapperRef}
      role="search"
      className="p-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <RnSearchInput
        value={value}
        onChangeText={onChange}
        onSubmit={submit}
        onFocus={onFocus}
        placeholder={placeholder}
        voiceEnabled={false}
        colorScheme={mounted && resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
