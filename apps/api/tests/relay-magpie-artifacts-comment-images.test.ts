import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  MAX_COMMENT_IMAGES,
  MAX_COMMENT_IMAGE_BYTES,
  commentImageFile,
  listCommentThreads,
  replyCommentThread,
  saveCommentImage,
  startCommentThread,
  validCommentImageId,
} from '../src/services/relay-magpie-artifacts-comments.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'
import {
  resetArtifactSend,
  setArtifactSendAdapters,
} from '../src/services/relay-magpie-artifacts-send.js'

const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
])

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-comment-images-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  setArtifactSendAdapters({ look: () => '', sessions: () => [] })
})

afterEach(() => {
  resetArtifactSend()
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

async function uploadImage(
  base: string,
  ref: string,
  token: string,
  data: Buffer,
  contentType: string,
) {
  const res = await fetch(`${base}/a/${ref}/comment-image`, {
    method: 'POST',
    headers: { 'content-type': contentType, 'x-magpie-token': token },
    body: data,
  })
  return {
    status: res.status,
    json: (await res.json()) as { id?: string; error?: { code?: string } },
  }
}

describe('Magpie Artifacts comment images store', () => {
  it('validates image type, magic, size and returns a portable image id', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>images</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    await expect(saveCommentImage(id, PNG, 'text/plain')).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(saveCommentImage(id, Buffer.from('not png'), 'image/png')).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(
      saveCommentImage(id, Buffer.alloc(MAX_COMMENT_IMAGE_BYTES + 1, 0x89), 'image/png'),
    ).rejects.toMatchObject({ code: 'invalid' })
    expect(MAX_COMMENT_IMAGES).toBe(4)

    const imgId = await saveCommentImage(id, PNG, 'image/png')
    expect(validCommentImageId(imgId)).toBe(true)
    expect(imgId).toMatch(/^ci_[a-z2-7]{16}\.png$/)
    const file = await commentImageFile(id, imgId)
    expect(file.contentType).toBe('image/png')
    expect(existsSync(file.path)).toBe(true)
    await expect(commentImageFile(id, 'ci_bad.png')).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('validates, deduplicates and persists images on threads and replies', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>images attach</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const one = await saveCommentImage(id, PNG, 'image/png')
    const two = await saveCommentImage(id, PNG, 'image/png')

    await expect(
      startCommentThread(id, { text: 'bad', images: 'not-array' }),
    ).rejects.toMatchObject({ code: 'invalid' })
    await expect(
      startCommentThread(id, { text: 'too many', images: [one, one, one, one, one] }),
    ).rejects.toMatchObject({ code: 'invalid' })
    await expect(
      startCommentThread(id, { text: 'unknown', images: ['ci_aaaaaaaaaaaaaaaa.png'] }),
    ).rejects.toMatchObject({ code: 'not_found' })

    const thread = await startCommentThread(id, {
      text: 'with image',
      images: [one, one],
    })
    expect(thread.comments[0]?.images).toEqual([one])

    const replied = await replyCommentThread(id, thread.id, {
      text: 'reply with two images',
      images: [one, two],
    })
    expect(replied.comment.images).toEqual([one, two])
    const threads = await listCommentThreads(id)
    expect(threads[0]?.comments[0]?.images).toEqual([one])
    expect(threads[0]?.comments[1]?.images).toEqual([one, two])
  })
})

describe('Magpie Artifacts comment image HTTP endpoints', () => {
  it('uploads with the shell token, serves bytes, and rejects wrong tokens and payloads', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>image http</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const denied = await uploadImage(addr, id, pageToken, PNG, 'image/png')
      expect(denied.status).toBe(403)
      const badType = await uploadImage(addr, id, shellToken, PNG, 'text/plain')
      expect(badType.status).toBe(400)
      const badMagic = await uploadImage(addr, id, shellToken, Buffer.from('not png'), 'image/png')
      expect(badMagic.status).toBe(400)

      const uploaded = await uploadImage(addr, id, shellToken, PNG, 'image/png')
      expect(uploaded.status).toBe(200)
      const imgId = uploaded.json.id!
      expect(validCommentImageId(imgId)).toBe(true)

      const got = await fetch(`${addr}/a/${id}/comment-image/${imgId}?t=${shellToken}`)
      expect(got.status).toBe(200)
      expect(got.headers.get('content-type')).toBe('image/png')
      expect(got.headers.get('cache-control')).toBe('no-store')
      expect(Buffer.from(await got.arrayBuffer()).equals(PNG)).toBe(true)

      const wrongToken = await fetch(`${addr}/a/${id}/comment-image/${imgId}?t=${pageToken}`)
      expect(wrongToken.status).toBe(403)
      const missing = await fetch(
        `${addr}/a/${id}/comment-image/ci_aaaaaaaaaaaaaaaa.png?t=${shellToken}`,
      )
      expect(missing.status).toBe(404)

      const created = await postJson(`${addr}/a/${id}/_api/comments`, {
        t: shellToken,
        op: 'create',
        text: 'with an image',
        images: [imgId],
      })
      expect(created.status).toBe(200)
      const thread = created.json.thread as Record<string, unknown>
      expect(
        ((thread.comments as Record<string, unknown>[])[0] as Record<string, unknown>).images,
      ).toEqual([imgId])
    } finally {
      await app.close()
    }
  })

  it('wires image upload and display in the viewer shell', () => {
    expect(ARTIFACT_SHELL_JS).toContain('/comment-image')
    expect(ARTIFACT_SHELL_JS).toContain('X-Magpie-Token')
    expect(ARTIFACT_SHELL_JS).toContain('composerImageInput')
    expect(ARTIFACT_SHELL_JS).toContain('attachImages')
    expect(ARTIFACT_SHELL_JS).toContain('renderImageStrip')
    expect(ARTIFACT_SHELL_JS).toContain('renderCommentImages')
    expect(ARTIFACT_SHELL_JS).toContain('c.images&&c.images.length')
  })
})
