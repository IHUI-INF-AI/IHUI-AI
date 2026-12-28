// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { listMagpieKeyMcp } from '../src/services/relay-magpie-gateway-keys.js'

let dir: string | null = null
const prev = process.env.RELAY_LIBRARY_CONFIG
afterEach(() => {
  if (prev === undefined) delete process.env.RELAY_LIBRARY_CONFIG
  else process.env.RELAY_LIBRARY_CONFIG = prev
  if (dir) rmSync(dir, { recursive: true, force: true })
  dir = null
})

describe('listMagpieKeyMcp', () => {
  it('列出 Library MCP 服务器名称与工具且不泄露 env/headers', async () => {
    dir = mkdtempSync(join(tmpdir(), 'magpie-mcp-'))
    const file = join(dir, 'library.json')
    writeFileSync(
      file,
      JSON.stringify({
        mcpServers: [
          {
            name: 'github',
            title: 'GitHub MCP',
            tools: ['search', 'create_issue', 123],
            env: { TOKEN: 'secret-token' },
            headers: { Authorization: 'Bearer abc' },
          },
          { name: '', title: '空名称应忽略' },
          null,
        ],
      }),
    )
    process.env.RELAY_LIBRARY_CONFIG = file
    const out = await listMagpieKeyMcp()
    expect(out.servers).toEqual([
      { name: 'github', title: 'GitHub MCP', tools: ['search', 'create_issue'], own: false },
    ])
    expect(JSON.stringify(out)).not.toContain('secret-token')
    expect(JSON.stringify(out)).not.toContain('Bearer')
  })

  it('文件缺失或损坏时返回空列表', async () => {
    dir = mkdtempSync(join(tmpdir(), 'magpie-mcp-'))
    process.env.RELAY_LIBRARY_CONFIG = join(dir, 'none.json')
    expect(await listMagpieKeyMcp()).toEqual({ servers: [] })
    const bad = join(dir, 'bad.json')
    writeFileSync(bad, '{not-json')
    process.env.RELAY_LIBRARY_CONFIG = bad
    expect(await listMagpieKeyMcp()).toEqual({ servers: [] })
  })
})
