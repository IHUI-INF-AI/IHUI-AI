// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { detectSource, mergeNormalized, normalizeHooksConfig } from '../src/hooks/interop.js'

describe('interop / 来源判定', () => {
  it('带 version 的判 Cursor', () => {
    expect(detectSource({ version: 1, hooks: { preToolUse: [] } })).toBe('cursor')
  })

  it('PascalCase 事件名判 Claude', () => {
    expect(detectSource({ hooks: { PreToolUse: [], PostToolUse: [] } })).toBe('claude')
  })

  it('全 camelCase 无 version 判 native', () => {
    expect(detectSource({ hooks: { preToolCall: [] } })).toBe('native')
  })

  it('非对象判 unknown', () => {
    expect(detectSource(null)).toBe('unknown')
    expect(detectSource({})).toBe('unknown')
  })
})

describe('interop / Claude 格式', () => {
  it('PreToolUse 映射到 preToolCall 并展开 hooks 数组', () => {
    const r = normalizeHooksConfig({
      hooks: {
        PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './validate.sh' }] }],
      },
    })
    expect(r.source).toBe('claude')
    expect(r.config.preToolCall?.length).toBe(1)
    expect(r.config.preToolCall?.[0].command).toBe('./validate.sh')
  })

  it('timeout 秒换算为毫秒', () => {
    const r = normalizeHooksConfig({
      hooks: { PostToolUse: [{ hooks: [{ type: 'command', command: 'audit.sh', timeout: 5 }] }] },
    })
    expect(r.config.postToolCall?.[0].timeout).toBe(5000)
  })

  it('UserPromptSubmit 映射到 userPromptSubmit', () => {
    const r = normalizeHooksConfig({
      hooks: { UserPromptSubmit: [{ hooks: [{ command: 'guard.sh' }] }] },
    })
    expect(r.config.userPromptSubmit?.length).toBe(1)
  })

  it('Notification 映射到我方 notification（不丢）', () => {
    const r = normalizeHooksConfig({ hooks: { Notification: [{ hooks: [{ command: 'n.sh' }] }] } })
    expect(r.config.notification?.length).toBe(1)
    expect(r.unknownEvents).toEqual([])
  })
})

describe('interop / Cursor 格式', () => {
  it('preToolUse 映射到 preToolCall', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { preToolUse: [{ command: 'p.sh' }] } })
    expect(r.source).toBe('cursor')
    expect(r.config.preToolCall?.[0].command).toBe('p.sh')
  })

  it('beforeShellExecution 降级到 preToolCall + matchTool=Bash，并写明理由', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { beforeShellExecution: [{ command: 'sql-guard.sh' }] } })
    expect(r.config.preToolCall?.[0].matchTool).toBe('Bash')
    expect(r.degraded.some((d) => d.from === 'beforeShellExecution' && d.to === 'preToolCall')).toBe(true)
  })

  it('afterFileEdit 降级到 postToolCall + matchTool=Edit', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { afterFileEdit: [{ command: 'fmt.sh' }] } })
    expect(r.config.postToolCall?.[0].matchTool).toBe('Edit')
  })

  it('failClosed 映射成 blockOnError', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { beforeMCPExecution: [{ command: 'm.sh', failClosed: true }] } })
    expect(r.config.preToolCall?.[0].blockOnError).toBe(true)
  })

  it('Tab 钩子与 workspaceOpen 如实报 unknown，不静默丢', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { beforeTabFileRead: [{ command: 't.sh' }], workspaceOpen: [{ command: 'w.sh' }] } })
    expect(r.unknownEvents.sort()).toEqual(['beforeTabFileRead', 'workspaceOpen'].sort())
    expect((r.config as Record<string, unknown>).beforeTabFileRead).toBeUndefined()
  })
})

describe('interop / 去重', () => {
  it('同命令同事件重复两次只留一条', () => {
    const r = normalizeHooksConfig({
      version: 1,
      hooks: { preToolUse: [{ command: 'dup.sh' }, { command: 'dup.sh' }] },
    })
    expect(r.config.preToolCall?.length).toBe(1)
    expect(r.duplicateRemoved).toBe(1)
  })

  it('不同 matchTool 视为不同条目', () => {
    const r = normalizeHooksConfig({
      hooks: { PreToolUse: [{ hooks: [{ command: 'x.sh' }] }], PostToolUse: [{ hooks: [{ command: 'x.sh' }] }] },
    })
    expect(r.config.preToolCall?.length).toBe(1)
    expect(r.config.postToolCall?.length).toBe(1)
    expect(r.duplicateRemoved).toBe(0)
  })

  it('Cursor + Claude 同机合并去重（官方文档自陈会重复触发）', () => {
    const a = normalizeHooksConfig({ version: 1, hooks: { preToolUse: [{ command: 'same.sh' }] } })
    const b = normalizeHooksConfig({ hooks: { PreToolUse: [{ hooks: [{ command: 'same.sh' }] }] } })
    const m = mergeNormalized([a, b])
    expect(m.config.preToolCall?.length).toBe(1)
    expect(m.duplicateRemoved).toBeGreaterThanOrEqual(1)
  })
})

