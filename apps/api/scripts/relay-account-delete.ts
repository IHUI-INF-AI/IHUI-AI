// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池跨环境同步「删除墓碑」的本地清理 CLI(2027-01-01 立,李总定规)。
 *
 * 输入 JSON 文件: `{ "items": [{ "providerCode": "...", "uid": "...", "credFingerprint": "..." }] }`
 * 每条只在本地行**凭据核心指纹与墓碑一致**时才物理删除;本地已换新票/人工重登 ⇒ 跳过保留。
 * 只打 uid/平台/计数摘要,不输出令牌、cookie、手机号等敏感内容。
 * 输出用边界标记包裹单份 JSON(与导入器 --export-all 同约定,隔离 dotenv/[db] 诊断噪声)。
 * 退出码:0 全部处理且无失败 / 1 有失败 / 2 参数或输入未判定。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { config } from 'dotenv'
import { readFileSync } from 'node:fs'
import { dirname, resolve as resolvePath } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const API_DIR = resolvePath(SCRIPT_DIR, '..')
config({ path: resolvePath(API_DIR, '.env') })

const { and, eq } = await import('drizzle-orm')
const { aiRelayAccountPool } = await import('@ihui/database')
const { db, closeDbPools } = await import('../src/db/index.js')
const { poolAccountCredentialCoreFingerprint } =
  await import('../src/services/relay-account-pool-tombstones.js')

const BEGIN = '__POOL_DELETE_BEGIN__'
const END = '__POOL_DELETE_END__'

interface DeleteItem {
  providerCode: string
  uid: string
  credFingerprint: string
}

interface DeleteDetail {
  providerCode: string
  uid: string
  status: 'deleted' | 'already-absent' | 'skipped' | 'failed'
  reason?: string
}

function parseArgs(argv: string[]): { file?: string; json: boolean; error?: string } {
  let file: string | undefined
  let json = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--file') {
      file = argv[++i]
      if (!file) return { json, error: '--file 需要路径' }
    } else if (a === '--json') {
      json = true
    } else if (a === '--help' || a === '-h') {
      return { json, error: 'HELP' }
    } else {
      return { json, error: `未知参数: ${a}` }
    }
  }
  if (!file) return { json, error: '缺少 --file <json>' }
  return { file, json }
}

