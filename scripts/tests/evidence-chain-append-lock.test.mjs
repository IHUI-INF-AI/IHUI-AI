// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 证据链并发追加的回归(2026-12-10 立)。
 *
 * 钉的是真事故:旧 appendEvidence 是「读链 → seq=条数 → 追加」,两个写者同刻读到
 * 同一链尾就会写出同号两条,进而整条链在 1857…1995 上出现 68 个重号、69 条孤儿,
 * `verifyChain` 从此必红,`notice-intake` 只能 exit 2 拒绝入链。
 *
 * 本测试用**真多进程**(不是同进程并发:同步 IO 在单进程里天然串行,测不出竞态),
 * 8 个 worker × 5 条,最后要求:条数精确、seq 连续唯一、整链自验通过。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const LIB = pathToFileURL(join(ROOT, 'scripts', 'security', 'lib', 'evidence-chain.mjs')).href

const WORKERS = 8
const PER_WORKER = 5

function runWorker(workerFile) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [workerFile], { stdio: ['ignore', 'pipe', 'pipe'] })
    let err = ''
    child.stderr.on('data', (d) => {
      err += String(d)
    })
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`worker 退出码 ${code}: ${err}`))))
  })
}

test('8 进程并发追加:seq 连续唯一且整链可验', async () => {
  const dir = join(ROOT, '.ihui-agent', 'tmp', `chain-lock-test-${Date.now()}-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  const chainPath = join(dir, 'chain.jsonl')

  const workerFile = join(dir, 'worker.mjs')
  writeFileSync(
    workerFile,
    [
      `import { appendEvidence } from ${JSON.stringify(LIB)}`,
      `const chain = ${JSON.stringify(chainPath)}`,
      `const tag = process.argv[1] ?? 'w'`,
      `for (let i = 0; i < ${PER_WORKER}; i += 1) {`,
      `  const r = appendEvidence(chain, { kind: 'test', tag, i })`,
      `  if (!r.ok) { console.error('append failed: ' + r.error); process.exit(3) }`,
      `}`,
    ].join('\n'),
    'utf8',
  )

  await Promise.all(Array.from({ length: WORKERS }, () => runWorker(workerFile)))

  const { readChain, verifyChain } = await import(LIB)
  assert.ok(existsSync(chainPath), '链文件应已生成')
  const { entries, error } = readChain(chainPath)
  assert.equal(error, null)
  assert.equal(entries.length, WORKERS * PER_WORKER, '条数必须精确,不多不少')

  const seqs = entries.map((e) => e.seq)
  assert.equal(new Set(seqs).size, seqs.length, `seq 出现重号:${seqs.filter((s, i) => seqs.indexOf(s) !== i).join(',')}`)
  assert.deepEqual(seqs, Array.from({ length: WORKERS * PER_WORKER }, (_, i) => i), 'seq 必须从 0 连续递增')

  const verdict = verifyChain(entries)
  assert.equal(verdict.ok, true, `整链自验失败:${verdict.reason}`)
})

test('锁不释放时不写入也不损坏链', async () => {
  const dir = join(ROOT, '.ihui-agent', 'tmp', `chain-lock-busy-${Date.now()}-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  const chainPath = join(dir, 'chain.jsonl')
  mkdirSync(`${chainPath}.lock`, { recursive: true })

  const { appendEvidence, readChain } = await import(LIB)
  const r = appendEvidence(chainPath, { kind: 'test', i: 0 })
  assert.equal(r.ok, false, '锁被占用时必须返回失败而不是硬写')
  assert.match(String(r.error), /占用|锁/)
  const { entries } = readChain(chainPath)
  assert.equal(entries.length, 0, '失败路径不许留下半条记录')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
