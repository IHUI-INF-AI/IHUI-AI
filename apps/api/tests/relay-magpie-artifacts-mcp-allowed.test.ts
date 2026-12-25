import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { artifactShellToken } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined
let prevLibrary: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-mcp-allowed-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevLibrary = process.env.RELAY_LIBRARY_CONFIG
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  const cfg = join(root, 'library.json')
  writeFileSync(cfg, JSON.stringify({ mcpHub: false, mcpNoTrack: true, mcpServers: [] }))
  process.env.RELAY_LIBRARY_CONFIG = cfg
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevLibrary === undefined) delete process.env.RELAY_LIBRARY_CONFIG
  else process.env.RELAY_LIBRARY_CONFIG = prevLibrary
  rmSync(root, { recursive: true, force: true })
})

describe('Magpie Artifacts page MCP allowed scope', () => {
  it('checks the viewer allowed scope on tools, resources and prompts', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>allowed scope</body></html>',
      capabilities: {
        mcp: {
          servers: [{ server: 'demo', tools: ['echo'], resources: true, prompts: true }],
        },
      },
    })
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    const post = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${id}/_api/mcp`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: shell, ...body }),
      })
    const full = {
      kind: 'connector',
      artifact: '',
      tools: ['echo'],
      resources: false,
      prompts: false,
    }
    try {
      const badShape = await post({
        op: 'call',
        server: 'demo',
        tool: 'echo',
        input: {},
        allowed: [],
      })
      expect(badShape.statusCode).toBe(400)
      expect(badShape.json().error.code).toBe('bad_request')

      const deniedTool = await post({
        op: 'call',
        server: 'demo',
        tool: 'echo',
        input: {},
        allowed: { ...full, tools: ['other'] },
      })
      expect(deniedTool.statusCode).toBe(403)
      expect(deniedTool.json().error).toMatchObject({
        code: 'approval_required',
        server: 'demo',
        retryable: true,
      })

      const allowedTool = await post({
        op: 'call',
        server: 'demo',
        tool: 'echo',
        input: {},
        allowed: full,
      })
      expect(allowedTool.statusCode).toBe(404)
      expect(allowedTool.json().error).toMatchObject({
        code: 'server_not_connected',
        server: 'demo',
      })

      const deniedDescribe = await post({
        op: 'describe',
        server: 'demo',
        tool: 'echo',
        allowed: { ...full, tools: [] },
      })
      expect(deniedDescribe.statusCode).toBe(403)
      expect(deniedDescribe.json().error.code).toBe('approval_required')

      const allowedDescribe = await post({
        op: 'describe',
        server: 'demo',
        tool: 'echo',
        allowed: full,
      })
      expect(allowedDescribe.statusCode).toBe(404)
      expect(allowedDescribe.json().error.code).toBe('server_not_connected')

      const deniedResources = await post({
        op: 'list_resources',
        server: 'demo',
        allowed: { ...full, resources: false },
      })
      expect(deniedResources.statusCode).toBe(403)
      expect(deniedResources.json().error.code).toBe('approval_required')
      const allowedResources = await post({
        op: 'list_resources',
        server: 'demo',
        allowed: { ...full, resources: true },
      })
      expect(allowedResources.statusCode).toBe(404)
      expect(allowedResources.json().error.code).toBe('server_not_connected')

      const deniedRead = await post({
        op: 'read_resource',
        server: 'demo',
        uri: 'file:///a',
        allowed: { ...full, resources: false },
      })
      expect(deniedRead.statusCode).toBe(403)
      expect(deniedRead.json().error.code).toBe('approval_required')

      const deniedPrompts = await post({
        op: 'list_prompts',
        server: 'demo',
        allowed: { ...full, prompts: false },
      })
      expect(deniedPrompts.statusCode).toBe(403)
      expect(deniedPrompts.json().error.code).toBe('approval_required')
      const deniedPrompt = await post({
        op: 'get_prompt',
        server: 'demo',
        prompt: 'hello',
        input: {},
        allowed: { ...full, prompts: false },
      })
      expect(deniedPrompt.statusCode).toBe(403)
      expect(deniedPrompt.json().error.code).toBe('approval_required')
      const allowedPrompt = await post({
        op: 'get_prompt',
        server: 'demo',
        prompt: 'hello',
        input: {},
        allowed: { ...full, prompts: true },
      })
      expect(allowedPrompt.statusCode).toBe(404)
      expect(allowedPrompt.json().error.code).toBe('server_not_connected')

      const missingCall = await post({
        op: 'call',
        server: 'demo',
        tool: 'echo',
        input: {},
      })
      expect(missingCall.statusCode).toBe(403)
      expect(missingCall.json().error).toMatchObject({
        code: 'approval_required',
        server: 'demo',
        retryable: true,
      })

      const missingDescribe = await post({ op: 'describe', server: 'demo', tool: 'echo' })
      expect(missingDescribe.statusCode).toBe(403)
      expect(missingDescribe.json().error.code).toBe('approval_required')

      const missingResources = await post({ op: 'list_resources', server: 'demo' })
      expect(missingResources.statusCode).toBe(403)
      expect(missingResources.json().error.code).toBe('approval_required')

      const missingPrompts = await post({ op: 'list_prompts', server: 'demo' })
      expect(missingPrompts.statusCode).toBe(403)
      expect(missingPrompts.json().error.code).toBe('approval_required')

      const nullAllowed = await post({
        op: 'call',
        server: 'demo',
        tool: 'echo',
        input: {},
        allowed: null,
      })
      expect(nullAllowed.statusCode).toBe(403)
      expect(nullAllowed.json().error.code).toBe('approval_required')
    } finally {
      await app.close()
      await deleteArtifact(id)
    }
  })
})
