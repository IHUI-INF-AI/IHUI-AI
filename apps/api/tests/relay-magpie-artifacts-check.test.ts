// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  ARTIFACTS_MCP_TOOLS,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  artifactData,
  publishArtifact,
  readArtifact,
} from '../src/services/relay-magpie-artifacts.js'
import {
  artifactPageToken,
  ARTIFACT_RUNTIME_JS,
  uploadArtifactAsset,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  ARTIFACT_TELEMETRY_RATE_PER_MIN,
  artifactTelemetryPath,
  artifactTelemetryRatePath,
  recentArtifactTelemetry,
  resetArtifactTelemetryForTests,
} from '../src/services/relay-magpie-artifacts-telemetry.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-check-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactTelemetryForTests()
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function textOf(r: { content?: Array<Record<string, unknown>> }): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

function structured<T = Record<string, unknown>>(r: { structuredContent?: unknown }): T {
  return r.structuredContent as T
}

describe('artifact_check static verification and telemetry', () => {
  it('verifies a clean artifact with assets, files, db counts and version selection', async () => {
    const p = await publishArtifact({
      html: `<!doctype html>
<html><head><title>Good page</title>
<script type="application/json">{"ok":true}</script></head>
<body><img src="pic.png"><img src="/_blob/__ASSET__"><div id="app"></div>
<script>const db = claude.use("db"); const u = claude.use("user");</script></body></html>`,
      files: { 'pic.png': { base64: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64') } },
      capabilities: { db: {}, assets: {} },
    })
    const id = p.meta.id
    const up = await uploadArtifactAsset(id, Buffer.from('asset-bytes'), 'text/plain')
    const html = (await readArtifact(id)).html!.replace('__ASSET__', up.asset.id)
    await publishArtifact({ id, html })
    await artifactData(id, 'set', { path: 'tasks/t1', data: { title: 'one' } })
    await artifactData(id, 'set', { path: 'tasks/t2', data: { title: 'two' } })

    const res = await callArtifactsMcpTool('artifact_check', { id }, {})
    expect(res.isError).toBeUndefined()
    const data = structured<{
      id: string
      version: number
      contract: unknown
      ok: boolean
      issues: unknown[]
      stats: Record<string, number>
      capabilities: string[]
    }>(res)
    expect(data.id).toBe(id)
    expect(data.version).toBe(2)
    expect(data.contract).toBeNull()
    expect(data.ok).toBe(true)
    expect(data.issues).toEqual([])
    expect(data.capabilities).toEqual(['assets', 'db'])
    expect(data.stats.files).toBe(1)
    expect(data.stats.page_bytes).toBe(Buffer.byteLength(html, 'utf8'))
    expect(data.stats.version_bytes).toBe(data.stats.page_bytes! + 4)
    expect(data.stats.db_docs).toBe(2)
    expect(data.stats.db_bytes).toBeGreaterThan(0)
    expect(data.stats.assets).toBe(1)
    expect(data.stats.asset_bytes).toBe('asset-bytes'.length)
    expect(data.stats.open_comments).toBe(0)
    expect(textOf(res)).toContain('"ok": true')

    const old = await callArtifactsMcpTool('artifact_check', { id, version: 1 }, {})
    const oldData = structured<{ version: number; stats: Record<string, number> }>(old)
    expect(oldData.version).toBe(1)
    expect(oldData.stats.db_docs).toBe(2)

    const preview = await callArtifactsMcpTool(
      'artifact_check',
      { id, action: 'preview', widths: [1280, 390], theme: 'dark', wait_ms: 100 },
      {},
    )
    expect(preview.isError).toBeUndefined()
    const previewData = structured<{
      browser_available: boolean
      preview_note: string
      ok: boolean
    }>(preview)
    expect(previewData.browser_available).toBe(false)
    expect(previewData.preview_note).toContain('headless browser preview is not available')
    expect(previewData.ok).toBe(true)

    const badAction = await callArtifactsMcpTool('artifact_check', { id, action: 'render' }, {})
    expect(badAction.isError).toBe(true)
    expect(structured<{ code?: string }>(badAction).code).toBe('bad_action')
    const noArtifact = await callArtifactsMcpTool('artifact_check', { id: 'bad-ref' }, {})
    expect(noArtifact.isError).toBe(true)
    expect(structured<{ code?: string }>(noArtifact).code).toBe('bad_ref')
    const missingVersion = await callArtifactsMcpTool('artifact_check', { id, version: 9 }, {})
    expect(missingVersion.isError).toBe(true)
    expect(structured<{ code?: string }>(missingVersion).code).toBe('not_found')
  })

  it('reports static issues across html, JSON blocks, references and capability declarations', async () => {
    const p = await publishArtifact({
      html: `<html><head>
<script type="application/json">{"bad": true,}</script>
<script type="application/json">{"raw": "<tag>"}</script>
</head><body>
<img src="missing.png">
<img src="/_blob/${'a'.repeat(40)}?v=1">
<script>claude.use("room")</script>
<script>claude.use("notifications")</script>
<script>
<div>
</body></html>`,
      files: { 'app.js': { text: 'claude.use("assets"); claude.use("permissions");' } },
      capabilities: { notifications: {} },
    })
    const res = await callArtifactsMcpTool(
      'artifact_check',
      { id: p.meta.id, action: 'verify' },
      {},
    )
    expect(res.isError).toBeUndefined()
    const data = structured<{
      ok: boolean
      issues: Array<{ severity: string; code: string; file?: string; message: string }>
    }>(res)
    expect(data.ok).toBe(false)
    const byCode = (code: string) => data.issues.filter((i) => i.code === code)
    expect(byCode('missing_doctype')).toHaveLength(1)
    expect(byCode('missing_doctype')[0]!.severity).toBe('warning')
    expect(byCode('missing_title')).toHaveLength(1)
    expect(byCode('unbalanced_script').length).toBeGreaterThanOrEqual(1)
    expect(byCode('invalid_json_script')).toHaveLength(1)
    expect(byCode('invalid_json_script')[0]!.message).toContain('JSON script block #1')
    expect(byCode('unescaped_json_script')).toHaveLength(1)
    expect(byCode('missing_file')[0]!.message).toContain('missing.png')
    expect(byCode('missing_asset')[0]!.message).toContain('references missing asset')
    const undeclared = byCode('undeclared_capability')
    expect(undeclared.some((i) => i.message.includes('"room"') && i.file === 'index.html')).toBe(
      true,
    )
    expect(undeclared.some((i) => i.message.includes('"assets"') && i.file === 'app.js')).toBe(true)
    expect(byCode('unserved_capability').some((i) => i.message.includes('"notifications"'))).toBe(
      true,
    )
    expect(byCode('undeclared_capability').some((i) => i.message.includes('"permissions"'))).toBe(
      false,
    )

    const emptyP = await publishArtifact({ html: '   ', title: 'Empty' })
    const e = await callArtifactsMcpTool('artifact_check', { id: emptyP.meta.id }, {})
    const eData = structured<{ ok: boolean; issues: Array<{ code: string; severity: string }> }>(e)
    expect(eData.ok).toBe(false)
    expect(eData.issues.some((i) => i.code === 'empty_page' && i.severity === 'error')).toBe(true)
  })

  it('accepts page telemetry over HTTP, enforces token/size/rate limits and surfaces it in artifact_check', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Telemetry</title><p>hi</p>',
    })
    const id = p.meta.id
    const token = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const textHeaders = { 'content-type': 'text/plain' }

    const noToken = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: JSON.stringify({ kind: 'error', message: 'x' }),
    })
    expect(noToken.statusCode).toBe(403)
    expect(noToken.json().error.code).toBe('not_granted')

    const badJson = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: '{oops',
    })
    expect(badJson.statusCode).toBe(400)
    expect(badJson.json().error.code).toBe('invalid_argument')

    const tooBig = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: 'x'.repeat((8 << 10) + 1),
    })
    expect(tooBig.statusCode).toBe(413)

    const emptyMsg = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: JSON.stringify({ t: token, kind: 'error', message: '   ' }),
    })
    expect(emptyMsg.statusCode).toBe(200)
    expect(emptyMsg.json()).toEqual({ recorded: false })

    const ok = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: JSON.stringify({
        t: token,
        kind: 'unhandledrejection',
        message: `boom ${'汉'.repeat(500)}`,
        source: 's'.repeat(500),
        line: 12,
        col: 3,
        version: 1,
      }),
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toEqual({ recorded: true })
    const events = recentArtifactTelemetry(id, 1)
    expect(events).toHaveLength(1)
    expect(events[0]!.kind).toBe('unhandledrejection')
    expect(Buffer.byteLength(events[0]!.message, 'utf8')).toBeLessThanOrEqual(1000)
    expect(events[0]!.message.startsWith('boom 汉汉')).toBe(true)
    expect(events[0]!.source!.length).toBe(300)
    expect(events[0]!.line).toBe(12)
    expect(events[0]!.col).toBe(3)
    expect(events[0]!.version).toBe(1)
    expect(Number.isNaN(Date.parse(events[0]!.at))).toBe(false)

    const oddKind = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: JSON.stringify({ t: token, kind: 'weird', message: 'fallback kind' }),
    })
    expect(oddKind.statusCode).toBe(200)
    expect(recentArtifactTelemetry(id, 1).at(-1)!.kind).toBe('error')

    const checked = await callArtifactsMcpTool('artifact_check', { id }, {})
    const checkedData = structured<{
      runtime_telemetry?: Array<{ kind: string; message: string }>
    }>(checked)
    expect(checkedData.runtime_telemetry).toHaveLength(2)
    expect(checkedData.runtime_telemetry![0]!.kind).toBe('unhandledrejection')

    const p2 = await publishArtifact({ id, html: '<!doctype html><title>Telemetry v2</title>' })
    expect(p2.version.n).toBe(2)
    const checkedV2 = await callArtifactsMcpTool('artifact_check', { id }, {})
    const v2Data = structured<{ runtime_telemetry?: unknown[] }>(checkedV2)
    expect(v2Data.runtime_telemetry).toHaveLength(1)
    expect((v2Data.runtime_telemetry![0] as { message: string }).message).toBe('fallback kind')
    const checkedV1 = await callArtifactsMcpTool('artifact_check', { id, version: 1 }, {})
    expect(structured<{ runtime_telemetry?: unknown[] }>(checkedV1).runtime_telemetry).toHaveLength(
      2,
    )

    // 遥测落盘：清空内存模拟进程重启后，仍能从 <artifact>/telemetry.json 读回事件。
    expect(existsSync(artifactTelemetryPath(id))).toBe(true)
    resetArtifactTelemetryForTests()
    const afterRestart = recentArtifactTelemetry(id, 1)
    expect(afterRestart).toHaveLength(2)
    expect(afterRestart.map((ev) => ev.kind)).toEqual(['unhandledrejection', 'error'])
    const checkedAfterRestart = await callArtifactsMcpTool('artifact_check', { id, version: 1 }, {})
    expect(
      structured<{ runtime_telemetry?: unknown[] }>(checkedAfterRestart).runtime_telemetry,
    ).toHaveLength(2)

    let hitLimit = false
    for (let i = 0; i < ARTIFACT_TELEMETRY_RATE_PER_MIN + 5; i++) {
      const r = await app.inject({
        method: 'POST',
        url: `/a/${id}/_api/telemetry`,
        headers: textHeaders,
        payload: JSON.stringify({ t: token, kind: 'error', message: `err ${i}` }),
      })
      if (r.statusCode === 429) {
        hitLimit = true
        break
      }
      expect(r.statusCode).toBe(200)
    }
    expect(hitLimit).toBe(true)
    const limited = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: JSON.stringify({ t: token, kind: 'error', message: 'one too many' }),
    })
    expect(limited.statusCode).toBe(429)
    expect(limited.json()).toEqual({ recorded: false })
    expect(recentArtifactTelemetry(id, 0).length).toBeLessThanOrEqual(50)
    expect(existsSync(artifactTelemetryRatePath(id))).toBe(true)
    resetArtifactTelemetryForTests()
    const stillLimited = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: textHeaders,
      payload: JSON.stringify({ t: token, kind: 'error', message: 'after restart' }),
    })
    expect(stillLimited.statusCode).toBe(429)
    expect(stillLimited.json()).toEqual({ recorded: false })

    const remoteHost = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/telemetry`,
      headers: { ...textHeaders, host: 'evil.example' },
      payload: JSON.stringify({ t: token, kind: 'error', message: 'remote' }),
    })
    expect(remoteHost.statusCode).toBe(403)
    expect(remoteHost.json().error.code).toBe('unavailable')
  })

  it('registers artifact_check schema and injects telemetry reporter into the page runtime', () => {
    const check = (ARTIFACTS_MCP_TOOLS as unknown as Array<Record<string, unknown>>).find(
      (t) => t.name === 'artifact_check',
    )
    expect(check).toBeTruthy()
    const schema = check!.inputSchema as {
      properties: Record<string, unknown>
      required: string[]
    }
    expect(Object.keys(schema.properties)).toEqual(
      expect.arrayContaining(['id', 'action', 'version', 'widths', 'theme', 'wait_ms', 'out_dir']),
    )
    expect(schema.required).toEqual(['id'])
    expect(ARTIFACT_RUNTIME_JS).toContain('/_api/telemetry')
    expect(ARTIFACT_RUNTIME_JS).toContain('unhandledrejection')
    expect(ARTIFACT_RUNTIME_JS).toContain('sendTelemetry')
    expect(ARTIFACT_RUNTIME_JS).toContain('window.addEventListener("error"')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
