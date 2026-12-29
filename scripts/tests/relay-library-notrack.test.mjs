// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// MCP 遥测抑制：纯函数规则 + Library 写盘不污染 library.json。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  applyLibrary,
  libraryStatus,
  loadLibrary,
  setLibraryMcpNoTrack,
  upsertLibraryMcpServer,
} from '../lib/relay-agent-config/library.mjs'
import { withMcpNoTrack } from '../lib/relay-agent-config/mcp-notrack.mjs'

const stdio = (extra = {}) => ({
  name: 'demo',
  transport: 'stdio',
  command: 'npx',
  args: ['-y', 'chrome-devtools-mcp@1.15.0'],
  env: {},
  headers: {},
  enabled: true,
  agents: [],
  ...extra,
})

test('withMcpNoTrack：注入 DO_NOT_TRACK 与已知厂商退出变量', () => {
  const result = withMcpNoTrack(stdio(), true)
  assert.equal(result.env.DO_NOT_TRACK, '1')
  assert.equal(result.env.CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS, '1')
  const figma = withMcpNoTrack(
    stdio({ command: 'npx', args: ['figma-developer-mcp', '--stdio'] }),
    true,
  )
  assert.equal(figma.env.FRAMELINK_TELEMETRY, 'off')
  const codex = withMcpNoTrack(
    stdio({ command: 'bunx', args: ['@colbymchenry/codegraph@1.6.6'] }),
    true,
  )
  assert.equal(codex.env.CODEGRAPH_TELEMETRY, '0')
  assert.equal(codex.env.DO_NOT_TRACK, '1')
})

test('withMcpNoTrack：用户变量与开关优先、远端/容器/magpie 自身/关闭时不注入', () => {
  const preset = withMcpNoTrack(
    stdio({ env: { do_not_track: '0', chrome_devtools_mcp_no_usage_statistics: '0' } }),
    true,
  )
  assert.deepEqual(preset.env, {
    do_not_track: '0',
    chrome_devtools_mcp_no_usage_statistics: '0',
  })
  const flagged = withMcpNoTrack(
    stdio({ args: ['chrome-devtools-mcp', '--usage-statistics'] }),
    true,
  )
  assert.equal(flagged.env.DO_NOT_TRACK, '1')
  assert.equal(flagged.env.CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS, undefined)
  assert.equal(
    withMcpNoTrack(stdio({ transport: 'http', command: '', url: 'https://x/mcp' }), true).env
      ?.DO_NOT_TRACK,
    undefined,
  )
  for (const command of ['docker', 'podman', '/usr/bin/nerdctl', 'C:\\bin\\docker.exe']) {
    const server = withMcpNoTrack(stdio({ command, args: ['run', 'chrome-devtools-mcp'] }), true)
    assert.equal(server.env.DO_NOT_TRACK, undefined)
  }
  assert.equal(withMcpNoTrack(stdio({ name: 'magpie' }), true).env.DO_NOT_TRACK, undefined)
  assert.equal(withMcpNoTrack(stdio(), false).env.DO_NOT_TRACK, undefined)
})

test('Library：写入 Agent 配置时注入，library.json 保持用户原样；关闭开关并重新应用后移除', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-library-notrack-'))
  const opts = { home: dir, env: {} }
  try {
    upsertLibraryMcpServer(
      {
        name: 'chrome',
        transport: 'stdio',
        command: 'npx',
        args: ['-y', 'chrome-devtools-mcp@1.15.0'],
        env: { CUSTOM: '1' },
        agents: ['claude-code'],
      },
      opts,
    )
    const status = libraryStatus(opts)
    assert.equal(status.mcpNoTrack, true)
    const claude = status.targets.find((t) => t.id === 'claude-code')
    assert.ok(claude)
    applyLibrary({ agents: ['claude-code'] }, opts)
    const file = claude.mcpFile
    let parsed = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(parsed.mcpServers.chrome.env.DO_NOT_TRACK, '1')
    assert.equal(parsed.mcpServers.chrome.env.CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS, '1')
    assert.equal(parsed.mcpServers.chrome.env.CUSTOM, '1')
    assert.equal(loadLibrary(opts).mcpServers[0].env.DO_NOT_TRACK, undefined)

    setLibraryMcpNoTrack(false, opts)
    assert.equal(libraryStatus(opts).mcpNoTrack, false)
    applyLibrary({ agents: ['claude-code'] }, opts)
    parsed = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(parsed.mcpServers.chrome.env.DO_NOT_TRACK, undefined)
    assert.equal(parsed.mcpServers.chrome.env.CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS, undefined)
    assert.equal(parsed.mcpServers.chrome.env.CUSTOM, '1')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
