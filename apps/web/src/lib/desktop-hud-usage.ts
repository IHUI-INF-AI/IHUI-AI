// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/**
 * 真实模型用量 → 桌面统计看板(仅桌面壳生效,普通浏览器 no-op)。
 *
 * 唯一来源是后端回复流收尾处上报的 usage 帧(`UsageEvent`);这里只转发数值与模型名,
 * 不估算、不补零,成本缺报时传 null,由 Rust 侧保持「未上报」三态。
 */
import { isTauriRuntime } from './api-base-url'
import { DESKTOP_COMMANDS } from './desktop-commands'

export interface DesktopModelUsageInput {
  promptTokens: number
  completionTokens: number
  totalTokens?: number
  reasoningTokens?: number | null
  timing?: { firstTokenMs: number | null; durationMs: number } | null
  costUsd?: number | null
  model?: string | null
}

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>

let invokePromise: Promise<TauriInvoke | null> | null = null

function loadInvoke(): Promise<TauriInvoke | null> {
  if (!isTauriRuntime()) return Promise.resolve(null)
  if (!invokePromise) {
    invokePromise = import('@tauri-apps/api/core')
      .then((mod) => mod.invoke as TauriInvoke)
      .catch(() => null)
  }
  return invokePromise
}

function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** 上报一条真实模型用量;任何失败静默忽略,不影响对话主链路。 */
export async function reportDesktopModelUsage(usage: DesktopModelUsageInput): Promise<void> {
  const prompt = finiteOrNull(usage?.promptTokens)
  const completion = finiteOrNull(usage?.completionTokens)
  if (prompt === null || completion === null) return
  const invoke = await loadInvoke()
  if (!invoke) return
  try {
    await invoke(DESKTOP_COMMANDS.desktopHudModelUsageUpdate, {
      prompt,
      completion,
      total: finiteOrNull(usage.totalTokens),
      reasoning: finiteOrNull(usage.reasoningTokens),
      duration: finiteOrNull(usage.timing?.durationMs),
      first: finiteOrNull(usage.timing?.firstTokenMs),
      cost: finiteOrNull(usage.costUsd),
      model: typeof usage.model === 'string' ? usage.model.slice(0, 64) : '',
    })
  } catch {
    /* 旧桌面壳没有该命令时静默降级;对话链路继续 */
  }
}