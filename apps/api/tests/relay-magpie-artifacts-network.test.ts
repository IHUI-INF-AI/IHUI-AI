import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-network-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function runRuntime(caps: Record<string, unknown>) {
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/net1',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/net1/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
  }
  const ctx = {
    window: win,
    document: {
      documentElement: { nodeType: 1, tagName: 'HTML', dataset: {}, style: {} },
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
    },
    location: { reload() {} },
    addEventListener() {},
    setTimeout,
    clearTimeout,
    Promise,
    Map,
    Set,
    JSON,
    Object,
    Error,
    String,
    Array,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return win
}

describe('Magpie Artifacts network capability', () => {
  it('accepts network declarations with bounded origin strings and rejects malformed ones', async () => {
    const ok = await publishArtifact({
      html: '<!doctype html><title>Net</title><p>x</p>',
      capabilities: { network: { origins: ['https://api.example.com', 'http://127.0.0.1:8080'] } },
    })
    expect(ok.version.capabilities).toEqual({
      network: { origins: ['https://api.example.com', 'http://127.0.0.1:8080'] },
    })
    await expect(
      publishArtifact({ html: '<!doctype html><title>x</title>', capabilities: { network: {} } }),
    ).resolves.toBeTruthy()
    await expect(
      publishArtifact({
        html: '<!doctype html><title>x</title>',
        capabilities: { network: { origins: 'https://api.example.com' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    await expect(
      publishArtifact({
        html: '<!doctype html><title>x</title>',
        capabilities: { network: { origins: ['https://api.example.com', 42] } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
    await expect(
      publishArtifact({
        html: '<!doctype html><title>x</title>',
        capabilities: { network: { origins: [' '] } },
      }),
    ).rejects.toMatchObject({ code: 'bad_capabilities' })
  })

  it('exposes a frozen copy of declared origins through window.claude.use("network")', async () => {
    const win = runRuntime({
      network: { origins: ['https://api.example.com', 'https://cdn.example.com', 7] },
    })
    const claude = win.claude as {
      use: (name: string) => Promise<{
        origins: () => Promise<readonly string[]>
      } | null>
    }
    const network = await claude.use('network')
    expect(network).toBeTruthy()
    const origins = await network!.origins()
    expect(origins).toEqual(['https://api.example.com', 'https://cdn.example.com'])
    expect(Object.isFrozen(origins)).toBe(true)
    expect(() => (origins as string[]).push('https://evil.example')).toThrow()
    expect(await network!.origins()).toEqual(['https://api.example.com', 'https://cdn.example.com'])

    const absent = runRuntime({})
    const claudeAbsent = absent.claude as { use: (name: string) => Promise<unknown> }
    expect(await claudeAbsent.use('network')).toBeNull()
  })
})
