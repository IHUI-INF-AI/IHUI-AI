import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  deleteArtifact,
  publishArtifact,
  readArtifactMeta,
} from '../src/services/relay-magpie-artifacts.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
  sanitizeSvg,
  verifyArtifactPageToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-rt-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

function json(res: { body: string }): Record<string, unknown> {
  return JSON.parse(res.body) as Record<string, unknown>
}

function extractToken(html: string): string {
  const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(html)
  if (!m) throw new Error('runtime config not found')
  return (JSON.parse(m[1]!) as { token: string }).token
}

interface DbRuntimeTimer {
  fn: () => void
  ms: number
  cleared: boolean
}

function makeFakeIndexedDb() {
  const stores = new Map<string, Map<string, Record<string, unknown>>>()
  const idb = {
    open: () => {
      const req: Record<string, unknown> = {}
      Promise.resolve().then(() => {
        const db = {
          objectStoreNames: { contains: (n: string) => stores.has(n) },
          createObjectStore: (n: string) => stores.set(n, new Map()),
          transaction: (name: string) => {
            const store = stores.get(name)!
            const tx: Record<string, unknown> = {}
            const done: Array<() => void> = []
            tx.objectStore = () => ({
              put: (v: Record<string, unknown>) => {
                store.set(String(v.qid), JSON.parse(JSON.stringify(v)) as Record<string, unknown>)
                done.push(() => {})
                return {}
              },
              delete: (k: string) => {
                store.delete(k)
                done.push(() => {})
                return {}
              },
              getAll: () => {
                const r: Record<string, unknown> = {}
                done.push(() => {
                  r.result = Array.from(store.values()).map(
                    (v) => JSON.parse(JSON.stringify(v)) as Record<string, unknown>,
                  )
                })
                return r
              },
            })
            Promise.resolve().then(() => {
              for (const fn of done) fn()
              const complete = tx.oncomplete as (() => void) | undefined
              complete?.()
            })
            return tx
          },
        }
        req.result = db
        const up = req.onupgradeneeded as (() => void) | undefined
        up?.()
        const ok = req.onsuccess as (() => void) | undefined
        ok?.()
      })
      return req
    },
  }
  return idb
}

function makeDbRuntime(extra: Record<string, unknown> = {}) {
  const ops: Record<string, number> = {}
  const warnings: string[] = []
  const timers: DbRuntimeTimer[] = []
  const intervals: DbRuntimeTimer[] = []
  let docData: Record<string, unknown> | null = { n: 1 }
  let readError: string | null = null
  let networkDown = false
  const onlineListeners: Array<() => void> = []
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
    addEventListener: (name: string, fn: () => void) => {
      if (name === 'online') onlineListeners.push(fn)
    },
  }
  const ctx = {
    window: win,
    fetch: async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as { op: string; data?: Record<string, unknown> }
      if (networkDown) throw new Error('offline')
      ops[body.op] = (ops[body.op] || 0) + 1
      if ((body.op === 'get' || body.op === 'query') && readError) {
        return {
          ok: false,
          status: 503,
          text: async () => JSON.stringify({ error: { code: readError, message: 'down' } }),
        }
      }
      if (body.op === 'get') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({ doc: docData ? { id: 'd1', data: docData, version: 1 } : null }),
        }
      }
      if (body.op === 'query') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              docs: docData
                ? [{ id: 'd1', path: 'tasks/d1', data: docData, version: 1, updated: 1 }]
                : [],
            }),
        }
      }
      if (body.op === 'set') docData = body.data ?? null
      return { ok: true, status: 200, text: async () => '{}' }
    },
    setTimeout: (fn: () => void, ms: number) => {
      timers.push({ fn, ms, cleared: false })
      return timers.length
    },
    clearTimeout: (id: number) => {
      const t = timers[id - 1]
      if (t) t.cleared = true
    },
    setInterval: (fn: () => void, ms: number) => {
      intervals.push({ fn, ms, cleared: false })
      return intervals.length
    },
    clearInterval: (id: number) => {
      const t = intervals[id - 1]
      if (t) t.cleared = true
    },
    console: {
      warn: (...args: unknown[]) => warnings.push(args.map(String).join(' ')),
      log: () => {},
      error: () => {},
    },
    document: { querySelector: () => null },
    location: { reload: () => {} },
    Promise,
    Object,
    Array,
    JSON,
    String,
    Error,
    Uint8Array,
    ...extra,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return {
    win,
    ctx,
    ops,
    warnings,
    timers,
    intervals,
    setReadError: (code: string | null) => {
      readError = code
    },
    setNetworkDown: (down: boolean) => {
      networkDown = down
    },
    triggerOnline: () => {
      for (const fn of onlineListeners) fn()
    },
  }
}

const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

