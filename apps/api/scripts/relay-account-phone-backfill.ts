// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池全号手机号持久字段回填（2026-12-31 立）。
 *
 * 立因：统一名 name 会被人工改成 #1/备注名，跨环境同步也可能只带脱敏号；全号曾经
 * 只活在 name 或旧导入日志里，一旦被改写，重登要手机号时就只剩 189******62。
 * 根治方案是每行在 extraMetadata.phone 里独立存一份全号，本脚本负责给存量行补上：
 *   · name 本身是 11 位全号 → 直接回填 metadata.phone；
 *   · 给 --provider + --uid + --phone（历史导入日志核实过的全号）→ 回填该行；
 *   · 原 name 是脱敏号或 #序号占位时，同时把 name 恢复为全号（人工备注名不动）。
 * 幂等：metadata.phone 已经等于目标全号的行跳过；默认干跑，加 --apply 才写库。
 *
 * 用法（仓库根）：
 *   pnpm --filter @ihui/api exec tsx scripts/relay-account-phone-backfill.ts [--apply] [--json]
 *     [--provider trae --uid 727256756136887 --phone 18966279062]
 */
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

interface Row {
  id: string
  providerCode: string
  uid: string
  name: string
  extraMetadata: unknown
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  let apply = false
  let json = false
  let provider = ''
  let uid = ''
  let phoneOverride = ''
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--apply') apply = true
    else if (a === '--json') json = true
    else if (a === '--provider' && argv[i + 1]) provider = argv[++i]!
    else if (a === '--uid' && argv[i + 1]) uid = argv[++i]!
    else if (a === '--phone' && argv[i + 1]) phoneOverride = argv[++i]!
  }
  if (phoneOverride && (!provider || !uid)) {
    console.error('--phone 必须与 --provider 和 --uid 同时给')
    return 2
  }

  const requireApi = createRequire(path.join(process.cwd(), 'apps/api/package.json'))
  const dotenv = await import(pathToFileURL(requireApi.resolve('dotenv')).href)
  dotenv.config({ path: path.join(process.cwd(), 'apps/api/.env') })
  const { eq, sql } = await import(pathToFileURL(requireApi.resolve('drizzle-orm')).href)
  const { aiRelayAccountPool } = await import(
    pathToFileURL(requireApi.resolve('@ihui/database')).href
  )
  const { db } = await import(
    pathToFileURL(path.join(process.cwd(), 'apps/api/src/db/index.js')).href
  )
  const { detectPhoneMask, durableFullPhoneOf, isFullPhone } = await import(
    pathToFileURL(path.join(process.cwd(), 'apps/api/src/services/relay-account-format.ts')).href
  )
  const { parsePhone } = { parsePhone: (v: unknown) => (typeof v === 'string' ? v.trim() : '') }

  const all = (await db
    .select({
      id: aiRelayAccountPool.id,
      providerCode: aiRelayAccountPool.providerCode,
      uid: aiRelayAccountPool.uid,
      name: aiRelayAccountPool.name,
      extraMetadata: aiRelayAccountPool.extraMetadata,
    })
    .from(aiRelayAccountPool)) as Row[]

  const planned: Array<{
    id: string
    provider: string
    uid: string
    oldName: string
    newName: string | null
    phone: string
    reason: string
  }> = []
  for (const row of all) {
    const meta =
      row.extraMetadata && typeof row.extraMetadata === 'object' && !Array.isArray(row.extraMetadata)
        ? (row.extraMetadata as Record<string, unknown>)
        : {}
    const stored = parsePhone(meta['phone'])
    const targetOverride =
      phoneOverride && row.providerCode === provider && row.uid === uid
        ? phoneOverride.trim()
        : ''
    let phone: string | null = null
    let reason = ''
    if (targetOverride) {
      if (!isFullPhone(targetOverride)) {
        console.error(`--phone 不是 11 位大陆全号: ${targetOverride}`)
        return 2
      }
      phone = targetOverride
      reason = 'owner-confirmed-full-phone'
    } else {
      phone = durableFullPhoneOf({ name: row.name, extraMetadata: meta })
      if (!phone) continue
      reason = stored === phone ? 'already-persisted' : 'backfill-from-name'
    }
    if (!phone) continue
    const oldName = row.name ?? ''
    const placeholder = detectPhoneMask(oldName) !== null || /^#\d+$/.test(oldName)
    const newName = placeholder && oldName !== phone ? phone : null
    if (stored === phone && newName === null) continue
    planned.push({
      id: row.id,
      provider: row.providerCode,
      uid: row.uid,
      oldName,
      newName,
      phone,
      reason,
    })
  }

  if (apply) {
    for (const p of planned) {
      const patch = p.newName ? { name: p.newName } : {}
      await db
        .update(aiRelayAccountPool)
        .set({
          ...patch,
          extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object('phone', ${p.phone}::text)`,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayAccountPool.id, p.id))
    }
  }

  if (json) {
    console.log(JSON.stringify({ apply, scanned: all.length, planned: planned.length, items: planned }, null, 2))
  } else {
    console.log(
      `[phone-backfill] scanned=${all.length} ${apply ? 'updated' : 'would-update'}=${planned.length}`,
    )
    for (const p of planned) {
      console.log(
        `  ${p.provider} uid=${p.uid} id=${p.id.slice(0, 8)} phone=${p.phone} name=${p.oldName}${p.newName ? ` -> ${p.newName}` : ''} (${p.reason})`,
      )
    }
  }
  return 0
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error('[phone-backfill] failed:', e instanceof Error ? e.message : e)
    process.exit(1)
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
