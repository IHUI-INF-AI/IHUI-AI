// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话「浏览器上下文静默重授权」桥契约（2026-12-18 立）。
 *
 * 钉死四件事：
 *   1. 只在桌面端主窗带 Tauri 桥时才能驱动停靠浏览器；找不到就给出原因、不抛错；
 *   2. 优先复用停在税局域的停靠标签（未激活先切过去），没有税局标签才新开标签；
 *   3. 必须等桌面端写出「savedAt 晚于故障前、且业务票值已变、带登录令牌」的新快照才算成功；
 *   4. 等到超时/快照只是旧票时返回失败原因，绝不把旧票当复活。
 */
import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  evaluateDesktopSnapshot,
  findDesktopSnapshotUnderUsersRoot,
  parseDesktopDebugPort,
  tryDesktopDockReauth,
  type DesktopCdpLike,
  type DesktopSnapshotFile,
} from '../tax-session-desktop-bridge.js'

const BIZ_COOKIE = 'tpass_weadc9f99bf545dabaf46dwc6b249fp5'

function snapshot(overrides: Partial<DesktopSnapshotFile> = {}): DesktopSnapshotFile {
  return {
    savedAt: 1797601000,
    cookies: [
      {
        name: BIZ_COOKIE,
        value: 'new-biz-token',
        domain: '.chinatax.gov.cn',
        path: '/',
        httpOnly: true,
        secure: true,
        expires: 1797900000,
      },
      { name: 'token', value: 'sso-token', domain: 'tpass.jilin.chinatax.gov.cn', path: '/' },
    ],
    localStorage: { xwcj_tpass_token: BIZ_COOKIE, other: 'x' },
    ...overrides,
  }
}

interface FakeInvokeCall {
  command: string
  args?: Record<string, unknown>
}

function makeFakeCdp(opts: {
  tabs?: Array<{ id: number; url?: string; active?: boolean }>
  dockUrl?: string
}): { cdp: DesktopCdpLike; calls: FakeInvokeCall[]; isClosed: () => boolean } {
  const calls: FakeInvokeCall[] = []
  let closed = false
  const cdp: DesktopCdpLike = {
    async evaluate<T = unknown>(expression: string): Promise<T> {
      if (!expression.includes('window.__TAURI_INTERNALS__.invoke(')) {
        // 主窗探针：是否带 Tauri 桥
        return true as unknown as T
      }
      const command = /invoke\("([^"]+)"/.exec(expression)?.[1] ?? ''
      const argsRaw = /invoke\("[^"]+", (\{.*?\})\)\.then/.exec(expression)?.[1]
      let args: Record<string, unknown> | undefined
      if (argsRaw) {
        try {
          args = JSON.parse(argsRaw) as Record<string, unknown>
        } catch {
          args = undefined
        }
      }
      calls.push({ command, args })
      let result: unknown = null
      if (command === 'embedded_browser_dock_tabs') result = { tabs: opts.tabs ?? [] }
      if (command === 'embedded_browser_dock_new_tab') result = { id: 9 }
      if (command === 'embedded_browser_dock_url') {
        result = opts.dockUrl ?? 'https://etax.jilin.chinatax.gov.cn:8443/loginb/'
      }
      return JSON.stringify(result) as unknown as T
    },
    close() {
      closed = true
    },
  }
  return { cdp, calls, isClosed: () => closed }
}

