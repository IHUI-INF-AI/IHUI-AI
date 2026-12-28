import { isLocale } from '@ihui/types'
import { type AiAssistChannel, type AiAssistDiagnosis } from '@ihui/types/ai-assist'

type AiDiagnoseRequest = {
  channel: AiAssistChannel
  errorCode?: string
  message?: string
  locale?: string
  occurredAt: string
}

type AiDiagnoseFetcher = (req: AiDiagnoseRequest) => Promise<AiAssistDiagnosis | null>

type AiDiagnosisState =
  | { kind: 'anonymous' }
  | { kind: 'loading' }
  | { kind: 'ready'; diagnosis: AiAssistDiagnosis }
  | { kind: 'failed' }

/** 从 HTML lang / 宿主语言标签收窄到受控五语(未知不猜,交后端默认)。 */
function normalizeAssistLocale(raw: string | undefined): string | undefined {
  return raw && isLocale(raw) ? raw : undefined
}

/**
 * 已登录自动诊断一次;ctx 签名变化(换了错误)才重跑;未登录恒 anonymous。
 * occurredAt 缺省由调用方在挂载时补,本 hook 不伪造时间。
 */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
