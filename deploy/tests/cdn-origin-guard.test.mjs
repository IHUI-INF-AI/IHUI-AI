// =============================================================================
// 图片 CDN 端口 80 单所有者守卫回归锁(2027-01-01)
// =============================================================================
// cdn-server.js 在真正 listen 之前必须过 deploy/cdn-origin-guard.js:
//   · Windows 服务 IHUI-IMAGE-CDN 存在时,只放行它的子进程(ppid == 服务宿主 PID);
//   · 计划任务/手工直接跑 `node cdn-server.js --http-port 80` ⇒ 拒绝退出(exit 2);
//   · 非 80 端口、服务不存在、非 Windows、服务状态取不到(unknown)⇒ 放行,不误伤开发/测试。
// 跑法:node --test deploy/tests/cdn-origin-guard.test.mjs
// =============================================================================
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const guard = require(join(ROOT, 'deploy', 'cdn-origin-guard.js'))

test('解析 sc queryex 的宿主 PID;取不到回 0', () => {
  const sample = 'SERVICE_NAME: IHUI-IMAGE-CDN\r\n        STATE : 4 RUNNING\r\n        PID : 32160\r\n'
  assert.equal(guard.parseServicePid(sample), 32160)
  assert.equal(guard.parseServicePid('SERVICE_NAME: X\r\n'), 0)
  assert.equal(guard.parseServicePid(''), 0)
})

test('纯判据:服务存在时,非服务子进程在 :80 必须被拒绝', () => {
  const v = guard.decideCdnStartGuard({
    platform: 'win32',
    port: 80,
    ppid: 9999,
    service: { exists: true, pid: 32160, unknown: false },
  })
  assert.equal(v.refuse, true)
  assert.equal(v.reason, 'foreign-owner')
  assert.match(v.message, /IHUI-IMAGE-CDN/)
  assert.match(v.message, /nssm restart/)
})

test('纯判据:允许服务子进程、非 80 端口、服务不存在、非 Windows、服务状态取不到', () => {
  const base = { platform: 'win32', port: 80, ppid: 32160, service: { exists: true, pid: 32160, unknown: false } }
  assert.equal(guard.decideCdnStartGuard(base).refuse, false, '服务宿主直接拉起的子进程必须放行')
  assert.equal(guard.decideCdnStartGuard({ ...base, port: 8080 }).refuse, false, '开发/测试非 80 端口不得被拦')
  assert.equal(guard.decideCdnStartGuard({ ...base, service: { exists: false, pid: 0, unknown: false } }).refuse, false, '服务不在位时手工兜底放行')
  assert.equal(guard.decideCdnStartGuard({ ...base, platform: 'linux' }).refuse, false, '非 Windows 不适用')
  assert.equal(guard.decideCdnStartGuard({ ...base, service: { exists: false, pid: 0, unknown: true } }).refuse, false, '服务状态取不到必须 fail-open')
})

test('queryCdnService:SC 查询成功取 PID;1060 判服务不存在;其他失败判 unknown', () => {
  const okExec = () => 'SERVICE_NAME: IHUI-IMAGE-CDN\r\n        PID                : 32160\r\n'
  assert.deepEqual(guard.queryCdnService({ platform: 'win32', execFileSync: okExec }), { exists: true, pid: 32160, unknown: false })

  const missingExec = () => {
    const e = new Error('Command failed')
    e.stdout = '[SC] EnumQueryServicesStatus:OpenService FAILED 1060:\r\n指定的服务未安装。'
    throw e
  }
  assert.deepEqual(guard.queryCdnService({ platform: 'win32', execFileSync: missingExec }), { exists: false, pid: 0, unknown: false })

  const timeoutExec = () => {
    const e = new Error('ETIMEDOUT')
    throw e
  }
  assert.deepEqual(guard.queryCdnService({ platform: 'win32', execFileSync: timeoutExec }), { exists: false, pid: 0, unknown: true })

  let called = 0
  guard.queryCdnService({ platform: 'linux', execFileSync: () => { called++ } })
  assert.equal(called, 0, '非 Windows 不得调用 sc.exe')
})

test('入口判据 checkCdnStartGuard:只有 win32+:80 才查询服务并可能拒绝', () => {
  let calls = 0
  const stubExec = () => {
    calls++
    return 'SERVICE_NAME: IHUI-IMAGE-CDN\r\n        PID : 32160\r\n'
  }
  assert.equal(guard.checkCdnStartGuard({ platform: 'win32', port: 8080, execFileSync: stubExec, ppid: 1 }).refuse, false)
  assert.equal(calls, 0, '非 80 端口不应查询 sc')
  assert.equal(guard.checkCdnStartGuard({ platform: 'win32', port: 80, execFileSync: stubExec, ppid: 1 }).refuse, true)
  assert.equal(guard.checkCdnStartGuard({ platform: 'win32', port: 80, execFileSync: stubExec, ppid: 32160 }).refuse, false)
})

test('接线锁:cdn-server.js 在 listen 之前引入并调用守卫(exit 2)', () => {
  const src = readFileSync(join(ROOT, 'deploy', 'cdn-server.js'), 'utf8')
  const reqAt = src.indexOf("require('./cdn-origin-guard')")
  const callAt = src.indexOf('checkCdnStartGuard({ port: cfg.httpPort })')
  const listenAt = src.indexOf('.listen(cfg.httpPort')
  assert.ok(reqAt > 0, 'cdn-server.js 未引入 cdn-origin-guard')
  assert.ok(callAt > reqAt, 'cdn-server.js 未调用 checkCdnStartGuard')
  assert.ok(listenAt > callAt, '守卫必须位于 http 监听之前')
  assert.match(src.slice(callAt, listenAt), /process\.exit\(2\)/, '拒绝启动必须以非零码退出')
  assert.doesNotMatch(src, /process\.exit\(2\)[\s\S]{0,200}listen\(cfg\.httpPort/, '守卫不得放行到 listen')
})

test('实机反证:服务在位时直接 spawn cdn-server --http-port 80 必须 exit 2(不抢端口)', (t) => {
  const svc = guard.queryCdnService()
  if (!svc.exists) return t.skip('本机未安装 IHUI-IMAGE-CDN 服务,跳过实机拒绝测试')
  const r = spawnSync(
    process.execPath,
    [
      join(ROOT, 'deploy', 'cdn-server.js'),
      '--root',
      join(ROOT, 'deploy', 'server-root'),
      '--http-port',
      '80',
      '--host',
      '127.0.0.1',
    ],
    { encoding: 'utf8', timeout: 15000, windowsHide: true },
  )
  assert.equal(r.status, 2, `野节点直跑 :80 必须被守卫拒绝(exit 2),实际 status=${r.status} stderr=${r.stderr}`)
  assert.match(`${r.stdout || ''}${r.stderr || ''}`, /拒绝启动/, '拒绝输出缺少明确原因')
})
