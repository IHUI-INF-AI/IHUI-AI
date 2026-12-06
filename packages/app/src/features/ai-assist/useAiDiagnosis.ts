// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 诊断状态机(2026-12-06,O45):三端共用的「已登录自动诊断 / 未登录匿名 /
 * 失败可重试」逻辑。fetcher 由宿主注入(web 用 fetchApi,RN 用自家 client),
 * hook 自身不 import 任何网络或存储实现,单测可直接喂桩函数。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AI_ASSIST_CHANNELS,
  type AiAssistChannel,
  type AiAssistContext,
  type AiAssistDiagnosis,
} from '@ihui/types/ai-assist'

export type AiDiagnoseRequest = {
  channel: AiAssistChannel
  errorCode?: string
  message?: string
  locale?: string
  occurredAt: string
}

export type AiDiagnoseFetcher = (req: AiDiagnoseRequest) => Promise<AiAssistDiagnosis | null>

export type AiDiagnosisState =
  | { kind: 'anonymous' }
  | { kind: 'loading' }
  | { kind: 'ready'; diagnosis: AiAssistDiagnosis }
  | { kind: 'failed' }

/** 从 HTML lang / 宿主语言标签收窄到受控五语(未知不猜,交后端默认)。 */
export function normalizeAssistLocale(raw: string | undefined): string | undefined {
  const locales = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
  return raw && (locales as readonly string[]).includes(raw) ? raw : undefined
}

export function isValidAssistChannel(value: string): value is AiAssistChannel {
  return (AI_ASSIST_CHANNELS as readonly string[]).includes(value)
}

/**
 * 已登录自动诊断一次;ctx 签名变化(换了错误)才重跑;未登录恒 anonymous。
 * occurredAt 缺省由调用方在挂载时补,本 hook 不伪造时间。
 */
export function useAiDiagnosis(opts: {
  ctx: AiAssistContext
  enabled: boolean
  fetcher: AiDiagnoseFetcher
  locale?: string
}): { state: AiDiagnosisState; retry: () => void } {
  const { ctx, enabled, fetcher, locale } = opts
  const [state, setState] = useState<AiDiagnosisState>({ kind: 'anonymous' })
  const attemptedRef = useRef(false)
  const signature = `${ctx.channel}|${ctx.errorCode ?? ''}|${ctx.errorText ?? ''}`
  const occurredAt = ctx.occurredAt ?? ''

  const run = useCallback(async () => {
    setState({ kind: 'loading' })
    try {
      const diagnosis = await fetcher({
        channel: ctx.channel,
        errorCode: ctx.errorCode?.slice(0, 64),
        message: ctx.errorText?.slice(0, 500),
        locale: normalizeAssistLocale(locale),
        occurredAt: occurredAt || new Date().toISOString(),
      })
      if (!diagnosis || typeof diagnosis.causeCode !== 'string') {
        setState({ kind: 'failed' })
        return
      }
      setState({ kind: 'ready', diagnosis })
    } catch {
      setState({ kind: 'failed' })
    }
  }, [ctx.channel, ctx.errorCode, ctx.errorText, fetcher, locale, occurredAt])

  useEffect(() => {
    attemptedRef.current = false
  }, [signature])

  useEffect(() => {
    if (!enabled) {
      setState({ kind: 'anonymous' })
      return
    }
    if (attemptedRef.current) return
    attemptedRef.current = true
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 重跑判据是 signature,不是对象身份
  }, [enabled, signature, run])

  return { state, retry: () => void run() }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