function parseItems(rawText: string): DeleteItem[] | string {
  let raw: unknown
  try {
    raw = JSON.parse(rawText)
  } catch (e) {
    return `JSON 解析失败: ${errorMessage(e)}`
  }
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).items)
      ? ((raw as Record<string, unknown>).items as unknown[])
      : null
  if (!list) return '输入须为数组或 { items: [...] }'
  const out: DeleteItem[] = []
  for (let i = 0; i < list.length; i++) {
    const it = list[i]
    if (!it || typeof it !== 'object' || Array.isArray(it)) return `第 ${i + 1} 项不是对象`
    const r = it as Record<string, unknown>
    const providerCode = typeof r.providerCode === 'string' ? r.providerCode.trim() : ''
    const uid = typeof r.uid === 'string' ? r.uid.trim() : ''
    const credFingerprint = typeof r.credFingerprint === 'string' ? r.credFingerprint.trim() : ''
    if (!providerCode || !uid || !/^[0-9a-f]{16}$/i.test(credFingerprint)) {
      return `第 ${i + 1} 项缺少合法 providerCode/uid/credFingerprint`
    }
    out.push({ providerCode, uid, credFingerprint })
  }
  return out
}

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs(argv)
  if (parsed.error === 'HELP') {
    process.stdout.write(
      '用法: tsx scripts/relay-account-delete.ts --file <items.json> [--json]\n' +
        '按删除墓碑(仅凭据核心指纹一致)清理本地号池镜像行。\n',
    )
    return 0
  }
  if (parsed.error) {
    process.stderr.write(`❌ ${parsed.error}\n`)
    return 2
  }
  let rawText: string
  try {
    rawText = readFileSync(parsed.file!, 'utf8')
  } catch (e) {
    process.stderr.write(`❌ 读取删除清单失败: ${errorMessage(e)}\n`)
    return 2
  }
  const items = parseItems(rawText)
  if (typeof items === 'string') {
    process.stderr.write(`❌ 删除清单无效: ${items}\n`)
    return 2
  }

  const details: DeleteDetail[] = []
  let deleted = 0
  let alreadyAbsent = 0
  let skipped = 0
  let failed = 0

  for (const item of items) {
    try {
      const rows = await db
        .select({
          id: aiRelayAccountPool.id,
          credVersion: aiRelayAccountPool.credVersion,
          tokenEnc: aiRelayAccountPool.tokenEnc,
          refreshTokenEnc: aiRelayAccountPool.refreshTokenEnc,
          cookiesEnc: aiRelayAccountPool.cookiesEnc,
          secretsEnc: aiRelayAccountPool.secretsEnc,
        })
        .from(aiRelayAccountPool)
        .where(
          and(
            eq(aiRelayAccountPool.providerCode, item.providerCode),
            eq(aiRelayAccountPool.uid, item.uid),
          ),
        )
        .limit(1)
      const row = rows[0]
      if (!row) {
        alreadyAbsent++
        details.push({ ...item, status: 'already-absent' })
        continue
      }
      const fp = poolAccountCredentialCoreFingerprint(row)
      if (!fp) {
        skipped++
        details.push({ ...item, status: 'skipped', reason: '本地凭据无法解密,保留待人工核对' })
        continue
      }
      if (fp !== item.credFingerprint) {
        skipped++
        details.push({ ...item, status: 'skipped', reason: '本地凭据已变化(新票),保留' })
        continue
      }
      // CAS 条件:同一行、同一凭据代次、同一份密文 token(防查后删除前刚好被新票覆盖)
      const removed = await db
        .delete(aiRelayAccountPool)
        .where(
          and(
            eq(aiRelayAccountPool.id, row.id),
            eq(aiRelayAccountPool.providerCode, item.providerCode),
            eq(aiRelayAccountPool.uid, item.uid),
            eq(aiRelayAccountPool.credVersion, row.credVersion),
            eq(aiRelayAccountPool.tokenEnc, row.tokenEnc),
          ),
        )
        .returning({ id: aiRelayAccountPool.id })
      if (removed.length > 0) {
        deleted++
        details.push({ ...item, status: 'deleted' })
      } else {
        skipped++
        details.push({ ...item, status: 'skipped', reason: '删除前本地凭据已变化,保留' })
      }
    } catch (e) {
      failed++
      details.push({ ...item, status: 'failed', reason: errorMessage(e).slice(0, 160) })
    }
  }

  const summary = { ok: failed === 0, deleted, alreadyAbsent, skipped, failed, details }
  if (parsed.json) {
    process.stdout.write(`${BEGIN}\n${JSON.stringify(summary)}\n${END}\n`)
  } else {
    process.stdout.write(
      `删除完成: 删除=${deleted} 已不存在=${alreadyAbsent} 跳过=${skipped} 失败=${failed}\n`,
    )
    for (const d of details) {
      if (d.status === 'skipped' || d.status === 'failed') {
        process.stdout.write(
          `  · ${d.providerCode}/${d.uid}: ${d.status}${d.reason ? ` (${d.reason})` : ''}\n`,
        )
      }
    }
  }
  return failed === 0 ? 0 : 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  const finish = async (code: number) => {
    await closeDbPools()
    process.exitCode = code
  }
  main(process.argv.slice(2))
    .then(finish)
    .catch(async (e) => {
      process.stderr.write(`❌ ${errorMessage(e)}\n`)
      await finish(2)
    })
}

export const __test__ = { parseArgs, parseItems }
