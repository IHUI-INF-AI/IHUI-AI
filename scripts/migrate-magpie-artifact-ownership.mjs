#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 制品归属迁移脚本（2026-12-27 产物统一 P2）。
 *
 * 规则：
 *  - 历史 `meta.json` 缺 `ownerUserId` / 空串 ⇒ 归一为「系统无主」，只有管理员可见可改；
 *  - 默认不擅自把历史无主制品分给任何普通用户；传 `--assign <userId>` 才把无主项归给该用户，
 *    已设归属的条目永不覆盖（幂等）；
 *  - `--dry-run` 只输出计划不落盘；真实执行先备份全部待改 meta.json，逐条写后回读校验，
 *    任意一条失败即整批回滚并退出非 0。
 *
 * 用法：
 *   node scripts/migrate-magpie-artifact-ownership.mjs --dry-run
 *   node scripts/migrate-magpie-artifact-ownership.mjs [--artifacts-dir <dir>] [--assign <userId>]
 *   node scripts/migrate-magpie-artifact-ownership.mjs --rollback-from <backupDir>
 */
import { promises as fs } from 'node:fs'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

function argValue(argv, name) {
  const idx = argv.indexOf(name)
  if (idx === -1) return ''
  return argv[idx + 1] ?? ''
}

const argv = process.argv.slice(2)
const dryRun = argv.includes('--dry-run')
const assignRaw = argValue(argv, '--assign').trim()
if (argv.includes('--assign') && !assignRaw) {
  console.error('[ownership-migration] --assign requires a non-empty userId')
  process.exit(2)
}
if (assignRaw.length > 128) {
  console.error('[ownership-migration] --assign userId is too long (max 128)')
  process.exit(2)
}

const artifactsDir = resolve(
  argValue(argv, '--artifacts-dir') ||
    process.env.RELAY_MAGPIE_ARTIFACTS_DIR ||
    join(homedir(), '.ihui-relay', 'library', 'artifacts'),
)
const migrationLogPath = join(artifactsDir, '.ownership-migration.jsonl')

function normalizeOwner(meta) {
  const current = String(meta.ownerUserId ?? '').trim()
  if (current) return { owner: current, changed: current !== meta.ownerUserId }
  if (assignRaw) return { owner: assignRaw, changed: true }
  return { owner: '', changed: meta.ownerUserId !== undefined }
}

async function writeAudit(record) {
  if (dryRun) return
  try {
    await fs.mkdir(artifactsDir, { recursive: true })
    await fs.appendFile(migrationLogPath, `${JSON.stringify(record)}\n`, { mode: 0o600 })
  } catch {
    // 审计记录尽力写入，不掩盖主流程结果
  }
}

async function rollbackFrom(backupDir) {
  const manifestPath = join(backupDir, 'manifest.json')
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  let restored = 0
  for (const entry of manifest.entries ?? []) {
    const dst = join(artifactsDir, entry.id, 'meta.json')
    await fs.copyFile(resolve(backupDir, entry.backupFile), dst)
    restored += 1
  }
  console.log(JSON.stringify({ ok: true, rolledBack: restored, from: backupDir }, null, 2))
}

async function main() {
  const rollbackDir = argValue(argv, '--rollback-from')
  if (rollbackDir) {
    await rollbackFrom(resolve(rollbackDir))
    return
  }

  if (!existsSync(artifactsDir)) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          dryRun,
          artifactsDir,
          scanned: 0,
          changed: 0,
          system: 0,
          assigned: 0,
          note: 'artifacts dir does not exist',
        },
        null,
        2,
      ),
    )
    return
  }

  const dirents = await fs.readdir(artifactsDir, { withFileTypes: true })
  const ids = dirents
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort()

  const plans = []
  let system = 0
  let assigned = 0
  let skippedInvalid = 0

  for (const id of ids) {
    const metaPath = join(artifactsDir, id, 'meta.json')
    let meta
    try {
      meta = JSON.parse(await fs.readFile(metaPath, 'utf8'))
    } catch {
      skippedInvalid += 1
      continue
    }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
      skippedInvalid += 1
      continue
    }
    const { owner, changed } = normalizeOwner(meta)
    if (owner) assigned += 1
    else system += 1
    if (!changed) continue
    const next = { ...meta }
    if (owner) next.ownerUserId = owner
    else delete next.ownerUserId
    plans.push({ id, metaPath, before: meta, after: next, owner })
  }

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          dryRun: true,
          artifactsDir,
          scanned: ids.length,
          changed: plans.length,
          system,
          assigned,
          skippedInvalid,
          changes: plans.map((p) => ({
            id: p.id,
            from: p.before.ownerUserId ?? 'system',
            to: p.owner || 'system',
          })),
        },
        null,
        2,
      ),
    )
    return
  }

  if (plans.length === 0) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          dryRun: false,
          artifactsDir,
          scanned: ids.length,
          changed: 0,
          system,
          assigned,
          skippedInvalid,
        },
        null,
        2,
      ),
    )
    return
  }

  const backupDir = join(
    artifactsDir,
    `.ownership-backup-${new Date().toISOString().replace(/[:.]/g, '-')}`,
  )
  await fs.mkdir(backupDir, { recursive: true })
  const manifest = { createdAt: new Date().toISOString(), artifactsDir, entries: [] }
  for (const plan of plans) {
    const backupFile = join(plan.id, 'meta.json')
    await fs.mkdir(join(backupDir, plan.id), { recursive: true })
    await fs.copyFile(plan.metaPath, join(backupDir, backupFile))
    manifest.entries.push({ id: plan.id, backupFile })
  }
  await fs.writeFile(join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')

  const written = []
  try {
    for (const plan of plans) {
      const tmp = `${plan.metaPath}.tmp-${process.pid}`
      await fs.writeFile(tmp, JSON.stringify(plan.after), 'utf8')
      await fs.rename(tmp, plan.metaPath)
      // 逐条回读校验：归属字段与预期完全一致。
      const verify = JSON.parse(await fs.readFile(plan.metaPath, 'utf8'))
      const expectOwner = plan.owner || ''
      const actualOwner = String(verify.ownerUserId ?? '').trim()
      if (actualOwner !== expectOwner) {
        throw new Error(
          `verify failed for ${plan.id}: expected owner ${expectOwner || 'system'}, got ${actualOwner || 'system'}`,
        )
      }
      written.push(plan)
      await writeAudit({
        time: new Date().toISOString(),
        action: 'migrate-owner',
        id: plan.id,
        from: plan.before.ownerUserId ?? 'system',
        to: expectOwner || 'system',
        assign: assignRaw || null,
      })
    }
  } catch (err) {
    let restored = 0
    for (const plan of written) {
      try {
        const backupFile = join(backupDir, plan.id, 'meta.json')
        await fs.copyFile(backupFile, plan.metaPath)
        restored += 1
      } catch {
        // 继续恢复其余条目
      }
    }
    console.error(
      JSON.stringify(
        {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          rolledBack: restored,
          backupDir,
        },
        null,
        2,
      ),
    )
    process.exit(1)
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        dryRun: false,
        artifactsDir,
        scanned: ids.length,
        changed: plans.length,
        system,
        assigned,
        skippedInvalid,
        backupDir,
      },
      null,
      2,
    ),
  )
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack || err.message : String(err))
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
