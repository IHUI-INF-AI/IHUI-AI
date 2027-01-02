// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像测试:判据一律 import 源脚本 __test__(§22c),本文件不复制任何探测实现。
//
// 立因(2026-10-29 现读的生产故障):deploy/win/ihui-api-bluegreen.mjs 的健康探测读满 4096 字节
// 就 req.destroy() 掐流,之后 res 的 'end' 永不触发 ⇒ Promise 永悬 ⇒ 没有待办句柄时 Node 静默
// exit 0、rc=0、无 ERROR 行、状态文件不动。web 首页 HTML 必超 4096 ⇒ 自 03:03 起每一轮 web 换流
// 都在这里蒸发,而全部健康门禁报绿;api 族因 /api/health 是小 JSON 才侥幸正常。
// 本文件的每一条都必须是"摘掉修复就挂",不是"跑一下看看"。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import { once } from 'node:events'

// 源脚本在模块顶层 parseArgs(process.argv.slice(2)) 且有 isDirectRun 守卫:
// 测试里必须先把 argv 收成"零参数 + argv[1] 不是本模块",否则 import 就会触发真实切换。
const SAVED_ARGV = process.argv.slice()
process.argv = [SAVED_ARGV[0], 'ihui-api-bluegreen.import-guard.mjs']
const mod = await import('../win/ihui-api-bluegreen.mjs')
process.argv = SAVED_ARGV
const { makeProbe, parseArgs } = mod.__test__

const WATCHDOG_MS = 1200
const probe = (opts) => makeProbe({ watchdogMs: WATCHDOG_MS, timeoutMs: 600, ...opts })

/** 起一个受控的源站:按脚本回响应,端口由内核分配 */
async function startServer(script) {
  const srv = http.createServer((req, res) => script(req, res))
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  return { port: srv.address().port, close: () => new Promise((r) => srv.close(r)) }
}

test('P1 分块流式首页(真实 Next SSR 形态)必须判健康 —— 旧实现读满 4096 掐流后永悬、进程静默 exit 0', async () => {
  const s = await startServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' })
    // 一次性 res.end(9KB) 是量不出这一型的(实测旧实现也能过):真实 SSR 分块吐字节,
    // 掐流之后 'end' 永不触发 ⇒ 必须按分块形态造夹具
    res.write('<!DOCTYPE html><html><head>' + 'a'.repeat(2000) + '</head><body>')
    const timer = setInterval(() => res.write('x'.repeat(2000)), 60)
    setTimeout(() => {
      clearInterval(timer)
      res.write('</body></html>')
      res.end()
    }, 700)
  })
  try {
    assert.equal(await probe({ healthPath: '/', healthMatch: '<!DOCTYPE html' })(s.port), true)
  } finally {
    await s.close()
  }
})

test('P2 大响应但不含匹配串 ⇒ 判不健康(不能因为"读到了很多字节"就放行)', async () => {
  const s = await startServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end('<html>' + 'y'.repeat(9000) + '</html>')
  })
  try {
    assert.equal(await probe({ healthPath: '/', healthMatch: '<!DOCTYPE html' })(s.port), false)
  } finally {
    await s.close()
  }
})

test('P3 api 族小 JSON 不回归(/api/health 含 status:ok)', async () => {
  const s = await startServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end('{"status":"ok","uptime":12}')
  })
  try {
    assert.equal(await probe({})(s.port), true)
  } finally {
    await s.close()
  }
})

test('P4 404 ⇒ false(路径写错不得算健康)', async () => {
  const s = await startServer((req, res) => {
    res.writeHead(404)
    res.end('<!DOCTYPE html> not here')
  })
  try {
    assert.equal(await probe({ healthPath: '/', healthMatch: '<!DOCTYPE html' })(s.port), false)
  } finally {
    await s.close()
  }
})