describe('artifact runtime token, injection and shim', () => {
  it('issues deterministic HMAC tokens, verifies them and sanitizes SVG', async () => {
    const a = await artifactPageToken('a'.repeat(26))
    const b = await artifactPageToken('a'.repeat(26))
    expect(a).toMatch(/^[a-f0-9]{64}$/)
    expect(a).toBe(b)
    expect(await verifyArtifactPageToken('a'.repeat(26), a)).toBe(true)
    expect(await verifyArtifactPageToken('a'.repeat(26), '0'.repeat(64))).toBe(false)
    expect(await verifyArtifactPageToken('a'.repeat(26), '')).toBe(false)

    const clean = sanitizeSvg(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><style>x</style><foreignObject>x</foreignObject><circle onclick="x" href="javascript:y" r="2"/></svg>',
      ),
    ).toString('utf8')
    expect(clean).toContain('<svg')
    expect(clean).toContain('<circle')
    expect(clean).not.toContain('script')
    expect(clean).not.toContain('foreignObject')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('javascript:')
    expect(() => sanitizeSvg(Buffer.from('<html></html>'))).toThrow()
  })

  it('runs the independent runtime shim in a VM with claude.use db and capability gating', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/abc',
        token: 'tok',
        caps: { db: {}, artifact: {}, assets: {} },
        version: 1,
        pinned: false,
        home: '/a/abc/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
    }
    const ctx = {
      window: win,
      fetch: async (url: string, init: { body: string }) => {
        const body = JSON.parse(init.body) as Record<string, unknown>
        calls.push({ url, body })
        if (body.op === 'get')
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ doc: { id: 't1', data: { n: 1 } } }),
          }
        if (body.op === 'query') {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                docs: [{ id: 't1', path: 'tasks/t1', data: { n: 1 }, version: 1, updated: 1 }],
              }),
          }
        }
        if (body.op === 'acquire') {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                lease: {
                  acquired: true,
                  version: 1,
                  expiresAt: '2026-12-23T00:00:00.000Z',
                  holder: 'a',
                },
              }),
          }
        }
        return { ok: true, status: 200, text: async () => '{}' }
      },
      setTimeout,
      setInterval,
      clearInterval,
      console,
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
    const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown> | null> }
    expect(await claude.use('comments')).toBeNull()
    expect(await claude.use('nope')).toBeNull()
    const perms = (await claude.use('permissions')) as {
      state: () => Promise<Record<string, unknown>>
    }
    expect(await perms.state()).toEqual({ db: 'granted', artifact: 'granted', assets: 'granted' })
    const user = (await claude.use('user')) as {
      isOwner: () => Promise<boolean>
      id: () => Promise<string>
    }
    expect(await user.isOwner()).toBe(true)
    expect(await user.id()).toBe('owner')

    const db = (await claude.use('db')) as {
      collection: (p: string) => {
        doc: (id: string) => {
          set: (d: Record<string, unknown>) => Promise<void>
          get: () => Promise<{ exists: boolean; data: () => { n: number } | undefined }>
        }
        get: () => Promise<{
          size: number
          empty: boolean
          docs: unknown[]
          docChanges: () => unknown[]
        }>
        where: (
          f: string,
          op: string,
          v: unknown,
        ) => {
          get: () => Promise<{
            size: number
            empty: boolean
            docs: unknown[]
            docChanges: () => unknown[]
          }>
        }
      }
    }
    const ref = db.collection('tasks').doc('t1') as unknown as {
      set: (d: Record<string, unknown>) => Promise<void>
      get: () => Promise<{ exists: boolean; data: () => { n: number } | undefined }>
      acquire: (o: Record<string, unknown>) => Promise<Record<string, unknown>>
    }
    await ref.set({ n: 1 })
    expect(calls.at(-1)).toMatchObject({
      url: '/a/abc/_api/db',
      body: { t: 'tok', op: 'set', path: 'tasks/t1', data: { n: 1 } },
    })
    const snap = await ref.get()
    expect(snap.exists).toBe(true)
    expect(snap.data()).toEqual({ n: 1 })
    const lease = await ref.acquire({ holder: 'a', ttlMs: 2000, data: { lock: 1 } })
    expect(lease).toMatchObject({ acquired: true, version: 1, holder: 'a' })
    expect(calls.at(-1)!.body).toMatchObject({
      op: 'acquire',
      path: 'tasks/t1',
      holder: 'a',
      ttlMs: 2000,
      data: { lock: 1 },
    })
    const q = await db.collection('tasks').where('n', '==', 1).get()
    expect(q.size).toBe(1)
    expect(q.empty).toBe(false)
    expect(Array.isArray(q.docChanges())).toBe(true)
    expect(calls.at(-1)!.body).toMatchObject({
      op: 'query',
      collection: 'tasks',
      where: [{ field: 'n', op: '==', value: 1 }],
    })

    const artifact = (await claude.use('self')) as {
      publish: (x: unknown) => Promise<{ version: number }>
      edit: () => Promise<never>
    }
    ctx.fetch = async (url: string, init: { body: string }) => {
      calls.push({ url, body: JSON.parse(init.body) as Record<string, unknown> })
      return { ok: true, status: 200, text: async () => JSON.stringify({ version: 2 }) }
    }
    // 使用同一 fetch 绑定：重新运行一份带新 fetch 的运行时
    const win2: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/abc',
        token: 'tok',
        caps: { artifact: { publish: false } },
        version: 1,
        pinned: true,
        home: '/a/abc/',
        viewer: { id: 'owner' },
      },
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, {
      ...ctx,
      window: win2,
      fetch: async () => ({ ok: true, status: 200, text: async () => '{}' }),
      setTimeout: (fn: () => void) => fn(),
    })
    const claude2 = win2.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const art2 = await claude2.use('artifact')
    await expect((art2.edit as () => Promise<never>)()).rejects.toThrow()
    await expect(
      (art2.publish as (x: unknown) => Promise<unknown>)('<!doctype html>x'),
    ).rejects.toThrow()
    expect(artifact).toBeTruthy()
  })

  it('supports artifact.edit self-patching with labels, conflict reload and artifact.sync live_doc regions', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    let reloads = 0
    let reply: Record<string, unknown> = { version: 2 }
    let failure: Record<string, unknown> | null = null
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/abc',
        token: 'tok',
        caps: { artifact: { kind: 'live_doc' } },
        version: 1,
        pinned: true,
        home: '/a/abc/',
        viewer: { id: 'owner' },
      },
    }
    let regionHtml = '<artifact-sync id="r1">old</artifact-sync>'
    const regionNode = {
      getAttribute: (name: string) => (name === 'id' ? 'r1' : null),
      get outerHTML() {
        return regionHtml
      },
    }
    const removed: string[] = []
    const localNode = { remove: () => removed.push('local') }
    const runtimeScript = {
      textContent: 'if(window.claude&&window.claude.use)return;',
      remove: () => removed.push('runtime'),
    }
    const configScript = {
      textContent: 'window.__MAGPIE_ARTIFACT__={"token":"tok"};',
      remove: () => removed.push('config'),
    }
    const userScript = {
      textContent: 'console.log("keep me")',
      remove: () => removed.push('user'),
    }
    const clone = {
      querySelectorAll: (sel: string) =>
        sel === 'script' ? [runtimeScript, userScript, configScript] : [localNode],
      outerHTML: '<html lang="en"><head></head><body><p>hi</p></body></html>',
    }
    const doc = {
      querySelector: () => null,
      querySelectorAll: (sel: string) => (sel.includes('artifact-sync') ? [regionNode] : []),
      getElementById: (id: string) => (id === 'r1' ? regionNode : null),
      documentElement: { cloneNode: () => clone },
    }
    const ctx = {
      window: win,
      fetch: async (url: string, init: { body: string }) => {
        const body = JSON.parse(init.body) as Record<string, unknown>
        calls.push({ url, body })
        if (failure) {
          return {
            ok: false,
            status: 409,
            text: async () => JSON.stringify({ error: failure }),
          }
        }
        return { ok: true, status: 200, text: async () => JSON.stringify(reply) }
      },
      setTimeout: (fn: () => void) => fn(),
      setInterval,
      clearInterval,
      console,
      document: doc,
      location: { reload: () => reloads++ },
      Promise,
      Object,
      Array,
      JSON,
      String,
      Error,
      Uint8Array,
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const artifact = (await claude.use('artifact')) as {
      edit: (spec?: unknown) => Promise<{ version: number }>
      sync: (fn: () => void) => Promise<unknown>
    }
    await expect(artifact.edit()).rejects.toMatchObject({ code: 'not_granted' })
    await expect(artifact.edit({ edits: [] })).rejects.toMatchObject({ code: 'invalid_content' })
    const edited = await artifact.edit({
      edits: [{ old_str: 'old', new_str: 'new', path: 'index.html', replace_all: false }],
      label: 'page-fix',
    })
    expect(edited).toEqual({ version: 2 })
    expect(Object.isFrozen(edited)).toBe(true)
    expect(reloads).toBe(1)
    expect(calls.at(-1)).toMatchObject({
      url: '/a/abc/_api/publish',
      body: {
        t: 'tok',
        base: 1,
        label: 'page-fix',
        edits: [{ old_str: 'old', new_str: 'new', path: 'index.html', replace_all: false }],
      },
    })

    // live_doc 区域变化时先发精确 edit（label=sync），再按需回退到整页发布。
    const synced = await artifact.sync(() => {
      regionHtml = '<artifact-sync id="r1">new</artifact-sync>'
    })
    expect(synced).toEqual({ version: 2 })
    expect(calls.at(-1)!.body).toMatchObject({
      base: 2,
      label: 'sync',
      edits: [
        {
          old_str: '<artifact-sync id="r1">old</artifact-sync>',
          new_str: '<artifact-sync id="r1">new</artifact-sync>',
        },
      ],
    })
    expect(reloads).toBe(2)

    // 区域没有变化时序列化整页发布：剔除运行时/配置脚本与 artifact-local，保留页面自己的脚本。
    reply = { version: 3 }
    const published = await artifact.sync(() => {})
    expect(published).toEqual({ version: 3 })
    expect(calls.at(-1)!.body).toMatchObject({
      base: 2,
      html: '<!doctype html>\n<html lang="en"><head></head><body><p>hi</p></body></html>',
    })
    expect(removed).toEqual(['local', 'runtime', 'config'])
    expect(reloads).toBe(3)

    failure = { code: 'conflict', message: 'artifact is already at version 3' }
    await expect(artifact.edit([{ old_str: 'a', new_str: 'b' }])).rejects.toMatchObject({
      code: 'conflict',
    })
    expect(reloads).toBe(4)
  })

  it('throttles db.onSnapshot refresh storms above 50/sec and warns once per burst', async () => {
    const rt = makeDbRuntime()
    const claude = rt.win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const db = (await claude.use('db')) as {
      collection: (p: string) => {
        doc: (id: string) => {
          set: (d: Record<string, unknown>) => Promise<void>
          onSnapshot: (
            next: (s: { data: () => { n: number } }) => void,
            error: (e: unknown) => void,
          ) => () => void
        }
      }
    }
    const ref = db.collection('tasks').doc('d1')
    const seen: number[] = []
    let errors = 0
    const off = ref.onSnapshot(
      (s) => seen.push(s.data().n),
      () => errors++,
    )
    await settle()
    expect(rt.ops.get).toBe(1)
    expect(seen).toEqual([1])
    for (let i = 0; i < 60; i++) {
      await ref.set({ n: i + 2 })
      await settle()
    }
    // 1 秒窗口内第 51 次刷新起不再立即读取，只安排一次 50ms 合并定时器。
    expect(rt.ops.get).toBe(50)
    expect(rt.warnings).toEqual([
      'db.onSnapshot: high-frequency refresh storm detected (>50/sec); throttling listener',
    ])
    expect(errors).toBe(0)
    expect(rt.timers).toHaveLength(1)
    expect(rt.timers[0]!.ms).toBe(50)
    rt.timers[0]!.fn()
    await settle()
    expect(rt.ops.get).toBe(51)
    expect(seen.at(-1)).toBe(61)
    // 同一风暴窗口内继续写入：不重复告警，仍按 50ms 合并。
    await ref.set({ n: 99 })
    await settle()
    expect(rt.warnings).toHaveLength(1)
    expect(rt.ops.get).toBe(51)
    expect(rt.timers).toHaveLength(2)
    rt.timers[1]!.fn()
    await settle()
    expect(rt.ops.get).toBe(52)
    expect(seen.at(-1)).toBe(99)
    const beforeOff = rt.ops.get
    off()
    expect(rt.intervals.length).toBeGreaterThan(0)
    expect(rt.intervals.every((i) => i.cleared)).toBe(true)
    await ref.set({ n: 100 })
    await settle()
    expect(rt.ops.get).toBe(beforeOff)
    expect(seen.at(-1)).toBe(99)
    expect(errors).toBe(0)
  })

  it('keeps db.onSnapshot alive on unavailable reads and tears down on fatal errors', async () => {
    const rt = makeDbRuntime()
    const claude = rt.win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const db = (await claude.use('db')) as {
      collection: (p: string) => {
        doc: (id: string) => {
          set: (d: Record<string, unknown>) => Promise<void>
          onSnapshot: (
            next: (s: { data: () => { n: number } }) => void,
            error: (e: { code?: string }) => void,
          ) => () => void
        }
        where: (
          f: string,
          op: string,
          v: unknown,
        ) => {
          onSnapshot: (
            next: (s: unknown) => void,
            error: (e: { code?: string }) => void,
          ) => () => void
        }
      }
    }
    const ref = db.collection('tasks').doc('d1')
    const seen: number[] = []
    const errors: Array<{ code?: string }> = []
    rt.setReadError('unavailable')
    const off = ref.onSnapshot(
      (s) => seen.push(s.data().n),
      (e) => errors.push(e),
    )
    await settle()
    expect(seen).toEqual([])
    expect(errors).toEqual([])
    expect(rt.ops.get).toBe(1)
    // unavailable 后监听保持存活：下一次写入通知仍能读到新数据。
    rt.setReadError(null)
    await ref.set({ n: 2 })
    await settle()
    expect(seen).toEqual([2])
    expect(errors).toEqual([])
    // 非 unavailable 的致命错误：通知调用方并摘除监听与轮询。
    rt.setReadError('revoked')
    await ref.set({ n: 3 })
    await settle()
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatchObject({ code: 'revoked' })
    expect(seen).toEqual([2])
    expect(rt.intervals.length).toBeGreaterThan(0)
    expect(rt.intervals.every((i) => i.cleared)).toBe(true)
    const afterFatal = rt.ops.get
    rt.setReadError(null)
    await ref.set({ n: 4 })
    await settle()
    expect(seen).toEqual([2])
    expect(rt.ops.get).toBe(afterFatal)
    off()
    // 查询监听同样在致命错误时停止 5 秒轮询并回报错误。
    rt.setReadError('revoked')
    const qOff = db
      .collection('tasks')
      .where('n', '==', 1)
      .onSnapshot(
        () => {},
        (e) => errors.push(e),
      )
    await settle()
    expect(errors).toHaveLength(2)
    expect(errors[1]).toMatchObject({ code: 'revoked' })
    expect(rt.intervals.at(-1)!.cleared).toBe(true)
    qOff()
  })

  it('queues offline db writes, reports pendingCount, flushes in order and replays on online', async () => {
    const rt = makeDbRuntime()
    const claude = rt.win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
    const db = (await claude.use('db')) as {
      doc: (p: string) => { get: () => Promise<{ data: () => unknown }> }
      collection: (p: string) => {
        doc: (id: string) => {
          get: () => Promise<{ data: () => unknown }>
          set: (d: Record<string, unknown>) => Promise<void>
        }
      }
      writeBatch: () => {
        set: (ref: unknown, d: Record<string, unknown>) => unknown
        delete: (ref: unknown) => unknown
        commit: () => Promise<void>
      }
      pendingCount: () => Promise<number>
      flush: () => Promise<number>
    }
    expect(Object.keys(db)).toEqual(['doc', 'collection'])
    const ref = db.collection('tasks').doc('d1')
    rt.setNetworkDown(true)
    await ref.set({ n: 5 })
    const batch = db.writeBatch()
    batch.set(db.collection('tasks').doc('d2'), { n: 6 })
    batch.delete(db.collection('tasks').doc('d3'))
    await batch.commit()
    expect(await db.pendingCount()).toBe(2)
    expect(rt.ops.set || 0).toBe(0)
    expect(rt.ops.batch || 0).toBe(0)
    await expect(db.flush()).rejects.toMatchObject({ code: 'unavailable' })
    expect(await db.pendingCount()).toBe(2)
    rt.setNetworkDown(false)
    rt.triggerOnline()
    expect(await db.flush()).toBe(2)
    expect(await db.pendingCount()).toBe(0)
    expect(rt.ops.set).toBe(1)
    expect(rt.ops.batch).toBe(1)
    expect((await ref.get()).data()).toEqual({ n: 5 })
  })

  it('persists the offline queue in IndexedDB and replays it after a reload', async () => {
    interface QueueDb {
      collection: (p: string) => {
        doc: (id: string) => { set: (d: Record<string, unknown>) => Promise<void> }
      }
      pendingCount: () => Promise<number>
      flush: () => Promise<number>
    }
    const idb = makeFakeIndexedDb()
    const rt1 = makeDbRuntime({ indexedDB: idb })
    const db1 = (await (rt1.win.claude as { use: (n: string) => Promise<QueueDb> }).use('db'))!
    rt1.setNetworkDown(true)
    await db1.collection('tasks').doc('d1').set({ n: 7 })
    expect(await db1.pendingCount()).toBe(1)
    const rt2 = makeDbRuntime({ indexedDB: idb })
    rt2.setNetworkDown(true)
    const db2 = (await (rt2.win.claude as { use: (n: string) => Promise<QueueDb> }).use('db'))!
    expect(await db2.pendingCount()).toBe(1)
    await settle()
    rt2.setNetworkDown(false)
    expect(await db2.flush()).toBe(1)
    expect(rt2.ops.set).toBe(1)
    expect(await db2.pendingCount()).toBe(0)
    const rt3 = makeDbRuntime({ indexedDB: idb })
    const db3 = (await (rt3.win.claude as { use: (n: string) => Promise<QueueDb> }).use('db'))!
    expect(await db3.pendingCount()).toBe(0)
  })
})

