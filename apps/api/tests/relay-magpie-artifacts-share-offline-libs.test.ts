import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { publishArtifact, readArtifactMeta } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  importSharedArtifact,
  readShareBundle,
} from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-libs-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function textOf(base64: string): string {
  return Buffer.from(base64, 'base64').toString('utf8')
}

describe('share bundle offline libraries', () => {
  it('transitively bundles referenced /a/_libs files and rewrites links by path depth', async () => {
    const caller = { dir: root, agent: 'claude' }
    const pub = await publishArtifact(
      {
        html: [
          '<!doctype html><html><head>',
          '<link rel="stylesheet" href="/a/_libs/fonts.css">',
          '<script src="/a/_libs/chart.js"></script>',
          '<script src="/a/_libs/missing.js"></script>',
          '</head><body>offline libs</body></html>',
        ].join(''),
        files: {
          'pages/app.html': { text: '<script src="/a/_libs/chart.js"></script>' },
          'styles/app.css': {
            text: "@font-face { font-family: Inter; src: url('/a/_libs/harmonyos-sans-sc-regular.woff2'); }",
          },
        },
      },
      caller,
    )
    const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
    const shareId = (shared.structuredContent as { shareId: string }).shareId
    const bundle = await readShareBundle(shareId)
    const files = new Map(bundle.files.map((f) => [f.path, f.contentBase64]))

    expect(textOf(files.get('index.html')!)).toContain('href="_libs/fonts.css"')
    expect(textOf(files.get('index.html')!)).toContain('src="_libs/chart.js"')
    expect(textOf(files.get('index.html')!)).not.toContain('/a/_libs/')
    expect(textOf(files.get('pages/app.html')!)).toContain('src="../_libs/chart.js"')
    expect(textOf(files.get('styles/app.css')!)).toContain("url('../_libs/harmonyos-sans-sc-regular.woff2')")
    expect(files.has('_libs/chart.js')).toBe(true)
    expect(files.has('_libs/missing.js')).toBe(false)
    expect(textOf(files.get('_libs/fonts.css')!)).toContain("url('../_libs/harmonyos-sans-sc-regular.woff2')")
    expect(textOf(files.get('_libs/fonts.css')!)).not.toContain('/a/_libs/')
    for (const font of ['harmonyos-sans-sc-regular.woff2', 'harmonyos-sans-sc-medium.woff2', 'harmonyos-sans-sc-bold.woff2']) {
      expect(Buffer.from(files.get(`_libs/${font}`)!, 'base64').length).toBeGreaterThan(1000)
    }

    const env = {
      ...process.env,
      RELAY_MAGPIE_ARTIFACTS_DIR: process.env.RELAY_MAGPIE_ARTIFACTS_DIR,
      RELAY_MAGPIE_PUBLIC_URL: 'http://127.0.0.1:9999',
    }
    const imported = await importSharedArtifact(
      `http://127.0.0.1:9999/s/${shareId}`,
      '',
      'importer',
      env,
      (async () =>
        new Response(JSON.stringify(bundle), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })) as unknown as typeof fetch,
    )
    const meta = await readArtifactMeta(imported.meta.id, env)
    const importedPaths = meta.versions[0]!.files.map((f) => f.path)
    expect(importedPaths).toContain('_libs/chart.js')
    expect(importedPaths).toContain('_libs/fonts.css')
    expect(importedPaths).toContain('_libs/harmonyos-sans-sc-regular.woff2')
  })

  it('precompiles supporting tsx/ts script files into plain JavaScript in the bundle', async () => {
    const caller = { dir: root, agent: 'claude' }
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><body><script src="app.tsx"></script></body></html>',
        files: {
          'app.tsx': {
            text: [
              'const count: number = 2',
              'const el = <div id="counter">{count}</div>',
              '(window as unknown as { __el: unknown }).__el = el',
            ].join('\n'),
          },
        },
      },
      caller,
    )
    const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
    const shareId = (shared.structuredContent as { shareId: string }).shareId
    const bundle = await readShareBundle(shareId)
    const app = bundle.files.find((f) => f.path === 'app.tsx')
    expect(app).toBeTruthy()
    const text = textOf(app!.contentBase64)
    expect(text).not.toContain(': number')
    expect(text).not.toContain('<div')
    expect(text).toContain('React.createElement("div"')
    expect(text).toContain('id: "counter"')
  })
})
