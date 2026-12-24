import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

vi.mock('../src/services/gemini-transcribe.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/gemini-transcribe.js')>()
  return {
    ...actual,
    transcribeWithGemini: vi.fn(async () => ({
      text: 'hello from speech',
      engine: 'local-whisper',
    })),
  }
})

import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { transcribeWithGemini } from '../src/services/gemini-transcribe.js'
import { resetArtifactDictationLimiter } from '../src/services/relay-magpie-artifacts-dictation-api.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-dictation-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactDictationLimiter()
  vi.mocked(transcribeWithGemini).mockClear()
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function publishWith(dictation: boolean): Promise<string> {
  const pub = await publishArtifact({
    html: '<!doctype html><html><body>dictation</body></html>',
    capabilities: dictation ? { dictation: {} } : {},
  })
  return pub.meta.id
}

describe('Magpie Artifacts dictation endpoint', () => {
  it('transcribes shell audio only for a version declaring dictation', async () => {
    const id = await publishWith(true)
    const shell = await artifactShellToken(id)
    const page = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)

    const shellRes = await app.inject({
      method: 'GET',
      url: `/a/${id}/`,
      headers: { 'sec-fetch-dest': 'document' },
    })
    expect(shellRes.statusCode).toBe(200)
    expect(shellRes.body).toContain('id="dg"')
    expect(shellRes.body).toContain('id="dictbar"')
    expect(shellRes.body).toContain('"dictation":true')
    expect(ARTIFACT_SHELL_JS).toContain('handleDictation')
    expect(ARTIFACT_SHELL_JS).toContain('_api/dictation')
    expect(ARTIFACT_RUNTIME_JS).toContain('dictation:dictation')
    expect(ARTIFACT_RUNTIME_JS).toContain('dictation:!!(C.caps&&C.caps.dictation')

    const ok = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/dictation`,
      headers: {
        'content-type': 'audio/webm',
        'x-magpie-token': shell,
        'x-magpie-version': '1',
        'x-magpie-language': 'es-MX',
      },
      payload: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toEqual({ text: 'hello from speech' })
    expect(vi.mocked(transcribeWithGemini)).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'es', audioBase64: expect.any(String) }),
    )

    const noToken = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/dictation`,
      headers: { 'content-type': 'audio/webm' },
      payload: Buffer.from([1]),
    })
    expect(noToken.statusCode).toBe(403)
    expect(noToken.json().error.code).toBe('not_granted')

    const pageToken = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/dictation`,
      headers: { 'content-type': 'audio/webm', 'x-magpie-token': page },
      payload: Buffer.from([1]),
    })
    expect(pageToken.statusCode).toBe(403)

    const badType = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/dictation`,
      headers: { 'content-type': 'application/json', 'x-magpie-token': shell },
      payload: '{}',
    })
    expect(badType.statusCode).toBe(400)

    const badLang = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/dictation`,
      headers: {
        'content-type': 'audio/ogg',
        'x-magpie-token': shell,
        'x-magpie-language': 'not a lang!',
      },
      payload: Buffer.from([1]),
    })
    expect(badLang.statusCode).toBe(400)

    const undeclaredId = await publishWith(false)
    const undeclared = await app.inject({
      method: 'POST',
      url: `/a/${undeclaredId}/_api/dictation`,
      headers: {
        'content-type': 'audio/wav',
        'x-magpie-token': await artifactShellToken(undeclaredId),
      },
      payload: Buffer.from([1]),
    })
    expect(undeclared.statusCode).toBe(403)
    expect(undeclared.json().error.code).toBe('not_granted')

    await app.close()
    await deleteArtifact(id)
    await deleteArtifact(undeclaredId)
  })

  it('lets a call-only artifact transcribe shell microphone audio for pipeline voice turns', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>voice call</body></html>',
      capabilities: { call: {} },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const res = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/dictation`,
      headers: {
        'content-type': 'audio/webm',
        'x-magpie-token': shell,
        'x-magpie-version': '1',
      },
      payload: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ text: 'hello from speech' })
    expect(ARTIFACT_SHELL_JS).toContain('callMicSync')
    expect(ARTIFACT_SHELL_JS).toContain('callMicDeliver')
    expect(ARTIFACT_SHELL_JS).toContain('sendCallTurn')
    await app.close()
    await deleteArtifact(id)
  })
})
