// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 豆包风控验证自动派单(2026-12-29 立)。
 *
 * 豆包上游在账号触发风控时会在响应头带 `bdturing-verify` 或
 * `x-vc-bdturing-parameters`(字节验证中心参数),或者 SSE 里抛 710022004。
 * 不处理会持续累积风控直至封号。这里把参数非阻塞派给 ai-service,
 * 由它用项目自有浏览器打开豆包网页自动完成滑块验证;这里绝不 await 阻塞
 * 用户请求,失败只记日志,下轮请求再触发。
 */
import { config } from '../config/index.js'
import { buildInternalCallHeaders } from '../utils/internal-call-headers.js'
import { logger } from '../utils/logger.js'

const recentDispatchAt = new Map<string, number>()
const DISPATCH_DEDUPE_MS = 45_000

export interface DoubaoVerifyTarget {
  id: string
  providerCode?: string | null
}

/** 从上游响应头提取豆包验证参数;没有风控头返回 null。 */
export function extractDoubaoVerifyData(headers: Headers | null | undefined): string | null {
  if (!headers) return null
  const bdTuring = headers.get('bdturing-verify') || headers.get('bdturing-verify-param')
  if (bdTuring && bdTuring.trim()) return bdTuring.trim()
  const vcParams = headers.get('x-vc-bdturing-parameters')
  if (vcParams && vcParams.trim()) return vcParams.trim()
  return null
}

/** 非阻塞派发一次豆包滑块验证;返回是否真的发出了请求。 */
export function scheduleDoubaoVerify(
  target: DoubaoVerifyTarget,
  source: string,
  opts?: { verifyData?: string | null; triggerMessage?: boolean; force?: boolean },
): boolean {
  if (String(target.providerCode || '').toLowerCase() !== 'doubao') return false
  const now = Date.now()
  const last = recentDispatchAt.get(target.id) || 0
  if (!opts?.force && !opts?.verifyData && now - last < DISPATCH_DEDUPE_MS) return false
  recentDispatchAt.set(target.id, now)
  if (recentDispatchAt.size > 2000) {
    for (const [k, t] of recentDispatchAt) {
      if (now - t > DISPATCH_DEDUPE_MS * 4) recentDispatchAt.delete(k)
    }
  }
  void (async () => {
    try {
      const headers = await buildInternalCallHeaders({
        scope: 'checkin-pool',
        legacySecret: config.AI_CALLBACK_SECRET || null,
        extra: { 'Content-Type': 'application/json' },
      })
      if (!headers) {
        logger.warn('[doubao-verify] 无法签发内部票据,跳过自动验证', {
          source,
          accountId: target.id,
        })
        return
      }
      const url = `${config.AI_SERVICE_URL.replace(/\/+$/, '')}/internal/checkin/doubao-verify`
      const resp = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          poolAccountId: target.id,
          verifyData: opts?.verifyData || null,
          triggerMessage: opts?.triggerMessage ?? true,
          timeoutSec: 90,
        }),
        signal: AbortSignal.timeout(100_000),
      })
      const text = await resp.text().catch(() => '')
      let data: Record<string, unknown> | null = null
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : null
      } catch {
        data = null
      }
      if (!resp.ok) {
        logger.warn('[doubao-verify] 自动验证调用失败', {
          source,
          accountId: target.id,
          status: resp.status,
          body: text.slice(0, 200),
        })
        return
      }
      logger.info('[doubao-verify] 自动验证结果', {
        source,
        accountId: target.id,
        ok: data?.ok,
        status: data?.status,
        detail: data?.detail,
      })
    } catch (err) {
      logger.warn('[doubao-verify] 自动验证派发异常', {
        source,
        accountId: target.id,
        err: err instanceof Error ? err.message : String(err),
      })
    }
  })()
  return true
}

/** 从错误文本里识别豆包 710022004(人机验证)并兜底派发(无响应头参数时走消息触发)。 */
export function maybeScheduleVerifyFromDoubaoError(
  target: DoubaoVerifyTarget,
  message: string,
  source: string,
): boolean {
  if (!/710022004/.test(message)) return false
  return scheduleDoubaoVerify(target, source, { verifyData: null, triggerMessage: true })
}
