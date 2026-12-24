import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const source = fs.readFileSync(path.join(root, 'deploy', 'win', 'tunnel-fast-guard.ps1'), 'utf8')

test('AI 入口转发器 8803 无监听时跳过连续三次观察阈值立即处理', () => {
  assert.match(source, /\$aiFrontMissing\s*=\s*\(\$aiListeners\.Count\s*-eq\s*0\)/)
  assert.match(source, /if\s*\(\$aiFrontMissing\)\s*\{[\s\S]*?\$streak\s*=\s*\$RouterFailThreshold/)
})

test('AI 入口无监听时不被 AI 服务启动宽限期挡住恢复', () => {
  assert.match(source, /if\s*\(\$serviceName\s*-eq\s*\$AiServiceName\s*-and\s*\$AiStartupGraceSec\s*-gt\s*0\s*-and\s*\(-not\s*\$aiFrontMissing\)\)/)
})