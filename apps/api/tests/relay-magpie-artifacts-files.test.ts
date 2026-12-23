import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, parse } from 'node:path'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { validateArtifactFilesDir } from '../src/services/relay-magpie-artifacts-files.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-files-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function makeProject(): string {
  const dir = join(root, 'project')
  mkdirSync(join(dir, 'sub'), { recursive: true })
  mkdirSync(join(dir, '.git'), { recursive: true })
  writeFileSync(join(dir, 'readme.md'), 'hello files')
  writeFileSync(join(dir, 'sub', 'note.txt'), 'nested')
  writeFileSync(join(dir, '.git', 'config'), 'secret')
  return dir
}

describe('Magpie Artifacts files capability', () => {
  it('binds the files folder on publish, inherits it, and rejects unsafe folders', async () => {
    const dir = makeProject()
    const real = realpathSync.native(dir)
    await expect(
      publishArtifact({ html: '<p>no folder</p>', capabilities: { files: {} } }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    await expect(
      publishArtifact({
        html: '<p>relative</p>',
        capabilities: { files: { project: 'chan_abc' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_request' })
    expect(() => validateArtifactFilesDir(parse(real).root)).toThrowError(/disk root|home folder/)
    expect(() => validateArtifactFilesDir(homedir())).toThrowError(/home folder/)

    const pub = await publishArtifact({
      html: '<!doctype html><html><body>files</body></html>',
      capabilities: { files: { project: dir } },
    })
    expect(pub.version.filesDir).toBe(real)
    const v2 = await publishArtifact({
      id: pub.meta.id,
      version: 1,
      html: '<!doctype html><html><body>files v2</body></html>',
    })
    expect(v2.version.filesDir).toBe(real)
    expect(v2.version.capabilities).toEqual({ files: { project: dir } })

    const relativeProject = await publishArtifact(
      {
        html: '<!doctype html><html><body>cwd files</body></html>',
        capabilities: { files: { project: 'chan_project' } },
      },
      { dir },
    )
    expect(relativeProject.version.filesDir).toBe(real)

    const noFiles = await publishArtifact({
      id: pub.meta.id,
      version: 2,
      html: '<!doctype html><html><body>plain</body></html>',
      capabilities: {},
    })
    expect(noFiles.version.filesDir).toBeUndefined()
  })

  it('serves list/read/download/save only to the shell token and blocks escapes', async () => {
    const dir = makeProject()
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>files api</body></html>',
      capabilities: { files: { project: dir } },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const page = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const post = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/files`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })

    const listRes = await post({ t: shell, op: 'list' })
    expect(listRes.statusCode).toBe(200)
    expect(listRes.json()).toEqual({
      entries: [
        { path: 'readme.md', isDirectory: false, size: 11 },
        { path: 'sub', isDirectory: true, size: 0 },
      ],
    })
    const recursive = await post({ t: shell, op: 'list', recursive: true })
    expect(recursive.json()).toEqual({
      entries: [
        { path: 'readme.md', isDirectory: false, size: 11 },
        { path: 'sub', isDirectory: true, size: 0 },
        { path: 'sub/note.txt', isDirectory: false, size: 6 },
      ],
    })

    const denied = await post({ t: page, op: 'list' })
    expect(denied.statusCode).toBe(403)
    expect(denied.json().error.code).toBe('not_granted')
    const escape = await post({ t: shell, op: 'read', path: '../readme.md' })
    expect(escape.statusCode).toBe(400)

    const read = await post({ t: shell, op: 'read', path: 'readme.md', offset: 6, length: 5 })
    expect(read.statusCode).toBe(200)
    const readJson = read.json() as { bytes: string; size: number; revision: string }
    expect(Buffer.from(readJson.bytes, 'base64').toString('utf8')).toBe('files')
    expect(readJson.size).toBe(11)
    expect(readJson.revision).toMatch(/^[0-9a-f]{24}$/)

    const info = await post({ t: shell, op: 'download', path: 'readme.md' })
    expect(info.statusCode).toBe(200)
    const infoJson = info.json() as { name: string; size: number; revision: string }
    expect(infoJson).toMatchObject({ name: 'readme.md', size: 11, revision: readJson.revision })

    const saved = await post({
      t: shell,
      op: 'save',
      path: 'readme.md',
      revision: infoJson.revision,
    })
    expect(saved.statusCode).toBe(200)
    expect(saved.headers['content-type']).toBe('application/octet-stream')
    expect(saved.headers['x-magpie-size']).toBe('11')
    expect(saved.headers['x-magpie-revision']).toBe(infoJson.revision)
    expect(saved.body).toBe('hello files')
    const changed = await post({ t: shell, op: 'save', path: 'readme.md', revision: 'stale' })
    expect(changed.statusCode).toBe(409)
    expect(changed.json().error.code).toBe('changed')

    writeFileSync(join(dir, 'evil.sh'), 'echo bad')
    const blocked = await post({ t: shell, op: 'download', path: 'evil.sh' })
    expect(blocked.statusCode).toBe(400)
    expect(blocked.json().error.code).toBe('bad_request')

    await app.close()
    await deleteArtifact(id)
  })
})