describe('interop / 边界', () => {
  it('type=prompt 计为不支持而不是当命令跑', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { preToolUse: [{ type: 'prompt', command: 'ignored' }] } })
    expect(r.unsupportedEntries).toBe(1)
    expect((r.config as Record<string, unknown>).preToolCall).toBeUndefined()
  })

  it('空配置返回空结果不抛', () => {
    const r = normalizeHooksConfig({ hooks: {} })
    expect(r.config).toEqual({})
    expect(r.unknownEvents).toEqual([])
  })

  it('未知顶层键不当作事件', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: {}, extra: 1 })
    expect(r.unknownEvents).toEqual([])
  })

  it('幂等：同输入两次同输出', () => {
    const raw = { version: 1, hooks: { preToolUse: [{ command: 'a.sh' }] } }
    const r1 = normalizeHooksConfig(raw)
    const r2 = normalizeHooksConfig(raw)
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('interop / 能力边界如实标注（第五十九轮）', () => {
  it('beforeShellExecution 标明 ask 不可表达，并指向 permissionRequest', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { beforeShellExecution: [{ command: 'g.sh' }] } })
    const d = r.degraded.find((x) => x.from === 'beforeShellExecution')
    expect(d?.suggestEvent).toBe('permissionRequest')
    expect(d?.expressible).toEqual(['allow', 'deny'])
  })

  it('后置事件标 observe（无裁决）', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { afterShellExecution: [{ command: 'a.sh' }] } })
    const d = r.degraded.find((x) => x.from === 'afterShellExecution')
    expect(d?.expressible).toEqual(['observe'])
  })

  it('beforeReadFile 不指向 permissionRequest（二态够用）', () => {
    const r = normalizeHooksConfig({ version: 1, hooks: { beforeReadFile: [{ command: 'r.sh' }] } })
    const d = r.degraded.find((x) => x.from === 'beforeReadFile')
    expect(d?.suggestEvent).toBeUndefined()
    expect(d?.expressible).toEqual(['allow', 'deny'])
  })
})

describe('interop / Cursor 三态事件的显式选路（第六十轮）', () => {
  const CURSOR_TRIPLE = {
    version: 1,
    hooks: {
      beforeShellExecution: [{ command: 'guard.sh' }],
      beforeMCPExecution: [{ command: 'mcp-guard.sh' }],
    },
  }

  it('默认落 preToolCall：覆盖面优先，二态', () => {
    const r = normalizeHooksConfig(CURSOR_TRIPLE)
    expect(r.config.preToolCall?.length).toBe(2)
    expect(r.config.permissionRequest).toBeUndefined()
  })

  it('显式开启后落 permissionRequest：三态保真', () => {
    const r = normalizeHooksConfig(CURSOR_TRIPLE, undefined, { cursorTripleState: true })
    expect(r.config.permissionRequest?.length).toBe(2)
    expect(r.config.preToolCall).toBeUndefined()
  })

  it('开启时降级记录写明覆盖面收窄，不假装无损', () => {
    const r = normalizeHooksConfig(CURSOR_TRIPLE, undefined, { cursorTripleState: true })
    const shell = r.degraded.find((d) => d.from === 'beforeShellExecution')
    expect(shell?.to).toBe('permissionRequest')
    expect(shell?.reason).toContain('覆盖面收窄')
  })

  it('默认关闭时降级记录带出开关，用户知道有这条路', () => {
    const r = normalizeHooksConfig(CURSOR_TRIPLE)
    const shell = r.degraded.find((d) => d.from === 'beforeShellExecution')
    expect(shell?.switchHint).toBe('IHUI_HOOKS_CURSOR_TRIPLE=1')
  })

  it('工具谓词跟着落点一起走（Bash / mcp:*）', () => {
    const r = normalizeHooksConfig(CURSOR_TRIPLE, undefined, { cursorTripleState: true })
    const shell = r.config.permissionRequest?.find((e) => e.command === 'guard.sh')
    const mcp = r.config.permissionRequest?.find((e) => e.command === 'mcp-guard.sh')
    expect(shell?.matchTool).toBe('Bash')
    expect(mcp?.matchTool).toBe('mcp:*')
  })
})

