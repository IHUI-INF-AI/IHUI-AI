// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅登录会话自动入池(2026-12-20)。
 *
 * 用户在内置浏览器里扫码登录税务/人社/医保网厅后,不必再打开业务页面触发探测:
 * 后台每 2 分钟巡检一次已打开的官方页面,确认已登录就把 Cookie 与本地存储
 * 加密保存进账号池;下次会话过期或浏览器重启后自动恢复最近登录的账号。
 *
 * 只读取页面内容与浏览器自身 Cookie,不点击、不填表、不提交;没有官方页面时为空跑。
 */
import cron, { type ScheduledTask } from 'node-cron'

import { CdpSession, listAllCdpTargets } from '../services/official-channel/cdp-client.js'
import {
  OFFICIAL_CHANNELS,
  isOfficialChannelUrl,
  type OfficialChannel,
} from '../services/official-channel/official-domains.js'
import { classifyOfficialLogin } from '../services/official-channel/profile-hints.js'
import { isLoggedInOfficialPage } from '../services/official-channel/portal-reader.js'
import { saveOfficialSessionFromTarget } from '../services/official-channel/official-session-vault.js'
import { logger } from '../utils/logger.js'
import { stopScheduledTask } from './scheduled-task-control'

let task: ScheduledTask | null = null
let running = false

export interface OfficialSessionAutosaveResult {
  checked: number
  saved: number
}

export async function runOfficialSessionAutosaveOnce(): Promise<OfficialSessionAutosaveResult> {
  if (running) return { checked: 0, saved: 0 }
  running = true
  try {
    const targets = (await listAllCdpTargets().catch(() => [])).filter(
      (target) =>
        target.type === 'page' &&
        OFFICIAL_CHANNELS.some((channel) => isOfficialChannelUrl(channel, target.url)),
    )
    let checked = 0
    let saved = 0
    for (const target of targets.slice(0, 12)) {
      const channel = OFFICIAL_CHANNELS.find((item): item is OfficialChannel =>
        isOfficialChannelUrl(item, target.url),
      )
      if (!channel) continue
      let session: CdpSession | null = null
      try {
        session = await CdpSession.open(target)
        const info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
          "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 6000) }))()",
          8000,
        )
        checked += 1
        const url = info?.url || target.url
        const title = info?.title || target.title
        const text = info?.text || ''
        const loggedIn =
          channel === 'tax'
            ? classifyOfficialLogin({ url, title, text }) === true
            : isLoggedInOfficialPage({ url, title, text })
        if (!loggedIn) continue
        const meta = await saveOfficialSessionFromTarget(channel, session, { url, title, text })
        if (meta) saved += 1
      } catch {
        // 单个页面不可达或正在跳转不影响其他页面
      } finally {
        session?.close()
      }
    }
    return { checked, saved }
  } finally {
    running = false
  }
}

export function startOfficialSessionAutosaveScheduler(): void {
  if (String(process.env.ENABLE_OFFICIAL_SESSION_AUTOSAVE || '').toLowerCase() === 'false') {
    logger.info('[official-session] 自动入池已按环境变量禁用')
    return
  }
  if (task) return
  task = cron.schedule('*/2 * * * *', () => {
    void runOfficialSessionAutosaveOnce().catch((error: unknown) => {
      logger.warn('[official-session] 自动入池巡检失败', { err: (error as Error).message })
    })
  })
  logger.info('[official-session] 自动入池已启动（每 2 分钟巡检一次）')
  setTimeout(() => {
    void runOfficialSessionAutosaveOnce().catch(() => undefined)
  }, 15_000).unref?.()
}

export function stopOfficialSessionAutosaveScheduler(): void {
  task = stopScheduledTask(task)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