describe('artifact runtime HTTP api', () => {
  it('injects runtime only for navigations and serves db api with token, loopback and capability checks', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><html><head><title>App</title></head><body>v1</body></html>',
      capabilities: { db: {} },
    })
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const nav = await app.inject({ method: 'GET', url: `/a/${p.meta.id}/` })
    expect(nav.headers.vary).toBe('Sec-Fetch-Mode')
    expect(nav.body).toContain('window.__MAGPIE_ARTIFACT__=')
    expect(nav.body).toContain('window.claude')
    const token = extractToken(nav.body)
    const asFetch = await app.inject({
      method: 'GET',
      url: `/a/${p.meta.id}/`,
      headers: { 'sec-fetch-mode': 'cors' },
    })
    expect(asFetch.body).not.toContain('window.__MAGPIE_ARTIFACT__=')
    expect(asFetch.body).toContain('v1')

    const postDb = (body: unknown, headers: Record<string, string> = {}) =>
      app.inject({
        method: 'POST',
        url: `/a/${p.meta.id}/_api/db`,
        headers: { 'content-type': 'text/plain', ...headers },
        payload: JSON.stringify(body),
      })
    expect((await postDb({ t: 'wrong', op: 'get', path: 'tasks/t1' })).statusCode).toBe(403)
    expect(
      (await postDb({ t: token, op: 'get', path: 'tasks/t1' }, { host: 'evil.example' }))
        .statusCode,
    ).toBe(403)
    expect((await postDb({ t: token, op: 'get', path: 'tasks/t1' })).statusCode).toBe(200)
    expect(
      json(
        await postDb({
          t: token,
          op: 'set',
          path: 'tasks/t1',
          data: { title: 'a', n: 2, done: false },
        }),
      ),
    ).toEqual({})
    await postDb({ t: token, op: 'set', path: 'tasks/t2', data: { title: 'b', n: 1, done: true } })
    const got = json(await postDb({ t: token, op: 'get', path: 'tasks/t1' }))
    expect(got).toMatchObject({
      doc: { id: 't1', data: { title: 'a', n: 2, done: false }, version: 1 },
    })
    const missing = json(await postDb({ t: token, op: 'get', path: 'tasks/none' }))
    expect(missing).toEqual({ doc: null })
    const query = json(
      await postDb({
        t: token,
        op: 'query',
        collection: 'tasks',
        where: [{ field: 'done', op: '==', value: false }],
        orderBy: 'n',
        desc: true,
        limit: 10,
      }),
    ) as { docs: Array<{ id: string; data: Record<string, unknown> }> }
    expect(query.docs).toHaveLength(1)
    expect(query.docs[0]).toMatchObject({ id: 't1', data: { title: 'a' } })
    await postDb({ t: token, op: 'update', path: 'tasks/t1', data: { done: true } })
    expect(json(await postDb({ t: token, op: 'get', path: 'tasks/t1' }))).toMatchObject({
      doc: { data: { done: true }, version: 2 },
    })
    const paged = json(
      await postDb({
        t: token,
        op: 'query',
        collection: 'tasks',
        orderBy: 'n',
        desc: true,
        limit: 10,
        startAfter: 't1',
      }),
    ) as { docs: Array<{ id: string }> }
    expect(paged.docs.map((d) => d.id)).toEqual(['t2'])
    expect(
      json(
        await postDb({
          t: token,
          op: 'count',
          collection: 'tasks',
          where: [{ field: 'done', op: '==', value: true }],
        }),
      ),
    ).toEqual({ count: 2 })
    expect(
      (
        await postDb({
          t: token,
          op: 'batch',
          ops: [
            {
              op: 'update',
              path: 'tasks/t1',
              data: { n: { __magpie_op__: 'increment', by: 5 } },
            },
          ],
        })
      ).statusCode,
    ).toBe(200)
    const conflictTx = await postDb({
      t: token,
      op: 'commit_tx',
      reads: [{ path: 'tasks/t1', exists: true, version: 1 }],
      ops: [{ op: 'delete', path: 'tasks/t1' }],
    })
    expect(conflictTx.statusCode).toBe(409)
    expect(json(conflictTx)).toMatchObject({ error: { code: 'aborted' } })
    expect(
      (
        await postDb({
          t: token,
          op: 'commit_tx',
          reads: [{ path: 'tasks/t1', exists: true, version: 3 }],
          ops: [
            {
              op: 'update',
              path: 'tasks/t1',
              data: { n: { __magpie_op__: 'increment', by: 1 } },
            },
          ],
        })
      ).statusCode,
    ).toBe(200)
    expect(json(await postDb({ t: token, op: 'get', path: 'tasks/t1' }))).toMatchObject({
      doc: { data: { n: 8, done: true }, version: 4 },
    })
    await postDb({ t: token, op: 'delete', path: 'tasks/t2' })
    const after = json(await postDb({ t: token, op: 'get', path: 'tasks/t2' }))
    expect(after).toEqual({ doc: null })
    const missingHolder = await postDb({ t: token, op: 'acquire', path: 'tasks/lock' })
    expect(missingHolder.statusCode).toBe(400)
    const acquired = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/lock',
        holder: 'page-a',
        ttlMs: 2000,
        data: { n: 1 },
      }),
    ) as { lease: Record<string, unknown> }
    expect(acquired.lease).toMatchObject({ acquired: true, version: 1, holder: 'page-a' })
    expect(Number.isFinite(Date.parse(String(acquired.lease.expiresAt)))).toBe(true)
    const busy = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/lock',
        holder: 'page-b',
        ttlMs: 2000,
      }),
    ) as { lease: Record<string, unknown> }
    expect(busy.lease).toMatchObject({ acquired: false })
    expect(busy.lease.holder).toBeUndefined()
    const again = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/lock',
        holder: 'page-a',
        ttlMs: 2000,
        data: { m: 2 },
      }),
    ) as { lease: Record<string, unknown> }
    expect(again.lease).toMatchObject({ acquired: true, version: 2, holder: 'page-a' })
    expect(json(await postDb({ t: token, op: 'get', path: 'tasks/lock' }))).toMatchObject({
      doc: { data: { n: 1, m: 2 }, version: 2 },
    })
    const shortTtl = json(
      await postDb({
        t: token,
        op: 'acquire',
        path: 'tasks/short',
        holder: 'page-a',
        ttlMs: 5,
      }),
    ) as { lease: Record<string, unknown> }
    const expMs = Date.parse(String(shortTtl.lease.expiresAt))
    expect(expMs - Date.now()).toBeGreaterThanOrEqual(800)
    expect(expMs - Date.now()).toBeLessThanOrEqual(2500)

    const noDb = await publishArtifact({ html: '<!doctype html><p>plain</p>', capabilities: {} })
    const noToken = await artifactPageToken(noDb.meta.id)
    const denied = await app.inject({
      method: 'POST',
      url: `/a/${noDb.meta.id}/_api/db`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: noToken, op: 'get', path: 'tasks/t1' }),
    })
    expect(denied.statusCode).toBe(403)
    expect(json(denied)).toMatchObject({ error: { code: 'not_granted' } })
    await app.close()
  })

  it('lets a page publish itself, resolve metadata, upload/list/delete assets and serve blobs', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Self</title><p>one</p>',
      capabilities: { artifact: {}, assets: {} },
    })
    const other = await publishArtifact({ html: '<title>Other Page</title>x' })
    const token = await artifactPageToken(p.meta.id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const post = (call: string, body: unknown) =>
      app.inject({
        method: 'POST',
        url: `/a/${p.meta.id}/_api/${call}`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify(body),
      })

    const badHtml = await post('publish', { t: token, base: 1, html: '<p>no doctype</p>' })
    expect(badHtml.statusCode).toBe(400)
    expect(json(badHtml)).toMatchObject({ error: { code: 'invalid_content' } })
    const pub2 = await post('publish', {
      t: token,
      base: 1,
      html: '<!doctype html><title>Self</title><p>two</p>',
    })
    expect(pub2.statusCode).toBe(200)
    expect(json(pub2)).toEqual({ version: 2 })
    const stale = await post('publish', { t: token, base: 1, html: '<!doctype html><p>old</p>' })
    expect(stale.statusCode).toBe(409)
    expect(json(stale)).toMatchObject({ error: { code: 'conflict', live: 2 } })
    const files = await post('publish', {
      t: token,
      base: 2,
      files: {
        'app.js': { text: 'console.log(2)' },
        'logo.bin': { base64: Buffer.from([1, 2, 3]).toString('base64') },
      },
    })
    expect(files.statusCode).toBe(200)
    expect(json(files)).toEqual({ version: 3 })
    const read = await readArtifactMeta(p.meta.id)
    expect(read.versions.at(-1)!.agent).toBe('page')
    expect(
      read.versions
        .at(-1)!
        .files.map((f) => f.path)
        .sort(),
    ).toEqual(['app.js', 'logo.bin'])
    const delIndex = await post('publish', {
      t: token,
      base: 3,
      files: { 'index.html': { delete: true } },
    })
    expect(delIndex.statusCode).toBe(400)
    const removeFile = await post('publish', {
      t: token,
      base: 3,
      files: { 'app.js': { delete: true } },
    })
    expect(json(removeFile)).toEqual({ version: 4 })
    const pageV4 = await app.inject({ method: 'GET', url: `/a/${p.meta.id}@4/` })
    expect(pageV4.body).toContain('<p>two</p>')
    expect(pageV4.body).not.toContain('v1')

    const metaRes = await post('meta', {
      t: token,
      refs: [p.meta.id, `/a/${other.meta.id}`, `/artifact/whatever-${other.meta.id}`, 'not-a-ref'],
    })
    expect(json(metaRes)).toMatchObject({
      artifacts: {
        [p.meta.id]: { id: p.meta.id, title: 'Self', type: 'text/html' },
        [`/a/${other.meta.id}`]: { id: other.meta.id, title: 'Other Page' },
        [`/artifact/whatever-${other.meta.id}`]: { id: other.meta.id, title: 'Other Page' },
        'not-a-ref': { id: '', title: '', type: null },
      },
    })

    const up = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=text/plain`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('hello asset', 'utf8'),
    })
    expect(up.statusCode).toBe(200)
    expect(up.body).toContain('"id"')
    const asset = json(up) as { id: string; url: string; sizeBytes: number; contentType: string }
    expect(asset).toMatchObject({
      url: `/_blob/${asset.id}`,
      sizeBytes: 11,
      contentType: 'text/plain',
    })
    const blob = await app.inject({ method: 'GET', url: asset.url })
    expect(blob.statusCode).toBe(200)
    expect(blob.body).toBe('hello asset')
    expect(blob.headers['access-control-allow-origin']).toBe('*')
    expect(blob.headers['x-content-type-options']).toBe('nosniff')
    expect(blob.headers['content-security-policy']).toContain('sandbox')
    expect((await app.inject({ method: 'GET', url: '/_blob/not-valid' })).statusCode).toBe(404)

    const svgUp = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=${encodeURIComponent('image/svg+xml')}`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('<svg><script>alert(1)</script><circle r="2"/></svg>'),
    })
    expect(svgUp.statusCode).toBe(200)
    const svgAsset = json(svgUp) as { url: string }
    expect(typeof svgAsset.url).toBe('string')
    const svgBody = (await app.inject({ method: 'GET', url: svgAsset.url })).body
    expect(svgBody).toContain('<circle')
    expect(svgBody).not.toContain('script')
    const badType = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=application/x-msdownload`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('MZ'),
    })
    expect(badType.statusCode).toBe(415)
    const markupImg = await app.inject({
      method: 'POST',
      url: `/a/${p.meta.id}/_api/upload?t=${token}&type=image/png`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('<html><script>x</script></html>'),
    })
    expect(markupImg.statusCode).toBe(415)

    const list = await post('assets', { t: token, op: 'list' })
    expect((json(list) as { assets: unknown[] }).assets).toHaveLength(2)
    expect(json(await post('assets', { t: token, op: 'delete', ref: asset.url }))).toEqual({
      deleted: true,
    })
    expect(json(await post('assets', { t: token, op: 'delete', ref: asset.id }))).toEqual({
      deleted: false,
    })
    expect((await app.inject({ method: 'GET', url: asset.url })).statusCode).toBe(404)
    expect((await post('assets', { t: token, op: 'nope' })).statusCode).toBe(400)

    const noAssets = await publishArtifact({ html: '<title>No Assets</title>', capabilities: {} })
    const noAssetsToken = await artifactPageToken(noAssets.meta.id)
    const denied = await app.inject({
      method: 'POST',
      url: `/a/${noAssets.meta.id}/_api/upload?t=${noAssetsToken}&type=text/plain`,
      headers: { 'content-type': 'text/plain' },
      payload: Buffer.from('x'),
    })
    expect(denied.statusCode).toBe(403)

    const noPublish = await publishArtifact({
      html: '<title>Read Only</title>',
      capabilities: { artifact: { publish: false } },
    })
    const noPublishToken = await artifactPageToken(noPublish.meta.id)
    const deniedPub = await app.inject({
      method: 'POST',
      url: `/a/${noPublish.meta.id}/_api/publish`,
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify({ t: noPublishToken, base: 1, html: '<!doctype html><p>x</p>' }),
    })
    expect(deniedPub.statusCode).toBe(403)
    expect(json(deniedPub)).toMatchObject({ error: { code: 'not_granted' } })

    // 页面自编辑：wire 形态的 edits 复用核心 publishArtifact 补丁逻辑，支持 label 与边界校验。
    const editable = await publishArtifact({
      html: '<!doctype html><html><head><title>Edit</title></head><body><p>Hello World</p></body></html>',
      capabilities: { artifact: {} },
    })
    const editToken = await artifactPageToken(editable.meta.id)
    const postEdit = (body: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/a/${editable.meta.id}/_api/publish`,
        headers: { 'content-type': 'text/plain' },
        payload: JSON.stringify({ t: editToken, ...body }),
      })
    const badLabel = await postEdit({
      base: 1,
      label: 123,
      edits: [{ old_str: 'a', new_str: 'b' }],
    })
    expect(badLabel.statusCode).toBe(400)
    expect(json(badLabel)).toMatchObject({ error: { code: 'invalid_content' } })
    const emptyEdits = await postEdit({ base: 1, edits: [] })
    expect(emptyEdits.statusCode).toBe(400)
    expect(json(emptyEdits)).toMatchObject({ error: { code: 'invalid_content' } })
    const both = await postEdit({
      base: 1,
      html: '<!doctype html><p>x</p>',
      edits: [{ old_str: 'a', new_str: 'b' }],
    })
    expect(both.statusCode).toBe(400)
    expect(json(both)).toMatchObject({ error: { code: 'invalid_content' } })
    const tooMany = await postEdit({
      base: 1,
      edits: Array.from({ length: 101 }, (_, i) => ({ old_str: `x${i}`, new_str: 'y' })),
    })
    expect(tooMany.statusCode).toBe(400)
    expect(json(tooMany)).toMatchObject({ error: { code: 'invalid_content' } })
    const badShape = await postEdit({ base: 1, edits: [{ old_str: '', new_str: 'b' }] })
    expect(badShape.statusCode).toBe(400)
    expect(json(badShape)).toMatchObject({ error: { code: 'invalid_content' } })
    const editOk = await postEdit({
      base: 1,
      label: 'page-fix',
      edits: [
        { old_str: 'Hello', new_str: 'Hi', replace_all: true },
        { old_str: 'World', new_str: 'There', path: 'index.html' },
      ],
    })
    expect(editOk.statusCode).toBe(200)
    expect(json(editOk)).toEqual({ version: 2 })
    expect((await readArtifactMeta(editable.meta.id)).versions.at(-1)).toMatchObject({
      n: 2,
      label: 'page-fix',
      agent: 'page',
    })
    const editedPage = await app.inject({ method: 'GET', url: `/a/${editable.meta.id}/` })
    expect(editedPage.body).toContain('<p>Hi There</p>')
    const staleEdit = await postEdit({ base: 1, edits: [{ old_str: 'Hi', new_str: 'Yo' }] })
    expect(staleEdit.statusCode).toBe(409)
    expect(json(staleEdit)).toMatchObject({ error: { code: 'conflict' } })
    const missing = await postEdit({ base: 2, edits: [{ old_str: 'Nope', new_str: 'x' }] })
    expect(missing.statusCode).toBe(400)
    expect(json(missing)).toMatchObject({ error: { code: 'bad_request' } })
    expect((await readArtifactMeta(editable.meta.id)).versions.at(-1)!.n).toBe(2)
    await app.close()
  })

  it('streams data paths and version events over SSE with token checks', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Live</title><p>one</p>',
      capabilities: { db: {}, artifact: {} },
    })
    const token = await artifactPageToken(p.meta.id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })

    const bad = await fetch(`${addr}/a/${p.meta.id}/_api/events?t=wrong`)
    expect(bad.status).toBe(403)
    const plain = await publishArtifact({ html: '<!doctype html><p>plain</p>', capabilities: {} })
    const plainToken = await artifactPageToken(plain.meta.id)
    const denied = await fetch(`${addr}/a/${plain.meta.id}/_api/events?t=${plainToken}`)
    expect(denied.status).toBe(403)
    expect(((await denied.json()) as { error: { code: string } }).error.code).toBe('not_granted')

    const ctrl = new AbortController()
    const res = await fetch(`${addr}/a/${p.meta.id}/_api/events?t=${token}&v=1`, {
      signal: ctrl.signal,
    })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/event-stream')
    const reader = res.body!.getReader()
    const dec = new TextDecoder()
    let acc = ''
    const waitFor = async (part: string) => {
      const start = Date.now()
      while (!acc.includes(part)) {
        if (Date.now() - start > 3000) throw new Error(`SSE timeout waiting ${part}: ${acc}`)
        const { value, done } = await reader.read()
        if (done) break
        acc += dec.decode(value, { stream: true })
      }
    }
    await waitFor(': connected')
    await publishArtifact({
      id: p.meta.id,
      html: '<!doctype html><title>Live</title><p>two</p>',
    })
    await waitFor('{"version":2}')

    acc = ''
    const write = await fetch(`${addr}/a/${p.meta.id}/_api/db`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ t: token, op: 'set', path: 'tasks/a', data: { n: 1 } }),
    })
    expect(write.status).toBe(200)
    await waitFor('"paths":["tasks/a"]')

    acc = ''
    await deleteArtifact(p.meta.id)
    await waitFor('data: {}')
    let ended = false
    const endStart = Date.now()
    while (Date.now() - endStart < 3000) {
      const { done } = await reader.read()
      if (done) {
        ended = true
        break
      }
    }
    expect(ended).toBe(true)

    ctrl.abort()
    await new Promise((resolve) => setTimeout(resolve, 50))
    await app.close()
  })

  it('derives user level, canEdit and capability names from shared viewer config', async () => {
    const mountUser = (shared: boolean, viewer: Record<string, unknown>) => {
      const win: Record<string, unknown> = {
        __MAGPIE_ARTIFACT__: {
          api: '/a/abc',
          token: 'tok',
          caps: { db: {}, artifact: {}, assets: {} },
          version: 1,
          pinned: false,
          home: '/a/abc/',
          shared,
          viewer,
        },
      }
      const ctx = {
        window: win,
        fetch: async () => ({ ok: false, status: 503, text: async () => '{}' }),
        setTimeout,
        setInterval,
        clearInterval,
        console,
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
      const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
      return claude.use('user')
    }
    const expectUser = async (
      shared: boolean,
      viewer: Record<string, unknown>,
      expected: {
        id: string
        owner: boolean
        canEdit: boolean
        can: Record<string, boolean>
      },
    ) => {
      const user = (await mountUser(shared, viewer)) as unknown as {
        id: () => Promise<string>
        isOwner: () => Promise<boolean>
        canEdit: () => Promise<boolean>
        can: (name: string) => Promise<boolean>
      }
      expect(await user.id()).toBe(expected.id)
      expect(await user.isOwner()).toBe(expected.owner)
      expect(await user.canEdit()).toBe(expected.canEdit)
      for (const [name, ok] of Object.entries(expected.can)) {
        expect(await user.can(name), name).toBe(ok)
      }
    }

    await expectUser(
      false,
      { id: 'owner', owner: true },
      {
        id: 'owner',
        owner: true,
        canEdit: true,
        can: {
          'data.write': true,
          'files.write': true,
          'assets.write': true,
          'people.add': true,
        },
      },
    )
    await expectUser(
      true,
      { id: 'v-a', level: 'view', owner: false },
      {
        id: 'v-a',
        owner: false,
        canEdit: false,
        can: {
          'data.write': false,
          'files.write': false,
          'assets.write': false,
          'people.add': false,
        },
      },
    )
    await expectUser(
      true,
      { id: 'v-a', level: 'interact', owner: false },
      {
        id: 'v-a',
        owner: false,
        canEdit: false,
        can: {
          'data.write': true,
          'files.write': false,
          'assets.write': false,
          'people.add': false,
        },
      },
    )
    await expectUser(
      true,
      { id: 'v-a', level: 'admin', owner: false },
      {
        id: 'v-a',
        owner: false,
        canEdit: true,
        can: {
          'data.write': true,
          'files.write': true,
          'assets.write': true,
          'people.add': true,
        },
      },
    )
    await expectUser(
      true,
      { id: 'owner', level: 'owner', owner: true },
      {
        id: 'owner',
        owner: true,
        canEdit: true,
        can: {
          'data.write': true,
          'files.write': true,
          'assets.write': true,
          'people.add': true,
        },
      },
    )
  })

  it('user.search posts to /search and gates on shared, profile scope and query length', async () => {
    const run = async (
      cfg: Record<string, unknown>,
      fetchImpl: (...args: unknown[]) => Promise<unknown>,
    ) => {
      const win: Record<string, unknown> = { __MAGPIE_ARTIFACT__: cfg }
      const ctx = {
        window: win,
        fetch: fetchImpl,
        setTimeout,
        setInterval,
        clearInterval,
        console,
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
      const claude = win.claude as { use: (name: string) => Promise<Record<string, unknown>> }
      return (await claude.use('user')) as unknown as {
        search: (q: unknown, opts?: unknown) => Promise<Array<Record<string, unknown>>>
      }
    }
    const calls: Array<{ url: string; body: string }> = []
    const fetchOk = async (url: unknown, init?: { body?: string }) => {
      calls.push({ url: String(url), body: String(init?.body ?? '') })
      return {
        ok: true,
        status: 200,
        json: async () => ({
          users: [
            { id: 'owner', name: 'Owner', guest: false },
            { id: 'v-bob', name: 'Bob Builder', guest: true },
            { id: '' },
          ],
        }),
      }
    }
    const sharedCfg = {
      api: '/api/shares/s1/rt',
      token: 'tok',
      caps: { user: { scopes: ['profile'] } },
      version: 1,
      pinned: false,
      home: '/s/s1/',
      shared: true,
      viewer: { id: 'v-bob', name: 'Bob Builder', owner: false, guest: true },
    }
    const user = await run(sharedCfg, fetchOk)
    const hits = await user.search('Bo', { familiar: true })
    expect(hits).toHaveLength(2)
    expect(hits[0]).toMatchObject({ id: 'owner', name: 'Owner', guest: false, isMe: false })
    expect(hits[1]).toMatchObject({ id: 'v-bob', name: 'Bob Builder', guest: true, isMe: true })
    expect(String(hits[0]!.avatarUrl)).toContain('data:image/svg+xml,')
    expect(calls[0]).toMatchObject({ url: '/api/shares/s1/rt/search' })
    expect(JSON.parse(calls[0]!.body)).toEqual({ t: 'tok', query: 'Bo', familiar: true })
    // 查询不是字符串按空串发；超过 100 个码点直接返回空数组且不发请求。
    await user.search(42)
    expect(JSON.parse(calls[1]!.body)).toEqual({ t: 'tok', query: '', familiar: false })
    const before = calls.length
    expect(await user.search('字'.repeat(101))).toEqual([])
    expect(calls.length).toBe(before)
    // 非共享页 / 缺 profile 作用域 / 服务失败都返回空数组。
    expect(await (await run({ ...sharedCfg, shared: false }, fetchOk)).search('a')).toEqual([])
    expect(await (await run({ ...sharedCfg, caps: {} }, fetchOk)).search('a')).toEqual([])
    expect(
      await (
        await run({ ...sharedCfg, caps: { user: { scopes: ['email'] } } }, fetchOk)
      ).search('a'),
    ).toEqual([])
    expect(
      await (await run(sharedCfg, async () => ({ ok: false, status: 503 }))).search('a'),
    ).toEqual([])
  })
})
