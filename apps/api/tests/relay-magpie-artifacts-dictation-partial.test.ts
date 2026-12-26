import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

describe('Magpie Artifacts dictation boundaries', () => {
  it('uses AnalyserNode silence phrase cuts and interim partial guesses in the shell', () => {
    expect(ARTIFACT_SHELL_JS).toContain('createAnalyser')
    expect(ARTIFACT_SHELL_JS).toContain('fftSize=1024')
    expect(ARTIFACT_SHELL_JS).toContain('getByteTimeDomainData')
    expect(ARTIFACT_SHELL_JS).toContain('rms>0.025')
    expect(ARTIFACT_SHELL_JS).toContain('now-dict.silenceAt>=900')
    expect(ARTIFACT_SHELL_JS).toContain('now-dict.startedAt>=6000')
    expect(ARTIFACT_SHELL_JS).toContain('now-dict.startedAt>=8000')
    expect(ARTIFACT_SHELL_JS).toContain('rec.start(500)')
    expect(ARTIFACT_SHELL_JS).toContain('dictSendGuess')
    expect(ARTIFACT_SHELL_JS).toContain('event:"partial"')
    expect(ARTIFACT_SHELL_JS).toContain('},1200)')
    expect(ARTIFACT_SHELL_JS).toContain('dict.flushGen=dict.gen')
    expect(ARTIFACT_SHELL_JS).toContain('gen===dict.flushGen')
    expect(ARTIFACT_SHELL_JS).toContain('if(dict.active)dictStop("viewer_stopped","")')
  })

  it('exposes onPartial and resolves start after the shell reports listening', async () => {
    const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const posted: Record<string, unknown>[] = []
    const parent = {
      postMessage(message: Record<string, unknown>) {
        posted.push(message)
        if (message.t === 'dictation' && message.op === 'start') {
          queueMicrotask(() => {
            listeners.message?.({
              source: parent,
              data: {
                magpie: 'artifact-shell',
                t: 'dictation',
                req: message.req,
                event: 'state',
                state: 'listening',
              },
            })
          })
        }
      },
    }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/dictid',
        token: 'page-tok',
        caps: { dictation: {} },
        version: 1,
        pinned: false,
        home: '/a/dictid/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
      },
      parent,
      innerWidth: 800,
      innerHeight: 600,
      navigator: { userActivation: { isActive: true } },
      addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
        const prev = listeners[type]
        listeners[type] = (e) => {
          prev?.(e)
          fn(e)
        }
      },
      getSelection: () => '',
    }
    const ctx = {
      window: win,
      navigator: win.navigator,
      document: {
        addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
          listeners[`doc:${type}`] = fn
        },
        documentElement: { nodeType: 1, tagName: 'HTML' },
        querySelectorAll: () => [],
        querySelector: () => null,
      },
      CSS: { escape: (s: string) => s },
      fetch: async () => ({
        status: 200,
        json: async () => ({ can: 'available', role: 'page' }),
      }),
      location: { reload() {} },
      TextEncoder,
      AbortController,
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
    }
    runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
    const claude = win.claude as {
      use: (name: string) => Promise<{
        start: (options?: { language?: string }) => Promise<void>
        stop: () => Promise<void>
        active: () => boolean
        onPartial: (fn: (e: { text: string }) => void) => () => void
        onFinal: (fn: (e: { text: string }) => void) => () => void
      }>
    }
    const dictation = await claude.use('dictation')
    expect(dictation).toBeTruthy()
    const partials: string[] = []
    const finals: string[] = []
    const offPartial = dictation.onPartial((e) => partials.push(e.text))
    const offFinal = dictation.onFinal((e) => finals.push(e.text))

    await dictation.start({ language: 'en-US' })
    expect(dictation.active()).toBe(true)
    expect(posted.find((m) => m.t === 'dictation' && m.op === 'start')).toMatchObject({
      source: 'magpie-page',
      t: 'dictation',
      op: 'start',
      language: 'en-US',
    })
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'dictation', req: 1, event: 'partial', text: 'hel' },
    })
    expect(partials).toEqual(['hel'])
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'dictation',
        req: 1,
        event: 'final',
        text: 'hello world',
      },
    })
    expect(finals).toEqual(['hello world'])
    offPartial()
    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'dictation', req: 1, event: 'partial', text: 'ignored' },
    })
    expect(partials).toEqual(['hel', ''])
    offFinal()
    listeners.message?.({
      source: parent,
      data: {
        magpie: 'artifact-shell',
        t: 'dictation',
        req: 1,
        event: 'idle',
        reason: 'viewer_stopped',
      },
    })
    expect(dictation.active()).toBe(false)
  })
})
