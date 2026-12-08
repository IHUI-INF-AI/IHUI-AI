// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池网关自愈脚本的静态契约（2026-12-05 立）。
 *
 * 为什么用静态断言：真跑要停掉生产网关再等它重启，验证成本高；
 * 而这一类翻车全是"写死在脚本里的结构缺陷"，静态就能钉死：
 *   ① 用可见窗口拉起（弹黑窗）→ 违反零弹窗铁律；
 *   ② 端口没开就先杀进程 → 把正在预热的网关打死，永远起不来；
 *   ③ 仓库根写死盘符 → 换机/换盘即失效（本项目明令禁止）；
 *   ④ 判不了却报成功 → 端口消失被静默吞掉，正是本次事故的形态。
 * 断言只锁"这些坑不许回来"，不锁具体措辞。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const scriptPath = path.resolve(here, '..', '..', 'deploy', 'local-prod', 'ensure-pool-gw.ps1')
const src = readFileSync(scriptPath, 'utf8')
// 文件头注释逐字记录了事故背景，断言只看真代码行
const code = src
  .split('\n')
  .filter((line) => !line.trim().startsWith('#'))
  .join('\n')

test('默认端口是 8813，且可被参数覆盖', () => {
  assert.match(code, /\[int\]\$Port\s*=\s*8813/, '默认端口必须是号池网关的 8813')
})

test('零弹窗：拉起必须走 wscript //B + -WindowStyle Hidden', () => {
  assert.match(code, /wscript\.exe/, '必须用 wscript 启动 .vbs（SW_HIDE）')
  assert.match(code, /'\/\/B'/, 'wscript 必须带 //B 批处理模式，否则可能弹窗')
  assert.match(code, /-WindowStyle Hidden/, 'Start-Process 必须显式 Hidden')
})

test('不杀进程：预热中的网关只等不杀', () => {
  assert.doesNotMatch(code, /Stop-Process/i, '网关预热 10~14 秒，杀掉就永远起不来')
  assert.doesNotMatch(code, /taskkill/i, '禁止用 taskkill 清场')
})

test('仓库根从脚本自身位置推导，不写死盘符', () => {
  assert.match(code, /\$PSScriptRoot/, '必须用 $PSScriptRoot 推导仓库根')
  assert.doesNotMatch(code, /C:\\IHUI-AI/i, '禁止把仓库路径写死成 C:\\IHUI-AI')
})

test('判活看真实监听态，判不了返回 2 不冒充成功', () => {
  assert.match(code, /Get-NetTCPConnection -LocalPort \$p -State Listen/, '判活必须看 Listen 态')
  assert.match(code, /exit 2/, '起不来/超时必须用退出码 2 表达未判定')
  assert.match(code, /exit 0/, '在听才算成功')
})

test('日志落 logs\\pool-gw-ensure.log 且自我裁剪', () => {
  assert.match(code, /pool-gw-ensure\.log/, '日志路径必须是 logs\\pool-gw-ensure.log')
  assert.match(code, /2000/, '日志必须裁剪，防止无限增长')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
