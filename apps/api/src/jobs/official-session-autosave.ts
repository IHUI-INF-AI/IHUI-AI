// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅登录会话自动入池(2026-12-20)。
 *
 * 用户在内置浏览器里扫码登录税务/人社/医保网厅后,不必再打开业务页面触发探测:
 * 后台每 10 秒巡检一次已打开的官方页面,确认已登录就把 Cookie 与本地存储
 * 加密保存进账号池;下次会话过期或浏览器重启后自动恢复最近登录的账号。
 * 医保扫码先落到 hallEnter 欢迎页时,这里会立即点“进入个人网厅”换发业务会话并入池。
 *
 * 只读取页面内容与浏览器自身 Cookie;医保欢迎页除外,会点一次“进入个人网厅”完成登录流程;没有官方页面时为空跑。
 */
import cron, { type ScheduledTask } from 'node-cron'

import { CdpSession, listAllCdpTargets } from '../services/official-channel/cdp-client.js'
import {
  OFFICIAL_CHANNELS,
  isOfficialChannelUrl,
  type OfficialChannel,
} from '../services/official-channel/official-domains.js'
import { classifyOfficialLogin } from '../services/official-channel/profile-hints.js'
import {
  enterMedicalPersonalHallIfNeeded,
  isLoggedInOfficialPage,
} from '../services/official-channel/portal-reader.js'
import { probeHrssInPage } from '../services/official-channel/official-page-guard.js'
import { resolveHrssAccountLabelFromCookies } from '../services/official-channel/hrss-server-client.js'
import {
  bestMedicalTokenCookie,
  loadLatestOfficialSessionPayload,
  saveOfficialSessionFromTarget,
  shouldRejectStaleBrowserSave,
} from '../services/official-channel/official-session-vault.js'
import { isOfficialSessionKeepaliveLockActive } from '../services/official-channel/official-session-keepalive.js'
import { logger } from '../utils/logger.js'
import { stopScheduledTask } from './scheduled-task-control'

let task: ScheduledTask | null = null
let running = false
const lastSavedAt = new Map<string, number>()
const SAVE_THROTTLE_MS = 60_000

interface OfficialSessionAutosaveResult {
  checked: number
  saved: number
}

async function runOfficialSessionAutosaveOnce(): Promise<OfficialSessionAutosaveResult> {
  if (running) return { checked: 0, saved: 0 }
  running = true
  try {
    if (await isOfficialSessionKeepaliveLockActive()) return { checked: 0, saved: 0 }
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
        let info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
          "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 6000) }))()",
          8000,
        )
        checked += 1
        let url = info?.url || target.url
        let title = info?.title || target.title
        let text = info?.text || ''
        // 医保扫码成功后先落在 hallEnter 欢迎页,这里立即点“进入个人网厅”换发业务会话再入池
        if (
          channel === 'medical' &&
          !isLoggedInOfficialPage({ url, title, text }) &&
          /进入个人网厅/.test(text) &&
          !/personLogin|扫码登录/i.test(`${url} ${title}`)
        ) {
          const entered = await enterMedicalPersonalHallIfNeeded(session).catch(() => null)
          if (entered) {
            url = entered.url
            title = entered.title
            text = entered.text
          }
        }
        const loggedIn =
          channel === 'tax'
            ? classifyOfficialLogin({ url, title, text }) === true
            : isLoggedInOfficialPage({ url, title, text })
        if (!loggedIn) continue
        const key = `${channel}:${target.id}:${url}`
        if (Date.now() - (lastSavedAt.get(key) || 0) < SAVE_THROTTLE_MS) continue
        if (await isOfficialSessionKeepaliveLockActive()) continue
        if (channel === 'hrss') {
          // 人社页面文字命中登录特征不代表会话可用；必须通过用户信息接口认证才入池，
          // 避免把登录过期后的空壳页面/空缓存存成新账号，挤掉号池里真正的登录态。
          const probed = await probeHrssInPage(session).catch(() => null)
          if (!probed?.ok) {
            logger.info('[official-session] 人社页面认证未通过，跳过入池', {
              code: probed?.code ?? 'probe-failed',
              url: url.slice(0, 120),
            })
            continue
          }
        }
        if (channel === 'medical') {
          const latest = await loadLatestOfficialSessionPayload('medical')
          if (latest?.lastRefreshedAt) {
            const [pageOrigin, browserCookies] = await Promise.all([
              session.evaluate<number>('performance.timeOrigin', 3000).catch(() => 0),
              session.getAllCookies().catch(() => []),
            ])
            const incoming = bestMedicalTokenCookie(browserCookies, 'refresh')?.value ?? ''
            const vault = bestMedicalTokenCookie(latest.cookies, 'refresh')?.value ?? ''
            if (
              shouldRejectStaleBrowserSave({
                pageTimeOriginMs: Number(pageOrigin) || 0,
                refreshedAt: latest.lastRefreshedAt,
                incomingRefreshToken: incoming,
                vaultRefreshToken: vault,
                supersededRefreshTokenHashes: latest.supersededRefreshTokenHashes ?? [],
              })
            ) {
              logger.warn('[official-session] 页面刷新票据落后于号池，跳过旧页面回写', {
                channel,
              })
              continue
            }
          }
        }
        let accountLabel: string | undefined
        if (channel === 'hrss') {
          // 个人页与单位/法人页都可能写“经办人：李春川”，必须按官方 userType 生成区分标签，
          // 否则个人页面自动入池会覆盖单位/法人号池文件。
          const browserCookies = await session.getAllCookies().catch(() => [])
          if (browserCookies.length > 0) {
            const resolved = await resolveHrssAccountLabelFromCookies({
              cookies: browserCookies as never,
            }).catch(() => null)
            if (resolved) accountLabel = resolved
          }
        }
        const meta = await saveOfficialSessionFromTarget(channel, session, {
          url,
          title,
          text,
          accountLabel,
        })
        if (meta) {
          saved += 1
          lastSavedAt.set(key, Date.now())
          logger.info('[official-session] 已自动入池', { channel, url: url.slice(0, 120) })
        }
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
  task = cron.schedule('*/10 * * * * *', () => {
    void runOfficialSessionAutosaveOnce().catch((error: unknown) => {
      logger.warn('[official-session] 自动入池巡检失败', { err: (error as Error).message })
    })
  })
  logger.info('[official-session] 自动入池已启动（每 10 秒巡检一次）')
  setTimeout(() => {
    void runOfficialSessionAutosaveOnce().catch(() => undefined)
  }, 15_000).unref?.()
}

export function stopOfficialSessionAutosaveScheduler(): void {
  task = stopScheduledTask(task)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
