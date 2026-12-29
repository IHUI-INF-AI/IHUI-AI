import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  ARTIFACT_CAPABILITIES,
  ARTIFACT_DEVICE_CAPABILITIES,
} from '../src/services/relay-magpie-artifacts.js'

function runRuntime(
  caps: Record<string, unknown>,
  parent: Record<string, unknown> | null,
  extra: {
    navigator?: Record<string, unknown>
    win?: Record<string, unknown>
    ctx?: Record<string, unknown>
  } = {},
) {
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/perm1',
      token: 'tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/perm1/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    document: {
      documentElement: { nodeType: 1, tagName: 'HTML', dataset: {}, style: {} },
      addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
        listeners[`doc:${type}`] = fn
      },
      querySelectorAll: () => [],
      querySelector: () => null,
    },
    location: { reload() {} },
    navigator: {},
    innerWidth: 800,
    innerHeight: 600,
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[type]
      listeners[type] = prev
        ? (e) => {
            prev(e)
            fn(e)
          }
        : fn
    },
    getSelection: () => '',
    ...(extra.win || {}),
  }
  if (extra.navigator) win.navigator = extra.navigator
  win.parent = parent ?? win
  const ctx = {
    window: win,
    navigator: win.navigator,
    document: win.document,
    location: win.location,
    CSS: { escape: (s: string) => s },
    fetch: async () => ({
      status: 200,
      json: async () => ({ can: 'available', role: 'page' }),
    }),
    TextEncoder,
    AbortController,
    Blob,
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
    Uint8Array,
    ...(extra.ctx || {}),
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, listeners }
}

const FULL_CAPS = {
  dictation: {},
  paste: {},
  files: {},
  comments: {},
  mcp: { servers: [{ server: 'demo', tools: ['t'] }] },
}

