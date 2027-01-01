// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createContext, runInContext } from 'node:vm'
import { gunzipSync } from 'node:zlib'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_TSX_RUNNER_JS,
  injectArtifactRuntime,
  type ArtifactRuntimeConfig,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { shareArtifactLatest } from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-tsx-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevPublic = process.env.RELAY_MAGPIE_PUBLIC_URL
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  process.env.RELAY_MAGPIE_PUBLIC_URL = 'https://share.test'
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevPublic === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
  else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublic
  rmSync(root, { recursive: true, force: true })
})

const runtimeConfig: ArtifactRuntimeConfig = {
  api: '/a/demo/_api',
  token: 'test-token',
  caps: {},
  version: 1,
  pinned: false,
  home: '/tmp',
  viewer: { id: 'v1', name: 'Viewer', owner: false, guest: true },
}

const sucraseBundle = gunzipSync(
  readFileSync(
    new URL('../src/services/relay-magpie-artifacts-libs/sucrase.js.gz', import.meta.url),
  ),
).toString('utf8')

function makeContext(source: string) {
  const rendered: Array<{ root: unknown; element: { type?: unknown } }> = []
  const insertions: Array<{ pre: Record<string, unknown>; next: unknown }> = []
  const rootEl = { id: 'root' }
  const scriptEl: Record<string, unknown> = {
    textContent: source,
    src: '',
    getAttribute: () => null,
    parentNode: {
      insertBefore: (pre: Record<string, unknown>, next: unknown) => insertions.push({ pre, next }),
    },
  }
  const sandbox: Record<string, unknown> = {
    console: { error: () => undefined, log: () => undefined, warn: () => undefined },
    fetch: () => Promise.reject(new Error('no network in test')),
    document: {
      readyState: 'complete',
      querySelectorAll: (sel: string) => (sel.includes('text/tsx') ? [scriptEl] : []),
      getElementById: (id: string) => (id === 'root' ? rootEl : null),
      createElement: () => ({
        style: {},
        attrs: {} as Record<string, string>,
        setAttribute(k: string, v: string) {
          this.attrs[k] = v
        },
      }),
    },
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.React = {
    createElement: (type: unknown, props?: unknown) => ({ type, props }),
    isValidElement: () => false,
    Fragment: Symbol('Fragment'),
    useState: (v: unknown) => [v, () => undefined],
  }
  sandbox.ReactDOM = {
    createRoot: (el: unknown) => ({
      render: (element: { type?: unknown }) => rendered.push({ root: el, element }),
    }),
  }
  sandbox.LucideReact = { Search: () => null }
  const ctx = createContext(sandbox)
  runInContext(sucraseBundle, ctx)
  return { ctx, sandbox, rendered, insertions, rootEl, scriptEl }
}

describe('Magpie Artifacts 页面内 text/tsx 运行器', () => {
  it('检测 text/tsx 时自动补离线 React/Sucrase/Lucide 库并注入运行器，分享页改写离线库地址', async () => {
    const page = `<!doctype html><html><head></head><body><div id="root"></div><script type="text/tsx">import React from 'react'; export default () => <div>inline</div></script></body></html>`
    const injected = injectArtifactRuntime(page, runtimeConfig)
    expect(injected).toContain('<script src="/a/_libs/tailwind.js"></script>')
    expect(injected).toContain('<script src="/a/_libs/react.js"></script>')
    expect(injected).toContain('<script src="/a/_libs/react-dom.js"></script>')
    expect(injected).toContain('<script src="/a/_libs/lucide.js"></script>')
    expect(injected).toContain('<script src="/a/_libs/sucrase.js"></script>')
    expect(injected).toContain('__magpieRunInlineTsx')
    expect(injected).toContain('<link rel="stylesheet" href="/a/_libs/fonts.css">')
    expect(injected).toContain('data-ihui-fonts="v1"')
    expect(injected).toContain('HarmonyOS Sans SC UI')

    const withoutTsx = injectArtifactRuntime(
      '<!doctype html><html><head></head><body><p>plain</p></body></html>',
      runtimeConfig,
    )
    expect(withoutTsx).not.toContain('/a/_libs/sucrase.js')
    expect(withoutTsx).not.toContain('__magpieRunInlineTsx')

    const withExisting = injectArtifactRuntime(
      '<!doctype html><html><head><script src="/a/_libs/react.js"></script></head><body><script type="text/tsx">export default () => <div/></script></body></html>',
      runtimeConfig,
    )
    expect(withExisting.match(/\/_libs\/react\.js/g)?.length).toBe(1)

    const published = await publishArtifact({ html: page, title: 'TSX Runner' })
    const share = await shareArtifactLatest(published.meta.id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()

    const sharedPage = await app.inject({ method: 'GET', url: `/s/${share.id}/` })
    expect(sharedPage.statusCode).toBe(200)
    expect(sharedPage.body).toContain(`/s/${share.id}/_libs/sucrase.js`)
    expect(sharedPage.body).toContain(`href="/s/${share.id}/_libs/fonts.css"`)
    expect(sharedPage.body).toContain('data-ihui-fonts="v1"')
    expect(sharedPage.body).toContain(`/s/${share.id}/_libs/react.js`)
    expect(sharedPage.body).not.toContain('/a/_libs/')
    const lib = await app.inject({ method: 'GET', url: `/s/${share.id}/_libs/sucrase.js` })
    expect(lib.statusCode).toBe(200)
    expect(lib.body.length).toBeGreaterThan(150_000)
  })

  it('在浏览器环境转译并挂载内联 TSX 默认导出，语法错误时给出可见诊断', () => {
    const goodSource = `import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Search } from 'lucide-react'
export default function InlineApp() {
  const [n] = useState(3)
  return <div className="p-2"><Search /><span>{n}</span></div>
}`
    const good = makeContext(goodSource)
    runInContext(ARTIFACT_TSX_RUNNER_JS, good.ctx)
    expect(good.rendered.length).toBe(1)
    expect(good.rendered[0]!.root).toBe(good.rootEl)
    expect(typeof good.rendered[0]!.element.type).toBe('function')
    expect(good.sandbox.__MAGPIE_TSX_ERRORS).toBeUndefined()

    const bad = makeContext(`const = ;`)
    runInContext(ARTIFACT_TSX_RUNNER_JS, bad.ctx)
    expect(bad.rendered.length).toBe(0)
    expect(Array.isArray(bad.sandbox.__MAGPIE_TSX_ERRORS)).toBe(true)
    expect((bad.sandbox.__MAGPIE_TSX_ERRORS as string[]).length).toBe(1)
    expect(bad.insertions.length).toBe(1)
    expect(String(bad.insertions[0]!.pre.textContent)).toContain('inline TSX failed:')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
