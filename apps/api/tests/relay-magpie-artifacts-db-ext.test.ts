// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

interface FetchCall {
  url: string
  body: Record<string, unknown>
}

function setup() {
  const calls: FetchCall[] = []
  let abortCommits = 0
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/db',
      token: 'tok',
      caps: { db: {} },
      version: 1,
      pinned: true,
      home: '/a/db/',
      viewer: { id: 'owner', owner: true, guest: false },
    },
  }
  const ctx = {
    window: win,
    fetch: async (url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as Record<string, unknown>
      calls.push({ url, body })
      if (body.op === 'get') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              doc: { id: 'd1', path: body.path, version: 3, data: { n: 1 } },
            }),
        }
      }
      if (body.op === 'query') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              docs: [
                { id: 'd1', path: 'tasks/d1', version: 3, data: { n: 1 } },
                { id: 'd2', path: 'tasks/d2', version: 1, data: { n: 2 } },
              ],
            }),
        }
      }
      if (body.op === 'count') {
        return { ok: true, status: 200, text: async () => JSON.stringify({ count: 7 }) }
      }
      if (body.op === 'commit_tx' && abortCommits > 0) {
        abortCommits--
        return {
          ok: false,
          status: 409,
          text: async () =>
            JSON.stringify({ error: { code: 'aborted', message: 'transaction conflict' } }),
        }
      }
      return { ok: true, status: 200, text: async () => '{}' }
    },
    setTimeout: (fn: () => void) => {
      Promise.resolve().then(fn)
      return 0
    },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    console: { warn: () => {}, log: () => {}, error: () => {} },
    document: { querySelector: () => null },
    location: { reload: () => {} },
    Promise,
    Object,
    Array,
    JSON,
    String,
    Error,
    Uint8Array,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return {
    db: (win.claude as { use: (name: string) => Promise<Record<string, unknown>> }).use,
    calls,
    setAbortCommits: (n: number) => {
      abortCommits = n
    },
  }
}

