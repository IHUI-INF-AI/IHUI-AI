import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

vi.mock('../src/utils/ai-service-fetch.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/utils/ai-service-fetch.js')>()
  return {
    ...actual,
    aiServiceFetch: vi.fn(),
  }
})

import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { aiServiceFetch } from '../src/utils/ai-service-fetch.js'
import {
  allowArtifactTts,
  edgeVoiceFor,
  plainOfArtifactMarkdown,
  resetArtifactTtsLimiter,
} from '../src/services/relay-magpie-artifacts-tts-api.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-tts-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactTtsLimiter()
  vi.mocked(aiServiceFetch).mockReset()
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function publishWith(tts: boolean): Promise<string> {
  const pub = await publishArtifact({
    html: '<!doctype html><html><body>tts</body></html>',
    capabilities: tts ? { tts: {} } : {},
  })
  return pub.meta.id
}

describe('Magpie Artifacts tts endpoint', () => {
  it('reads a line aloud only for a shell token and a version declaring tts', async () => {
    vi.mocked(aiServiceFetch).mockResolvedValue(
      new Response(Buffer.from([0x49, 0x44, 0x33, 0x01]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      }),
    )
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
    expect(shellRes.body).toContain('id="ttsbar"')
    expect(shellRes.body).toContain('"tts":true')
    expect(ARTIFACT_SHELL_JS).toContain('handleTts')
    expect(ARTIFACT_SHELL_JS).toContain('_api/tts')
    expect(ARTIFACT_RUNTIME_JS).toContain('tts:tts')
    expect(ARTIFACT_RUNTIME_JS).toContain('tts:!!(C.caps&&C.caps.tts')

    const ok = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({
        t: shell,
        text: '**Hello** [world](https://example.com)',
        voice: 'airy',
        language: 'en',
        version: 1,
      }),
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['content-type']).toContain('audio/mpeg')
    expect(ok.rawPayload.equals(Buffer.from([0x49, 0x44, 0x33, 0x01]))).toBe(true)
    expect(vi.mocked(aiServiceFetch)).toHaveBeenCalledWith(
      null,
      '/api/voice/tts',
      expect.objectContaining({ method: 'POST' }),
    )
    const sentBody = JSON.parse(
      String((vi.mocked(aiServiceFetch).mock.calls[0]?.[2] as { body?: string } | undefined)?.body),
    )
    expect(sentBody).toEqual({
      text: 'Hello world',
      voice: 'en-GB-SoniaNeural',
      rate: '+0%',
    })

    const noToken = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ text: 'hi' }),
    })
    expect(noToken.statusCode).toBe(403)
    expect(noToken.json().error.code).toBe('not_granted')

    const pageToken = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ t: page, text: 'hi' }),
    })
    expect(pageToken.statusCode).toBe(403)

    const empty = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ t: shell, text: '   ', voice: 'buttery' }),
    })
    expect(empty.statusCode).toBe(400)
    expect(empty.json().error.code).toBe('invalid_argument')

    const badVoice = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ t: shell, text: 'hi', voice: 'shouty' }),
    })
    expect(badVoice.statusCode).toBe(400)

    const badLang = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ t: shell, text: 'hi', language: 'not a lang!' }),
    })
    expect(badLang.statusCode).toBe(400)

    vi.mocked(aiServiceFetch).mockResolvedValueOnce(
      new Response('down', { status: 503, headers: { 'content-type': 'text/plain' } }),
    )
    const unavailable = await app.inject({
      method: 'POST',
      url: `/a/${id}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ t: shell, text: 'hi' }),
    })
    expect(unavailable.statusCode).toBe(503)
    expect(unavailable.json().error.code).toBe('unavailable')

    const undeclaredId = await publishWith(false)
    const undeclared = await app.inject({
      method: 'POST',
      url: `/a/${undeclaredId}/_api/tts`,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({
        t: await artifactShellToken(undeclaredId),
        text: 'hi',
      }),
    })
    expect(undeclared.statusCode).toBe(403)
    expect(undeclared.json().error.code).toBe('not_granted')

    await app.close()
    await deleteArtifact(id)
    await deleteArtifact(undeclaredId)
  })

  it('strips markdown, maps voices and limits each artifact to 60 lines a minute', () => {
    expect(plainOfArtifactMarkdown('# Title\n\n- **bold** `code` ![alt](x)')).toBe(
      'Title bold code alt',
    )
    expect(edgeVoiceFor('buttery')).toBe('zh-CN-XiaoxiaoNeural')
    expect(edgeVoiceFor('rounded', 'zh-CN')).toBe('zh-CN-YunxiNeural')
    expect(edgeVoiceFor('glassy', 'en')).toBe('en-US-GuyNeural')
    expect(edgeVoiceFor('airy', 'ja')).toBe('ja-JP-NanamiNeural')
    const t0 = 1_000_000
    for (let i = 0; i < 60; i++) expect(allowArtifactTts('art-1', t0 + i)).toBe(true)
    expect(allowArtifactTts('art-1', t0 + 60)).toBe(false)
    expect(allowArtifactTts('art-1', t0 + 61_000)).toBe(true)
  })
})
