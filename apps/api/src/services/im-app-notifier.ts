// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IM 应用内消息发送（不依赖群机器人 webhook）。
 *
 * 为什么需要这一层：钉钉/飞书/企微的自定义群机器人都必须在各自客户端里手动建群、
 * 手动添加机器人，网页控制台无法直接生成 webhook；但三家自建应用的凭据已经在生产 env 中。
 * 因此这里走“应用发消息”而不是“群机器人”：
 *  - 钉钉：企业内部机器人单聊 oToMessages/batchSend（robotCode=AppKey）
 *  - 飞书：应用机器人 im/v1/messages（默认按邮箱投递，避免依赖通讯录权限）
 *  - 企微：自建应用 message/send（需要把本机出口 IP 加入企业可信 IP）
 *
 * 收件人从 GEN_APP_IM_* 读取；未配置时如实返回 not_configured，不伪装成功。
 */

import { env } from 'node:process'
import { logger } from '../utils/logger.js'

const REQUEST_TIMEOUT_MS = 10_000

export type ImAppProvider = 'dingtalk' | 'feishu' | 'wechat'
export interface ImAppResult {
  ok: boolean
  error?: string
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    const text = await res.text()
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      throw new Error(`响应非 JSON: ${text.slice(0, 160)}`)
    }
    if (!res.ok) {
      const msg =
        (json as { msg?: unknown; errmsg?: unknown })?.msg ?? (json as { errmsg?: unknown })?.errmsg
      throw new Error(`HTTP ${res.status}: ${typeof msg === 'string' ? msg : text.slice(0, 160)}`)
    }
    return json
  } finally {
    clearTimeout(timer)
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function splitIds(raw: string | undefined): string[] {
  return String(raw ?? '')
    .split(/[,，\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

/** 钉钉企业内部机器人单聊；robotCode 用应用 AppKey（实测可用）。 */
async function sendDingtalk(content: string): Promise<ImAppResult> {
  const appKey = env.DINGTALK_APP_KEY?.trim() || env.DINGTALK_APPKEY?.trim()
  const appSecret = env.DINGTALK_APP_SECRET?.trim() || env.DINGTALK_APPSECRET?.trim()
  const userIds = splitIds(env.GEN_APP_IM_DINGTALK_USER_IDS)
  if (!appKey || !appSecret || userIds.length === 0) {
    return {
      ok: false,
      error: 'not_configured: DINGTALK_APP_KEY/SECRET 或 GEN_APP_IM_DINGTALK_USER_IDS',
    }
  }
  try {
    const tokenResp = asRecord(
      await fetchJson(
        `https://oapi.dingtalk.com/gettoken?appkey=${encodeURIComponent(appKey)}&appsecret=${encodeURIComponent(appSecret)}`,
      ),
    )
    if (Number(tokenResp.errcode) !== 0 || typeof tokenResp.access_token !== 'string') {
      return { ok: false, error: `dingtalk_token:${String(tokenResp.errcode ?? 'unknown')}` }
    }
    const resp = asRecord(
      await fetchJson('https://api.dingtalk.com/v1.0/robot/oToMessages/batchSend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-acs-dingtalk-access-token': tokenResp.access_token,
        },
        body: JSON.stringify({
          robotCode: appKey,
          userIds,
          msgKey: 'sampleText',
          msgParam: JSON.stringify({ content }),
        }),
      }),
    )
    // 成功响应没有 errcode，只有 processQueryKey；有 invalidStaffIdList 时如实标失败
    const invalid = Array.isArray(resp.invalidStaffIdList)
      ? resp.invalidStaffIdList.filter(Boolean)
      : []
    if (invalid.length > 0) {
      return { ok: false, error: `dingtalk_invalid_user:${invalid.join(',')}` }
    }
    return resp.processQueryKey ? { ok: true } : { ok: false, error: 'dingtalk_no_process_key' }
  } catch (e) {
    return {
      ok: false,
      error: `dingtalk_call_failed:${e instanceof Error ? e.message : String(e)}`,
    }
  }
}

/** 飞书应用机器人发消息；默认按邮箱投递，避开 contact 权限申请。 */
async function sendFeishu(content: string): Promise<ImAppResult> {
  const appId = env.FEISHU_APP_ID?.trim()
  const appSecret = env.FEISHU_APP_SECRET?.trim()
  const receiveId = env.GEN_APP_IM_FEISHU_RECEIVE_ID?.trim()
  const receiveIdType = (env.GEN_APP_IM_FEISHU_RECEIVE_ID_TYPE?.trim() || 'email').toLowerCase()
  if (!appId || !appSecret || !receiveId) {
    return {
      ok: false,
      error: 'not_configured: FEISHU_APP_ID/SECRET 或 GEN_APP_IM_FEISHU_RECEIVE_ID',
    }
  }
  try {
    const tokenResp = asRecord(
      await fetchJson('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
      }),
    )
    if (Number(tokenResp.code) !== 0 || typeof tokenResp.tenant_access_token !== 'string') {
      return { ok: false, error: `feishu_token:${String(tokenResp.code ?? 'unknown')}` }
    }
    const resp = asRecord(
      await fetchJson(
        `https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=${encodeURIComponent(receiveIdType)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenResp.tenant_access_token}`,
          },
          body: JSON.stringify({
            receive_id: receiveId,
            msg_type: 'text',
            content: JSON.stringify({ text: content }),
          }),
        },
      ),
    )
    return Number(resp.code) === 0
      ? { ok: true }
      : { ok: false, error: `feishu:${String(resp.code)}:${String(resp.msg ?? '')}` }
  } catch (e) {
    return { ok: false, error: `feishu_call_failed:${e instanceof Error ? e.message : String(e)}` }
  }
}