describe('artifact runtime db extensions', () => {
  it('supports startAfter, count and non-enumerable FieldValue/builders', async () => {
    const { db: use, calls } = setup()
    const db = (await use('db')) as Record<string, any>
    const query = db.collection('tasks') as Record<string, (...args: unknown[]) => unknown>
    expect(Object.keys(db)).toEqual(['doc', 'collection'])
    expect('FieldValue' in db).toBe(true)
    expect(typeof query.startAfter).toBe('function')
    expect(typeof query.count).toBe('function')
    const q = (query.where as (f: string, o: string, v: unknown) => Record<string, unknown>)(
      'done',
      '==',
      true,
    )
    const ordered = (q.orderBy as (f: string, d: string) => Record<string, unknown>)('n', 'desc')
    const limited = (ordered.limit as (n: number) => Record<string, unknown>)(2)
    const after = (limited.startAfter as (x: unknown) => Record<string, unknown>)({ id: 'd9' })
    const snap = (await (after.get as () => Promise<{ size: number }>)()) as { size: number }
    expect(snap.size).toBe(2)
    const queryCall = calls.find((c) => c.body.op === 'query')!
    expect(queryCall.body).toMatchObject({
      collection: 'tasks',
      where: [{ field: 'done', op: '==', value: true }],
      orderBy: 'n',
      desc: true,
      limit: 2,
      startAfter: 'd9',
    })
    const n = await (limited.count as () => Promise<number>)()
    expect(n).toBe(7)
    const countCall = calls.find((c) => c.body.op === 'count')!
    expect(countCall.body).toMatchObject({
      collection: 'tasks',
      where: [{ field: 'done', op: '==', value: true }],
    })
    const fv = db.FieldValue as Record<string, (...args: unknown[]) => unknown>
    expect(fv.increment!(2)).toEqual({ __magpie_op__: 'increment', by: 2 })
    expect(fv.arrayUnion!('a', 1)).toEqual({ __magpie_op__: 'arrayUnion', elements: ['a', 1] })
    expect(fv.arrayRemove!('a')).toEqual({ __magpie_op__: 'arrayRemove', elements: ['a'] })
    expect(fv.serverTimestamp!()).toEqual({ __magpie_op__: 'serverTimestamp' })
    expect(fv.deleteField!()).toEqual({ __magpie_op__: 'delete' })
    expect(() => fv.increment!('x')).toThrow(/finite number/)
  })

  it('commits write batches atomically and rejects reuse', async () => {
    const { db: use, calls } = setup()
    const db = (await use('db')) as Record<string, any>
    const wb = (db.writeBatch as () => Record<string, (...args: unknown[]) => unknown>)()
    const refA = (db.doc as (p: string) => unknown)('tasks/a')
    const refB = (db.doc as (p: string) => unknown)('tasks/b')
    expect(wb.set!(refA, { n: 1 })).toBe(wb)
    wb.update!(refB, { n: (db.FieldValue as Record<string, (n: number) => unknown>).increment!(1) })
    wb.delete!(refA)
    await (wb.commit as () => Promise<void>)()
    const batchCall = calls.find((c) => c.body.op === 'batch')!
    expect(batchCall.body.ops).toEqual([
      { op: 'set', path: 'tasks/a', data: { n: 1 } },
      { op: 'update', path: 'tasks/b', data: { n: { __magpie_op__: 'increment', by: 1 } } },
      { op: 'delete', path: 'tasks/a' },
    ])
    await expect((wb.commit as () => Promise<void>)()).rejects.toMatchObject({
      code: 'invalid_argument',
    })
    expect(() => wb.set!(refA, { n: 2 })).toThrow()
    const empty = (db.writeBatch as () => Record<string, (...args: unknown[]) => unknown>)()
    await (empty.commit as () => Promise<void>)()
    expect(calls.filter((c) => c.body.op === 'batch')).toHaveLength(1)
  })

  it('retries transactions on aborted conflicts and sends read preconditions', async () => {
    const { db: use, calls, setAbortCommits } = setup()
    const db = (await use('db')) as Record<string, any>
    setAbortCommits(1)
    const doc = (db.doc as (p: string) => unknown)('tasks/d1')
    const out = await (
      db.runTransaction as (
        fn: (tx: Record<string, (...args: unknown[]) => unknown>) => Promise<unknown>,
        opts?: { maxAttempts?: number },
      ) => Promise<unknown>
    )(async (tx) => {
      const s = (await (tx.get as (r: unknown) => Promise<{ data: () => { n: number } }>)(doc)) as {
        data: () => { n: number }
      }
      const n = s.data().n
      tx.update!(doc, { n: (db.FieldValue as Record<string, (n: number) => unknown>).increment!(1) })
      return n
    })
    expect(out).toBe(1)
    const commits = calls.filter((c) => c.body.op === 'commit_tx')
    expect(commits).toHaveLength(2)
    for (const c of commits) {
      expect(c.body.reads).toEqual([{ path: 'tasks/d1', exists: true, version: 3 }])
      expect(c.body.ops).toEqual([
        { op: 'update', path: 'tasks/d1', data: { n: { __magpie_op__: 'increment', by: 1 } } },
      ])
    }
    setAbortCommits(99)
    await expect(
      (
        db.runTransaction as (
          fn: (tx: Record<string, (...args: unknown[]) => unknown>) => Promise<unknown>,
          opts?: { maxAttempts?: number },
        ) => Promise<unknown>
      )(
        async (tx) => {
          await (tx.get as (r: unknown) => Promise<unknown>)(doc)
          return 'x'
        },
        { maxAttempts: 2 },
      ),
    ).rejects.toMatchObject({ code: 'aborted' })
    expect(calls.filter((c) => c.body.op === 'commit_tx')).toHaveLength(4)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
