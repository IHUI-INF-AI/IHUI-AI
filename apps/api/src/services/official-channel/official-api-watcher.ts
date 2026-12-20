// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅数据接口后台常驻监听（2026-12-20）。
 *
 * 之前只有 portal-reader 在查业务时才临时开抓包，用户自己在内置浏览器里点网厅
 * （医保个人网厅、人社、电子税务局）产生的真实接口完全落不了盘，目录文件一直为空。
 * 这里每隔 20 秒扫描桌面端所有 WebView2 CDP 端口（9333-9340 + 调试端口文件），
 * 发现官方页面就挂上 Network 监听，把接口地址、方法、查询参数名、请求/响应字段名
 * 自动沉淀到 official-api-catalog.json。只存字段结构，不存任何返回值或票据。
 */
import { CdpSession, listCdpTargets } from './cdp-client'
import { startOfficialApiCapture, type OfficialApiCapture } from './official-api-catalog'
import { officialChannelOfUrl, type OfficialChannel } from './official-domains'

const POLL_INTERVAL_MS = 20_000

interface Attachment {
  channel: OfficialChannel
  session: CdpSession
  capture: OfficialApiCapture
}

let pollTimer: NodeJS.Timeout | null = null
let pollInFlight = false
const attachments = new Map<string, Attachment>()

function attachmentKey(port: number | undefined, id: string): string {
  return `${port ?? 0}:${id}`
}

async function detach(key: string): Promise<void> {
  const entry = attachments.get(key)
  if (!entry) return
  attachments.delete(key)
  await entry.capture.stop().catch(() => undefined)
  entry.session.close()
}

async function scanOnce(): Promise<void> {
  const targets = await listCdpTargets()
  const activeKeys = new Set<string>()
  for (const target of targets) {
    if (target.type !== 'page') continue
    const channel = officialChannelOfUrl(target.url)
    if (!channel) continue
    const key = attachmentKey(target.port, target.id)
    const existing = attachments.get(key)
    if (existing) {
      if (existing.channel === channel && existing.session.isOpen()) {
        activeKeys.add(key)
        continue
      }
      await detach(key)
    }
    try {
      const session = await CdpSession.open(target)
      const capture = await startOfficialApiCapture(session, channel)
      attachments.set(key, { channel, session, capture })
      activeKeys.add(key)
    } catch {
      // 页面正在跳转/关闭时连接失败很正常，下一轮再试
    }
  }
  for (const key of [...attachments.keys()]) {
    const entry = attachments.get(key)
    if (!activeKeys.has(key) || !entry?.session.isOpen()) await detach(key)
  }
}

async function poll(): Promise<void> {
  if (pollInFlight) return
  pollInFlight = true
  try {
    await scanOnce()
  } catch {
    // 扫描失败不影响已连接目标，下一轮继续
  } finally {
    pollInFlight = false
  }
}

export function startOfficialApiWatcher(): void {
  if (pollTimer) return
  void poll()
  pollTimer = setInterval(() => {
    void poll()
  }, POLL_INTERVAL_MS)
  pollTimer.unref?.()
}

export async function stopOfficialApiWatcher(): Promise<void> {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  await Promise.all([...attachments.keys()].map((key) => detach(key)))
}

/** 诊断用：当前已挂上监听的目标数与端口 */
export function officialApiWatcherSnapshot(): {
  attached: Array<{ key: string; channel: OfficialChannel; open: boolean }>
  running: boolean
} {
  return {
    running: Boolean(pollTimer),
    attached: [...attachments.entries()].map(([key, entry]) => ({
      key,
      channel: entry.channel,
      open: entry.session.isOpen(),
    })),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
