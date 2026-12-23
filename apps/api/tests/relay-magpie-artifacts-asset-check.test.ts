import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { uploadArtifactAsset } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-assets-check-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

describe('Magpie artifact asset checks (upstream CheckAsset parity)', () => {
  it('rejects content-type parameters and still accepts the exact type', async () => {
    const p = await publishArtifact({ html: '<!doctype html><p>assets</p>' })
    const id = p.meta.id
    await expect(
      uploadArtifactAsset(id, Buffer.from('.a{color:red}'), 'text/css; charset=utf-8'),
    ).rejects.toMatchObject({ code: 'unsupported_type', status: 415 })
    const up = await uploadArtifactAsset(id, Buffer.from('.a{color:red}'), 'text/css')
    expect(up.asset.contentType).toBe('text/css')
  })

  it('rejects text assets that are not valid UTF-8', async () => {
    const p = await publishArtifact({ html: '<!doctype html><p>assets</p>' })
    const id = p.meta.id
    const bad = Buffer.from([0x66, 0x6f, 0x6f, 0xff, 0xfe])
    await expect(uploadArtifactAsset(id, bad, 'text/plain')).rejects.toMatchObject({
      code: 'invalid_request',
      status: 400,
    })
    await expect(uploadArtifactAsset(id, bad, 'application/json')).rejects.toMatchObject({
      code: 'invalid_request',
      status: 400,
    })
  })

  it('rejects CSS/JS starting with markup or carrying NUL bytes', async () => {
    const p = await publishArtifact({ html: '<!doctype html><p>assets</p>' })
    const id = p.meta.id
    await expect(
      uploadArtifactAsset(id, Buffer.from('<html><script>alert(1)</script></html>'), 'text/css'),
    ).rejects.toMatchObject({ code: 'unsupported_type', status: 415 })
    await expect(
      uploadArtifactAsset(id, Buffer.from('<script>alert(1)</script>'), 'text/javascript'),
    ).rejects.toMatchObject({ code: 'unsupported_type', status: 415 })
    await expect(
      uploadArtifactAsset(id, Buffer.from('console.log(1)\u0000x'), 'text/javascript'),
    ).rejects.toMatchObject({ code: 'unsupported_type', status: 415 })
    const js = await uploadArtifactAsset(id, Buffer.from('console.log("ok")'), 'text/javascript')
    expect(js.asset.contentType).toBe('text/javascript')
  })

  it('still rejects markup inside binary assets and allows markup-like Markdown text', async () => {
    const p = await publishArtifact({ html: '<!doctype html><p>assets</p>' })
    const id = p.meta.id
    await expect(
      uploadArtifactAsset(
        id,
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
        'image/png',
      ),
    ).rejects.toMatchObject({ code: 'unsupported_type', status: 415 })
    const md = await uploadArtifactAsset(id, Buffer.from('<b>bold</b> note'), 'text/markdown')
    expect(md.asset.contentType).toBe('text/markdown')
  })
})
