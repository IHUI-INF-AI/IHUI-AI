// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 报税自动化守护(2026-12-08 立;2026-12-24 实现抽到 filing-automation-service,守护与按需接口共用)。
 * FIN_TAX_AUTOMATION=0 可关。
 */
import type { FastifyBaseLogger } from 'fastify'

import { runFinTaxAutomationOnce } from '../services/fin-accounting/filing-automation-service.js'

export { runFinTaxAutomationOnce } from '../services/fin-accounting/filing-automation-service.js'

let timer: NodeJS.Timeout | null = null
let running = false

/** 启动报税自动化守护;FIN_TAX_AUTOMATION=0 可关。 */
export function startFinTaxAutomationWorker(log: FastifyBaseLogger): boolean {
  if (process.env.FIN_TAX_AUTOMATION === '0') return false
  if (timer) return true
  const intervalMs = Math.max(
    60_000,
    Number(process.env.FIN_TAX_AUTOMATION_INTERVAL_MS ?? 6 * 3600_000),
  )
  const run = () => {
    if (running) return
    running = true
    void runFinTaxAutomationOnce(log)
      .catch((err: unknown) => log.error({ err }, 'fin tax: 自动化轮询异常'))
      .finally(() => {
        running = false
      })
  }
  run()
  timer = setInterval(run, intervalMs)
  timer.unref?.()
  log.info({ intervalMs }, 'fin tax: 报税自动化守护已启动')
  return true
}

export function stopFinTaxAutomationWorker(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

