import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

describe('Magpie Artifacts theme sync', () => {
  it('ships a per-artifact theme switcher with persisted System/Light/Dark state', () => {
    const html = artifactShellHtml(
      {
        id: 'theme1',
        version: 1,
        pinned: false,
        api: '/a/theme1',
        base: '/a/',
        home: '/a/theme1/',
        token: 'shell-token',
        title: 'Theme',
        theme: 'dark',
      },
      'nonce',
    )
    expect(html).toContain('id="themeSel"')
    expect(html).toContain('value="system"')
    expect(html).toContain('value="light"')
    expect(html).toContain('value="dark"')
    expect(html).toContain(':root[data-theme="light"]')
    expect(html).toContain(':root[data-theme="dark"]')
    expect(ARTIFACT_SHELL_JS).toContain('magpie.artifact."+S.id+".theme')
    expect(ARTIFACT_SHELL_JS).toContain(
      'defaultTheme=S.theme==="light"||S.theme==="dark"?S.theme:"system"',
    )
    expect(ARTIFACT_SHELL_JS).toContain('localStorage.removeItem(themeKey)')
    expect(ARTIFACT_SHELL_JS).toContain('localStorage.setItem(themeKey,curTheme)')
    expect(ARTIFACT_SHELL_JS).toContain(
      'postMessage({magpie:"artifact-shell",t:"theme",theme:curTheme},"*")',
    )
    expect(ARTIFACT_SHELL_JS).toContain('applyShellTheme(themeSel.value)')
    expect(ARTIFACT_SHELL_JS).toContain('themePost();')
    const cfgRaw = /__MAGPIE_SHELL__=(\{.*?\});<\/script>/s.exec(html)?.[1]
    expect(cfgRaw).toBeTruthy()
    expect(JSON.parse(cfgRaw!).theme).toBe('dark')
  })

  it('ships find-in-page shell controls bridged to runtime text-node mark highlighting', () => {
    const html = artifactShellHtml(
      {
        id: 'find1',
        version: 1,
        pinned: false,
        api: '/a/find1',
        base: '/a/',
        home: '/a/find1/',
        token: 'shell-token',
        title: 'Find',
      },
      'nonce',
    )
    expect(html).toContain('id="findInput"')
    expect(html).toContain('id="findCount"')
    expect(html).toContain('id="findPrev"')
    expect(html).toContain('id="findNext"')
    expect(html).toContain('Find in page')
    expect(ARTIFACT_SHELL_JS).toContain('function runFind(')
    expect(ARTIFACT_SHELL_JS).toContain('find-result')
    expect(ARTIFACT_SHELL_JS).toContain('toPage({t:"find"')
    expect(ARTIFACT_SHELL_JS).toContain('e.key==="f"||e.key==="F"')
    expect(ARTIFACT_RUNTIME_JS).toContain('function findInPage(')
    expect(ARTIFACT_RUNTIME_JS).toContain('function clearFindMarks(')
    expect(ARTIFACT_RUNTIME_JS).toContain('data-magpie-find')
    expect(ARTIFACT_RUNTIME_JS).toContain('if(d.t==="find")')
    expect(ARTIFACT_RUNTIME_JS).toContain('t:"find-result"')
  })

  it('applies C.theme at startup and forwards shell theme messages to the page root', () => {
    const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
    const parent = { postMessage() {} }
    const root: {
      nodeType: number
      tagName: string
      dataset: Record<string, string>
      style: Record<string, string>
    } = { nodeType: 1, tagName: 'HTML', dataset: {}, style: {} }
    const win: Record<string, unknown> = {
      __MAGPIE_ARTIFACT__: {
        api: '/a/theme1',
        token: 'page-token',
        caps: {},
        version: 1,
        pinned: false,
        home: '/a/theme1/',
        viewer: { id: 'owner', name: '', owner: true, guest: false },
        theme: 'dark',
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
          const prev = listeners[`doc:${type}`]
          listeners[`doc:${type}`] = (e) => {
            prev?.(e)
            fn(e)
          }
        },
        documentElement: root,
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
    expect(ARTIFACT_RUNTIME_JS).toContain('applyTheme(C.theme)')
    expect(root.dataset.theme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')

    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'theme', theme: 'light' },
    })
    expect(root.dataset.theme).toBe('light')
    expect(root.style.colorScheme).toBe('light')

    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'theme', theme: 'system' },
    })
    expect('theme' in root.dataset).toBe(false)
    expect(root.style.colorScheme).toBe('')

    listeners.message?.({
      source: parent,
      data: { magpie: 'artifact-shell', t: 'theme', theme: 'dark' },
    })
    expect(root.dataset.theme).toBe('dark')

    listeners.message?.({
      source: { other: true },
      data: { magpie: 'artifact-shell', t: 'theme', theme: 'light' },
    })
    expect(root.dataset.theme).toBe('dark')
  })
})
