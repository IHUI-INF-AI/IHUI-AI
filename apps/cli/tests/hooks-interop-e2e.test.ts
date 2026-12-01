// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { loadHooksConfig } from '../src/hooks/index.js'

const tmpDirs: string[] = []

function makeWorkspace(): { root: string; cursorDir: string; claudeDir: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-hooks-interop-'))
  tmpDirs.push(root)
  const cursorDir = path.join(root, '.cursor')
  const claudeDir = path.join(root, '.claude')
  fs.mkdirSync(cursorDir, { recursive: true })
  fs.mkdirSync(claudeDir, { recursive: true })
  return { root, cursorDir, claudeDir }
}

afterAll(() => {
  for (const d of tmpDirs) {
    try { fs.rmSync(d, { recursive: true, force: true }) } catch { /* 清理失败不影响断言 */ }
  }
})

describe('hooks-interop / 真实文件系统', () => {
  it('项目级 .cursor/hooks.json 被读进来', () => {
    const ws = makeWorkspace()
    fs.writeFileSync(
      path.join(ws.cursorDir, 'hooks.json'),
      JSON.stringify({
        version: 1,
        hooks: {
          preToolUse: [{ command: '.cursor/hooks/validate.sh' }],
          beforeShellExecution: [{ command: '.cursor/hooks/sql-guard.sh' }],
        },
      }),
      'utf-8',
    )
    const cfg = loadHooksConfig(ws.root)
    expect(cfg.preToolCall?.some((e) => e.command?.includes('validate.sh'))).toBe(true)
    // 降级那条也进了 preToolCall，并带 Bash 谓词
    expect(cfg.preToolCall?.some((e) => e.command?.includes('sql-guard.sh') && e.matchTool === 'Bash')).toBe(true)
  })

  it('项目级 .claude/settings.json 被读进来', () => {
    const ws = makeWorkspace()
    fs.writeFileSync(
      path.join(ws.claudeDir, 'settings.json'),
      JSON.stringify({
        hooks: {
          PostToolUse: [{ hooks: [{ type: 'command', command: './hooks/audit.sh', timeout: 5 }] }],
        },
      }),
      'utf-8',
    )
    const cfg = loadHooksConfig(ws.root)
    const hit = cfg.postToolCall?.find((e) => e.command?.includes('audit.sh'))
    expect(hit).toBeTruthy()
    expect(hit?.timeout).toBe(5000)
  })

  it('Cursor 与 Claude 两份配置同时存在时都生效', () => {
    const ws = makeWorkspace()
    fs.writeFileSync(
      path.join(ws.cursorDir, 'hooks.json'),
      JSON.stringify({ version: 1, hooks: { preToolUse: [{ command: 'c.sh' }] } }),
      'utf-8',
    )
    fs.writeFileSync(
      path.join(ws.claudeDir, 'settings.json'),
      JSON.stringify({ hooks: { PreToolUse: [{ hooks: [{ command: 'cl.sh' }] }] } }),
      'utf-8',
    )
    const cfg = loadHooksConfig(ws.root)
    expect(cfg.preToolCall?.some((e) => e.command === 'c.sh')).toBe(true)
    expect(cfg.preToolCall?.some((e) => e.command === 'cl.sh')).toBe(true)
  })

  it('IHUI_HOOKS_INTEROP=0 时第三方配置不生效', () => {
    const ws = makeWorkspace()
    fs.writeFileSync(
      path.join(ws.cursorDir, 'hooks.json'),
      JSON.stringify({ version: 1, hooks: { preToolUse: [{ command: 'should-not-load.sh' }] } }),
      'utf-8',
    )
    const prev = process.env.IHUI_HOOKS_INTEROP
    process.env.IHUI_HOOKS_INTEROP = '0'
    try {
      const cfg = loadHooksConfig(ws.root)
      expect(cfg.preToolCall?.some((e) => e.command?.includes('should-not-load')) ?? false).toBe(false)
    } finally {
      if (prev === undefined) delete process.env.IHUI_HOOKS_INTEROP
      else process.env.IHUI_HOOKS_INTEROP = prev
    }
  })

  it('原生 .ihui/hooks.json 不受影响（旧行为逐字不变）', () => {
    const ws = makeWorkspace()
    const nativeDir = path.join(ws.root, '.ihui')
    fs.mkdirSync(nativeDir, { recursive: true })
    fs.writeFileSync(
      path.join(nativeDir, 'hooks.json'),
      JSON.stringify({ preToolCall: [{ name: 'native', command: 'n.sh' }] }),
      'utf-8',
    )
    const cfg = loadHooksConfig(ws.root)
    expect(cfg.preToolCall?.some((e) => e.command === 'n.sh')).toBe(true)
  })
})
