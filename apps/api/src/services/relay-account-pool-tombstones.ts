// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池终端死号自动清理的**跨环境删除墓碑**(2027-01-01 立,李总定规)。
 *
 * 立因:WorkBuddy 是生产权威平台,生产删行后本地旧镜像不会推回;其它平台没有删除传播,
 * 生产把死号物理删掉后,本地镜像下一轮同步会按 missing-in-prod 把它原样推回生产,
 * 死号「删了又回来」。本模块给自动清理提供一个不含凭据、不含明文 uid 的删除墓碑:
 *
 *  - 存储复用现有 system_configs 表(category='relay-pool-internal', key=墓碑键),不新增 schema;
 *  - 墓碑值只存 sha256(uid) 摘要 + 凭据核心指纹(哈希) + 删除时刻,永不写 token / 手机号 / 邮箱;
 *  - 录墓碑与删号必须在同一事务:墓碑写失败 ⇒ 号不删(fail-closed,绝不产生无法传播的删除);
 *  - 同步器拿生产墓碑与本地行比对**凭据核心指纹**:
 *      指纹一致(就是那枚已确认吊销的死票)⇒ 本地镜像一并清理;
 *      指纹不同(本地已换新票 / 人工重新登录)⇒ 绝不删本地,按正常补缺推生产。
 *
 * 保留期 365 天:超期墓碑不再导出(本地离线超过一年后旧镜像可能被当新增拉回,属可接受边界)。
 */

import { createHash } from 'node:crypto'
import { and, eq, like } from 'drizzle-orm'
import { systemConfigs } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { decryptAccountCredentials } from './relay-account-pool-service.js'

/** system_configs 内部类别(管理面按 category 分区查询,不会混进站点配置) */
export const POOL_TOMBSTONE_CATEGORY = 'relay-pool-internal'
export const POOL_TOMBSTONE_KEY_PREFIX = 'relay-pool-tombstone:'
export const POOL_TOMBSTONE_RETENTION_DAYS = 365

export interface PoolAccountTombstone {
  providerCode: string
  /** sha256(uid) 前 32 位十六进制;墓碑不落 uid 明文 */
  uidHash: string
  /** 凭据核心指纹(token/refreshToken/cookies 摘要),与同步器 credentialCoreFingerprint 同算法 */
  credFingerprint: string
  deletedAt: string
}

type PoolTombstoneExec = {
  insert: typeof dbRead.insert
}

/** uid 的单向摘要(与 scripts/lib/pool-sync-plan.mjs 的 tombstoneUidHash 同算法) */
export function poolTombstoneUidHash(uid: string): string {
  return createHash('sha256').update(String(uid)).digest('hex').slice(0, 32)
}

export function poolTombstoneKey(providerCode: string, uidHash: string): string {
  return `${POOL_TOMBSTONE_KEY_PREFIX}${providerCode}:${uidHash}`
}

/**
 * 凭据核心指纹:只用 token / refreshToken / cookies 摘要,不看到期时间与启停态。
 * 必须与 scripts/lib/pool-sync-plan.mjs 的 credentialCoreFingerprint 保持同一算法
 * (那边消费导出 __sync.core.cookiesFingerprint;两边测试互相钉住)。
 */
export function credentialCoreFingerprintFromCreds(creds: {
  token?: unknown
  refreshToken?: unknown
  cookies?: unknown
  tokenExpiresAt?: unknown
}): string {
  const cookies = Array.isArray(creds.cookies) ? creds.cookies : []
  const cookiesFingerprint =
    cookies.length > 0
      ? createHash('sha256').update(JSON.stringify(cookies)).digest('hex').slice(0, 16)
      : ''
  // 与 pool-sync-plan.mjs 的 credentialCoreFingerprint 逐元素对齐:四元组
  // token / refreshToken / token 到期(归一化到秒) / cookies 指纹。少带到期元素会让
  // 生产的删除墓碑永远匹配不上同步器算出的指纹,死号下一轮又被本地镜像推回。
  const rawExpiry =
    typeof creds.tokenExpiresAt === 'string'
      ? creds.tokenExpiresAt
      : creds.tokenExpiresAt instanceof Date
        ? creds.tokenExpiresAt.toISOString()
        : ''
  const ms = Date.parse(rawExpiry)
  const tokenExpiresAt = !rawExpiry
    ? ''
    : Number.isFinite(ms)
      ? new Date(Math.floor(ms / 1000) * 1000).toISOString()
      : rawExpiry
  return createHash('sha256')
    .update(
      JSON.stringify([
        String(creds.token ?? ''),
        String(creds.refreshToken ?? ''),
        tokenExpiresAt,
        cookiesFingerprint,
      ]),
    )
    .digest('hex')
    .slice(0, 16)
}