describe('桌面端快照新鲜度判定', () => {
  const before = { savedAtEpoch: 1797600000, bizToken: 'old-biz-token', bizCookieName: BIZ_COOKIE }

  it('带登录令牌、savedAt 推进且业务票值已变 → 接受并归一化 Cookie', () => {
    const evaluated = evaluateDesktopSnapshot(snapshot(), before)
    expect(evaluated.ok).toBe(true)
    if (evaluated.ok) {
      expect(evaluated.snapshot.savedAtEpoch).toBe(1797601000)
      expect(evaluated.snapshot.cookies.length).toBe(2)
      expect(evaluated.snapshot.cookies[0]?.expires).toBe(1797900000)
      expect(evaluated.snapshot.localStorage.xwcj_tpass_token).toBe(BIZ_COOKIE)
    }
  })

  it('缺少税局登录令牌 → 拒绝（登录页快照不算数）', () => {
    const evaluated = evaluateDesktopSnapshot(
      snapshot({ localStorage: { other: 'x' } }),
      before,
    )
    expect(evaluated.ok).toBe(false)
    if (!evaluated.ok) expect(evaluated.reason).toContain('登录令牌')
  })

  it('savedAt 未推进 → 拒绝（旧快照）', () => {
    const evaluated = evaluateDesktopSnapshot(snapshot({ savedAt: 1797600000 }), before)
    expect(evaluated.ok).toBe(false)
    if (!evaluated.ok) expect(evaluated.reason).toContain('未推进')
  })

  it('业务票值没变化 → 拒绝（不能把重存的旧票当复活）', () => {
    const stale = snapshot({
      cookies: [
        { name: BIZ_COOKIE, value: 'old-biz-token', domain: '.chinatax.gov.cn', path: '/' },
        { name: 'token', value: 'sso-token', domain: 'tpass.jilin.chinatax.gov.cn', path: '/' },
      ],
    })
    const evaluated = evaluateDesktopSnapshot(stale, before)
    expect(evaluated.ok).toBe(false)
    if (!evaluated.ok) expect(evaluated.reason).toContain('业务票值未变化')
  })
})

