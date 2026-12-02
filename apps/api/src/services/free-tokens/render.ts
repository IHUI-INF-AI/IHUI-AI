// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 内置浏览器渲染抓取（SPA 空壳与 Cloudflare 拦截站点专用）。
 *
 * 为什么要有这一层：智谱、阶跃、MiniMax、DeepSeek 的控制台首页是纯前端渲染，
 * 静态抓回来只有 5KB 空壳；OpenAI 定价页与 Groq 速率页在 Cloudflare 后面，
 * Node 的 TLS 指纹一律 403。项目代领执行器本来就有一套「OS 直启 Edge + CDP 接管」
 * 的通道（apps/api/src/jobs/free-token-claim-executor.mjs），这里复用同一套思路，
 * 改成无头版，只在需要渲染的信源上启用，不替代静态直连。
 *
 * 三条硬约束：
 * - 串行执行。一次只跑一个渲染任务，同时起多个 Edge 会把内存和 CPU 打满。
 * - profile 与临时文件全部落 D 盘，不占 C 盘（C 盘写满会让 PostgreSQL 直接崩）。
 * - 任何异常返回 null，让调用方退回静态抓取，绝不把整轮雷达拖死。
 */

import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** 无头 Edge 的临时 profile 根目录，默认放 D 盘。 */
const PROFILE_ROOT = process.env.IHUI_RENDER_PROFILE_ROOT ?? 'D:/ihui-tmp/render-profiles'
/** 等 Edge 开放调试端口的上限。冷启动实测 5–15 秒，留足余量。 */
const EDGE_BOOT_TIMEOUT_MS = 45_000
/** 单页导航超时。 */
const PAGE_TIMEOUT_MS = 30_000
/** 导航完成后再等一小段，给前端 hydration 与异步接口回填留时间。 */
const SETTLE_MS = 1_500

/**
 * 需要真浏览器渲染的信源 slug。
 *
 * 加进来之前必须实测「渲染后能拿到正文」，不是凭站点类型猜的。
 * 2026-12-01 实测通过三站：智谱定价页（静态 5KB 空壳 → 渲染 599KB）、
 * OpenAI 定价页（静态 403 → 渲染 648KB）、Groq 速率页（静态 403 → 渲染 345KB）。
 * Mistral / HuggingFace / Cohere 的渲染不稳定（导航超时或返回空），先不进来，
 * 免得每轮刷失败计数。MiniMax 与 DeepSeek 控制台首页是登录墙，同样不进。
 */
export const RENDER_SOURCE_SLUGS: ReadonlySet<string> = new Set([
  'zhipu-pricing',
  'openai-pricing',
  'groq-rate-limits',
  // 软件类里静态抓取吃力的站：要么有反爬（403），要么正文靠前端渲染，
  // 必须走无头 Edge 才拿得到真实页面，否则抽不到原话 → 核实不过 → 只能标未核实。
  'cursor-pricing',
  'windsurf-pricing',
  'replit-pricing',
  'grammarly-plans',
  'otter-pricing',
  'fireflies-pricing',
  'zoom-pricing',
  'slack-pricing',
  'feishu-cn-pricing',
  'microsoft-365-plans',
  'adobe-firefly',
  'tabnine-pricing',
  'sourcegraph-pricing',
  'codeium-pricing',
  'lingma-home',
  'trae-cn-home',
])

/**
 * 直连（不走代理）的信源：都在国内，经代理反而绕地球一圈变慢或不通。
 * 其余渲染源默认走本机代理——openai/groq/cursor/grok 这类站在国内直连会被 TLS 阻断。
 */
export const RENDER_DIRECT_SLUGS: ReadonlySet<string> = new Set([
  'zhipu-pricing',
  'lingma-home',
  'trae-cn-home',
  'feishu-cn-pricing',
])

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/** 给任意 Promise 加超时上限：超时返回 null，不让一条死站把整轮拖住（实测 cursor 单站卡过 449 秒）。 */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, sleep(ms).then(() => null as T | null)])
}

