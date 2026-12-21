// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { reportAgentControlCapability, reportAgentControlResult } from '@ihui/api-client'
import type { AgentActionResponse, AgentControlCapability } from '@ihui/types'
import {
  withRespondedIdentity,
  type AgentActionSelfIdentity,
  type AssignmentTokenLedger,
} from '@ihui/shared/utils/agent-action-addressing'

/** 安全上报本端可执行能力：接口失败或异常只告警，不影响主流程。 */
export async function reportCapabilitySafely(
  payload: AgentControlCapability,
  logPrefix: string,
): Promise<void> {
  try {
    const res = await reportAgentControlCapability(payload)
    if (!res.success) console.warn(`[${logPrefix}] agent-control capability report failed`)
  } catch (err) {
    console.warn(`[${logPrefix}] agent-control capability report error:`, err)
  }
}

/** 安全回传动作结果：补齐已派发回执身份，接口失败或异常只告警。 */
export async function reportResultSafely(
  response: AgentActionResponse,
  ledger: AssignmentTokenLedger,
  self: AgentActionSelfIdentity,
  logPrefix: string,
): Promise<void> {
  const payload = withRespondedIdentity(response, ledger, self)
  try {
    const res = await reportAgentControlResult(payload)
    if (!res.success) console.warn(`[${logPrefix}] agent-control result report failed`)
  } catch (err) {
    console.warn(`[${logPrefix}] agent-control result report error:`, err)
  }
}

/** 构造已销毁即跳过的能力上报处理器：每次上报前检查宿主是否已销毁。 */
export function makeAgentCapabilityReporter(
  isDisposed: () => boolean,
  reportCapability: () => Promise<void>,
): () => void {
  return () => {
    if (isDisposed()) return
    void reportCapability()
  }
}
