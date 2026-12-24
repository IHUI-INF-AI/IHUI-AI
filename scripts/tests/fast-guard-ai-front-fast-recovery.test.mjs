import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const source = fs.readFileSync(path.join(root, 'deploy', 'win', 'tunnel-fast-guard.ps1'), 'utf8')

test('本地入口端口无监听时跳过连续三次观察阈值立即处理，但不在服务过渡态抢跑', () => {
  assert.match(source, /function Test-ServiceTransitioning\(\[string\]\$Name\)\s*\{[\s\S]*?StartPending[\s\S]*?StopPending/)
  assert.match(source, /\$aiFrontMissing\s*=\s*\(\(\$aiListeners\.Count\s*-eq\s*0\)\s*-and\s*\(-not\s*\(Test-ServiceTransitioning \$AiFrontServiceName\)\)\)/)
  assert.match(source, /\$aiFrontMissing\)\s*\{[\s\S]*?\$streak\s*=\s*\$RouterFailThreshold/)
})

test('443 入口转发器端口无监听时跳过连续三次观察阈值立即处理', () => {
  assert.match(source, /\$edgePortMissing\s*=\s*\(-not\s*\(Test-LocalPortOpen \$edgePort\)\)/)
  assert.match(source, /if\s*\(\$edgePortMissing\)\s*\{[\s\S]*?\$streak\s*=\s*\$EdgeFailThreshold/)
})

test('Web/API 路由端口无监听时跳过连续三次观察阈值立即处理', () => {
  assert.match(source, /\$servicePortMissing\s*=\s*\$true/)
  assert.match(source, /if\s*\(\$servicePortMissing\)\s*\{[\s\S]*?\$streak\s*=\s*\$RouterFailThreshold/)
  assert.match(source, /\$serviceName\s*-ne\s*\$AiServiceName/)
})

test('AI 入口无监听时不被 AI 服务启动宽限期挡住恢复', () => {
  assert.match(source, /if\s*\(\$serviceName\s*-eq\s*\$AiServiceName\s*-and\s*\$AiStartupGraceSec\s*-gt\s*0\s*-and\s*\(-not\s*\$aiFrontMissing\)\)/)
})

test('活跃色后端端口无监听时跳过连续三次观察阈值立即处理', () => {
  assert.match(source, /\$activePortMissing\s*=\s*\(-not\s*\(Test-LocalPortOpen \$activePort\)\)/)
  assert.match(source, /if\s*\(\$activePortMissing\)\s*\{[\s\S]*?\$streak\s*=\s*\$BackendFailThreshold/)
})

test('cloudflared 计划任务已停止时跳过三次观察阈值立即恢复，运行中异常仍保留阈值', () => {
  assert.match(source, /function Test-ScheduledTaskNotRunning\(\[string\]\$Name\)\s*\{[\s\S]*?Get-ScheduledTask[\s\S]*?Running[\s\S]*?Queued[\s\S]*?Unknown/)
  assert.match(source, /if\s*\(Test-ScheduledTaskNotRunning \$task\)\s*\{[\s\S]*?\$streak\s*=\s*\$FailThreshold/)
})