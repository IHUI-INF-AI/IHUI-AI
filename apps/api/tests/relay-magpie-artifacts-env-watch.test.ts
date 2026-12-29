import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { runArtifactCommentsTool } from '../src/services/relay-magpie-artifacts-comments-mcp.js'

let root = ''
let work = ''
let artifacts = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-env-watch-'))
  work = join(root, 'work')
  artifacts = join(root, 'artifacts')
  mkdirSync(work, { recursive: true })
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = artifacts
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

const HANDLER = `export default async function (req, ctx) {
  return { status: 200, body: { secret: ctx.env.API_KEY || null, has: Object.keys(ctx.env).sort() } };
}`

async function publishApiArtifact(): Promise<string> {
  const r = await publishArtifact(
    {
      html: '<!doctype html><title>Env</title><p>env</p>',
      capabilities: {
        db: {},
        endpoints: {
          info: { title: 'Env', version: '1' },
          paths: { '/secret': { get: {} } },
        },
      },
      files: { '_endpoints.js': { text: HANDLER } },
    },
    { dir: work },
  )
  return r.meta.id
}

function textOf(res: Awaited<ReturnType<typeof callArtifactsMcpTool>>): string {
  return String(res.content?.[0]?.text ?? '')
}

describe('artifact endpoints secret env (batch 377)', () => {
  it('manages env.json via MCP actions with key/value limits and 0600 mode', async () => {
    const id = await publishApiArtifact()
    const caller = { dir: work }

    const empty = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'list_env' },
      caller,
    )
    expect(empty.isError).not.toBe(true)
    expect(JSON.parse(textOf(empty))).toEqual({ id, keys: [] })

    const setRes = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'set_env', env: { API_KEY: 's3cret', Z_TOKEN: 'zzz', API_KEY_TEMP: '' } },
      caller,
    )
    expect(setRes.isError).not.toBe(true)
    expect(JSON.parse(textOf(setRes))).toEqual({ id, keys: ['API_KEY', 'Z_TOKEN'] })
    const envFile = join(artifacts, id, 'env.json')
    expect(existsSync(envFile)).toBe(true)
    expect(JSON.parse(readFileSync(envFile, 'utf8'))).toEqual({ API_KEY: 's3cret', Z_TOKEN: 'zzz' })
    if (process.platform !== 'win32') {
      expect(statSync(envFile).mode & 0o777).toBe(0o600)
    }

    const listed = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'list_env' },
      caller,
    )
    expect(JSON.parse(textOf(listed))).toEqual({ id, keys: ['API_KEY', 'Z_TOKEN'] })
    expect(textOf(listed)).not.toContain('s3cret')

    const badKey = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'set_env', env: { '1BAD': 'x' } },
      caller,
    )
    expect(badKey.isError).toBe(true)
    expect(textOf(badKey)).toContain('must match')

    const badVal = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'set_env', env: { OK: 'x'.repeat(16 * 1024 + 1) } },
      caller,
    )
    expect(badVal.isError).toBe(true)

    const del = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'delete_env', key: 'Z_TOKEN' },
      caller,
    )
    expect(JSON.parse(textOf(del))).toEqual({ id, key: 'Z_TOKEN', deleted: true })
    const missing = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'delete_env', key: 'Z_TOKEN' },
      caller,
    )
    expect(JSON.parse(textOf(missing))).toEqual({ id, key: 'Z_TOKEN', deleted: false })

    // 空字符串删除最后一个键后 env.json 整个移除
    const cleared = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'set_env', env: { API_KEY: '' } },
      caller,
    )
    expect(JSON.parse(textOf(cleared))).toEqual({ id, keys: [] })
    expect(existsSync(envFile)).toBe(false)

    const noEnv = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'set_env', env: {} },
      caller,
    )
    expect(noEnv.isError).toBe(true)
  })

  it('injects env into handler ctx.env and run_script env without exposing it in page data', async () => {
    const id = await publishApiArtifact()
    const caller = { dir: work }
    await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'set_env', env: { API_KEY: 'top-secret-value' } },
      caller,
    )

    const called = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'call_endpoint', method: 'GET', path: '/secret' },
      caller,
    )
    expect(called.isError).not.toBe(true)
    const callBody = JSON.parse(textOf(called)) as {
      status: number
      body: { secret: string; has: string[] }
    }
    expect(callBody.status).toBe(200)
    expect(callBody.body).toEqual({ secret: 'top-secret-value', has: ['API_KEY'] })

    const script = await callArtifactsMcpTool(
      'artifact_endpoints',
      { id, action: 'run_script', code: 'return { key: env.API_KEY, n: Object.keys(env).length }' },
      caller,
    )
    expect(script.isError).not.toBe(true)
    const out = JSON.parse(textOf(script)) as { result: { key: string; n: number } }
    expect(out.result).toEqual({ key: 'top-secret-value', n: 1 })
  })
})

describe('artifact comments watch persistence (batch 377)', () => {
  it('persists watch state to comment_watch.json and reads status back from disk', async () => {
    const r = await publishArtifact(
      { html: '<!doctype html><title>Watch</title><p>watch</p>' },
      { dir: work },
    )
    const id = r.meta.id
    const watchFile = join(artifacts, id, 'comment_watch.json')

    const before = await runArtifactCommentsTool({ id, action: 'status' }, {})
    expect(before.watch_state).toBeNull()
    expect(existsSync(watchFile)).toBe(false)

    const resumed = await runArtifactCommentsTool(
      { id, action: 'resume_replies' },
      { agent: 'claude' },
    )
    expect(resumed.watch_state).toMatchObject({ watching: true, replies: true, agent: 'claude' })
    expect(existsSync(watchFile)).toBe(true)
    expect(JSON.parse(readFileSync(watchFile, 'utf8'))).toMatchObject({
      watching: true,
      replies: true,
      agent: 'claude',
    })

    const status = await runArtifactCommentsTool({ id, action: 'status' }, {})
    expect(status.watch_state).toMatchObject({ watching: true, replies: true, agent: 'claude' })

    const unwatched = await runArtifactCommentsTool({ id, action: 'unwatch' }, { agent: 'claude' })
    expect(unwatched.watch_state).toMatchObject({ watching: false, replies: false })
    expect(JSON.parse(readFileSync(watchFile, 'utf8'))).toMatchObject({
      watching: false,
      replies: false,
    })
  })
})
