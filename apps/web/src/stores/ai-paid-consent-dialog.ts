// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { create } from 'zustand'
import { workspaceHostFromLastInteraction } from '@/lib/workspace-fixed-layer'

/** 平台付费模型被拦截时，AI 请求的上下文；弹窗据此预选模型并在同意后重试。 */
export interface AiPaidConsentRequest {
  providerCode?: string
  modelId?: string
  /** 一次请求需要同时授权的多个模型（如视频编排会顺序调用脚本/素材/合成模型）。 */
  requiredModels?: Array<{ providerCode: string; modelId: string }>
  /** 被拦截的 AI 回复消息 id；用户同意后派发重试事件续跑本轮。 */
  messageId?: string
  paneId?: string
  /** 非聊天流场景（如生图）同意后原地续跑的专用回调。 */
  onRetry?: () => void | Promise<void>
  /** 触发请求时所在的工作区卡片；工作区外/AI 面板为空(宿主仍按整窗居中)。 */
  container?: Element | null
}

/** 单次同意短票最多可勾选的模型数，与后端签发上限保持一致。 */
export const PAID_CONSENT_MAX_MODELS = 64

interface AiPaidConsentDialogState {
  request: AiPaidConsentRequest | null
  open: (request: AiPaidConsentRequest) => void
  close: () => void
}

export const useAiPaidConsentDialogStore = create<AiPaidConsentDialogState>((set) => ({
  request: null,
  open: (request) => set({ request }),
  close: () => set({ request: null }),
}))

const PAID_CHANNEL_NOT_AUTHORIZED = 'PAID_CHANNEL_NOT_AUTHORIZED'
const DECLINE_SUPPRESS_MS = 3000
let lastResolverDecline: { providerCode?: string; modelId?: string; at: number } | null = null

/**
 * 从流式/HTTP 错误中识别「付费通道未授权」，并弹出确认与模型选择弹窗。
 * 只识别一个错误码，不改变其他错误的既有呈现路径。
 */
export function openPaidConsentFromError(
  errorCode: string | undefined,
  info?: {
    providerCode?: string
    modelId?: string
    requiredModels?: Array<{ providerCode: string; modelId: string }>
  },
  message?: string,
  messageId?: string,
  onRetry?: () => void | Promise<void>,
): boolean {
  if (errorCode !== PAID_CHANNEL_NOT_AUTHORIZED) return false
  if (
    lastResolverDecline &&
    Date.now() - lastResolverDecline.at < DECLINE_SUPPRESS_MS &&
    (lastResolverDecline.providerCode ?? '') === (info?.providerCode ?? '') &&
    (lastResolverDecline.modelId ?? '') === (info?.modelId ?? '')
  ) {
    lastResolverDecline = null
    return true
  }
  const quoted = message?.match(/「([^」]+)」/)?.[1]
  const modelId = info?.modelId ?? quoted
  useAiPaidConsentDialogStore.getState().open({
    providerCode: info?.providerCode,
    modelId,
    requiredModels: info?.requiredModels,
    messageId,
    onRetry,
    container: workspaceHostFromLastInteraction(),
  })
  return true
}

// 运行时单次同意短票：只放内存、不落盘，仅本轮重试携带，过期自动作废。
let pendingConsent: {
  token: string
  expiresAt: number
  models: Array<{ providerCode: string; modelId: string }>
} | null = null

function modelNames(model: string): Set<string> {
  const raw = model.trim().toLowerCase()
  const names = new Set<string>()
  if (!raw) return names
  names.add(raw)
  if (raw.includes('/')) names.add(raw.slice(raw.lastIndexOf('/') + 1))
  return names
}

export function storePaidConsentToken(
  token: string,
  expiresIn: number,
  models: Array<{ providerCode: string; modelId: string }>,
): void {
  pendingConsent = {
    token,
    expiresAt: Date.now() + Math.max(30, expiresIn) * 1000,
    models,
  }
}

/** 取出并消耗本次同意票；只有票面勾选的模型才能拿到，避免跨请求复用。 */
export function takePaidConsentToken(model: string): string | undefined {
  if (!pendingConsent) return undefined
  if (Date.now() >= pendingConsent.expiresAt) {
    pendingConsent = null
    return undefined
  }
  const names = modelNames(model)
  const autoRoute = model.trim().toLowerCase() === 'auto'
  const covers = pendingConsent.models.some((entry) => {
    const allowed = modelNames(entry.modelId)
    for (const name of names) if (allowed.has(name)) return true
    return false
  })
  if (!covers && !autoRoute) return undefined
  const token = pendingConsent.token
  pendingConsent = null
  return token
}

export function clearPaidConsentToken(): void {
  pendingConsent = null
}

/**
 * 弹出运行时付费确认弹窗并等待本次同意短票：用户同意返回可用短票，
 * 拒绝/关闭/超时返回 undefined。Web 的 fetchApi 与共享 API 客户端共用此唯一入口。
 */
export function waitForPaidConsentToken(
  errorCode: string | undefined,
  info?: {
    providerCode?: string
    modelId?: string
    requiredModels?: Array<{ providerCode: string; modelId: string }>
  },
  message?: string,
): Promise<string | undefined> {
  if (typeof window === 'undefined') return Promise.resolve(undefined)
  lastResolverDecline = null
  const opened = openPaidConsentFromError(errorCode, info, message)
  if (!opened) return Promise.resolve(undefined)
  const quoted = message?.match(/「([^」]+)」/)?.[1]
  const modelId = info?.modelId ?? quoted ?? ''
  return new Promise<string | undefined>((resolve) => {
    let settled = false
    let unsubscribe: (() => void) | null = null
    const finish = (value?: string) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      unsubscribe?.()
      lastResolverDecline = value
        ? null
        : { providerCode: info?.providerCode, modelId: info?.modelId, at: Date.now() }
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(undefined), 180_000)
    const check = () => {
      if (!useAiPaidConsentDialogStore.getState().request) {
        finish(modelId ? takePaidConsentToken(modelId) : undefined)
      }
    }
    unsubscribe = useAiPaidConsentDialogStore.subscribe(check)
    check()
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
