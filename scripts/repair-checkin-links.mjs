// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import postgres from 'postgres'
import { decryptField } from '../apps/api/src/utils/crypto.js'
import { resolveAccountProxyUrl } from '../apps/api/src/services/relay-proxy-pool.ts'
import {
  buildPoolSyncAccount,
  parseSecretsEnc,
  pemFromSecrets,
  pushPoolState,
  pushPoolSync,
  zcodePlanJwtFromSecrets,
} from '../apps/api/src/services/relay-account-pool-checkin-sync.ts'

const apply = process.argv.includes('--apply')
const platforms = (process.argv.find((a) => a.startsWith('--platforms='))?.slice(12) || 'raccoon,trae,qoder,workbuddy,doubao').split(',')
const sql = postgres({
  host: '127.0.0.1', port: 8810, user: 'ihui',
  password: process.env.PGPASSWORD || 'fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi',
  database: 'ihui_dev',
})

const rows = await sql`
  select id, owner_user_id, provider_code, uid, name, token_enc, refresh_token_enc,
         cred_version, is_enabled, proxy_url, device_id, machine_id, extra_metadata,
         secrets_enc, token_expires_at, health_status
  from ai_relay_account_pool
  where provider_code = any(${platforms}) and is_enabled = true and token_enc is not null
  order by provider_code, name
`
console.log(JSON.stringify({ apply, platforms, poolRows: rows.length }))
const actions = []
for (const row of rows) {
  const platform = row.provider_code
  const checks = await sql`
    select id, name, enabled, device_map
    from checkin_accounts
    where platform = ${platform} and identity_key = ${row.uid}
    order by (enabled) desc, id asc
  `
  const chosen = checks[0]
  const deleted = chosen?.device_map?.pool_deleted_at || null
  const poolId = chosen?.device_map?.pool_account_id || null
  const credVersion = Number(chosen?.device_map?.pool_cred_version ?? 0)
  const broken = !chosen || !chosen.enabled || !!deleted || poolId !== row.id || credVersion !== Number(row.cred_version)
  if (!broken) continue
  actions.push({ platform, name: row.name, uid: row.uid, poolId: row.id, checkinId: chosen?.id ?? null, enabled: chosen?.enabled ?? null, deleted, bound: poolId, reason: !chosen ? 'missing' : !chosen.enabled ? 'disabled' : deleted ? 'pool_deleted' : 'relinked' })
  if (!apply) continue
  try {
    if (chosen) {
      // 让 pool-sync 的版本防降级放行一次，并先纠正绑定/清墓碑；随后 push 的凭据与
      // device_map 会整体覆盖成号池现值，再 push enabled。
      await sql`
        update checkin_accounts
        set enabled = true,
            device_map = (coalesce(device_map, '{}'::jsonb) - 'pool_deleted_at') ||
              jsonb_build_object(
                'pool_account_id', ${row.id}::text,
                'pool_uid', ${row.uid}::text,
                'pool_name', ${row.name}::text,
                'pool_enabled', true,
                'pool_cred_version', 0
              ),
            updated_at = now()
        where id = ${chosen.id}
      `
    }
    const secrets = parseSecretsEnc(row.secrets_enc)
    const account = buildPoolSyncAccount({
      id: row.id,
      ownerUserId: row.owner_user_id,
      uid: row.uid,
      name: row.name,
      token: decryptField(row.token_enc),
      refreshToken: row.refresh_token_enc ? decryptField(row.refresh_token_enc) : null,
      credVersion: row.cred_version,
      enabled: true,
      proxyUrl: resolveAccountProxyUrl(row.proxy_url),
      deviceId: row.device_id,
      machineId: row.machine_id,
      cosy: null,
      extraMetadata: row.extra_metadata,
      providerCode: platform,
      deviceKeyPem: pemFromSecrets(secrets, 'deviceKeyPem'),
      devicePubPem: pemFromSecrets(secrets, 'devicePubPem'),
      planToken: zcodePlanJwtFromSecrets(secrets),
      tokenExpiresAt: row.token_expires_at ? new Date(row.token_expires_at) : null,
    })
    const sync = await pushPoolSync(platform, [account])
    const state = await pushPoolState(platform, { poolAccountId: row.id, ownerUserId: row.owner_user_id, uid: row.uid }, 'enabled')
    console.log(JSON.stringify({ platform, name: row.name, sync, state }))
  } catch (e) {
    console.log(JSON.stringify({ platform, name: row.name, error: String(e).slice(0, 300) }))
  }
}
console.log(JSON.stringify({ actions, total: actions.length }))
await sql.end()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
