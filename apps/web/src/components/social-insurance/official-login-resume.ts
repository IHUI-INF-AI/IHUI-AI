// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { errorMessageOr } from '@ihui/shared/utils/error-messages'

/**
 * 个人停保官方网厅的登录续办判据。
 * 登录失败只允许在“尚未进入提交阶段”时自动续办；一旦提示可能已提交，绝不自动重试。
 */

export type OfficialPortalKey = 'hrss' | 'medical'

interface OfficialChannelSessionLike {
  loggedIn?: boolean | null
  /** 会话由服务端号池托管（可能是个人网厅会话），不代表单位网厅已登录 */
  poolManaged?: boolean
  /** 单位网厅登录态：只有真实登录了单位网厅页面才为 true */
  unitLoggedIn?: boolean | null
}

interface OfficialSessionLike {
  channels?: Partial<Record<string, OfficialChannelSessionLike>>
}

const COMMITTED_RE = /提交结果待核实|可能已经提交|申请可能已经提交|核实办理结果/
const LOGIN_RE =
  /未登录|登录页|登录失效|登录已过期|官方网厅登录失效|扫码登录|没有已登录|请先.{0,12}登录|session_missing/i

export function isPreCommitLoginFailure(err: unknown): boolean {
  const message = errorMessageOr(err, typeof err === 'string' ? err : String(err ?? ''))
  if (COMMITTED_RE.test(message)) return false
  return LOGIN_RE.test(message)
}

export function neededPortalChannels(channels: readonly string[]): OfficialPortalKey[] {
  const result: OfficialPortalKey[] = []
  for (const channel of channels) {
    if ((channel === 'hrss' || channel === 'medical') && !result.includes(channel)) {
      result.push(channel)
    }
  }
  return result
}

export function arePortalChannelsLoggedIn(
  session: OfficialSessionLike | null | undefined,
  channels: readonly string[],
): boolean {
  const needed = neededPortalChannels(channels)
  if (needed.length === 0) return true
  return needed.every((channel) => session?.channels?.[channel]?.loggedIn === true)
}

export function missingPortalChannels(
  session: OfficialSessionLike | null | undefined,
  channels: readonly string[],
): OfficialPortalKey[] {
  return neededPortalChannels(channels).filter(
    (channel) => session?.channels?.[channel]?.loggedIn !== true,
  )
}

/**
 * 单位网厅登录态：只认服务端判定“真实打开了已登录的单位网厅页面”（unitLoggedIn）。
 * 号池托管的个人网厅会话(loggedIn=true, poolManaged=true)不能当成单位已登录。
 */
export function areUnitPortalChannelsLoggedIn(
  session: OfficialSessionLike | null | undefined,
  channels: readonly string[],
): boolean {
  return neededPortalChannels(channels).every(
    (channel) => session?.channels?.[channel]?.unitLoggedIn === true,
  )
}