/**
 * 本机代理地址。
 *
 * 为什么需要：cursor.com/pricing 308 跳到 grok.com，grok.com 的 TLS 在本机直连被阻断
 * （curl exit 35），而经本机代理能拿到 403（Cloudflare 指纹拦截）——真 Edge 带完整浏览器
 * 指纹再过这一层才拿得到页面。国内站（智谱/灵码/Trae）直连更快，调用方传 direct 跳过代理。
 */
function resolveRenderProxy(): string | null {
  const explicit = process.env.IHUI_RENDER_PROXY
  if (explicit !== undefined) return explicit.trim() || null
  const envProxy =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy
  if (envProxy && envProxy.trim()) return envProxy.trim()
  return 'http://127.0.0.1:7897'
}

/**
 * 进程生命周期内只跑一次：清掉上一场崩溃留下的无头 Edge 与临时 profile。
 *
 * 不这样做的话，残留 Edge 会一直攥着内存（headless 一份 6–10 个进程），
 * 一天下来能堆出上百个；而且它们的临时目录会把 D 盘啃掉。
 */
let swept = false
function sweepStaleProfilesOnce(): void {
  if (swept) return
  swept = true
  try {
    execFileSync(
      'C:/Program Files/PowerShell/7/pwsh.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | Where-Object { $_.CommandLine -like '*render-profiles*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
      ],
      { windowsHide: true, stdio: 'ignore', timeout: 20_000 },
    )
  } catch {
    /* 清不掉就继续，单次任务不受影响 */
  }
  try {
    if (existsSync(PROFILE_ROOT)) {
      for (const d of readdirSync(PROFILE_ROOT)) {
        try {
          rmSync(join(PROFILE_ROOT, d), { recursive: true, force: true })
        } catch {
          /* 删不掉留给下一轮 */
        }
      }
    }
  } catch {
    /* 目录不可读就跳过 */
  }
}

/** 本机 Edge 可执行文件。 */
function resolveEdge(): string | null {
  const cands = [
    process.env.IHUI_EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].filter(Boolean) as string[]
  return cands.find((p) => existsSync(p)) ?? null
}

/** 项目 node_modules 里 pnpm 装出来的 playwright 入口。 */
function resolvePlaywright(): string | null {
  const envPath = process.env.IHUI_PLAYWRIGHT_PATH
  if (envPath && existsSync(envPath)) return envPath

  const roots = [
    process.env.IHUI_PROJECT_ROOT,
    process.env.IHUI_API_ROOT ? join(process.env.IHUI_API_ROOT, '..', '..') : null,
    process.cwd(),
    join(process.cwd(), '..', '..'),
    'D:/IHUI-AI-free-tokens-20261130',
    'C:/IHUI-AI-deploy2',
  ].filter(Boolean) as string[]

  for (const root of roots) {
    const pnpm = join(root, 'node_modules', '.pnpm')
    if (!existsSync(pnpm)) continue
    for (const d of readdirSync(pnpm).filter((x) => /^playwright@\d/.test(x))) {
      const entry = join(pnpm, d, 'node_modules', 'playwright', 'index.mjs')
      if (existsSync(entry)) return entry
    }
  }
  return null
}