describe('桌面端停靠浏览器静默重授权', () => {
  it('找不到桌面端调试口 → 安静失败并说明原因', async () => {
    const opened: string[] = []
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444, 9333],
      listTargets: async () => [],
      openCdp: async (t) => {
        opened.push(t.id)
        return makeFakeCdp({}).cdp
      },
    })
    expect(res.ok).toBe(false)
    expect(res.reason).toContain('未发现本项目桌面端调试口')
    expect(opened).toHaveLength(0)
  })

  it('主窗没有 Tauri 桥的目标不算数（会被关掉继续找）', async () => {
    const nonTauri: DesktopCdpLike = {
      async evaluate<T = unknown>() {
        return false as unknown as T
      },
      close() {},
    }
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444],
      listTargets: async (base) =>
        base === 'http://127.0.0.1:9444'
          ? [
              {
                id: 'x1',
                type: 'page',
                url: 'https://example.com/',
                title: 'x',
                webSocketDebuggerUrl: 'ws://127.0.0.1:9444/devtools/page/x1',
              },
            ]
          : [],
      openCdp: async () => nonTauri,
    })
    expect(res.ok).toBe(false)
    expect(res.reason).toContain('未发现本项目桌面端调试口')
  })

  it('停靠标签停在税局域 → 导航到统一认证授权，等到新快照即成功', async () => {
    const fake = makeFakeCdp({
      tabs: [{ id: 4, url: 'https://etax.jilin.chinatax.gov.cn:8443/loginb/', active: true }],
    })
    let reads = 0
    let tick = 0
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444],
      timeoutMs: 60_000,
      pollIntervalMs: 1000,
      beforeSavedAtEpoch: 1797600000,
      beforeBizToken: 'old-biz-token',
      bizCookieName: BIZ_COOKIE,
      listTargets: async (base) =>
        base === 'http://127.0.0.1:9444'
          ? [
              {
                id: 'main',
                type: 'page',
                url: 'https://www.aizhs.top/',
                title: '智汇AI',
                webSocketDebuggerUrl: 'ws://127.0.0.1:9444/devtools/page/main',
              },
            ]
          : [],
      openCdp: async () => fake.cdp,
      readSnapshot: () => {
        reads += 1
        return reads === 1 ? snapshot({ savedAt: 1797600000 }) : snapshot()
      },
      sleep: async () => {
        tick += 1000
      },
      now: () => tick,
    })
    expect(res.ok).toBe(true)
    expect(fake.calls.map((c) => c.command)).toEqual([
      'embedded_browser_dock_tabs',
      'embedded_browser_dock_navigate',
      'embedded_browser_dock_url',
    ])
    const nav = fake.calls.find((c) => c.command === 'embedded_browser_dock_navigate')
    expect(String(nav?.args?.url ?? '')).toContain('/api/v1.0/auth/oauth2/login?')
    expect(String(nav?.args?.url ?? '')).toContain('client_id=weadc9f99bf545dabaf46dwc6b249fp5')
    expect(res.snapshot?.cookies.length).toBe(2)
    expect(fake.isClosed()).toBe(true)
  })

  it('税局标签未激活 → 先切换标签再导航', async () => {
    const fake = makeFakeCdp({
      tabs: [
        { id: 2, url: 'https://www.baidu.com/', active: true },
        { id: 4, url: 'https://etax.jilin.chinatax.gov.cn:8443/loginb/', active: false },
      ],
    })
    let reads = 0
    let tick = 0
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444],
      timeoutMs: 60_000,
      pollIntervalMs: 1000,
      beforeSavedAtEpoch: 1797600000,
      beforeBizToken: 'old-biz-token',
      bizCookieName: BIZ_COOKIE,
      listTargets: async () => [
        {
          id: 'main',
          type: 'page',
          url: 'https://www.aizhs.top/',
          title: '智汇AI',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9444/devtools/page/main',
        },
      ],
      openCdp: async () => fake.cdp,
      readSnapshot: () => {
        reads += 1
        return reads < 3 ? snapshot({ savedAt: 1797600000 }) : snapshot()
      },
      sleep: async () => {
        tick += 1000
      },
      now: () => tick,
    })
    expect(res.ok).toBe(true)
    expect(fake.calls.map((c) => c.command)).toEqual([
      'embedded_browser_dock_tabs',
      'embedded_browser_dock_switch_tab',
      'embedded_browser_dock_navigate',
      'embedded_browser_dock_url',
      'embedded_browser_dock_url',
    ])
    expect(fake.calls[1]?.args).toEqual({ id: 4 })
  })

  it('没有任何税局标签 → 新开停靠标签直达授权地址', async () => {
    const fake = makeFakeCdp({ tabs: [{ id: 2, url: 'https://www.baidu.com/', active: true }] })
    let tick = 0
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444],
      timeoutMs: 60_000,
      pollIntervalMs: 1000,
      beforeSavedAtEpoch: 1797600000,
      beforeBizToken: 'old-biz-token',
      bizCookieName: BIZ_COOKIE,
      listTargets: async () => [
        {
          id: 'main',
          type: 'page',
          url: 'https://www.aizhs.top/',
          title: '智汇AI',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9444/devtools/page/main',
        },
      ],
      openCdp: async () => fake.cdp,
      readSnapshot: () => snapshot(),
      sleep: async () => {
        tick += 1000
      },
      now: () => tick,
    })
    expect(res.ok).toBe(true)
    expect(fake.calls.map((c) => c.command)).toEqual([
      'embedded_browser_dock_tabs',
      'embedded_browser_dock_new_tab',
    ])
    expect(String(fake.calls[1]?.args?.url ?? '')).toContain('/api/v1.0/auth/oauth2/login?')
  })

  it('一直等不到新快照（旧票未推进）→ 超时失败并带原因', async () => {
    const fake = makeFakeCdp({
      tabs: [{ id: 4, url: 'https://etax.jilin.chinatax.gov.cn:8443/loginb/', active: true }],
    })
    let tick = 0
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444],
      timeoutMs: 5000,
      pollIntervalMs: 1000,
      beforeSavedAtEpoch: 1797600000,
      beforeBizToken: 'old-biz-token',
      listTargets: async () => [
        {
          id: 'main',
          type: 'page',
          url: 'https://www.aizhs.top/',
          title: '智汇AI',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9444/devtools/page/main',
        },
      ],
      openCdp: async () => fake.cdp,
      readSnapshot: () => snapshot({ savedAt: 1797600000 }),
      sleep: async () => {
        tick += 1000
      },
      now: () => tick,
    })
    expect(res.ok).toBe(false)
    expect(res.reason).toContain('超时')
    expect(res.reason).toContain('未推进')
  })

  it('授权后停在统一认证登录页直到超时 → 明说 SSO 主票已失效需人工登录', async () => {
    const fake = makeFakeCdp({
      tabs: [{ id: 4, url: 'https://etax.jilin.chinatax.gov.cn:8443/loginb/', active: true }],
      dockUrl: 'https://tpass.jilin.chinatax.gov.cn:8443/#/login?redirect_uri=x',
    })
    let tick = 0
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9444],
      timeoutMs: 3000,
      pollIntervalMs: 1000,
      listTargets: async () => [
        {
          id: 'main',
          type: 'page',
          url: 'https://www.aizhs.top/',
          title: '智汇AI',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9444/devtools/page/main',
        },
      ],
      openCdp: async () => fake.cdp,
      readSnapshot: () => null,
      sleep: async () => {
        tick += 1000
      },
      now: () => tick,
    })
    expect(res.ok).toBe(false)
    expect(res.reason).toContain('SSO 主票已失效')
  })
})

