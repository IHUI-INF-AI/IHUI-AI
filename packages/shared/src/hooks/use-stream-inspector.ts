// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import {
  clearStreamFrames,
  countStreamFrames,
  getStreamFrames,
  isStreamFrameCaptureOn,
  setStreamFrameCapture,
  type RawStreamFrame,
} from '@ihui/api-client'

/** 原始流帧列表最多渲染的帧数（完整数据仍可导出 JSONL）。 */
export const STREAM_FRAME_RENDER_CAP = 300
/** 展开帧的正文最多显示字符数。 */
export const STREAM_FRAME_RAW_PREVIEW_CAP = 2000

/** 提取当前帧集合里出现过的类型并排序。 */
export function collectStreamFrameKinds(frames: readonly RawStreamFrame[]): string[] {
  const set = new Set<string>()
  for (const frame of frames) set.add(frame.kind)
  return Array.from(set).sort()
}

/** 按类型筛选并截取最近若干帧用于渲染。 */
export function selectVisibleStreamFrames(
  frames: readonly RawStreamFrame[],
  kindFilter: string,
): readonly RawStreamFrame[] {
  const filtered = kindFilter ? frames.filter((frame) => frame.kind === kindFilter) : frames
  return filtered.slice(-STREAM_FRAME_RENDER_CAP)
}

/** 展开帧正文的超长截断统一规则。 */
export function formatStreamFrameRawPreview(raw: string): string {
  return raw.length > STREAM_FRAME_RAW_PREVIEW_CAP
    ? `${raw.slice(0, STREAM_FRAME_RAW_PREVIEW_CAP)}…`
    : raw
}

export interface UseStreamInspectorOptions {
  /** 面板是否处于可交互状态（移动端弹层隐藏时传 false）。 */
  active?: boolean
  /** 面板隐藏时是否自动关闭采集（移动端关闭即停采集）。 */
  stopCaptureOnHide?: boolean
}

export interface UseStreamInspectorResult {
  on: boolean
  frames: readonly RawStreamFrame[]
  total: number
  kindFilter: string
  setKindFilter: React.Dispatch<React.SetStateAction<string>>
  expandedSeq: number | null
  setExpandedSeq: React.Dispatch<React.SetStateAction<number | null>>
  kinds: string[]
  visibleFrames: readonly RawStreamFrame[]
  toggle: () => void
  clear: () => void
}

/**
 * 原始 SSE 流帧检查器跨端共享状态：采集开关、500ms 快照轮询、类型筛选、
 * 展开态与清空动作统一收在这里，Web 面板与移动端弹层只保留各自 UI。
 */
export function useStreamInspector(
  options: UseStreamInspectorOptions = {},
): UseStreamInspectorResult {
  const { active = true, stopCaptureOnHide = false } = options
  const [on, setOn] = React.useState(false)
  const [frames, setFrames] = React.useState<readonly RawStreamFrame[]>([])
  const [total, setTotal] = React.useState(0)
  const [kindFilter, setKindFilter] = React.useState('')
  const [expandedSeq, setExpandedSeq] = React.useState<number | null>(null)

  const refresh = React.useCallback(() => {
    setFrames(getStreamFrames())
    setTotal(countStreamFrames())
  }, [])

  React.useEffect(() => {
    if (!active) return
    setOn(isStreamFrameCaptureOn())
    refresh()
    return () => {
      if (stopCaptureOnHide) setStreamFrameCapture(false)
    }
  }, [active, stopCaptureOnHide, refresh])

  // 采集开启时每 500ms 拉一次快照（环形缓冲只读，无需订阅机制）
  React.useEffect(() => {
    if (!active || !on) return
    refresh()
    const timer = setInterval(refresh, 500)
    return () => clearInterval(timer)
  }, [active, on, refresh])

  const kinds = React.useMemo(() => collectStreamFrameKinds(frames), [frames])
  const visibleFrames = React.useMemo(
    () => selectVisibleStreamFrames(frames, kindFilter),
    [frames, kindFilter],
  )

  const toggle = React.useCallback(() => {
    const next = !isStreamFrameCaptureOn()
    setStreamFrameCapture(next)
    setOn(next)
    if (!next) refresh()
  }, [refresh])

  const clear = React.useCallback(() => {
    clearStreamFrames()
    setFrames([])
    setTotal(0)
    setKindFilter('')
    setExpandedSeq(null)
  }, [])

  return {
    on,
    frames,
    total,
    kindFilter,
    setKindFilter,
    expandedSeq,
    setExpandedSeq,
    kinds,
    visibleFrames,
    toggle,
    clear,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
