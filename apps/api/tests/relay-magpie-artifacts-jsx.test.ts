import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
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
})