/** 杀掉整个 Edge 进程树（主进程 + 渲染 / GPU / 网络子进程）。 */
function killTree(pid: number | null): void {
  if (!pid) return
  // 用绝对路径：后台进程的 PATH 不一定带 System32，相对名会静默失败，
  // 残留的无头 Edge 一天能堆出上百个（2026-12-01 实测 28 个）。
  const taskkill = 'C:/Windows/System32/taskkill.exe'
  try {
    execFileSync(taskkill, ['/PID', String(pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
      timeout: 8_000,
    })
  } catch (e) {
    // 进程可能已经自己退了；真失败要留痕，否则只能看着内存被啃。
    const msg = e instanceof Error ? e.message : String(e)
    if (!msg.includes('not found') && !msg.includes('找不到') && !msg.includes('没有找到')) {
      console.error('[free-tokens-render] taskkill 失败: ' + msg.slice(0, 200))
    }
  }
}

/**
 * 起一个无头 Edge，等它把调试端口写进 DevToolsActivePort，再用 CDP 接管。
 *
 * 为什么不直接用 playwright 的 launch：本机 Edge 是系统自带那条，Playwright 自带的
 * chromium 没下载过；走 OS 直启 + connectOverCDP 与代领执行器同一套路径，行为已验证。
 */
/** Playwright CDP 接管后的最小形状：只声明本文件真正用到的方法，不引整包类型。 */
interface RenderPage {
  goto: (url: string, opts: { waitUntil: string; timeout: number }) => Promise<unknown>
  waitForLoadState: (state: string, opts?: { timeout?: number }) => Promise<void>
  content: () => Promise<string>
  close: () => Promise<void>
}
interface RenderContext {
  newPage: () => Promise<RenderPage>
}
interface RenderBrowser {
  close: () => Promise<void>
  contexts: () => RenderContext[]
  newContext: () => Promise<RenderContext>
  /** 只有 CDP 接管出来的 browser 才有这层；非 CDP 场景自动跳过。 */
  newBrowserCDPSession?: () => Promise<{ send: (method: string) => Promise<unknown> }>
}

async function launchHeadlessEdge(
  chromium: { connectOverCDP: (url: string) => Promise<unknown> },
  edge: string,
  profileDir: string,
  proxy: string | null,
): Promise<{ browser: RenderBrowser; ctx: RenderContext; pid: number | null }> {
  if (!existsSync(profileDir)) mkdirSync(profileDir, { recursive: true })
  const portFile = join(profileDir, 'DevToolsActivePort')
  // 上一轮残留的端口文件会让这次读到旧端口，先删。
  try {
    rmSync(portFile, { force: true })
  } catch {
    /* 删不掉就当没有 */
  }

  const child = spawn(
    edge,
    [
      `--user-data-dir=${profileDir}`,
      '--remote-debugging-port=0',
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      ...(proxy ? [`--proxy-server=${proxy}`] : []),
      '--disable-extensions',
      '--disable-background-networking',
      '--mute-audio',
      '--hide-scrollbars',
      '--window-size=1440,1000',
      'about:blank',
    ],
    // windowsHide 只藏控制台窗口；--headless=new 下 Edge 本身不出窗口，桌面零打扰。
    { detached: true, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true },
  )
  let stderrTail = ''
  child.stderr?.on('data', (d) => {
    stderrTail = (stderrTail + d.toString()).slice(-2_000)
  })
  child.unref()

  const deadline = Date.now() + EDGE_BOOT_TIMEOUT_MS
  while (Date.now() < deadline) {
    await sleep(400)
    if (!existsSync(portFile)) continue
    const port = Number((readFileSync(portFile, 'utf8').split('\n')[0] ?? '').trim())
    if (!Number.isInteger(port) || port <= 0) continue
    try {
      const browser = (await chromium.connectOverCDP(`http://127.0.0.1:${port}`)) as RenderBrowser
      const ctx = browser.contexts()[0] ?? (await browser.newContext())
      return { browser, ctx, pid: child.pid ?? null }
    } catch (e) {
      // 端口文件先落、调试服务后 ready 是常态，留 3 秒余量重试。
      if (Date.now() > deadline - 3_000) throw e
    }
  }
  killTree(child.pid ?? null)
  throw new Error(
    `Edge 无头实例未在 ${EDGE_BOOT_TIMEOUT_MS}ms 内开放调试端口：${stderrTail.trim().slice(-500) || '（无输出）'}`,
  )
}

/** 串行队列：一次只跑一个渲染任务。 */
let chain: Promise<unknown> = Promise.resolve()

/**
 * 用真浏览器渲染一个页面，返回渲染后的 HTML。
 * 失败返回 null（调用方应退回静态抓取），不抛异常。
 */
export async function fetchHtmlRendered(
  url: string,
  opts: { settleMs?: number; timeoutMs?: number; direct?: boolean; overallMs?: number } = {},
): Promise<string | null> {
  const run = async (): Promise<string | null> => {
    sweepStaleProfilesOnce()
    const pwPath = resolvePlaywright()
    const edge = resolveEdge()
    if (!pwPath || !edge) return null

    let mod: { chromium: { connectOverCDP: (u: string) => Promise<unknown> } }
    try {
      mod = (await import(pathToFileURL(pwPath).href)) as typeof mod
    } catch {
      return null
    }

    const holder: {
      browser?: RenderBrowser
      pid?: number | null
      profileDir?: string
    } = {}
    // 每次用全新的 profile 目录：共用一个目录时，上一轮没收干净的 Edge 会占着
    // SingletonLock，新实例把启动参数转发给已有实例后自己退出，DevToolsActivePort
    // 永远不落盘——表现就是「45 秒没开调试端口」（2026-12-01 实测踩过）。
    const profileDir = join(PROFILE_ROOT, `r-${process.pid}-${Date.now()}`)
    holder.profileDir = profileDir
    try {
      const launched = await launchHeadlessEdge(
        mod.chromium,
        edge,
        profileDir,
        opts.direct ? null : resolveRenderProxy(),
      )
      holder.browser = launched.browser
      holder.pid = launched.pid

      const page = await launched.ctx.newPage()
      try {
        // 用 commit 而不是 domcontentloaded：cursor.com 这类站在本机直连时，
        // domcontentloaded 65 秒都不触发（重定向链 + 地域限制），整轮就白等。
        // commit 只要收到响应头就返回，正文交给下面的 networkidle + settle 去等。
        await page
          .goto(url, { waitUntil: 'commit', timeout: opts.timeoutMs ?? PAGE_TIMEOUT_MS })
          .catch((e) => {
            const msg = e instanceof Error ? e.message.slice(0, 160) : String(e)
            console.error('[free-tokens-render] goto 未完成（继续取当前 DOM）: ' + msg)
          })
        await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {})
        await sleep(opts.settleMs ?? SETTLE_MS)
        // 取 DOM 最多试三回：导航还在进行时 page.content 会抛「页面正在导航」，
        // 隔 2 秒重试一次通常就落定了。每回都带 10 秒上限，避免死站把这里挂死。
        let html = ''
        for (let attempt = 0; attempt < 3; attempt++) {
          if (attempt > 0) await sleep(2_000)
          const got = await withTimeout(page.content() as Promise<string>, 10_000)
          if (got && got.replace(/<[^>]+>/g, '').replace(/\s+/g, '').length > 300) {
            html = got
            break
          }
          if (got) html = got
        }
        return html && html.length > 0 ? html : null
      } finally {
        await page.close().catch(() => {})
      }
    } catch (e) {
      // 失败必须留痕：否则「渲染源一条都上不来」时只能看到成功计数，查不到原因。
      console.error('[free-tokens-render] ' + (e instanceof Error ? e.message : String(e)))
      return null
    } finally {
      // connectOverCDP 的 browser.close() 只断开连接，不保证关掉浏览器进程；
      // 走 CDP 的 Browser.close 才是让 Edge 自己退出，再用 taskkill 兜底。
      try {
        const session = await withTimeout(
          holder.browser?.newBrowserCDPSession?.() ?? Promise.resolve(null),
          5_000,
        )
        if (session) await withTimeout(session.send('Browser.close'), 5_000)
      } catch {
        /* 断开失败就靠下面的 taskkill */
      }
      try {
        await withTimeout(holder.browser?.close() ?? Promise.resolve(), 5_000)
      } catch {
        /* CDP 断开失败不影响结果 */
      }
      killTree(holder.pid ?? null)
      // 临时 profile 一次一删：留着只会越积越多，C 盘和 D 盘都不划算。
      // Windows 上句柄释放比进程退出晚一步，删不掉就留给下一轮清理。
      if (holder.profileDir) {
        try {
          rmSync(holder.profileDir, { recursive: true, force: true })
        } catch {
          /* 下一轮再清 */
        }
      }
    }
  }

  const next = chain.then(run, run)
  chain = next.catch(() => {})
  return next
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