test('P5 端口没人听 ⇒ false 且不抛(旧形态靠 error 兜,新形态也必须兜住)', async () => {
  const taken = await startServer((req, res) => res.end('{"status":"ok"}'))
  const deadPort = taken.port
  await taken.close()
  assert.equal(await probe({ healthMatch: '' })(deadPort), false)
})

test('P6 形状锁:服务端只发 header 然后永远不发正文 ⇒ 必须在看门狗内给结论', async () => {
  const held = new Set()
  const s = await startServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' })
    res.write('<!DOCTYPE html>')
    held.add(res) // 故意不 end:没有 'end',也没有 error
  })
  try {
    const t0 = Date.now()
    const verdict = await probe({ healthPath: '/', healthMatch: '<!DOCTYPE html' })(s.port)
    assert.equal(verdict, false, '挂死的响应必须判不健康,而不是把调用方拖进永久等待')
    assert.ok(Date.now() - t0 < 8000, `看门狗必须在 ${WATCHDOG_MS}ms 量级收尾,实测 ${Date.now() - t0}ms`)
  } finally {
    for (const res of held) res.destroy()
    await s.close()
  }
})

test('P7 服务端发完部分正文后把 socket 掐掉 ⇒ 必须 settle 且判不健康', async () => {
  const s = await startServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' })
    res.write('<!DOCTYPE html>' + 'z'.repeat(2000))
    setTimeout(() => res.destroy(), 60)
  })
  try {
    assert.equal(await probe({ healthPath: '/', healthMatch: '<!DOCTYPE html' })(s.port), false)
  } finally {
    await s.close()
  }
})

test('P8 反向锁:不传 healthMatch 时只要求 200(旧契约不得被悄悄改掉)', async () => {
  const s = await startServer((req, res) => {
    res.writeHead(200)
    res.end('anything')
  })
  try {
    assert.equal(await probe({ healthPath: '/', healthMatch: '' })(s.port), true)
  } finally {
    await s.close()
  }
})

// ── 目标色"跑的是不是本次代码"(2026-10-30 同型第二面)──────────────────────────────
// 判据 = 源脚本 decideColorStart(纯函数)。每条都必须"摘掉修复就挂":
// 旧实现(端口健康即跳过启动)在 C3/C4/C6 三格上全判"跳过",正是 api 侧新代码静默不上的成因。
const { decideColorStart } = mod.__test__

test('C1 目标色端口无健康应答 ⇒ 必须起(两形态一致,不因 web/api 分叉)', () => {
  for (const isWebForm of [true, false]) {
    const d = decideColorStart({
      isWebForm,
      portHealthy: false,
      recordedSha: 'a'.repeat(40),
      currentSha: 'a'.repeat(40),
    })
    assert.equal(d.start, true, `isWebForm=${isWebForm} 时端口不健康必须起`)
  }
})

test('C2 web 形态健康也要起(前台阻塞进程,跳过等于永远跑旧构建)', () => {
  const sha = 'b'.repeat(40)
  const d = decideColorStart({ isWebForm: true, portHealthy: true, recordedSha: sha, currentSha: sha })
  assert.equal(d.start, true)
})

test('C3 api 形态健康但记录 sha ≠ 本次 ⇒ 必须起(旧实现这一格跳过 ⇒ 新代码永不生效)', () => {
  const d = decideColorStart({
    isWebForm: false,
    portHealthy: true,
    recordedSha: 'c'.repeat(40),
    currentSha: 'd'.repeat(40),
  })
  assert.equal(d.start, true)
  assert.match(d.reason, /≠/, '理由必须写清"记录 sha ≠ 本次",否则日志又变成一句无法复核的"跳过"')
})

test('C4 api 形态健康但无运行记录 ⇒ 必须起(不拿"没记录"当"已是最新")', () => {
  const d = decideColorStart({
    isWebForm: false,
    portHealthy: true,
    recordedSha: undefined,
    currentSha: 'e'.repeat(40),
  })
  assert.equal(d.start, true)
})

