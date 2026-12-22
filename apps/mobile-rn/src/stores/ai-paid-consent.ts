// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { create } from 'zustand'

export interface PaidConsentModel {
  providerCode: string
  modelId: string
}

/** 平台付费模型被拦截时，AI 请求的上下文；弹窗据此预选模型并在同意后原地重试。 */
export interface AiPaidConsentRequest {
  providerCode?: string
  modelId?: string
  requiredModels?: PaidConsentModel[]
  message?: string
  onRetry?: () => void | Promise<void>
}

interface AiPaidConsentState {
  request: AiPaidConsentRequest | null
  open: (request: AiPaidConsentRequest) => void
  close: () => void
}

export const useAiPaidConsentStore = create<AiPaidConsentState>((set) => ({
  request: null,
  open: (request) => set({ request }),
  close: () => set({ request: null }),
}))

const PAID_CHANNEL_NOT_AUTHORIZED = 'PAID_CHANNEL_NOT_AUTHORIZED'

export function openPaidConsentFromError(
  errorCode: string | undefined,
  info?: { providerCode?: string; modelId?: string; requiredModels?: PaidConsentModel[] },
  message?: string,
  onRetry?: () => void | Promise<void>,
): boolean {
  if (errorCode !== PAID_CHANNEL_NOT_AUTHORIZED) return false
  const quoted = message?.match(/「([^」]+)」/)?.[1]
  const modelId = info?.modelId ?? quoted
  useAiPaidConsentStore.getState().open({
    providerCode: info?.providerCode,
    modelId,
    requiredModels: info?.requiredModels,
    message,
    onRetry,
  })
  return true
}

let pendingConsent: {
  token: string
  expiresAt: number
  models: PaidConsentModel[]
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
  models: PaidConsentModel[],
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
 * 拒绝/关闭/超时返回 undefined。共享 API 客户端与聊天流共用此唯一入口。
 */
export function waitForPaidConsentToken(
  errorCode: string | undefined,
  info?: { providerCode?: string; modelId?: string; requiredModels?: PaidConsentModel[] },
  message?: string,
): Promise<string | undefined> {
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
      clearTimeout(timer)
      unsubscribe?.()
      resolve(value)
    }
    const timer = setTimeout(() => finish(undefined), 180_000)
    const check = () => {
      if (!useAiPaidConsentStore.getState().request) {
        finish(modelId ? takePaidConsentToken(modelId) : undefined)
      }
    }
    unsubscribe = useAiPaidConsentStore.subscribe(check)
    check()
  })
}
