// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 数据库自愈脚本的静态契约（2026-12-05 立）。
 *
 * 为什么用静态断言而不是真跑：真跑要停生产库再等 180 秒，代价太大且会打断在跑的服务；
 * 而这次翻车的三处全是**写死在脚本里的结构缺陷**，静态就能钉死：
 *   ① 变量覆盖（`$svc = Get-Service -Name $Svc` 覆盖常量 `$Svc`）→ 每次 Start-Service 必失败；
 *   ② 先杀后启（清 postgres 进程再启服务）→ 把仍在恢复的 postmaster 打死；
 *   ③ 无提权兜底 → 非提权令牌下 Start-Service 被拒时库永远起不来。
 * 断言只锁"这些坑不许回来"，不锁具体措辞。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const scriptPath = path.resolve(here, '..', '..', 'deploy', 'local-prod', 'ensure-pg.ps1')
const src = readFileSync(scriptPath, 'utf8')
// 文件头注释里逐字记录了旧缺陷（$svc = Get-Service 等）作为史料，断言只看真代码行，
// 否则"把坑写进注释"和"把坑写进逻辑"会被判成同一件事。
const code = src
  .split('\n')
  .filter((line) => !line.trim().startsWith('#'))
  .join('\n')

test('不再有变量覆盖：服务名常量只叫 $SvcName，且 Start-Service 用它', () => {
  assert.match(code, /Start-Service -Name \$SvcName/, 'Start-Service 必须用未被覆盖的服务名常量')
  assert.doesNotMatch(code, /\$svc\s*=\s*Get-Service/i, '禁止再用 $svc 接 Get-Service（大小写不敏感会覆盖 $Svc）')
})

test('不再先杀后启：判僵死前的恢复期脚本里没有 Stop-Process（恢复中的 postmaster 不许打）', () => {
  const lines = code.split(/\r?\n/)
  const zombieLine = lines.findIndex((l) => l.includes('判僵死'))
  assert.ok(zombieLine >= 0, '僵死分支判据不存在 ⇒ 无法确认 Stop-Process 被限定在僵死证明之后')
  const stopCmdLines = lines.map((l, i) => (/^\s*Stop-Process\b/.test(l) ? i : -1)).filter((i) => i >= 0)
  assert.ok(stopCmdLines.length <= 1, `Stop-Process 只允许作为判僵死且 pg_ctl stop 被拒后的最后手段，实得 ${stopCmdLines.length} 条命令`)
  if (stopCmdLines.length === 1) {
    assert.ok(stopCmdLines[0] > zombieLine, 'Stop-Process 必须位于判僵死分支之后')
    const stopLine = lines.findIndex((l) => l.includes('pg_ctl stop -m immediate') || l.includes('$PgCtl stop'))
    assert.ok(stopLine >= 0 && stopLine < stopCmdLines[0], 'Stop-Process 必须在 pg_ctl stop 之后')
  }
})

test('非提权兜底：Start-Service 失败后必须回落 pg_ctl start', () => {
  assert.match(code, /& \$PgCtl start -D \$DataDir/, '兜底必须是真启动（带 -D 数据目录）')
})

test('凭据现读：不硬编码 PGPASSWORD，口令从 DATABASE_URL 解析', () => {
  assert.doesNotMatch(code, /PGPASSWORD\s*=\s*'ihui_dev_/, '禁止把口令写死在脚本里')
  assert.match(code, /DATABASE_URL/, '必须从 .env 的 DATABASE_URL 取连接参数')
  assert.match(code, /UnescapeDataString/, '口令要按 URI 解码，否则含特殊字符必连不上')
})

test('判活三态：判不了返回 $null，不得冒充"通"或"不通"', () => {
  assert.match(code, /return \$null/, 'Test-Pg 必须能表达"未判定"')
  assert.match(code, /-eq \$true/, '调用点必须只用"明确为真"回落 ok')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
