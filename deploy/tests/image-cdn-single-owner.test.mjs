// =============================================================================
// 图片 CDN 单一所有者与高优先级常驻的回归锁(2027-01-01)
// =============================================================================
// 立因:2026-12-16 起 IHUI-ImageCDN 被改成「BootTrigger + 每分钟 TimeTrigger」直接跑
// node22 cdn-server(Plan Task 优先级 BelowNormal),部署构建一抬高优先级就把它饿死,
// API ops-watch 每 10 分钟探测超时 → 「图片 CDN 无应答」天天告警。
// 锁住五条,任一条被改回去 ⇒ 当场翻红:
//   S1 装机脚本:nssm 服务 Auto、HIGH_PRIORITY_CLASS、AppExit Restart、SCM failure 恢复、
//      只监听 127.0.0.1、禁用旧计划任务并回读 <Enabled>false</Enabled>
//   S2 回退壳 run-cdn.bat:检测到 nssm 服务在位就拒绝启动第二个 cdn-server(旧任务被误启用也不抢 80)
//   S3 nssm-service-reconcile 目录:IHUI-IMAGE-CDN 为 Auto / priority=128 / Restart / 日志轮转 / 127.0.0.1
//   S4 调度名册:IHUI-ImageCDN 登记 disabledIntent(不再被调度体检当过期未跑)
//   S5 cdn-bootstrap -Install 服务在位时拒绝再注册开机任务
// 跑法:node --test deploy/tests/image-cdn-single-owner.test.mjs
// =============================================================================
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const read = (rel) => {
  const p = join(ROOT, rel)
  if (!existsSync(p)) throw new Error(`源文件不在位: ${rel}`)
  return readFileSync(p, 'utf8')
}

test('S1 装机脚本:Auto + High 优先级 + 自动重启 + SCM failure + 仅环回 + 禁用旧任务', () => {
  const src = read('deploy/win/install-image-cdn-service.ps1')
  assert.match(src, /@\('AppPriority', 'HIGH_PRIORITY_CLASS'\)/, 'nssm AppPriority 不再是 HIGH_PRIORITY_CLASS')
  assert.match(src, /@\('Start', 'SERVICE_AUTO_START'\)/, '服务启动类型不再是自动')
  assert.match(src, /AppExit Default Restart/, '进程退出后不再自动拉起')
  assert.match(src, /sc\.exe failure \$ServiceName 'reset=' '86400'/, '缺 SCM 级 failure 恢复动作(nssm 宿主崩了没人拉回)')
  assert.match(src, /sc\.exe failureflag \$ServiceName 1/, '缺 failureflag(非崩溃异常退出不触发恢复)')
  assert.match(src, /--http-port \{2\} --host 127\.0\.0\.1/, 'CDN 必须只监听环回,不得回退 0.0.0.0')
  assert.match(src, /<Enabled>false<\/Enabled>/, '禁用旧计划任务后必须回读确认')
})

test('S2 回退壳 run-cdn.bat:服务在位时拒绝起第二个 cdn-server', () => {
  const bat = read('deploy/win/run-cdn.bat')
  assert.ok(!/[^\x00-\x7F]/.test(bat), 'run-cdn.bat 必须纯 ASCII:cmd 对 UTF-8 中文 + LF 的批处理会解析错位')
  const guard = bat.indexOf('sc query IHUI-IMAGE-CDN')
  const launch = bat.indexOf('"%NODE_EXE%" "%IHUI_ROOT%\\deploy\\cdn-server.js"')
  assert.ok(guard > 0, 'run-cdn.bat 缺少 sc query IHUI-IMAGE-CDN 单所有者守卫')
  assert.ok(launch > guard, '守卫必须位于启动 cdn-server 之前')
  const guardBlock = bat.slice(guard, launch)
  assert.match(guardBlock, /if not errorlevel 1/, '服务存在分支缺失')
  assert.match(guardBlock, /exit \/b 0/, '服务在位时必须直接退出(不得回落到起 node)')
})

test('S3 nssm 服务对账目录:IHUI-IMAGE-CDN = Auto / High / Restart / 日志轮转 / 环回', () => {
  const src = read('deploy/win/nssm-service-reconcile.ps1')
  const m = src.match(/\$svc = 'IHUI-IMAGE-CDN'\s*\n\s*\$catalog\[\$svc\] = @\{[\s\S]*?\n  \}/)
  assert.ok(m, '对账目录里找不到 IHUI-IMAGE-CDN 段')
  const block = m[0]
  assert.match(block, /start = 'Auto'/, 'catalog 把服务写回 Manual 会让 :80 开机不自起')
  assert.match(block, /priority = 128/, 'catalog 丢了 High 优先级(部署构建会再次饿死 CDN)')
  assert.match(block, /appExit = 'Restart'/, 'catalog 丢了退出自动重启')
  assert.match(block, /appStdout = '\$\{REPO_ROOT\}\\logs\\svc-imagecdn-nssm\.log'/, 'catalog 丢了日志落盘')
  assert.match(block, /rotateFiles = 1/, 'catalog 丢了日志轮转')
  assert.match(block, /--host 127\.0\.0\.1/, 'catalog 丢了环回监听')
})

test('S4 调度名册:IHUI-ImageCDN 登记为有意停用', () => {
  const roster = JSON.parse(read('scripts/data/scheduler-roster.json'))
  assert.equal(roster.tasks?.['IHUI-ImageCDN']?.disabledIntent, true, '名册缺 IHUI-ImageCDN.disabledIntent,调度体检会再次把它判成过期未跑')
})

test('S5 cdn-bootstrap -Install:服务在位时拒绝再注册开机任务', () => {
  const src = read('deploy/cdn-bootstrap.ps1')
  assert.match(src, /Get-Service -Name 'IHUI-IMAGE-CDN'/, '缺 nssm 服务在位检测')
  assert.match(src, /-Install 未执行/, '缺拒绝注册第二所有者的出口')
})

test('S6 bootstrap-autonomy:新机缺失 IHUI-IMAGE-CDN 时必须走专用安装器而非通用低配 nssm', () => {
  const src = read('deploy/win/bootstrap-autonomy.ps1')
  assert.match(src, /\$s\.name -eq 'IHUI-IMAGE-CDN'/, 'bootstrap 未识别 IHUI-IMAGE-CDN 专用安装路径')
  assert.match(src, /install-image-cdn-service\.ps1/, 'bootstrap 未调用 install-image-cdn-service.ps1')
  const at = src.indexOf("$s.name -eq 'IHUI-IMAGE-CDN'")
  const call = src.indexOf('install-image-cdn-service.ps1', at)
  assert.ok(at > 0 && call > at, '专用安装器调用必须在通用 nssm install 分支之前')
})

test('S7 退役看门狗 cdn-watchdog:服务在位立即退出,不得抢 :80 起第二份', () => {
  const src = read('deploy/win/cdn-watchdog.ps1')
  const guard = src.indexOf("Get-Service -Name 'IHUI-IMAGE-CDN'")
  const launch = src.indexOf('Start-Process -FilePath $node')
  assert.ok(guard > 0, '缺 IHUI-IMAGE-CDN 服务在位守卫')
  assert.ok(launch > guard, '服务守卫必须位于拉起 cdn-server 之前')
  const block = src.slice(guard, launch)
  assert.match(block, /exit 0/, '服务在位时必须直接退出')
})
