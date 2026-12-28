// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { copyTextToClipboard } from '@/lib/clipboard'

function useTimedFlash<T>(resetMs: number) {
  const [value, setValue] = React.useState<T | null>(null)
  const timerRef = React.useRef<number | null>(null)

  const reset = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setValue(null)
  }, [])

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  const flash = React.useCallback(
    (next: T) => {
      setValue(next)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        setValue(null)
      }, resetMs)
    },
    [resetMs],
  )

  return { value, flash, reset }
}

/**
 * 复制文本并短暂展示「已复制」反馈。
 *
 * 统一走共享的 copyTextToClipboard（现代剪贴板接口 + 旧浏览器降级），
 * 并把回退定时器的清理收进本 Hook，避免各组件重复写一份状态与定时器。
 */
export function useCopyFeedback(
  resetMs = 1500,
  writeText: (text: string) => Promise<boolean> | boolean = copyTextToClipboard,
) {
  const { value, flash, reset } = useTimedFlash<true>(resetMs)
  const copied = value === true
  const markCopied = React.useCallback(() => flash(true), [flash])

  const copy = React.useCallback(
    async (text: string): Promise<boolean> => {
      const ok = await writeText(text)
      if (!ok) return false
      markCopied()
      return true
    },
    [markCopied, writeText],
  )

  return { copied, copy, reset, markCopied }
}

/**
 * 按条目标识展示复制反馈（同一列表里多条内容各自有独立「已复制」状态）。
 */
export function useKeyedCopyFeedback<K extends string | number = string>(
  resetMs = 1500,
  writeText: (text: string) => Promise<boolean> | boolean = copyTextToClipboard,
) {
  const { value: copiedKey, flash, reset } = useTimedFlash<K>(resetMs)
  const markCopied = React.useCallback((key: K) => flash(key), [flash])

  const copy = React.useCallback(
    async (key: K, text: string): Promise<boolean> => {
      const ok = await writeText(text)
      if (!ok) return false
      markCopied(key)
      return true
    },
    [markCopied, writeText],
  )

  return { copiedKey, copy, reset, markCopied }
}
