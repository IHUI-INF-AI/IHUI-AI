import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { artifactData, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { startCommentThread } from '../src/services/relay-magpie-artifacts-comments.js'

let root = ''
let work = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-data-ext-'))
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

async function newDbArtifact(): Promise<string> {
  const r = await publishArtifact(
    { html: '<title>Data</title><p>hi</p>', capabilities: { db: {} } },
    { dir: work },
  )
  return r.meta.id
}

describe('artifact_data extended semantics', () => {
  it('enforces if_version on top-level writes and batch items atomically', async () => {
    const id = await newDbArtifact()
    await expect(
      artifactData(id, 'set', { path: 'tasks/a', data: { n: 1 }, if_version: 1 }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await artifactData(id, 'set', { path: 'tasks/a', data: { n: 1 }, if_version: 0 })
    await expect(
      artifactData(id, 'set', { path: 'tasks/a', data: { n: 2 }, if_version: 0 }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await artifactData(id, 'set', { path: 'tasks/a', data: { n: 2 }, if_version: 1 })
    await expect(
      artifactData(id, 'update', { path: 'tasks/a', data: { n: 3 }, if_version: 1 }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await artifactData(id, 'update', { path: 'tasks/a', data: { n: 3 }, if_version: 2 })
    await expect(
      artifactData(id, 'str_replace', {
        path: 'tasks/a',
        old_str: '"n": 3',
        new_str: '"n": 4',
        if_version: 1,
      }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await artifactData(id, 'str_replace', {
      path: 'tasks/a',
      old_str: '"n": 3',
      new_str: '"n": 4',
      if_version: 3,
    })
    await expect(
      artifactData(id, 'delete', { path: 'tasks/a', if_version: 3 }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await expect(
      artifactData(id, 'set', { path: 'tasks/z', data: { x: 1 }, if_version: -1 }),
    ).rejects.toMatchObject({ code: 'bad_data' })

    await expect(
      artifactData(id, 'batch', {
        ops: [
          { op: 'set', path: 'tasks/b', data: { x: 1 }, if_version: 0 },
          { op: 'update', path: 'tasks/a', data: { n: 99 }, if_version: 999 },
        ],
      }),
    ).rejects.toMatchObject({ code: 'conflict' })
    await expect(artifactData(id, 'get', { path: 'tasks/b' })).rejects.toMatchObject({
      code: 'not_found',
    })
    await artifactData(id, 'batch', {
      ops: [
        { op: 'set', path: 'tasks/b', data: { x: 1 }, if_version: 0 },
        { op: 'update', path: 'tasks/a', data: { ok: true }, if_version: 4 },
      ],
    })
    const b = (await artifactData(id, 'get', { path: 'tasks/b' })) as Record<string, unknown>
    expect(b.x).toBe(1)
    await artifactData(id, 'delete', { path: 'tasks/a', if_version: 5 })
    await expect(artifactData(id, 'get', { path: 'tasks/a' })).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('merges nested objects with __delete__ sentinels and rejects sentinels inside arrays', async () => {
    const id = await newDbArtifact()
    await artifactData(id, 'set', {
      path: 'tasks/t1',
      data: { keep: 1, nested: { a: 1, b: 2, deep: { c: 3 } }, gone: 'x', tags: ['old'] },
    })
    await artifactData(id, 'update', {
      path: 'tasks/t1',
      data: {
        gone: { __delete__: true },
        nested: { b: { __delete__: true }, deep: { c: { __delete__: true }, d: 4 } },
        fresh: { a: 1, b: { __delete__: true } },
        tags: ['new'],
      },
    })
    const t1 = (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>
    expect(t1).toEqual({
      id: 't1',
      keep: 1,
      nested: { a: 1, deep: { d: 4 } },
      fresh: { a: 1 },
      tags: ['new'],
    })
    await expect(
      artifactData(id, 'update', {
        path: 'tasks/t1',
        data: { list: [{ __delete__: true }] },
      }),
    ).rejects.toMatchObject({ code: 'bad_data' })
    const after = (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>
    expect(after.tags).toEqual(['new'])
  })

  it('reads set/update/batch bodies from file_path and writes get/list/query out_dir files', async () => {
    const id = await newDbArtifact()
    mkdirSync(join(work, 'in'), { recursive: true })
    writeFileSync(join(work, 'in', 'doc.json'), JSON.stringify({ title: 'from file', n: 1 }))
    writeFileSync(join(work, 'in', 'patch.json'), JSON.stringify({ n: 2, nested: { a: 1 } }))
    writeFileSync(
      join(work, 'in', 'batch.json'),
      JSON.stringify({
        ops: [
          { op: 'set', path: 'tasks/t2', data: { title: 'two' } },
          { op: 'set', path: 'notes/.env', data: { secret: false } },
        ],
      }),
    )
    const caller = { dir: work }

    const both = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'set', path: 'tasks/t1', data: { a: 1 }, file_path: 'in/doc.json' },
      caller,
    )
    expect(both.isError).toBe(true)
    expect(both.content?.[0]?.text).toContain('give data or file_path, not both')

    const setRes = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'set', path: 'tasks/t1', file_path: 'in/doc.json' },
      caller,
    )
    expect(setRes.isError).not.toBe(true)
    const updRes = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'update', path: 'tasks/t1', file_path: 'in/patch.json' },
      caller,
    )
    expect(updRes.isError).not.toBe(true)
    const batchRes = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'batch', file_path: 'in/batch.json' },
      caller,
    )
    expect(batchRes.isError).not.toBe(true)
    const t1 = (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>
    expect(t1).toMatchObject({ title: 'from file', n: 2, nested: { a: 1 } })

    const batchObjFile = join(work, 'in', 'batch-obj.json')
    writeFileSync(
      batchObjFile,
      JSON.stringify({ ops: [{ op: 'update', path: 'tasks/t2', data: { updated: true } }] }),
    )
    const batchObj = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'batch', file_path: 'in/batch-obj.json' },
      caller,
    )
    expect(batchObj.isError).not.toBe(true)

    const getOut = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'get', path: 'notes/.env', out_dir: 'out' },
      caller,
    )
    expect(getOut.isError).not.toBe(true)
    const getResult = getOut.structuredContent as {
      written: string[]
      version: number
    }
    expect(getResult.version).toBe(1)
    expect(getResult.written[0]).toBe(join(work, 'out', 'notes', '_.env.json'))
    expect(existsSync(getResult.written[0]!)).toBe(true)
    const baked = JSON.parse(readFileSync(getResult.written[0]!, 'utf8')) as Record<string, unknown>
    expect(baked).toMatchObject({
      path: 'notes/.env',
      id: '.env',
      data: { secret: false },
      version: 1,
    })

    const listOut = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'list', path: 'tasks', out_dir: 'out-list' },
      caller,
    )
    expect(listOut.isError).not.toBe(true)
    expect(listOut.structuredContent?.count).toBe(2)
    const t2File = join(work, 'out-list', 'tasks', 't2.json')
    expect(existsSync(t2File)).toBe(true)
    expect(JSON.parse(readFileSync(t2File, 'utf8'))).toMatchObject({
      path: 'tasks/t2',
      id: 't2',
      data: { title: 'two', updated: true },
      version: 2,
    })

    const queryOut = await callArtifactsMcpTool(
      'artifact_data',
      {
        id,
        action: 'query',
        path: 'tasks',
        where: [{ field: 'n', op: '==', value: 2 }],
        out_dir: 'out-query',
      },
      caller,
    )
    expect(queryOut.isError).not.toBe(true)
    expect(queryOut.structuredContent?.count).toBe(1)
    expect(existsSync(join(work, 'out-query', 'tasks', 't1.json'))).toBe(true)

    writeFileSync(join(work, 'in', 'big.json'), JSON.stringify({ pad: 'x'.repeat(1 << 20) }))
    const tooBig = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'set', path: 'tasks/big', file_path: 'in/big.json' },
      caller,
    )
    expect(tooBig.isError).toBe(true)
    expect(tooBig.content?.[0]?.text).toContain('limit')
  })

  it('returns profiles for the local owner and comment authors with user_ids filtering', async () => {
    const id = await newDbArtifact()
    await startCommentThread(id, { text: 'hello', author: 'alice' })
    await startCommentThread(id, { text: 'again', author: 'bob' })
    const caller = { dir: work }
    const all = await callArtifactsMcpTool('artifact_data', { id, action: 'profiles' }, caller)
    expect(all.isError).not.toBe(true)
    const profiles = (all.structuredContent as { profiles: Record<string, unknown> }).profiles
    expect(Object.keys(profiles).sort()).toEqual(['alice', 'bob', 'owner'])
    expect(profiles.owner).toEqual({ id: 'owner', name: '', isOwner: true, isMe: true })
    expect(profiles.alice).toEqual({ id: 'alice', name: '', isOwner: false, isMe: false })

    const filtered = await callArtifactsMcpTool(
      'artifact_data',
      { id, action: 'profiles', user_ids: ['alice', 'ghost'] },
      caller,
    )
    const subset = (filtered.structuredContent as { profiles: Record<string, unknown> }).profiles
    expect(Object.keys(subset)).toEqual(['alice'])
  })

  it('resolves FieldValue operators, counts, paginates with start_after and commits transactions atomically', async () => {
    const id = await newDbArtifact()
    await artifactData(id, 'set', {
      path: 'tasks/t1',
      data: {
        n: 1,
        tags: ['a'],
        score: 10,
        nested: { keep: 1, drop: { __magpie_op__: 'delete' } },
      },
    })
    await expect(
      artifactData(id, 'set', {
        path: 'tasks/bad',
        data: { gone: { __delete__: true } },
      }),
    ).rejects.toMatchObject({ code: 'bad_data' })
    await artifactData(id, 'update', {
      path: 'tasks/t1',
      data: {
        n: { __magpie_op__: 'increment', by: 2 },
        tags: { __magpie_op__: 'arrayUnion', elements: ['b', 'a', { k: 1 }] },
        score: { __magpie_op__: 'arrayRemove', elements: [10] },
        at: { __magpie_op__: 'serverTimestamp' },
        nested: { drop: { __magpie_op__: 'delete' }, added: true },
      },
    })
    const t1 = (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>
    expect(t1.n).toBe(3)
    expect(t1.tags).toEqual(['a', 'b', { k: 1 }])
    expect(t1.score).toEqual([])
    expect(typeof t1.at).toBe('string')
    expect(t1.nested).toEqual({ keep: 1, added: true })
    await expect(
      artifactData(id, 'update', {
        path: 'tasks/t1',
        data: { n: { __magpie_op__: 'increment', by: 'x' } },
      }),
    ).rejects.toMatchObject({ code: 'bad_data' })

    await artifactData(id, 'set', { path: 'tasks/t2', data: { n: 5, done: true } })
    await artifactData(id, 'set', { path: 'tasks/t3', data: { n: 7, done: true } })
    expect(await artifactData(id, 'count', { path: 'tasks', where: [] })).toEqual({ count: 3 })
    expect(
      await artifactData(id, 'count', {
        path: 'tasks',
        where: [{ field: 'done', op: '==', value: true }],
      }),
    ).toEqual({ count: 2 })
    const page1 = (await artifactData(id, 'query', {
      path: 'tasks',
      order_by: 'n',
      limit: 2,
    })) as Array<{ id: string }>
    expect(page1.map((r) => r.id)).toEqual(['t1', 't2'])
    const page2 = (await artifactData(id, 'query', {
      path: 'tasks',
      order_by: 'n',
      limit: 2,
      start_after: 't1',
    })) as Array<{ id: string }>
    expect(page2.map((r) => r.id)).toEqual(['t2', 't3'])
    expect(await artifactData(id, 'query', { path: 'tasks', start_after: 'ghost' })).toEqual([])

    const meta = (await artifactData(id, 'meta', {})) as {
      docs: Record<string, { version: number }>
    }
    const t1Version = meta.docs['tasks/t1']!.version
    await expect(
      artifactData(id, 'commit_tx', {
        reads: [{ path: 'tasks/t1', exists: true, version: t1Version + 5 }],
        ops: [
          { op: 'update', path: 'tasks/t1', data: { n: { __magpie_op__: 'increment', by: 10 } } },
          { op: 'set', path: 'tasks/t4', data: { n: 1 } },
        ],
      }),
    ).rejects.toMatchObject({ code: 'aborted' })
    expect(
      (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>,
    ).toMatchObject({ n: 3 })
    await expect(artifactData(id, 'get', { path: 'tasks/t4' })).rejects.toMatchObject({
      code: 'not_found',
    })
    await artifactData(id, 'commit_tx', {
      reads: [{ path: 'tasks/t1', exists: true, version: t1Version }],
      ops: [
        { op: 'update', path: 'tasks/t1', data: { n: { __magpie_op__: 'increment', by: 10 } } },
        {
          op: 'set',
          path: 'tasks/t4',
          data: { n: 1, created: { __magpie_op__: 'serverTimestamp' } },
        },
      ],
    })
    expect(
      (await artifactData(id, 'get', { path: 'tasks/t1' })) as Record<string, unknown>,
    ).toMatchObject({ n: 13 })
    const t4 = (await artifactData(id, 'get', { path: 'tasks/t4' })) as Record<string, unknown>
    expect(t4).toMatchObject({ n: 1 })
    expect(typeof t4.created).toBe('string')
    expect(await artifactData(id, 'count', { path: 'tasks' })).toEqual({ count: 4 })
  })
})
