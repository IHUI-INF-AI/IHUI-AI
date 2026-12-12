import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const monitorPath = process.env.IHUI_MONITOR_PATH || resolve('deploy/win/ihui-monitor.ps1')
const source = readFileSync(monitorPath, 'utf8')

test('硬故障绕过 24h 族窗,但仍走 4h 身份去重', () => {
  const gate = source.indexOf('$isHardDown =')
  const due = source.indexOf('$due = Test-AlertDue -Sig $isig', gate)
  assert.ok(gate > 0, '缺少硬故障判定')
  assert.ok(due > gate, '硬故障判定必须在身份去重之前')
  assert.match(source, /硬故障\(连续3次确认\)绕过族窗/)
  assert.ok(source.includes('档=访问异常\\(连续3次确认\\)'))
})

test('非部署窗口手工停到同族无上游会被点名', () => {
  assert.match(source, /function Get-ManualBlueGreenStopItems/)
  assert.match(source, /Message -match 'STOP control'/)
  assert.match(source, /只报\*\*停止当时同族另一色也没在跑\*\*/)
  assert.match(source, /\$lastStart =/)
  assert.match(source, /\$lastStop =/)
  assert.match(source, /Get-ManualBlueGreenStopItems -WindowState \$winNow/)
  assert.match(source, /手工停服取 Windows 事件日志 nssm 1040/)
})
