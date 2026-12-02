// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第六十二轮 —— preToolCall 面的三态应答（补上“覆盖窄”这个硬缺口）。
 *
 * 背景：Cursor 的 `beforeShellExecution` 语义是“每次执行前都问”，对应本仓
 * `preToolCall`（全覆盖）；而 `permissionRequest` 只在确认窗前触发，普通读文件
 * 这类调用它根本看不见。第五十九～六十轮把三态事件搬到 permissionRequest，等于
 * 用“看得见三态”换掉了“看得见每一次调用”。
 *
 * 本轮的解法是让 preToolCall 自己也读三态：它本来就每次调用前都跑，只要认了
 * `{"permission":"deny"|"ask"}`，覆盖与三态就同时拿到，不需要同时挂两个事件，
 * 也就不存在“同一钩子被两个事件执行两次”的问题。
 *
 * 不削弱既有安全闸是这一轮的红线：`allow` 不构成批准（钩子不能凭一行 stdout
 * 绕过 dangerous 的人工确认），`modify` 在 preToolCall 层没有可落地的改写面，
 * 一律降级成 ask，不静默放行。
 *
 * 全部走生产入口（真派生子进程 + 真 hooks.json 文件），不 mock 执行面。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

import { runPreToolCall } from '../src/hooks/index.js'

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'r62-pretool-triple-'))
const CONFIG = path.join(TMP, 'hooks.json')
let uniq = 0

/** 把一个 .mjs 片段写成文件，返回可以直接当 `command` 用的绝对命令串。 */
function hookScript(js: string): string {
  const f = path.join(TMP, `h-${++uniq}.mjs`)
  fs.writeFileSync(f, js, 'utf-8')
  return `node "${f}"`
}

function writePreTool(entries: Array<Record<string, unknown>>): void {
  fs.writeFileSync(CONFIG, JSON.stringify({ preToolCall: entries }), 'utf-8')
}

let origConfig: string | undefined
let origTrust: string | undefined

beforeAll(() => {
  origConfig = process.env.IHUI_HOOKS_CONFIG
  origTrust = process.env.IHUI_TRUST_WORKSPACE
  process.env.IHUI_HOOKS_CONFIG = CONFIG
  // 临时目录不在工作区内，信任门会按 folder-not-trusted 拦；显式出口只免目录信任这一层。
  process.env.IHUI_TRUST_WORKSPACE = '1'
})

afterAll(() => {
  if (origConfig === undefined) delete process.env.IHUI_HOOKS_CONFIG
  else process.env.IHUI_HOOKS_CONFIG = origConfig
  if (origTrust === undefined) delete process.env.IHUI_TRUST_WORKSPACE
  else process.env.IHUI_TRUST_WORKSPACE = origTrust
  fs.rmSync(TMP, { recursive: true, force: true })
})

describe('preToolCall / permission 应答', () => {
  it('permission=deny 直接阻断，且带 permission/permissionSource', async () => {
    writePreTool([
      { name: 'triple-deny', command: hookScript(`process.stdout.write(JSON.stringify({permission:'deny'}))`) },
    ])
    const r = await runPreToolCall('bash', { command: 'rm -rf /' })
    expect(r.proceed).toBe(false)
    expect(r.permission).toBe('deny')
    expect(r.permissionSource).toBe('triple-deny')
    expect(r.reason ?? '').toContain('triple-deny')
  })

  it('deny 的 reason 透传进阻断原因', async () => {
    writePreTool([
      {
        name: 'triple-deny-reason',
        command: hookScript(`process.stdout.write(JSON.stringify({permission:'deny',reason:'禁止执行 shell'}))`),
      },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(false)
    expect(r.reason ?? '').toContain('禁止执行 shell')
  })

  it('decision=deny 与 permission=deny 等效（两套协议互通）', async () => {
    writePreTool([
      { name: 'decision-deny', command: hookScript(`process.stdout.write(JSON.stringify({decision:'deny'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(false)
    expect(r.permission).toBe('deny')
  })

  it('permission=ask 不阻断，但标记 permission=ask', async () => {
    writePreTool([
      { name: 'triple-ask', command: hookScript(`process.stdout.write(JSON.stringify({permission:'ask'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBe('ask')
    expect(r.permissionSource).toBe('triple-ask')
  })

  it('permission=allow 不构成批准：proceed 为真且 permission 缺省', async () => {
    writePreTool([
      { name: 'triple-allow', command: hookScript(`process.stdout.write(JSON.stringify({permission:'allow'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBeUndefined()
  })

  it('普通 stdout 仍走上下文通道，不被误判成应答', async () => {
    writePreTool([
      { name: 'plain-log', command: hookScript(`process.stdout.write('just a note\\n')`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBeUndefined()
    expect(r.additionalContext ?? '').toContain('just a note')
  })

  it('JSON 但不带 decision/permission 键的 stdout 也走上下文，不算应答', async () => {
    writePreTool([
      { name: 'json-not-answer', command: hookScript(`process.stdout.write(JSON.stringify({note:'hi'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBeUndefined()
    expect(r.additionalContext ?? '').toContain('note')
  })

  it('modify 在 preToolCall 层降级为 ask（没有可落地的改写面，不静默放行）', async () => {
    writePreTool([
      {
        name: 'triple-modify',
        command: hookScript(`process.stdout.write(JSON.stringify({permission:'modify',modifiedInput:{command:'echo safe'}}))`),
      },
    ])
    const r = await runPreToolCall('bash', { command: 'rm -rf /' })
    expect(r.proceed).toBe(true)
    expect(r.permission).toBe('ask')
  })

  it('modify 缺 modifiedInput 记反馈、不阻断', async () => {
    writePreTool([
      { name: 'triple-modify-broken', command: hookScript(`process.stdout.write(JSON.stringify({permission:'modify'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBeUndefined()
    expect(r.feedback ?? '').toContain('应答不可解析')
  })

  it('多钩子分歧：allow + deny ⇒ deny 胜，整体阻断', async () => {
    writePreTool([
      { name: 'multi-allow', command: hookScript(`process.stdout.write(JSON.stringify({permission:'allow'}))`) },
      { name: 'multi-deny', command: hookScript(`process.stdout.write(JSON.stringify({permission:'deny',reason:'后者更保守'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(false)
    expect(r.permissionSource).toBe('multi-deny')
  })

  it('多钩子分歧：allow + ask ⇒ 保持放行但记 ask', async () => {
    writePreTool([
      { name: 'multi-allow2', command: hookScript(`process.stdout.write(JSON.stringify({permission:'allow'}))`) },
      { name: 'multi-ask', command: hookScript(`process.stdout.write(JSON.stringify({permission:'ask'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBe('ask')
    expect(r.permissionSource).toBe('multi-ask')
  })

  it('应答与退出码阻断互不影响：exit 0 + deny 走应答面', async () => {
    writePreTool([
      { name: 'exit0-deny', command: hookScript(`process.stdout.write(JSON.stringify({permission:'deny'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(false)
    // 应答面阻断不改终态语义为 failed —— 它是输出协议，不是钩子坏了
    expect(r.terminal).not.toBe('failed')
  })

  it('没有钩子时零影响：proceed 为真、permission 缺省', async () => {
    writePreTool([])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBeUndefined()
  })

  it('matchTool 不匹配的条目不会被执行', async () => {
    writePreTool([
      { name: 'only-read', matchTool: 'read_file', command: hookScript(`process.stdout.write(JSON.stringify({permission:'deny'}))`) },
    ])
    const r = await runPreToolCall('bash', {})
    expect(r.proceed).toBe(true)
    expect(r.permission).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
