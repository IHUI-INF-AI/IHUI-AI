// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程终端「账号级开通」与审计留痕(2026-12-09 立)。
 *
 * 为什么需要它:远程终端是**生产服务器上的一条真 shell**。此前口径是"仅管理员",
 * 要么全开要么全关 —— 全开等于把服务器交给所有注册账号,全关又让业务同事用不了。
 * 折中且安全的做法:默认关闭,管理员按账号逐个开通,每次会话与授权都留痕可追。
 *
 * 存储:user_preferences(group='feature_flags', key='remote_terminal'),按账号跨端一致。
 * 审计:`.ihui-agent/state/remote-terminal-audit.jsonl`,append-only,一行一个事件;
 *       写盘失败绝不阻断业务(审计是旁路,不能变成新的单点故障)。
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  deleteUserPreference,
  findPreferencesByGroupKey,
  findUserPreferences,
  upsertUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../db/user-preferences-queries.js'

export const REMOTE_TERMINAL_FLAG_KEY = 'remote_terminal'

export interface RemoteAccessState {
  enabled: boolean
  grantedBy: string | null
  grantedAt: number | null
  reason: string | null
}

const DISABLED: RemoteAccessState = {
  enabled: false,
  grantedBy: null,
  grantedAt: null,
  reason: null,
}

/** 读一个账号的开通状态。读不到/解析坏一律当"未开通"——失效方向必须是收紧。 */
export async function readRemoteAccess(userId: string): Promise<RemoteAccessState> {
  const { list } = await findUserPreferences(userId, USER_PREFERENCE_GROUPS.featureFlags)
  const row = list.find((r) => r.key === REMOTE_TERMINAL_FLAG_KEY)
  if (!row?.value) return DISABLED
  try {
    const parsed = JSON.parse(row.value) as Partial<RemoteAccessState>
    return {
      enabled: parsed.enabled === true,
      grantedBy: typeof parsed.grantedBy === 'string' ? parsed.grantedBy : null,
      grantedAt: typeof parsed.grantedAt === 'number' ? parsed.grantedAt : null,
      reason: typeof parsed.reason === 'string' ? parsed.reason : null,
    }
  } catch {
    return DISABLED
  }
}

/** 开通或回收。enabled=false 时直接删行,库面不留"曾经开过"的歧义。 */
export async function setRemoteAccess(
  userId: string,
  actorId: string,
  enabled: boolean,
  reason: string | null,
): Promise<RemoteAccessState> {
  if (!enabled) {
    await deleteUserPreference(
      userId,
      USER_PREFERENCE_GROUPS.featureFlags,
      REMOTE_TERMINAL_FLAG_KEY,
    )
    return DISABLED
  }
  const state: RemoteAccessState = {
    enabled: true,
    grantedBy: actorId,
    grantedAt: Date.now(),
    reason,
  }
  await upsertUserPreference(
    userId,
    USER_PREFERENCE_GROUPS.featureFlags,
    REMOTE_TERMINAL_FLAG_KEY,
    JSON.stringify(state),
  )
  return state
}

/** 已开通账号清单(用户管理页的开关初值)。行坏/解析坏一律跳过 —— 不因脏行误显示"已开通"。 */
export async function listRemoteAccessGrants(): Promise<
  Array<{ userId: string; grantedAt: number | null; grantedBy: string | null }>
> {
  const rows = await findPreferencesByGroupKey(
    USER_PREFERENCE_GROUPS.featureFlags,
    REMOTE_TERMINAL_FLAG_KEY,
  )
  const out: Array<{ userId: string; grantedAt: number | null; grantedBy: string | null }> = []
  for (const r of rows) {
    if (!r.value) continue
    try {
      const parsed = JSON.parse(r.value) as Partial<RemoteAccessState>
      if (parsed.enabled !== true) continue
      out.push({
        userId: r.userId,
        grantedAt: typeof parsed.grantedAt === 'number' ? parsed.grantedAt : null,
        grantedBy: typeof parsed.grantedBy === 'string' ? parsed.grantedBy : null,
      })
    } catch {
      continue
    }
  }
  return out
}

export type RemoteAuditEvent =
  | {
      type: 'session.create'
      userId: string
      sessionId: string
      host: string
      username: string
      port: number
      via: 'admin' | 'granted'
    }
  | { type: 'session.close'; userId: string; sessionId: string; reason: string }
  | {
      type: 'access.grant'
      userId: string
      actorId: string
      enabled: boolean
      reason: string | null
    }

/** 审计行。键名用 ASCII,时间 ISO;失败静默——审计不能挡住业务。 */
export function appendRemoteAudit(event: RemoteAuditEvent): void {
  try {
    const dir = join(process.cwd(), '.ihui-agent', 'state')
    mkdirSync(dir, { recursive: true })
    const line = JSON.stringify({ at: new Date().toISOString(), ...event })
    appendFileSync(join(dir, 'remote-terminal-audit.jsonl'), `${line}\n`, 'utf8')
  } catch {
    /* 审计是旁路 */
  }
}

/** 读最近 N 条审计(给管理员看"谁连过哪台")。文件不存在返回空。 */
export function readRecentAudit(limit = 100): Array<Record<string, unknown>> {
  try {
    const path = join(process.cwd(), '.ihui-agent', 'state', 'remote-terminal-audit.jsonl')
    if (!existsSync(path)) return []
    const lines = readFileSync(path, 'utf8').trim().split('\n')
    return lines
      .slice(-Math.max(1, Math.min(limit, 500)))
      .map((l) => {
        try {
          return JSON.parse(l) as Record<string, unknown>
        } catch {
          return null
        }
      })
      .filter((x): x is Record<string, unknown> => x !== null)
  } catch {
    return []
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