test('C5 api 形态健康且记录 sha = 本次 ⇒ 才允许跳过(唯一静默格,必须收窄到这里)', () => {
  const sha = 'f'.repeat(40)
  const d = decideColorStart({ isWebForm: false, portHealthy: true, recordedSha: sha, currentSha: sha })
  assert.equal(d.start, false)
})

test('C6 sha 判不出(git 不可用)⇒ 必须起,不许猜一个出来省冷启动', () => {
  const d = decideColorStart({
    isWebForm: false,
    portHealthy: true,
    recordedSha: 'a'.repeat(40),
    currentSha: '',
  })
  assert.equal(d.start, true)
})

test('C7 形状锁:源脚本第 2 步走 decideColorStart,不得再有"端口健康就跳过"的单边分支', () => {
  const src = fs.readFileSync(new URL('../win/ihui-api-bluegreen.mjs', import.meta.url), 'utf8')
  assert.equal(
    /if\s*\(\s*!isWebForm\s*&&\s*\(?\s*await\s+probeHealthy\(targetPort\)/.test(src),
    false,
    '旧形态(只对 api 形态问端口健康)必须已被删除 —— 它把"在服务"当成"是本次代码"',
  )
  assert.match(src, /decideColorStart\(\{/, '第 2 步必须由 decideColorStart 判定')
  assert.match(src, /writeRuntime\(/, '过门禁后必须落运行记录,否则下一轮永远判"记录缺失"')
})

test('C8 --code-sha 显式传入本次实际部署 SHA 时优先于当前 HEAD(防运行记录把旧产物误标成新提交)', () => {
  const sha = 'a'.repeat(40)
  assert.equal(parseArgs(['--code-sha', sha]).codeSha, sha)
  assert.equal(parseArgs(['--code-sha', 'not-a-sha']).codeSha, '')
  assert.equal(parseArgs([]).codeSha, '')
  assert.equal(parseArgs([]).prewarmOnly, false)
  assert.equal(parseArgs(['--prewarm-only']).prewarmOnly, true)
  assert.equal(parseArgs(['--prewarm-only', '--target', 'auto']).prewarmOnly, true)
  const src = fs.readFileSync(new URL('../win/ihui-api-bluegreen.mjs', import.meta.url), 'utf8')
  assert.match(src, /if \(\/\^\[0-9a-f\]\{40,64\}\$\/\.test\(args\.codeSha\)\) return args\.codeSha/, 'currentCodeSha 必须先认显式 codeSha')
})

test('C9 切换互斥锁:主切换持锁期间后台待命恢复不得重启旧色,状态代际变化也放弃恢复(2027-01-02 实测停旧色30s超时事故回归锁)', () => {
  assert.equal(parseArgs(['--finish-old', '--from-updated-at', '2027-01-02T14:29:04.062+08:00']).fromUpdatedAt, '2027-01-02T14:29:04.062+08:00')
  assert.equal(parseArgs([]).fromUpdatedAt, '')
  const src = fs.readFileSync(new URL('../win/ihui-api-bluegreen.mjs', import.meta.url), 'utf8')
  assert.match(src, /if \(!args\.dryRun\) acquireSwitchLock\(\)/, '主切换必须先持互斥锁')
  assert.match(src, /if \(switchLockHeldByOther\(\)\)/, 'finish-old 必须检测主切换锁并跳过待命恢复')
  assert.match(src, /nowUpdatedAt !== args\.fromUpdatedAt/, 'finish-old 必须核对状态代际,已被新一轮切换接管则放弃')
  assert.match(src, /'--from-updated-at', readStateUpdatedAt\(\)/, 'defer-drain 子进程必须携带出生时的状态代际')
  assert.match(src, /finally \{\s*\r?\n\s*if \(!args\.dryRun\) releaseSwitchLock\(\)/, '主切换无论成功失败都必须释放锁')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