describe('Magpie Artifacts permissions capability', () => {
  it('wires the permissions panel and messages into the shell template', () => {
    const html = artifactShellHtml(
      {
        id: 'perm1',
        version: 1,
        pinned: false,
        api: '/a/perm1',
        base: '/a/',
        home: '/a/perm1/',
        token: 'shell-token',
        title: 'Permissions',
        dictation: true,
        paste: true,
        files: '/docs',
        comments: true,
        mcp: { servers: [{ server: 'demo', tools: ['t'] }] },
      },
      'nonce',
    )
    expect(html).toContain('id="perm"')
    expect(html).toContain('Choose what this page may do in this viewer.')
    expect(ARTIFACT_RUNTIME_JS).toContain('"perm-request"')
    expect(ARTIFACT_RUNTIME_JS).toContain('"perm-manage"')
    expect(ARTIFACT_RUNTIME_JS).toContain('function permStates')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="perm-state"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="perm-request"')
    expect(ARTIFACT_SHELL_JS).toContain('d.t==="perm-manage"')
    expect(ARTIFACT_SHELL_JS).toContain('t:"grants"')
    expect(ARTIFACT_SHELL_JS).toContain('magpie.artifact."+(S.id||"")+".dictation"')
  })

  it('reports state, asks the shell for pending grants, and opens the panel', async () => {
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        if (!message.__frame_embed_hello) posted.push(message)
      },
    }
    const { win, listeners } = runRuntime(FULL_CAPS, parent)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        state: (name?: string) => Promise<unknown>
        request: (names?: string | string[]) => Promise<Record<string, string>>
        manage: () => Promise<void>
      } | null>
    }
    const perms = await claude.use('permissions')
    expect(perms).toBeTruthy()

    const allPending = perms!.state()
    await Promise.resolve()
    expect(posted[0]).toMatchObject({ source: 'magpie-page', t: 'perm-state' })
    const stateReq = posted[0]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-state',
        req: stateReq,
        grants: {
          dictation: 'granted',
          paste: 'prompt',
          files: 'denied',
          comments: 'granted',
          mcp: { demo: 'prompt' },
        },
      },
    })
    const state = (await allPending) as Record<string, string>
    expect(state.dictation).toBe('granted')
    expect(state.paste).toBe('prompt')
    expect(state.files).toBe('denied')
    expect(state.comments).toBe('granted')
    expect(state['mcp:demo']).toBe('prompt')
    expect(state.mcp).toBe('prompt')

    const onePending = perms!.state('files')
    await Promise.resolve()
    const oneReq = posted[1]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-state',
        req: oneReq,
        grants: {
          dictation: 'granted',
          paste: 'prompt',
          files: 'denied',
          comments: 'granted',
          mcp: { demo: 'prompt' },
        },
      },
    })
    expect(await onePending).toBe('denied')

    const missingPending = perms!.state('nope')
    await Promise.resolve()
    const missingReq = posted[2]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-state',
        req: missingReq,
        grants: {
          dictation: 'granted',
          paste: 'prompt',
          files: 'denied',
          comments: 'granted',
          mcp: { demo: 'prompt' },
        },
      },
    })
    expect(await missingPending).toBe('unavailable')

    const requestPending = perms!.request(['dictation', 'mcp:demo'])
    await Promise.resolve()
    expect(posted[3]).toMatchObject({
      source: 'magpie-page',
      t: 'perm-request',
      names: ['dictation', 'mcp:demo'],
    })
    const requestReq = posted[3]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-response',
        req: requestReq,
        grants: {
          dictation: 'denied',
          paste: 'prompt',
          files: 'denied',
          comments: 'granted',
          mcp: { demo: 'granted' },
        },
      },
    })
    const asked = await requestPending
    expect(asked.dictation).toBe('denied')
    expect(asked['mcp:demo']).toBe('granted')

    const managePending = perms!.manage()
    await Promise.resolve()
    expect(posted[4]).toMatchObject({
      source: 'magpie-page',
      t: 'perm-manage',
      serves: {
        dictation: true,
        paste: true,
        files: true,
        comments: true,
        mcp: true,
      },
    })
    const manageReq = posted[4]!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-response',
        req: manageReq,
        grants: {
          dictation: 'granted',
          paste: 'prompt',
          files: 'prompt',
          comments: 'prompt',
          mcp: { demo: 'prompt' },
        },
      },
    })
    await expect(managePending).resolves.toBeUndefined()
  })

  it('keeps permissions unavailable outside the viewer or when nothing asks the viewer', async () => {
    const parent = { postMessage() {} }
    const direct = runRuntime(FULL_CAPS, null)
    const claudeDirect = direct.win.claude as {
      use: (name: string) => Promise<{
        state: (name?: string) => Promise<unknown>
        manage: () => Promise<void>
      } | null>
    }
    const permsDirect = await claudeDirect.use('permissions')
    expect(await permsDirect!.state()).toEqual({})
    await expect(permsDirect!.manage()).rejects.toMatchObject({
      name: 'PermissionError',
      code: 'unavailable',
    })

    const noAsks = runRuntime({ db: {} }, parent)
    const claudeNoAsks = noAsks.win.claude as {
      use: (name: string) => Promise<{
        state: (name?: string) => Promise<unknown>
        request: () => Promise<Record<string, string>>
        manage: () => Promise<void>
      } | null>
    }
    const permsNoAsks = await claudeNoAsks.use('permissions')
    expect(await permsNoAsks!.state('db')).toBe('granted')
    await expect(permsNoAsks!.manage()).rejects.toMatchObject({
      name: 'PermissionError',
      code: 'unavailable',
    })
    expect(await permsNoAsks!.request()).toEqual({ db: 'granted' })
  })

  it('accepts browser device capabilities and exposes their states in permissions', async () => {
    for (const cap of ARTIFACT_DEVICE_CAPABILITIES) {
      expect(ARTIFACT_CAPABILITIES).toContain(cap)
    }
    expect(ARTIFACT_SHELL_JS).toContain('function syncFrameAllow')
    expect(ARTIFACT_SHELL_JS).toContain('function askDeviceConsent')
    expect(ARTIFACT_SHELL_JS).toContain('function devGrantChange')
    expect(ARTIFACT_RUNTIME_JS).toContain('function installDeviceShims')
    expect(ARTIFACT_RUNTIME_JS).toContain('function gateDevices')
    const html = artifactShellHtml(
      {
        id: 'dev1',
        version: 1,
        pinned: false,
        api: '/a/dev1',
        base: '/a/',
        home: '/a/dev1/',
        token: 'shell-token',
        title: 'Devices',
        devices: ['camera', 'microphone'],
      },
      'nonce',
    )
    expect(html).toContain('"devices":["camera","microphone"]')

    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        if (!message.__frame_embed_hello) posted.push(message)
      },
    }
    const { win, listeners } = runRuntime({ camera: {}, microphone: {}, geolocation: {} }, parent)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        state: (name?: string) => Promise<unknown>
        manage: () => Promise<void>
      } | null>
    }
    const perms = await claude.use('permissions')
    const allPending = perms!.state()
    await new Promise((r) => setTimeout(r, 0))
    const stateReq = posted.find((m) => m.t === 'perm-state')!.req as number
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-state',
        req: stateReq,
        grants: { devices: { camera: 'granted', microphone: 'denied', geolocation: 'prompt' } },
      },
    })
    expect(await allPending).toMatchObject({
      camera: 'granted',
      microphone: 'denied',
      geolocation: 'prompt',
    })
    const managePending = perms!.manage()
    await new Promise((r) => setTimeout(r, 0))
    const manageReq = posted.find((m) => m.t === 'perm-manage')!
    expect(manageReq).toMatchObject({
      serves: { devices: ['camera', 'microphone', 'geolocation'] },
    })
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'perm-response',
        req: manageReq.req,
        grants: { devices: { camera: 'granted', microphone: 'denied', geolocation: 'prompt' } },
      },
    })
    await expect(managePending).resolves.toBeUndefined()
  })

  it('gates camera, microphone, screen, location, MIDI, speech and motion behind viewer consent', async () => {
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        if (!message.__frame_embed_hello) posted.push(message)
      },
    }
    const gumCalls: Record<string, unknown>[] = []
    const gdmCalls: Record<string, unknown>[] = []
    const geoPos: unknown[] = []
    const midiCalls: unknown[] = []
    const speechStarts: unknown[] = []
    const speechEvents: Record<string, unknown>[] = []
    let motionCalls = 0
    function SpeechRecognition() {
      /* test shim */
    }
    SpeechRecognition.prototype.start = function start() {
      speechStarts.push(this)
    }
    SpeechRecognition.prototype.dispatchEvent = function dispatchEvent(
      ev: Record<string, unknown>,
    ) {
      speechEvents.push(ev)
      return true
    }
    const nav = {
      mediaDevices: {
        getUserMedia: async (c: Record<string, unknown>) => {
          gumCalls.push(c)
          return { ok: true }
        },
        getDisplayMedia: async (c: Record<string, unknown>) => {
          gdmCalls.push(c)
          return { display: true }
        },
      },
      geolocation: {
        getCurrentPosition: (ok: unknown, err: unknown, opts: unknown) =>
          geoPos.push({ ok, err, opts }),
        watchPosition: () => 7,
      },
      requestMIDIAccess: async (opts: unknown) => {
        midiCalls.push(opts)
        return { midi: true }
      },
    }
    const winExtra = {
      SpeechRecognition,
      DeviceMotionEvent: {
        requestPermission: async () => {
          motionCalls++
          return 'granted'
        },
      },
    }
    const { win, listeners } = runRuntime(
      {
        camera: {},
        microphone: {},
        geolocation: {},
        midi: {},
        screenshare: {},
        speech: {},
        motion: {},
      },
      parent,
      { navigator: nav, win: winExtra, ctx: { Event } },
    )
    expect(win.__frameDeviceShim).toBe(true)
    let seen = 0
    async function reply(grants: Record<string, string>) {
      await new Promise((r) => setTimeout(r, 0))
      const msg = posted.slice(seen).find((m) => m.t === 'perm-request')
      if (!msg) throw new Error('no perm-request: ' + JSON.stringify(posted))
      seen = posted.indexOf(msg) + 1
      listeners.message?.({
        source: parent,
        data: {
          magpie: 'artifact-shell',
          t: 'perm-response',
          req: msg.req,
          grants: { devices: grants },
        },
      })
      return msg
    }

    const denied = nav.mediaDevices.getUserMedia({ video: true })
    expect(await reply({ camera: 'denied' })).toMatchObject({ names: ['camera'] })
    await expect(denied).rejects.toMatchObject({ name: 'NotAllowedError' })
    expect(gumCalls).toHaveLength(0)

    const allowed = nav.mediaDevices.getUserMedia({ video: true })
    expect(await reply({ camera: 'granted' })).toMatchObject({ names: ['camera'] })
    await expect(allowed).resolves.toEqual({ ok: true })
    expect(gumCalls).toHaveLength(1)
    await expect(nav.mediaDevices.getUserMedia({ video: true })).resolves.toEqual({ ok: true })
    expect(gumCalls).toHaveLength(2)

    const audio = nav.mediaDevices.getUserMedia({ audio: true, video: false })
    expect(await reply({ microphone: 'granted' })).toMatchObject({ names: ['microphone'] })
    await expect(audio).resolves.toEqual({ ok: true })

    const display = nav.mediaDevices.getDisplayMedia({})
    expect(await reply({ screenshare: 'granted' })).toMatchObject({ names: ['screenshare'] })
    await expect(display).resolves.toEqual({ display: true })
    expect(gdmCalls).toHaveLength(1)

    let geoErr: Record<string, unknown> | null = null
    nav.geolocation.getCurrentPosition(
      () => {},
      (e: Record<string, unknown>) => (geoErr = e),
      {},
    )
    expect(await reply({ geolocation: 'denied' })).toMatchObject({ names: ['geolocation'] })
    await new Promise((r) => setTimeout(r, 0))
    expect(geoErr).toMatchObject({ code: 1, PERMISSION_DENIED: 1 })
    nav.geolocation.getCurrentPosition(
      () => {},
      () => {},
      {},
    )
    expect(await reply({ geolocation: 'granted' })).toMatchObject({ names: ['geolocation'] })
    await new Promise((r) => setTimeout(r, 0))
    expect(geoPos).toHaveLength(1)

    const midi = nav.requestMIDIAccess({ sysex: false })
    expect(await reply({ midi: 'granted' })).toMatchObject({ names: ['midi'] })
    await expect(midi).resolves.toEqual({ midi: true })
    expect(midiCalls).toHaveLength(1)

    const rec = new (SpeechRecognition as unknown as new () => { start: () => void })()
    rec.start()
    expect(await reply({ speech: 'denied' })).toMatchObject({ names: ['speech'] })
    await new Promise((r) => setTimeout(r, 0))
    expect(speechEvents.map((e) => e.type)).toEqual(['error', 'end'])
    expect(speechEvents[0]).toMatchObject({ error: 'not-allowed' })
    rec.start()
    expect(await reply({ speech: 'granted' })).toMatchObject({ names: ['speech'] })
    await new Promise((r) => setTimeout(r, 0))
    expect(speechStarts).toHaveLength(1)

    const motion = winExtra.DeviceMotionEvent.requestPermission()
    expect(await reply({ motion: 'granted' })).toMatchObject({ names: ['motion'] })
    await expect(motion).resolves.toBe('granted')
    expect(motionCalls).toBe(1)
    ;(win.addEventListener as (t: string, fn: () => void) => void)('devicemotion', () => {})
  })

  it('leaves device APIs untouched when the page is opened directly', async () => {
    const gumCalls: unknown[] = []
    const nav = {
      mediaDevices: {
        getUserMedia: async (c: unknown) => {
          gumCalls.push(c)
          return { ok: true }
        },
      },
    }
    const { win } = runRuntime({ camera: {} }, null, { navigator: nav })
    expect(win.__frameDeviceShim).toBeUndefined()
    await expect(nav.mediaDevices.getUserMedia({ video: true })).resolves.toEqual({ ok: true })
    expect(gumCalls).toHaveLength(1)
  })
})