describe('桌面端快照路径兜底扫描（LocalSystem 看不到用户目录时）', () => {
  it('在用户目录根下取最近修改的那份 etax-session.json', () => {
    const root = mkdtempSync(join(tmpdir(), 'ihui-users-'))
    try {
      const older = join(root, 'alice', 'AppData', 'Local', 'com.ihui.desktop', 'etax-session.json')
      const newer = join(root, 'bob', 'AppData', 'Local', 'com.ihui.desktop', 'etax-session.json')
      mkdirSync(join(root, 'alice', 'AppData', 'Local', 'com.ihui.desktop'), { recursive: true })
      mkdirSync(join(root, 'bob', 'AppData', 'Local', 'com.ihui.desktop'), { recursive: true })
      writeFileSync(older, '{"savedAt":1}')
      writeFileSync(newer, '{"savedAt":2}')
      const nowSec = Date.now() / 1000
      utimesSync(older, nowSec - 600, nowSec - 600)
      utimesSync(newer, nowSec - 5, nowSec - 5)
      expect(findDesktopSnapshotUnderUsersRoot(root)).toBe(newer)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('没有任何用户桌面端快照 → 空串（调用方据此报未配置/未找到）', () => {
    const root = mkdtempSync(join(tmpdir(), 'ihui-users-empty-'))
    try {
      mkdirSync(join(root, 'nobody'), { recursive: true })
      expect(findDesktopSnapshotUnderUsersRoot(root)).toBe('')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

describe('桌面端独立调试口直连停靠标签（不依赖主窗 Tauri 桥）', () => {
  it('调试端口文本只接受 1~65535 的纯数字', () => {
    expect(parseDesktopDebugPort('9335')).toBe(9335)
    expect(parseDesktopDebugPort(' 9335\n')).toBe(9335)
    expect(parseDesktopDebugPort('0')).toBeNull()
    expect(parseDesktopDebugPort('99999')).toBeNull()
    expect(parseDesktopDebugPort('9335; rm')).toBeNull()
    expect(parseDesktopDebugPort('')).toBeNull()
  })

  it('9335 调试口里发现税局标签 → 直接导航授权并等新快照成功', async () => {
    const navigated: string[] = []
    let closed = false
    const directCdp: DesktopCdpLike = {
      async evaluate<T = unknown>(expression: string) {
        if (expression === 'location.href') {
          return 'https://etax.jilin.chinatax.gov.cn:8443/loginb/' as unknown as T
        }
        return null as unknown as T
      },
      async navigate(url: string) {
        navigated.push(url)
      },
      close() {
        closed = true
      },
    }
    let reads = 0
    let tick = 0
    const res = await tryDesktopDockReauth({
      snapshotFile: 'C:/fake/etax-session.json',
      cdpPorts: [9335],
      timeoutMs: 5000,
      pollIntervalMs: 1000,
      beforeSavedAtEpoch: 1797600000,
      beforeBizToken: 'old-biz-token',
      bizCookieName: BIZ_COOKIE,
      listTargets: async (base) =>
        base === 'http://127.0.0.1:9335'
          ? [
              {
                id: 'tax',
                type: 'page',
                url: 'https://etax.jilin.chinatax.gov.cn:8443/loginb/',
                title: '电子税务局',
                webSocketDebuggerUrl: 'ws://127.0.0.1:9335/devtools/page/tax',
              },
            ]
          : [],
      openCdp: async () => directCdp,
      readSnapshot: () => {
        reads += 1
        return reads === 1 ? snapshot({ savedAt: 1797600000 }) : snapshot()
      },
      sleep: async () => {
        tick += 1000
      },
      now: () => tick,
    })
    expect(res.ok).toBe(true)
    expect(navigated).toHaveLength(1)
    expect(navigated[0]).toContain('/api/v1.0/auth/oauth2/login?')
    expect(navigated[0]).toContain('client_id=weadc9f99bf545dabaf46dwc6b249fp5')
    expect(closed).toBe(true)
  })
})
