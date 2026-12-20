// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅页面在 CDP 下操作前的公共防护:
 * 人社网厅带有 disable-devtool 探测脚本,CDP 连接后不拦截该脚本会导致页面反复跳转、
 * Runtime.evaluate 卡死。这里统一提供脚本拦截、探测脚本判定与带拦截重载后的页面读取,
 * 供保活进程与会话状态探测共用,避免两处实现漂移。
 */
import type { CdpSession } from './cdp-client.js'
import { buildHrssProbeExpression } from './official-session-keepalive-scripts.js'

export interface OfficialPageInfo {
  url: string
  title: string
  text: string
}

/** 拦截 disable-devtool 脚本请求(必须在页面重新加载前启用) */
export async function enableOfficialDevtoolGuard(session: CdpSession): Promise<void> {
  session.onEvent('Fetch.requestPaused', (params) => {
    const requestId = (params as { requestId?: string })?.requestId
    if (!requestId) return
    session.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => undefined)
  })
  await Promise.race([
    session.send('Fetch.enable', {
      patterns: [{ urlPattern: '*disable_devtool*', requestStage: 'Request' }],
    }).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])
}

export function hrssReloadUrl(tag = 'ihui_keepalive'): string {
  return `https://ggfw.jlsi.jl.gov.cn/?${tag}=${Date.now()}#/personalServices`
}

export async function readOfficialPageInfoSafe(
  session: CdpSession,
  timeoutMs = 5000,
): Promise<OfficialPageInfo | null> {
  try {
    const info = await session.evaluate<{ url?: string; title?: string; text?: string }>(
      "(() => ({ url: location.href, title: document.title, text: (document.body ? document.body.innerText : '').slice(0, 6000) }))()",
      timeoutMs,
    )
    return { url: info?.url ?? '', title: info?.title ?? '', text: info?.text ?? '' }
  } catch {
    return null
  }
}

/** 判断页面是否加载了 disable-devtool 探测脚本;页面被卡死取不到结果时返回 null */
export async function hrssHasDevtoolScript(session: CdpSession): Promise<boolean | null> {
  try {
    const value = await Promise.race([
      session.evaluate<boolean>(
        "Boolean(document.querySelector('script[src*=\"disable_devtool\"]'))",
        3000,
      ),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
    ])
    return value === true
  } catch {
    return null
  }
}

/**
 * 安装拦截并读取人社页面;若页面已经加载过探测脚本(或已被跳转循环卡死),
 * 则带拦截重新加载后再读。返回 null 表示多次尝试后页面仍不可达。
 */
export async function prepareHrssPageInfo(
  session: CdpSession,
  tag = 'ihui_keepalive',
): Promise<OfficialPageInfo | null> {
  await enableOfficialDevtoolGuard(session)
  const hasDevtoolScript = await hrssHasDevtoolScript(session)
  let info = hasDevtoolScript === false ? await readOfficialPageInfoSafe(session) : null
  if (!info) {
    await session.send('Page.navigate', { url: hrssReloadUrl(tag) }).catch(() => undefined)
    const waits = [7000, 3000, 3000]
    for (const wait of waits) {
      if (info) break
      await new Promise((resolve) => setTimeout(resolve, wait))
      info = await readOfficialPageInfoSafe(session)
    }
  }
  return info
}

/**
 * 用页面自身的加密请求做一次真实认证探测，判断人社会话是否仍有效。
 * 页面正文可能只显示个人服务入口，单靠文字无法确认登录态，必须服务器认证通过才算。
 */
export async function probeHrssInPage(
  session: CdpSession,
): Promise<{ ok: boolean; code?: string; message?: string }> {
  const result = await session.evaluate<Record<string, unknown> | null>(
    buildHrssProbeExpression(15000),
    20000,
  )
  const record = result && typeof result === 'object' ? result : {}
  const code = record.code === undefined || record.code === null ? '' : String(record.code)
  const message = typeof record.message === 'string' ? record.message.slice(0, 300) : ''
  return {
    ok: record.ok === true,
    code: code || undefined,
    message: message || undefined,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
