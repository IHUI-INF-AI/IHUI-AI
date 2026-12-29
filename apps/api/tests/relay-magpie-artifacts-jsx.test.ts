// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { ArtifactError, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactScriptCacheStats,
  clearArtifactScriptCache,
  compileArtifactScript,
} from '../src/services/relay-magpie-artifacts-jsx.js'
import { shareArtifactLatest } from '../src/services/relay-magpie-artifacts-share.js'

let root = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  clearArtifactScriptCache()
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-jsx-'))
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

describe('Magpie Artifacts 服务端 JSX/TSX/TS 转译', () => {
  it('编译支持文件、保留 ?raw=1 原文并放行二进制 .ts 视频分段', async () => {
    const video = Buffer.from([0x47, 0x40, 0x00, 0x10, 0x00, 0x00, 0x00, 0x01])
    const published = await publishArtifact({
      html: '<!doctype html><html><body><div id="root"></div><script type="module" src="./app.tsx"></script></body></html>',
      files: {
        'app.tsx': {
          text: 'import { helper } from "./helper.ts"\nexport const App: React.FC = () => <div className="app">{helper()}</div>',
        },
        'helper.ts': { text: 'export const helper = (): string => "hi"' },
        'view.jsx': { text: 'export function View({ n }) { return <span>{n}</span> }' },
        'broken.tsx': { text: 'export const = <div>' },
        'video.ts': { base64: video.toString('base64') },
      },
    })
    const id = published.meta.id

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()

    const tsx = await app.inject({ method: 'GET', url: `/a/${id}/app.tsx` })
    expect(tsx.statusCode).toBe(200)
    expect(tsx.headers['content-type']).toContain('text/javascript')
    expect(tsx.body).toContain('React.createElement("div"')
    expect(tsx.body).toContain('className: "app"')
    expect(tsx.body).not.toContain(': React.FC')
    expect(tsx.body).toContain('from "./helper.ts"')

    const helper = await app.inject({ method: 'GET', url: `/a/${id}/helper.ts` })
    expect(helper.statusCode).toBe(200)
    expect(helper.headers['content-type']).toContain('text/javascript')
    expect(helper.body).toContain('export const helper = () => "hi"')

    const jsx = await app.inject({ method: 'GET', url: `/a/${id}/view.jsx` })
    expect(jsx.statusCode).toBe(200)
    expect(jsx.headers['content-type']).toContain('text/javascript')
    expect(jsx.body).toContain('React.createElement("span"')

    const raw = await app.inject({ method: 'GET', url: `/a/${id}/app.tsx?raw=1` })
    expect(raw.statusCode).toBe(200)
    expect(raw.body).toContain('export const App: React.FC')
    expect(raw.body).toContain('<div className="app">')

    const broken = await app.inject({ method: 'GET', url: `/a/${id}/broken.tsx` })
    expect(broken.statusCode).toBe(400)
    expect(broken.body).toContain('script compile failed')

    const videoRes = await app.inject({ method: 'GET', url: `/a/${id}/video.ts` })
    expect(videoRes.statusCode).toBe(200)
    expect(videoRes.headers['content-type']).toBe('video/mp2t')
    expect(videoRes.rawPayload.equals(video)).toBe(true)

    const share = await shareArtifactLatest(id)
    const sharedTsx = await app.inject({ method: 'GET', url: `/s/${share.id}/app.tsx` })
    expect(sharedTsx.statusCode).toBe(200)
    expect(sharedTsx.headers['content-type']).toContain('text/javascript')
    expect(sharedTsx.body).toContain('React.createElement("div"')

    const sharedRaw = await app.inject({ method: 'GET', url: `/s/${share.id}/app.tsx?raw=1` })
    expect(sharedRaw.statusCode).toBe(200)
    expect(sharedRaw.body).toContain('export const App: React.FC')

    const sharedBroken = await app.inject({ method: 'GET', url: `/s/${share.id}/broken.tsx` })
    expect(sharedBroken.statusCode).toBe(400)

    const sharedVideo = await app.inject({ method: 'GET', url: `/s/${share.id}/video.ts` })
    expect(sharedVideo.statusCode).toBe(200)
    expect(sharedVideo.rawPayload.equals(video)).toBe(true)
  })

  it('编译结果按源码哈希缓存，超限与语法错误返回明确错误', async () => {
    const first = await compileArtifactScript('export const A = () => <b>ok</b>', 'a.tsx')
    const second = await compileArtifactScript('export const A = () => <b>ok</b>', 'a.tsx')
    expect(second).toBe(first)
    expect(artifactScriptCacheStats()).toMatchObject({ entries: 1, active: 0 })
    expect(artifactScriptCacheStats().bytes).toBeGreaterThan(0)
    expect(first).toContain('React.createElement("b"')

    await expect(compileArtifactScript('export const = <b>', 'bad.tsx')).rejects.toMatchObject({
      code: 'bad_request',
    })
    await expect(
      compileArtifactScript('x'.repeat((2 << 20) + 1), 'big.tsx'),
    ).rejects.toBeInstanceOf(ArtifactError)
    await expect(compileArtifactScript('x'.repeat((2 << 20) + 1), 'big.tsx')).rejects.toMatchObject(
      { code: 'too_large' },
    )
    await expect(compileArtifactScript('<div/>', 'a.txt')).rejects.toMatchObject({
      code: 'bad_path',
    })
  })

  it('独立 React .tsx 文件发布自动包装为离线 React + Tailwind + Lucide HTML，并在分享页改写离线库地址', async () => {
    const sourcePath = join(root, 'Counter.tsx')
    writeFileSync(
      sourcePath,
      `import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Search } from 'lucide-react'
export default function Counter() {
  const [n] = useState(2)
  return <div className="p-4 flex gap-2"><Search className="w-4 h-4" /><span>{n}</span><p>{"</script><script>alert(1)</script>"}</p></div>
}`,
      'utf8',
    )
    const published = await publishArtifact({ filePath: sourcePath })
    const html = published.html
    expect(html).toContain('<div id="root"></div>')
    expect(html).toContain('<script src="/a/_libs/tailwind.js"></script>')
    expect(html).toContain('<script src="/a/_libs/react.js"></script>')
    expect(html).toContain('<script src="/a/_libs/react-dom.js"></script>')
    expect(html).toContain('<script src="/a/_libs/lucide.js"></script>')
    expect(html).toContain('__MagpieEntry')
    expect(html).toContain('createRoot(rootEl)')
    expect(html).not.toContain('useState(2)')
    expect(html).toContain('<\\/script><script>alert(1)')
    expect(html.match(/<\/script>/g)?.length).toBe(5)

    // 外壳内联脚本在带离线全局的浏览器环境里能挂载默认导出组件。
    const scriptStart = html.indexOf('<script>\n') + '<script>\n'.length
    const scriptEnd = html.indexOf('\n</script>', scriptStart)
    const inlineScript = html.slice(scriptStart, scriptEnd)
    const rendered: Array<{ root: unknown; element: { type?: unknown } }> = []
    const rootEl = { id: 'root' }
    const sandbox: Record<string, unknown> = {
      document: { getElementById: (id: string) => (id === 'root' ? rootEl : null) },
      console,
    }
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
    runInContext(inlineScript, ctx)
    expect(rendered.length).toBe(1)
    expect(rendered[0]!.root).toBe(rootEl)
    expect(typeof rendered[0]!.element.type).toBe('function')

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()

    const localPage = await app.inject({ method: 'GET', url: `/a/${published.meta.id}/` })
    expect(localPage.statusCode).toBe(200)
    expect(localPage.body).toContain('/a/_libs/react.js')

    const share = await shareArtifactLatest(published.meta.id)
    const sharedPage = await app.inject({ method: 'GET', url: `/s/${share.id}/` })
    expect(sharedPage.statusCode).toBe(200)
    expect(sharedPage.body).toContain(`/s/${share.id}/_libs/react.js`)
    expect(sharedPage.body).not.toContain('/a/_libs/react.js')

    const sharedLib = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/_libs/react.js`,
    })
    expect(sharedLib.statusCode).toBe(200)
    expect(sharedLib.headers['content-type']).toContain('text/javascript')
    expect(sharedLib.body.length).toBeGreaterThan(5000)

    const sharedMissing = await app.inject({
      method: 'GET',
      url: `/s/${share.id}/_libs/nope.js`,
    })
    expect(sharedMissing.statusCode).toBe(404)

    const badPath = join(root, 'Bad.tsx')
    writeFileSync(
      badPath,
      `import data from './data.json'\nexport default () => <div>{data.x}</div>`,
      'utf8',
    )
    await expect(publishArtifact({ filePath: badPath })).rejects.toMatchObject({
      code: 'bad_request',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
