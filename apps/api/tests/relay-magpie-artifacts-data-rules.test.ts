import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'

let root = ''
let work = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-data-rules-'))
  work = join(root, 'work')
  mkdirSync(work, { recursive: true })
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function newArtifact(db: unknown = {}): Promise<string> {
  const r = await publishArtifact(
    { html: '<title>Rules</title><p>hi</p>', capabilities: { db } },
    { dir: work },
  )
  return r.meta.id
}

async function dataTool(id: string, args: Record<string, unknown>) {
  const res = await callArtifactsMcpTool('artifact_data', { id, ...args }, { dir: work })
  const text = String(res.content?.[0]?.text ?? '')
  let json: unknown = null
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  return { res, text, json }
}

async function writeDoc(id: string, path: string, data: Record<string, unknown>) {
  const r = await dataTool(id, { action: 'set', path, data })
  expect(r.res.isError).not.toBe(true)
}

describe('artifact_data db access rules and as_level simulation', () => {
  it('validates capabilities.db.rules at publish', async () => {
    const bad = async (db: unknown, contains: string) => {
      const err = await publishArtifact(
        { html: '<title>Bad</title><p>x</p>', capabilities: { db } },
        { dir: work },
      ).catch((e: unknown) => e)
      expect(err).toMatchObject({ code: 'bad_capabilities' })
      expect((err as Error).message).toContain(contains)
    }
    await bad({ rules: [{ path: 'votes', read: 'superuser' }] }, "isn't a level")
    await bad({ rules: [{ path: 'votes' }, { path: '/votes' }] }, 'a second rule for "/votes"')
    await bad(
      { rules: [{ path: '{self}' }] },
      '{self} is the last segment of a path below a prefix',
    )
    await bad(
      { rules: [{ path: 'votes', read: 'owner', write: 'view' }] },
      'write is never below read',
    )
    await bad(
      { rules: [{ path: 'votes', read: 'self', write: 'self' }] },
      'self goes only on the rule',
    )
    await bad(
      { rules: [{ path: 'users', read: 'view' }, { path: 'users/{self}' }] },
      'sets both read and write',
    )
    await expect(newArtifact({})).resolves.toBeTruthy()
  })

  it('simulates view/interact/admin/owner and default {self} subtrees', async () => {
    const id = await newArtifact({
      rules: [
        { path: 'votes', read: 'view', write: 'interact' },
        { path: 'staff', read: 'admin', write: 'admin' },
        { path: 'vault', read: 'owner', write: 'owner' },
      ],
    })
    await writeDoc(id, 'votes/v1', { n: 1 })
    await writeDoc(id, 'staff/s1', { n: 1 })
    await writeDoc(id, 'vault/x', { secret: true })
    await writeDoc(id, 'data/users/alice/note', { n: 1 })
    await writeDoc(id, 'data/users/bob/note', { n: 1 })

    const viewGet = await dataTool(id, { action: 'get', path: 'votes/v1', as_level: 'VIEW' })
    expect(viewGet.res.isError).not.toBe(true)
    expect((viewGet.json as Record<string, unknown>).n).toBe(1)

    const deniedGet = await dataTool(id, { action: 'get', path: 'staff/s1', as_level: 'view' })
    expect(deniedGet.res.isError).toBe(true)
    expect(deniedGet.res.structuredContent).toMatchObject({ code: 'not_found' })
    expect(deniedGet.text).toContain('no document at staff/s1')

    const listVotes = await dataTool(id, { action: 'list', path: 'votes', as_level: 'view' })
    expect((listVotes.json as { documents: unknown[] }).documents).toHaveLength(1)
    const listStaff = await dataTool(id, { action: 'list', path: 'staff', as_level: 'view' })
    expect((listStaff.json as { documents: unknown[] }).documents).toHaveLength(0)
    const queryStaff = await dataTool(id, {
      action: 'query',
      path: 'staff',
      where: [{ field: 'n', op: '>=', value: 0 }],
      as_level: 'view',
    })
    expect(queryStaff.json).toEqual([])
    const queryVotes = await dataTool(id, {
      action: 'query',
      path: 'votes',
      where: [{ field: 'n', op: '>=', value: 0 }],
      as_level: 'view',
    })
    expect(queryVotes.json).toHaveLength(1)

    const viewWrite = await dataTool(id, {
      action: 'set',
      path: 'votes/v2',
      data: { n: 2 },
      as_level: 'view',
    })
    expect(viewWrite.res.isError).toBe(true)
    expect(viewWrite.text).toBe(
      "nothing can be written at as_level 'view', your own data/users subtree included, so nothing was sent. Omit as_level to write as yourself, or pass 'interact' or 'admin' to check what that level can write",
    )
    expect((await dataTool(id, { action: 'get', path: 'votes/v2' })).res.isError).toBe(true)

    const invalidLevel = await dataTool(id, {
      action: 'get',
      path: 'votes/v1',
      as_level: 'superuser',
    })
    expect(invalidLevel.res.isError).toBe(true)
    expect(invalidLevel.text).toBe(
      'as_level "superuser" isn\'t a level: use view, interact, admin or owner',
    )

    const interactSet = await dataTool(id, {
      action: 'set',
      path: 'votes/v2',
      data: { n: 2 },
      as_level: 'interact',
    })
    expect(interactSet.res.isError).not.toBe(true)
    const staffWrite = await dataTool(id, {
      action: 'set',
      path: 'staff/s2',
      data: { n: 2 },
      as_level: 'interact',
    })
    expect(staffWrite.res.isError).toBe(true)
    expect(staffWrite.text).toContain("this viewer can't write staff/s2")

    const otherUser = await dataTool(id, {
      action: 'set',
      path: 'data/users/bob/note',
      data: { n: 2 },
      as_level: 'interact',
      as_user: 'alice',
    })
    expect(otherUser.res.isError).toBe(true)
    expect(otherUser.text).toContain("this viewer can't write data/users/bob/note")
    await dataTool(id, {
      action: 'set',
      path: 'data/users/alice/note',
      data: { n: 2 },
      as_level: 'interact',
      as_user: 'alice',
    }).then((r) => expect(r.res.isError).not.toBe(true))
    await dataTool(id, {
      action: 'set',
      path: 'data/users/owner/note',
      data: { n: 1 },
      as_level: 'interact',
    }).then((r) => expect(r.res.isError).not.toBe(true))

    const replaced = await dataTool(id, {
      action: 'str_replace',
      path: 'votes/v2',
      old_str: '"n": 2',
      new_str: '"n": 3',
      as_level: 'interact',
    })
    expect(replaced.res.isError).not.toBe(true)

    const batchDenied = await dataTool(id, {
      action: 'batch',
      as_level: 'interact',
      ops: [
        { op: 'set', path: 'votes/v3', data: { n: 3 } },
        { op: 'set', path: 'staff/s3', data: { n: 3 } },
      ],
    })
    expect(batchDenied.res.isError).toBe(true)
    expect(batchDenied.text).toContain("this viewer can't write staff/s3")
    expect((await dataTool(id, { action: 'get', path: 'votes/v3' })).res.isError).toBe(true)

    const adminGet = await dataTool(id, { action: 'get', path: 'staff/s1', as_level: 'admin' })
    expect(adminGet.res.isError).not.toBe(true)
    const adminVault = await dataTool(id, {
      action: 'set',
      path: 'vault/y',
      data: { secret: true },
      as_level: 'admin',
    })
    expect(adminVault.res.isError).toBe(true)
    expect(adminVault.text).toContain("this viewer can't write vault/y")

    const ownerVault = await dataTool(id, {
      action: 'set',
      path: 'vault/y',
      data: { secret: true },
      as_level: 'owner',
    })
    expect(ownerVault.res.isError).not.toBe(true)
  })

  it('filters meta document versions by the viewer read rules', async () => {
    const id = await newArtifact({
      rules: [
        { path: 'votes', read: 'view', write: 'interact' },
        { path: 'staff', read: 'admin', write: 'admin' },
      ],
    })
    await writeDoc(id, 'votes/v1', { n: 1 })
    await writeDoc(id, 'staff/s1', { n: 1 })

    const asViewer = (await artifactData(id, 'meta', {}, process.env, undefined, {
      id: 'alice',
      level: 'view',
      agent: false,
    })) as { docs: Record<string, unknown> }
    expect(Object.keys(asViewer.docs)).toEqual(['votes/v1'])

    const asAdmin = (await artifactData(id, 'meta', {}, process.env, undefined, {
      id: 'alice',
      level: 'admin',
      agent: false,
    })) as { docs: Record<string, unknown> }
    expect(Object.keys(asAdmin.docs).sort()).toEqual(['staff/s1', 'votes/v1'])

    const asOwner = (await artifactData(id, 'meta', {})) as { docs: Record<string, unknown> }
    expect(Object.keys(asOwner.docs).sort()).toEqual(['staff/s1', 'votes/v1'])
  })

  it('applies custom {self} rules only to the matching viewer subtree', async () => {
    const id = await newArtifact({
      rules: [
        { path: 'users', read: 'view', write: 'owner' },
        { path: 'users/{self}', read: 'view', write: 'interact' },
      ],
    })
    await writeDoc(id, 'users/alice', { name: 'Alice' })
    await writeDoc(id, 'users/bob', { name: 'Bob' })

    const aliceReadBob = await dataTool(id, {
      action: 'get',
      path: 'users/bob',
      as_level: 'interact',
      as_user: 'alice',
    })
    expect(aliceReadBob.res.isError).not.toBe(true)
    const aliceWriteSelf = await dataTool(id, {
      action: 'set',
      path: 'users/alice',
      data: { name: 'Alice2' },
      as_level: 'interact',
      as_user: 'alice',
    })
    expect(aliceWriteSelf.res.isError).not.toBe(true)
    const aliceWriteBob = await dataTool(id, {
      action: 'set',
      path: 'users/bob',
      data: { name: 'X' },
      as_level: 'interact',
      as_user: 'alice',
    })
    expect(aliceWriteBob.res.isError).toBe(true)
    expect(aliceWriteBob.text).toContain("this viewer can't write users/bob")
  })
})
