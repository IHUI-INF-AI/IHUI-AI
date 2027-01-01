import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { ARTIFACT_MAX_PAGE } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_LIBS_PATH,
  artifactLibContentType,
  artifactLibManifest,
  bundledArtifactLibNames,
  cleanArtifactLibName,
  readArtifactLib,
} from '../src/services/relay-magpie-artifacts-libs.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-libs-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

const MARKED_SAFE = readFileSync(
  new URL(
    '../src/services/relay-magpie-artifacts-libs/third-party/marked_safe.js',
    import.meta.url,
  ),
)

describe('Magpie Artifacts offline bundled libraries', () => {
  it('bundles the expected libraries, fonts and license notice with real sizes', () => {
    const names = bundledArtifactLibNames()
    expect(names).toEqual([...names].sort())
    expect(names).toEqual(
      expect.arrayContaining([
        'chart.js',
        'fonts.css',
        'grid.css',
        'grid.js',
        'harmonyos-sans-sc-bold.woff2',
        'harmonyos-sans-sc-medium.woff2',
        'harmonyos-sans-sc-regular.woff2',
        'lucide.js',
        'marked.js',
        'mermaid.js',
        'react-dom.js',
        'react.js',
        'sucrase.js',
        'tailwind.js',
        'd3.js',
        'three.js',
        'katex.js',
        'katex.css',
        'recharts.js',
        'papaparse.js',
        'lodash.js',
      ]),
    )
    expect(names.filter((n) => n.startsWith('katex-') && n.endsWith('.woff2'))).toHaveLength(20)
    const manifest = artifactLibManifest(ARTIFACT_LIBS_PATH, true)
    const byName = new Map(manifest.map((m) => [m.name, m]))
    expect(manifest.map((m) => m.name)).toEqual([...manifest.map((m) => m.name)].sort())
    const checks = [
      ['chart.js', 150_000, 'text/javascript', 'Chart.js v4.5.0', '4.5.0'],
      ['grid.js', 50_000, 'text/javascript', 'MagpieGrid', '5.0.2'],
      ['grid.css', 5_000, 'text/css', 'gridjs', '5.0.2'],
      ['mermaid.js', 1_000_000, 'text/javascript', 'MagpieMermaid', '11.17.2'],
      ['marked.js', 25_000, 'text/javascript', 'MagpieMarked', '15.0.12'],
      ['fonts.css', 200, 'text/css', '@font-face', '1.0'],
      ['harmonyos-sans-sc-regular.woff2', 30_000, 'font/woff2', 'wOF2', '1.0'],
      ['harmonyos-sans-sc-medium.woff2', 30_000, 'font/woff2', 'wOF2', '1.0'],
      ['harmonyos-sans-sc-bold.woff2', 30_000, 'font/woff2', 'wOF2', '1.0'],
      ['react.js', 7_000, 'text/javascript', 'React', '19.2.8'],
      ['react-dom.js', 150_000, 'text/javascript', 'createRoot', '19.2.8'],
      ['lucide.js', 500_000, 'text/javascript', 'LucideReact', '1.37.0'],
      ['tailwind.js', 250_000, 'text/javascript', '--tw-', '4.3.5'],
      ['sucrase.js', 150_000, 'text/javascript', 'Sucrase', '3.35.0'],
      ['d3.js', 250_000, 'text/javascript', 'd3', '7.9.0'],
      ['three.js', 500_000, 'text/javascript', 'THREE', '0.170.0'],
      ['katex.js', 200_000, 'text/javascript', 'katex', '0.16.21'],
      ['katex.css', 15_000, 'text/css', 'KaTeX_AMS', '0.16.21'],
      ['katex-KaTeX_AMS-Regular.woff2', 5_000, 'font/woff2', 'wOF2', '0.16.21'],
      ['recharts.js', 600_000, 'text/javascript', 'Recharts', '3.11.3'],
      ['papaparse.js', 15_000, 'text/javascript', 'Papa', '5.5.3'],
      ['lodash.js', 60_000, 'text/javascript', 'lodash', '4.18.1'],
    ] as const
    for (const [name, minBytes, ctPrefix, marker, version] of checks) {
      const entry = byName.get(name)
      expect(entry, name).toBeTruthy()
      expect(entry?.version).toBe(version)
      expect(entry?.url).toBe(`/a/_libs/${name}`)
      expect(entry?.source).toBe('bundled')
      expect(entry?.size).toBeGreaterThanOrEqual(minBytes)
      const lib = readArtifactLib(name, ARTIFACT_LIBS_PATH, true)
      expect(lib, name).toBeTruthy()
      expect(lib?.bundled).toBe(true)
      expect(lib?.contentType.startsWith(ctPrefix)).toBe(true)
      expect(lib?.data.length).toBe(entry?.size)
      const text = lib?.data.toString('latin1') ?? ''
      // 字体检查 ASCII 标记；脚本与样式检查可读标识。
      expect(text.includes(marker), `${name} missing ${marker}`).toBe(true)
    }
    expect(byName.get('chart.js')?.global).toBe('Chart / MagpieChart')
    expect(byName.get('mermaid.js')?.global).toBe('mermaid / MagpieMermaid')
    const marked = readArtifactLib('marked.js', ARTIFACT_LIBS_PATH, true)
    expect(marked?.data.subarray(marked.data.length - MARKED_SAFE.length).equals(MARKED_SAFE)).toBe(
      true,
    )

    const license = readFileSync(
      new URL(
        '../src/services/relay-magpie-artifacts-libs/third-party/THIRD_PARTY_LICENSES.txt',
        import.meta.url,
      ),
      'utf8',
    )
    expect(license).toContain('Chart.js v4.5.0')
    expect(license).toContain('SIL OFL')
    expect(license).toContain('React and ReactDOM 19.2.8')
    expect(license).toContain('Sucrase 3.35.0')
    expect(license).toContain('Recharts 3.11.3')
    expect(license).toContain('Papaparse 5.5.3')
    expect(license).toContain('Lodash 4.18.1')

    const copyAssets = readFileSync(new URL('../scripts/copy-assets.mjs', import.meta.url), 'utf8')
    expect(copyAssets).toContain('src/services/relay-magpie-artifacts-libs')
    expect(copyAssets).toContain('dist/services/relay-magpie-artifacts-libs')
  })

  it('validates library names, content types and the generated manifest', () => {
    expect(cleanArtifactLibName('chart.js')).toBe('chart.js')
    expect(cleanArtifactLibName('  my-logo.svg  ')).toBe('my-logo.svg')
    for (const bad of [
      '',
      '.',
      '..',
      '.hidden',
      '../x',
      'a/b',
      'a\\b',
      'a:b',
      'x'.repeat(129),
      'a\0b',
    ]) {
      expect(cleanArtifactLibName(bad), JSON.stringify(bad)).toBeNull()
    }
    expect(cleanArtifactLibName('x'.repeat(128))).toBe('x'.repeat(128))
    expect(artifactLibContentType('chart.js')).toBe('text/javascript; charset=utf-8')
    expect(artifactLibContentType('a.mjs')).toBe('text/javascript; charset=utf-8')
    expect(artifactLibContentType('grid.css')).toBe('text/css; charset=utf-8')
    expect(artifactLibContentType('map.json')).toBe('application/json; charset=utf-8')
    expect(artifactLibContentType('mod.wasm')).toBe('application/wasm')
    expect(artifactLibContentType('pic.svg')).toBe('image/svg+xml')
    expect(artifactLibContentType('harmonyos-sans-sc-regular.woff2')).toBe('font/woff2')
    expect(artifactLibContentType('f.woff')).toBe('font/woff')
    expect(artifactLibContentType('f.ttf')).toBe('font/ttf')
    expect(artifactLibContentType('blob.bin')).toBe('application/octet-stream')

    const manifest = readArtifactLib('manifest.json', ARTIFACT_LIBS_PATH, true)
    expect(manifest?.bundled).toBe(false)
    expect(manifest?.contentType).toBe('application/json; charset=utf-8')
    const parsed = JSON.parse(manifest!.data.toString('utf8')) as {
      libraries: Array<{ name: string }>
    }
    expect(parsed.libraries.some((e) => e.name === 'chart.js')).toBe(true)
    expect(parsed.libraries.some((e) => e.name === 'manifest.json')).toBe(false)
    const importMap = readArtifactLib('importmap.json', ARTIFACT_LIBS_PATH, true)
    expect(importMap?.bundled).toBe(false)
    expect(importMap?.contentType).toBe('application/json; charset=utf-8')
    const imports = JSON.parse(importMap!.data.toString('utf8')).imports as Record<string, string>
    expect(imports.recharts).toBe('/a/_libs/esm-recharts.mjs')
    expect(imports.react).toBe('/a/_libs/esm-react.mjs')
    expect(imports['react/jsx-runtime']).toBe('/a/_libs/esm-react-jsx-runtime.mjs')
    expect(imports.lodash).toBe('/a/_libs/esm-lodash.mjs')
    expect(imports.papaparse).toBe('/a/_libs/esm-papaparse.mjs')
    expect(imports.d3).toBe('/a/_libs/esm-d3.mjs')
    expect(imports.three).toBe('/a/_libs/esm-three.mjs')
    const sharedMap = readArtifactLib('importmap.json', '/s/abc/_libs/', false)
    expect(sharedMap!.data.toString('utf8')).toContain('"/s/abc/_libs/esm-recharts.mjs"')

    const rechartsShim = readArtifactLib('esm-recharts.mjs', ARTIFACT_LIBS_PATH, false)
    expect(rechartsShim?.contentType).toBe('text/javascript; charset=utf-8')
    expect(rechartsShim?.data.toString('utf8')).toContain('window["Recharts"]')
    expect(rechartsShim?.data.toString('utf8')).toContain('export const ResponsiveContainer')
    const jsxShim = readArtifactLib('esm-react-jsx-runtime.mjs', ARTIFACT_LIBS_PATH, false)
    expect(jsxShim?.data.toString('utf8')).toContain('export function jsx')
    expect(
      readArtifactLib('esm-lodash.mjs', ARTIFACT_LIBS_PATH, false)?.data.toString('utf8'),
    ).toContain('export const debounce')
    expect(readArtifactLib('esm-unknown.mjs', ARTIFACT_LIBS_PATH, true)).toBeNull()

    expect(readArtifactLib('nope.js', ARTIFACT_LIBS_PATH, true)).toBeNull()
    expect(readArtifactLib('../chart.js', ARTIFACT_LIBS_PATH, true)).toBeNull()
  })

  it('serves libs with sandbox headers, hides local files from Origin requests and guards host', async () => {
    const libsDir = join(root, 'artifacts', '_libs')
    mkdirSync(libsDir, { recursive: true })
    writeFileSync(
      join(libsDir, 'my-logo.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg"><script>fetch("/v1/models")</script></svg>',
    )
    writeFileSync(join(libsDir, '.env'), 'SECRET=1')
    writeFileSync(join(libsDir, 'manifest.json'), '{"local":"override"}')
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)

    for (const path of ['my-logo.svg', 'manifest.json', 'chart.js']) {
      for (const host of ['evil.example:3425', '192.168.1.9:5000']) {
        const res = await app.inject({ method: 'GET', url: `/a/_libs/${path}`, headers: { host } })
        expect(res.statusCode, `${path} at ${host}`).toBe(403)
      }
    }

    for (const path of ['my-logo.svg', 'manifest.json', 'chart.js']) {
      const res = await app.inject({ method: 'GET', url: `/a/_libs/${path}` })
      expect(res.statusCode, path).toBe(200)
      expect(res.headers['content-security-policy']).toMatch(/^sandbox /)
      expect(res.headers['content-security-policy']).not.toContain('allow-same-origin')
      expect(res.headers['x-content-type-options']).toBe('nosniff')
      expect(res.headers['referrer-policy']).toBe('no-referrer')
      expect(res.headers['access-control-allow-origin']).toBe('*')
    }

    const localSvg = await app.inject({ method: 'GET', url: '/a/_libs/my-logo.svg' })
    expect(localSvg.headers['content-type']).toBe('image/svg+xml')
    expect(localSvg.headers['cache-control']).toBe('no-store')
    expect(localSvg.body).toContain('<script>fetch("/v1/models")</script>')

    const manifestLocal = await app.inject({ method: 'GET', url: '/a/_libs/manifest.json' })
    expect(manifestLocal.headers['cache-control']).toBe('no-store')
    expect(manifestLocal.body).toContain('my-logo.svg')
    expect(manifestLocal.body).toContain('chart.js')
    expect(manifestLocal.body).not.toContain('.env')
    expect(
      manifestLocal.json().libraries.some((e: { name: string }) => e.name === 'manifest.json'),
    ).toBe(false)

    const manifestOrigin = await app.inject({
      method: 'GET',
      url: '/a/_libs/manifest.json',
      headers: { origin: 'null', 'sec-fetch-mode': 'cors' },
    })
    expect(manifestOrigin.statusCode).toBe(200)
    expect(manifestOrigin.body).not.toContain('my-logo.svg')
    expect(manifestOrigin.body).toContain('chart.js')

    const chart = await app.inject({ method: 'GET', url: '/a/_libs/chart.js' })
    expect(chart.headers['content-type']).toBe('text/javascript; charset=utf-8')
    expect(chart.headers['cache-control']).toBe('public, max-age=3600')
    expect(chart.body.length).toBeGreaterThan(150_000)
    expect(chart.body).toContain('Chart.js v4.5.0')

    const mapRes = await app.inject({ method: 'GET', url: '/a/_libs/importmap.json' })
    expect(mapRes.statusCode).toBe(200)
    expect(mapRes.json().imports.recharts).toBe('/a/_libs/esm-recharts.mjs')
    const shimRes = await app.inject({ method: 'GET', url: '/a/_libs/esm-recharts.mjs' })
    expect(shimRes.statusCode).toBe(200)
    expect(shimRes.headers['content-type']).toBe('text/javascript; charset=utf-8')
    expect(shimRes.headers['content-security-policy']).toMatch(/^sandbox /)
    expect(shimRes.body).toContain('export const LineChart')

    const missing = await app.inject({ method: 'GET', url: '/a/_libs/nope.js' })
    expect(missing.statusCode).toBe(404)
    expect(missing.headers['x-content-type-options']).toBe('nosniff')
    const traversal = await app.inject({ method: 'GET', url: '/a/_libs/..%2F..%2Fpackage.json' })
    expect(traversal.statusCode).not.toBe(200)
  })

  it('prefers local overrides, ignores oversize local files and never serves local manifest', async () => {
    const libsDir = join(root, 'artifacts', '_libs')
    mkdirSync(libsDir, { recursive: true })
    writeFileSync(join(libsDir, 'chart.js'), '/* local chart override */')
    writeFileSync(join(libsDir, 'manifest.json'), '{"hijack":true}')
    writeFileSync(join(libsDir, 'mermaid.js'), Buffer.alloc(ARTIFACT_MAX_PAGE + 1, 0x61))
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)

    const local = await app.inject({ method: 'GET', url: '/a/_libs/chart.js' })
    expect(local.statusCode).toBe(200)
    expect(local.headers['cache-control']).toBe('no-store')
    expect(local.body).toBe('/* local chart override */')

    const manifest = await app.inject({ method: 'GET', url: '/a/_libs/manifest.json' })
    expect(manifest.statusCode).toBe(200)
    expect(manifest.headers['cache-control']).toBe('no-store')
    expect(manifest.body).not.toContain('hijack')
    const entry = manifest
      .json()
      .libraries.find((e: { name: string }) => e.name === 'chart.js') as Record<string, unknown>
    expect(entry.source).toBe('local')
    expect(entry.version).toBe('4.5.0')
    expect(entry.size).toBe(Buffer.byteLength('/* local chart override */'))

    const oversize = await app.inject({ method: 'GET', url: '/a/_libs/mermaid.js' })
    expect(oversize.statusCode).toBe(200)
    expect(oversize.headers['cache-control']).toBe('public, max-age=3600')
    expect(oversize.body.length).toBeGreaterThan(1_000_000)
    expect(oversize.body).toContain('MagpieMermaid')
  })
})