/** 企微自建应用发消息；需要本机出口 IP 已在应用“企业可信 IP”内。 */
async function sendWecom(content: string): Promise<ImAppResult> {
  const corpId = env.WECOM_CORP_ID?.trim()
  const secret = env.WECOM_SECRET?.trim()
  const agentId = Number(env.WECOM_AGENT_ID ?? 0)
  const toUser = env.GEN_APP_IM_WECOM_TOUSER?.trim()
  if (!corpId || !secret || !Number.isInteger(agentId) || agentId <= 0 || !toUser) {
    return {
      ok: false,
      error: 'not_configured: WECOM_CORP_ID/SECRET/AGENT_ID 或 GEN_APP_IM_WECOM_TOUSER',
    }
  }
  try {
    const tokenResp = asRecord(
      await fetchJson(
        `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${encodeURIComponent(corpId)}&corpsecret=${encodeURIComponent(secret)}`,
      ),
    )
    if (Number(tokenResp.errcode) !== 0 || typeof tokenResp.access_token !== 'string') {
      return { ok: false, error: `wecom_token:${String(tokenResp.errcode ?? 'unknown')}` }
    }
    const resp = asRecord(
      await fetchJson(
        `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${encodeURIComponent(tokenResp.access_token)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            touser: toUser,
            msgtype: 'text',
            agentid: agentId,
            text: { content },
            safe: 0,
          }),
        },
      ),
    )
    if (Number(resp.errcode) === 0) return { ok: true }
    if (Number(resp.errcode) === 60020) {
      return {
        ok: false,
        error: 'wecom_ip_not_allowlisted: 请把本机出口 IP 加入企业微信应用“企业可信 IP”',
      }
    }
    return { ok: false, error: `wecom:${String(resp.errcode)}:${String(resp.errmsg ?? '')}` }
  } catch (e) {
    return { ok: false, error: `wecom_call_failed:${e instanceof Error ? e.message : String(e)}` }
  }
}

/** 三家任一配齐即算可用；供配置页/健康检查展示，不代表收件人已通过平台侧校验。 */
export function isImAppConfigured(provider: ImAppProvider): boolean {
  if (provider === 'dingtalk') {
    return Boolean(
      (env.DINGTALK_APP_KEY || env.DINGTALK_APPKEY) &&
      (env.DINGTALK_APP_SECRET || env.DINGTALK_APPSECRET) &&
      splitIds(env.GEN_APP_IM_DINGTALK_USER_IDS).length > 0,
    )
  }
  if (provider === 'feishu') {
    return Boolean(env.FEISHU_APP_ID && env.FEISHU_APP_SECRET && env.GEN_APP_IM_FEISHU_RECEIVE_ID)
  }
  return Boolean(
    env.WECOM_CORP_ID && env.WECOM_SECRET && env.WECOM_AGENT_ID && env.GEN_APP_IM_WECOM_TOUSER,
  )
}

export async function sendImAppMessage(
  provider: ImAppProvider,
  content: string,
  title?: string,
): Promise<ImAppResult> {
  const text = title ? `${title}\n${content}` : content
  const result =
    provider === 'dingtalk'
      ? await sendDingtalk(text)
      : provider === 'feishu'
        ? await sendFeishu(text)
        : await sendWecom(text)
  if (!result.ok) {
    logger.warn('IM 应用内消息未发出', { provider, error: result.error })
  }
  return result
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
