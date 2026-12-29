// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅登录页打开入口。
 *
 * 只复用智汇AI桌面端内置停靠浏览器的现有调试端口，绝不新开独立浏览器窗口。
 * 人社/税务官方登录仍需用户本人在内置页面完成官方认证，CLI 负责打开页面并轮询入池。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { listAllCdpTargets, openCdpTarget } from './cdp-client.js'
import { isOfficialChannelUrl, type OfficialChannel } from './official-domains.js'

/**
 * 桌面端 URL 收件箱兜底：桌面端未开 CDP 调试口时，仍把官方登录页投进智汇AI
 * 自己的内置停靠浏览器（default_browser.rs 的 url-inbox 轮询会消费它）。
 * 绝不交给豆包内置浏览器或系统默认浏览器，避免登录态落入错误的 Cookie 罐。
 */
export function enqueueDesktopUrlInbox(url: string): boolean {
  const localAppData = process.env.LOCALAPPDATA || process.env.HOME
  if (!localAppData) return false
  const dir = join(localAppData, 'com.ihui.desktop', 'url-inbox')
  try {
    mkdirSync(dir, { recursive: true })
    const stamp = Date.now()
    const name = `${stamp}-${process.pid}-url.ihui-url`
    writeFileSync(join(dir, name), url, 'utf8')
    return true
  } catch {
    return false
  }
}

const OFFICIAL_LOGIN_URLS: Record<OfficialChannel, string> = {
  medical: 'https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin',
  hrss: 'https://ggfw.jlsi.jl.gov.cn/#/index',
  tax: 'https://etax.jilin.chinatax.gov.cn:8443/',
}

interface OfficialLoginOpenResult {
  channel: OfficialChannel
  opened: boolean
  reused: boolean
  url: string
  message: string
}

export async function openOfficialLoginPage(
  channel: OfficialChannel,
): Promise<OfficialLoginOpenResult> {
  const existing = (await listAllCdpTargets().catch(() => [])).find(
    (item) => item.type === 'page' && isOfficialChannelUrl(channel, item.url),
  )
  if (existing) {
    return {
      channel,
      opened: true,
      reused: true,
      url: existing.url || OFFICIAL_LOGIN_URLS[channel],
      message: '官方页面已在内置浏览器打开，请直接在现有标签页完成登录',
    }
  }
  const created = await openCdpTarget(OFFICIAL_LOGIN_URLS[channel]).catch(() => null)
  if (!created) {
    if (enqueueDesktopUrlInbox(OFFICIAL_LOGIN_URLS[channel])) {
      return {
        channel,
        opened: true,
        reused: false,
        url: OFFICIAL_LOGIN_URLS[channel],
        message: '已通过桌面端 URL 收件箱投递到智汇AI内置浏览器，请在该标签页完成官方登录',
      }
    }
    return {
      channel,
      opened: false,
      reused: false,
      url: OFFICIAL_LOGIN_URLS[channel],
      message: '未连接到智汇AI内置浏览器，请确认桌面端已启动并登录；本命令不会新开独立浏览器窗口',
    }
  }
  return {
    channel,
    opened: true,
    reused: false,
    url: created.url || OFFICIAL_LOGIN_URLS[channel],
    message: '已在智汇AI内置浏览器打开官方登录页，请在该标签页完成官方登录',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