/** 解密行凭据并算核心指纹;解不开/坏数据 ⇒ null(调用方 fail-closed,不删号) */
export function poolAccountCredentialCoreFingerprint(row: {
  tokenEnc: unknown
  refreshTokenEnc?: unknown
  cookiesEnc?: unknown
  secretsEnc?: unknown
  tokenExpiresAt?: unknown
}): string | null {
  if (typeof row.tokenEnc !== 'string' || !row.tokenEnc) return null
  try {
    const creds = decryptAccountCredentials({
      tokenEnc: row.tokenEnc,
      refreshTokenEnc: typeof row.refreshTokenEnc === 'string' ? row.refreshTokenEnc : null,
      cookiesEnc: typeof row.cookiesEnc === 'string' ? row.cookiesEnc : null,
      secretsEnc: typeof row.secretsEnc === 'string' ? row.secretsEnc : null,
    } as never)
    return credentialCoreFingerprintFromCreds({
      ...creds,
      tokenExpiresAt: row.tokenExpiresAt,
    })
  } catch {
    return null
  }
}

/** 校验墓碑形状(读取/导出来源都走这里,坏数据不参与删除决策) */
export function parsePoolAccountTombstone(raw: unknown): PoolAccountTombstone | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const providerCode = typeof r.providerCode === 'string' ? r.providerCode.trim() : ''
  const uidHash = typeof r.uidHash === 'string' ? r.uidHash.trim() : ''
  const credFingerprint = typeof r.credFingerprint === 'string' ? r.credFingerprint.trim() : ''
  const deletedAt = typeof r.deletedAt === 'string' ? r.deletedAt.trim() : ''
  if (!providerCode || !uidHash || !credFingerprint) return null
  if (!/^[0-9a-f]{32}$/i.test(uidHash)) return null
  if (!/^[0-9a-f]{16}$/i.test(credFingerprint)) return null
  if (!deletedAt || !Number.isFinite(Date.parse(deletedAt))) return null
  return { providerCode, uidHash, credFingerprint, deletedAt }
}

/** 写一枚墓碑(与删号同事务调用;ON CONFLICT 覆盖旧墓碑,同一账号再次判死以最新为准) */
export async function recordPoolAccountTombstone(
  exec: PoolTombstoneExec,
  input: {
    providerCode: string
    uid: string
    credFingerprint: string
    deletedAt: Date
  },
): Promise<PoolAccountTombstone> {
  const uidHash = poolTombstoneUidHash(input.uid)
  const tombstone: PoolAccountTombstone = {
    providerCode: input.providerCode,
    uidHash,
    credFingerprint: input.credFingerprint,
    deletedAt: input.deletedAt.toISOString(),
  }
  const value = JSON.stringify(tombstone)
  const now = new Date()
  await exec
    .insert(systemConfigs)
    .values({
      key: poolTombstoneKey(input.providerCode, uidHash),
      value,
      type: 'json',
      category: POOL_TOMBSTONE_CATEGORY,
      description: '号池死号自动清理墓碑(跨环境同步防复活,勿手工修改)',
      isPublic: false,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: systemConfigs.key,
      set: {
        value,
        type: 'json',
        category: POOL_TOMBSTONE_CATEGORY,
        isPublic: false,
        updatedAt: now,
      },
    })
  return tombstone
}

/** 读出仍在保留期内的墓碑(导出给跨环境同步器) */
export async function listPoolAccountTombstones(
  now: Date = new Date(),
): Promise<PoolAccountTombstone[]> {
  const rows = await dbRead
    .select({ value: systemConfigs.value })
    .from(systemConfigs)
    .where(
      and(
        eq(systemConfigs.category, POOL_TOMBSTONE_CATEGORY),
        like(systemConfigs.key, `${POOL_TOMBSTONE_KEY_PREFIX}%`),
      ),
    )
  const cutoff = now.getTime() - POOL_TOMBSTONE_RETENTION_DAYS * 86_400_000
  const out: PoolAccountTombstone[] = []
  for (const row of rows) {
    let raw: unknown
    try {
      raw = JSON.parse(String(row.value ?? ''))
    } catch {
      continue
    }
    const tombstone = parsePoolAccountTombstone(raw)
    if (!tombstone) continue
    if (Date.parse(tombstone.deletedAt) < cutoff) continue
    out.push(tombstone)
  }
  return out
}
