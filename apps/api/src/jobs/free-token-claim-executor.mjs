// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度代领执行器（2026-12-01 立）。
 *
 * 这是一个**独立进程**，由 api 在收到「让 AI 帮我领」请求时拉起，跑完即退。
 *
 * ## 为什么是独立进程而不是塞进 api
 *
 * 它要开一个有头浏览器窗口、可能要等人扫码 5 分钟。放在 api 进程里，
 * 一次代领就把整个 api 的事件循环拖住，而且浏览器崩溃会连累服务。
 * 独立进程还有个附带好处：进程被杀就是最干净的取消，不用写回收逻辑。
 *
 * ## 它不读数据库里的配方
 *
 * 配方由 api 侧校验后连同 runId 一起塞进 payload。这里只负责「照单执行」，
 * 不接受任何运行时新增的步骤或地址——否则这条链路就成了任意网页的点击器。
 * 所有地址在执行前还会再过一次官方域名校验（双保险，防 payload 被篡改）。
 *
 * ## 四个停点，一个都不许绕
 *
 * 1. 登录墙 → `needs_login`：把窗口留着，等人扫码，等到了自动往下走；
 * 2. 人工墙（验证码/实名/绑卡）→ `needs_human`：同样留窗口等人做完；
 * 3. 步骤失败 → `failed`：写清是哪一步、找不到什么，方便照着改配方；
 * 4. 总超时 → `failed`：不让一个卡死的窗口永远占着 profile 锁。
 *
 * 心跳每 30 秒一次：执行器被强杀时没有任何回调，只能靠心跳停更让 api 判死。
 */

import { existsSync, readdirSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn, execFileSync } from 'node:child_process'

import postgres from 'postgres'

// 页面动作层（登录墙判定 / 成功判据 / 单步执行 / 官方域名校验）拆到独立模块：
// 那边能被 selftest 在本地假页面上真跑一遍，这里只负责装配与状态机。
import {
  isOfficial,
  urlProbeHit,
  waitForPageSettled,
  detectHumanWall,
  detectSuccess,
  isBrokenPage,
  runStepWithRecovery,
} from './free-token-claim-page.mjs'

/** 定位 playwright 的入口文件：版本号会变，所以扫 `.pnpm` 目录而不是写死。 */
function resolvePlaywright() {
  const envPath = process.env.IHUI_PLAYWRIGHT_PATH
  if (envPath && existsSync(envPath)) return envPath

  const roots = [
    process.env.IHUI_PROJECT_ROOT,
    process.env.IHUI_API_ROOT ? join(process.env.IHUI_API_ROOT, '..', '..') : null,
    process.cwd(),
    join(process.cwd(), '..', '..'),
    'D:/IHUI-AI-free-tokens-20261130',
    'C:/IHUI-AI-deploy2',
  ].filter(Boolean)

  for (const root of roots) {
    const pnpm = join(root, 'node_modules', '.pnpm')
    if (!existsSync(pnpm)) continue
    const dirs = readdirSync(pnpm).filter((d) => /^playwright@\d/.test(d))
    for (const d of dirs) {
      const entry = join(pnpm, d, 'node_modules', 'playwright', 'index.mjs')
      if (existsSync(entry)) return entry
    }
  }
  return null
}

/** Edge 可执行文件：Chromium 内核自带调试能力，且本机一定有，不必另下浏览器。 */
function resolveEdge() {
  const cands = [
    process.env.IHUI_EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].filter(Boolean)
  return cands.find((p) => existsSync(p)) ?? null
}

/**
 * 启动一个**用户看得见**的 Edge，再用 CDP 接管。
 *
 * 为什么不用 playwright 的 launchPersistentContext：本机实测它拉起的窗口
 * 不出现在桌面可见窗口列表里（进程活着、页面也加载完了，但用户一个像素
 * 都看不到），扫码这一步直接废掉。改成「OS 直启 + connectOverCDP」之后，
 * 窗口就是一次正常的打开浏览器，会自己抢到前台——这点是实测出来的，
 * 不是推测：同样参数用 Start-Process 启动立刻出现在窗口列表第 2 位。
 *
 * 返回 { browser, ctx, page, pid }；pid 用于收尾时杀掉整个进程树。
 */
async function launchEdgeWithCdp(chromium, edge, profileDir, entryUrl) {
  if (!existsSync(profileDir)) mkdirSync(profileDir, { recursive: true })
  const portFile = join(profileDir, 'DevToolsActivePort')
  // 上一次残留的端口文件会让这次读到旧端口，先删掉。
  try {
    rmSync(portFile, { force: true })
  } catch {
    /* 删不掉就当没有 */
  }

  logLine('启动 Edge（OS 直启，窗口可见）')
  const child = spawn(
    edge,
    [
      `--user-data-dir=${profileDir}`,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      // 不写 --start-maximized：这个 profile 一旦记住过屏幕外的窗口位置，
      // Edge 会原样恢复成 -21333 那种负坐标、107x19 的极窄窗口，页面几乎没有
      // 渲染区，随后自己退出——实测就是这样丢了两次运行。显式给位置和尺寸。
      '--window-position=0,0',
      '--window-size=1440,900',
      // 代领目标全是国内官方域（cloud.siliconflow.cn / console.cloud.tencent.com /
      // platform.minimax.cn），直连最稳。本机若开着 Clash 这类代理，规则一旦把
      // 这些域甩到坏节点，OAuth 跳转就会变成 chrome-error 错误页——实测 MiniMax
      // 就是这样"登录成功"了一秒又崩掉。Edge 直连不受系统代理影响。
      '--no-proxy-server',
      // 不在这里带 entryUrl：Edge 会把 URL 和 Playwright 随后的 goto 当成两次导航，
      // 结果是两个标签页都停在登录页。开一个空白页，交给下面统一 goto。
      'about:blank',
    ],
    { detached: true, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: false },
  )
  // 抓 stderr：Edge 起不来时（profile 被占、参数非法、磁盘写不下）它只在
  // stderr 里说一句，不抓就等于两眼一抹黑，只能看到「没开端口」这个结果。
  let stderrTail = ''
  child.stderr?.on('data', (d) => {
    stderrTail = (stderrTail + d.toString()).slice(-4_000)
  })
  child.unref()
  child.on('error', (e) => logLine(`Edge 进程启动失败：${e.message}`))
  child.on('exit', (code, sig) => logLine(`Edge 进程退出（code=${code} signal=${sig}）`))

  // DevToolsActivePort 内容两行：端口 + /devtools/browser/<uuid>
  // 等到 45 秒：这个 profile 冷启动实测约 14 秒，首次可能更慢（杀毒扫描），
  // 原来 20 秒在机器忙的时候会误判成「端口没开」。
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 500))
    if (!existsSync(portFile)) continue
    const port = Number(readFileSync(portFile, 'utf8').split('\n')[0].trim())
    if (!Number.isInteger(port) || port <= 0) continue
    try {
      const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
      const ctx = browser.contexts()[0] ?? (await browser.newContext())
      const page = ctx.pages()[0] ?? (await ctx.newPage())
      logLine(`CDP 已接上（port=${port}）`)
      return { browser, ctx, page, pid: child.pid ?? null }
    } catch (e) {
      // 文件先落、调试端口后 ready 是常态，留 3 秒余量重试
      if (Date.now() > deadline - 3_000) throw e
    }
  }
  throw new Error(
    `Edge 已启动但 45 秒内没开放调试端口（窗口可能被同一 profile 的残留实例接管；` +
      `Edge 侧输出：${stderrTail.trim().slice(-800) || '（无）'}）`,
  )
}

/** 杀掉整个 Edge 进程树（主进程 + 渲染/GPU/网络等子进程）。 */
function killEdgeTree(pid) {
  if (!pid) return
  try {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
  } catch {
    /* 已经自己退了 */
  }
}

/**
 * 清掉还占着同一个 user-data-dir 的残留 Edge。
 *
 * 上一场任务被强杀（或用户直接关掉执行器进程）时，Edge 是独立进程、不会跟着死；
 * 下一次拿同一个 profile 再起，会连不上调试端口，表现就是「窗口没反应」。
 * 按 profile 路径精确匹配，只杀我们自己那份，不碰用户日常用的 Edge。
 */
function killStaleProfileEdge(profileDir) {
  // 连 --type= 的子进程一起杀：只杀主进程会留下渲染/网络子进程，
  // 它们还攥着 profile 的 SingletonLock，新起的 Edge 认为「已有实例」，
  // 把参数转发过去就退出，DevToolsActivePort 永远不落盘——表现就是
  // 「Edge 已启动但没开调试端口」，实测踩过两次。
  //
  // powershell 一律走绝对路径：api 是隐藏控制台 + 精简环境拉起的，
  // 只写 'powershell.exe' 依赖 PATH，解析不到就 ENOENT 被 catch 吞掉，
  // 结果一个进程都没杀、还什么都看不见。
  const PS = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
  const runPs = (script, timeout) => {
    try {
      return execFileSync(PS, ['-NoProfile', '-NonInteractive', '-Command', script], {
        windowsHide: true,
        timeout,
        encoding: 'utf8',
      }).trim()
    } catch (e) {
      return `__ERR__ ${e.message}`
    }
  }
  const aliveCount = () =>
    runPs(
      `@(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${profileDir}*' }).Count`,
      20_000,
    )
  const killAll = () =>
    runPs(
      `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${profileDir}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
      20_000,
    )

  logLine(`残留 Edge 检查：${aliveCount()}`)
  for (let i = 0; i < 4; i++) {
    killAll()
    if (aliveCount() === '0') break
  }
  logLine(`残留 Edge 清理后：${aliveCount()}`)
  for (const name of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try {
      rmSync(join(profileDir, name), { force: true })
    } catch {
      /* 删不掉不影响后续判断，端口开不开才是判据 */
    }
  }
}

function nowIso() {
  return new Date().toISOString()
}

function decodePayload() {
  const raw = process.argv[2]
  if (!raw) throw new Error('缺少 payload 参数')
  return JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))
}

function logLine(s) {
  process.stdout.write(`[claim] ${s}\n`)
}

async function main() {
  const payload = decodePayload()
  const {
    runId,
    recipeKey,
    recipe,
    databaseUrl,
    profileDir,
    maxLoginWaitMs = 600_000,
    maxHumanWaitMs = 480_000,
    totalTimeoutMs = 900_000,
    shotDir,
  } = payload

  if (!runId || !recipe || !databaseUrl) throw new Error('payload 缺少 runId/recipe/databaseUrl')
  if (!isOfficial(recipe.entryUrl)) throw new Error(`入口地址不在官方域名内，拒绝执行: ${recipe.entryUrl}`)

  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} })
  const log = []
  let stepIndex = 0
  const stepTotal = recipe.steps.length
  let finished = false

  const pushLog = (step, label, ok, detail) => {
    log.push({ at: nowIso(), step, label, ok, detail: String(detail ?? '').slice(0, 300) })
    if (log.length > 80) log.splice(0, log.length - 80)
  }

  /** 统一写状态。任何一次写库失败都不上抛：状态写不进去不该让浏览器流程崩掉。 */
  async function persist(status, patch = {}) {
    try {
      await sql`
        update free_token_claim_runs set
          status = ${status},
          step_index = ${patch.stepIndex ?? stepIndex},
          step_total = ${stepTotal},
          step_label = ${patch.stepLabel ?? null},
          needs_human_reason = ${patch.needsHumanReason ?? null},
          error = ${patch.error ?? null},
          log = ${sql.json(log)},
          browser_profile = ${profileDir},
          heartbeat_at = now(),
          updated_at = now()
        where id = ${runId}`
    } catch (e) {
      logLine(`写状态失败(${status}): ${e.message}`)
    }
  }

  async function heartbeat() {
    try {
      await sql`update free_token_claim_runs set heartbeat_at = now(), updated_at = now() where id = ${runId}`
    } catch {
      /* 心跳失败不影响主流程 */
    }
  }

  const hb = setInterval(heartbeat, 30_000)

  async function finish(status, extra = {}) {
    finished = true
    clearInterval(hb)
    await persist(status, extra)
    try {
      await sql`
        update free_token_claim_runs set
          finished_at = now(), started_at = coalesce(started_at, now()), updated_at = now()
        where id = ${runId}`
    } catch {
      /* 收尾写失败同样不上抛 */
    }
    await sql.end({ timeout: 5 }).catch(() => {})
  }

  const ctxHolder = { ctx: null, browser: null, pid: null }

  try {
    const pwPath = resolvePlaywright()
    if (!pwPath) throw new Error('找不到 playwright：请确认项目 node_modules 里已安装，或设 IHUI_PLAYWRIGHT_PATH')
    const edge = resolveEdge()
    if (!edge) throw new Error('找不到 Microsoft Edge：请确认本机已安装 Edge，或设 IHUI_EDGE_PATH')

    const { chromium } = await import(pathToFileURL(pwPath).href)

    // 上一场如果被强杀，Edge 会残留并占着同一个 user-data-dir；新进程连 CDP
    // 端口都拿不到，表现是「窗口没反应」。启动前先按 profile 路径清一次。
    killStaleProfileEdge(profileDir)
    logLine(`启动浏览器（profile=${profileDir}）`)
    const launched = await launchEdgeWithCdp(chromium, edge, profileDir, recipe.entryUrl)
    const ctx = launched.ctx
    ctxHolder.ctx = ctx
    ctxHolder.browser = launched.browser
    ctxHolder.pid = launched.pid
    const page = launched.page

    await sql`update free_token_claim_runs set started_at = coalesce(started_at, now()) where id = ${runId}`

    // ---------- 打开入口 ----------
    stepIndex = 0
    await persist('running', { stepLabel: `正在打开 ${recipe.entryUrl}` })
    await page.goto(recipe.entryUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    // 不能固定等 2.5 秒就判：MiniMax 是页面加载后由 JS 自己跳登录页，
    // 跳慢一点就会被判成「已登录」，后面点控制台必然点空。等 URL 稳定再说。
    await waitForPageSettled(page)
    pushLog(0, '打开官方页', true, page.url())

    // ---------- 登录墙 ----------
    const loginBlocked = async () => {
      // 用段级匹配而不是裸子串：硅基流动配方写的是 `login`，而控制台有
      // `/console/login-history` 这种带 login 的正常页面，裸子串会把它们判成
      // 「还在登录墙」。规则见 free-token-claim-page.mjs 的 urlProbeHit。
      if (urlProbeHit(page.url(), recipe.loginWall.urlIncludes)) return true
      for (const sel of recipe.loginWall.candidates ?? []) {
        try {
          if (await page.locator(sel).first().isVisible({ timeout: 1500 })) return true
        } catch {
          /* 选择器不匹配就当没命中 */
        }
      }
      return false
    }

    // ---------- 停在某个「只能人做」的地方 ----------
    /**
     * 等一个人在窗口里把事做完。
     *
     * 三个出口：页面自己过去了（轮询返回 false）、人在面板点了「继续」、窗口被关掉。
     * 中间那个出口不能省：实名认证在不少站是一块常驻横幅，人做完了字还在，
     * 只靠页面轮询会把「人已经做完」误判成超时。
     */
    const waitForGate = async (poll, maxMs, origin) => {
      const deadline = Date.now() + maxMs
      const since = new Date(origin).toISOString()
      let emptyTimes = 0
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 3000))
        if (!(await poll())) return 'cleared'
        try {
          const [row] = await sql`
            select resume_requested_at from free_token_claim_runs where id = ${runId}`
          if (row?.resume_requested_at && new Date(row.resume_requested_at).getTime() >= new Date(since).getTime()) {
            logLine('收到「我已经处理好了」信号，继续')
            return 'resumed'
          }
        } catch {
          /* 查不到信号不算错误，继续按页面状态判断 */
        }
        // CDP 连接下浏览器被关掉时 pages() 会抛异常，别让这句把流程带崩。
        // 而且要连续几次都空才算「窗口被关」：页面崩了之后浏览器会自己重开一个，
        // 单次归零就判死会把「崩一下又回来」误判成「用户关了窗口」。
        let alive = 0
        try {
          alive = ctx.pages().length
        } catch {
          alive = 0
        }
        if (alive === 0) {
          emptyTimes += 1
          if (emptyTimes >= 3) {
            logLine('窗口连续三次探测为空，判定浏览器已退出')
            return 'closed'
          }
        } else {
          emptyTimes = 0
        }
      }
      return 'timeout'
    }

    if (await loginBlocked()) {
      pushLog(0, '撞到登录墙', true, page.url())
      logLine('停在登录墙，等用户扫码')
      await persist('needs_login', { needsHumanReason: recipe.loginWall.hint })
      const gate = await waitForGate(() => loginBlocked(), maxLoginWaitMs, Date.now())
      if (gate === 'closed') {
        // 与超时分开报：前者是窗口没了（崩溃或被关），后者是人一直没扫。
        // 混成一句「等了 10 分钟」会让排查方向完全错。
        await finish('failed', { error: '浏览器窗口在登录完成前就消失了（进程退出或被手动关闭），请重新发起一次' })
        return
      }
      if (gate === 'timeout') {
        await finish('failed', { error: `等了 ${Math.round(maxLoginWaitMs / 60_000)} 分钟仍没完成登录` })
        return
      }
      if (await isBrokenPage(page)) {
        // 登录墙消失不等于登录成功：跳转失败会落到 chrome-error 错误页。
        // 不加这一条，错误页会被当成"已登录"，接着一路点空还报成功（实测踩过）。
        await finish('failed', {
          error: `登录后页面变成了打不开的错误页（${page.url()}），多半是本机代理/网络栈把跳转掐了，检查代理后重新发起一次`,
        })
        return
      }
      pushLog(0, '登录完成', true, page.url())
      await page.waitForTimeout(2000)
    }

    // ---------- 逐步执行 ----------
    for (let i = 0; i < recipe.steps.length; i++) {
      const step = recipe.steps[i]
      stepIndex = i + 1
      await persist('running', { stepLabel: step.label })

      // 每步之前查一次人工墙：上一动作可能正好把验证码弹出来了
      const wallHit = await detectHumanWall(page, recipe.humanWalls)
      if (wallHit) {
        pushLog(stepIndex, '撞到人工墙', true, wallHit)
        await persist('needs_human', { needsHumanReason: `需要你亲自完成：${wallHit}` })
        const gate = await waitForGate(
          async () => Boolean(await detectHumanWall(page, recipe.humanWalls)),
          maxHumanWaitMs,
          Date.now(),
        )
        if (gate === 'closed') {
          await finish('failed', { error: `人工步骤「${wallHit}」进行时浏览器窗口消失了（进程退出或被关闭）` })
          return
        }
        if (gate === 'timeout') {
          await finish('failed', { error: `人工步骤「${wallHit}」等了 ${Math.round(maxHumanWaitMs / 60_000)} 分钟仍未完成` })
          return
        }
        pushLog(stepIndex, '人工步骤完成', true, gate === 'resumed' ? '人确认已完成' : '页面已跳过')
        await page.waitForTimeout(1500)
      }

      const result = await runStepWithRecovery(page, step, {
        loginWallCheck: async () => Boolean(await loginBlocked()),
      })
      pushLog(
        stepIndex,
        step.label,
        result.ok,
        result.recovered ? `${result.detail}（重载后成功；首次：${result.firstDetail}）` : result.detail,
      )
      if (!result.ok && !step.optional) {
        // 先留一张现场图再决定怎么收场：真实站点上「点不到」到底是改版、
        // 引导浮层还是登录态丢了，只有图能说清。截图失败不影响后续分支。
        try {
          if (shotDir) {
            mkdirSync(shotDir, { recursive: true })
            await page
              .screenshot({ path: join(shotDir, `claim-${runId}-step${stepIndex}.png`) })
              .catch(() => {})
          }
        } catch {
          /* 排查辅助，失败就算了 */
        }
        logLine(`第 ${stepIndex} 步失败现场已截图（如有）`)
        if (result.hitLoginWall) {
          await finish('failed', {
            error: `第 ${stepIndex} 步「${step.label}」重试时回到了登录页，登录态可能已失效，请重新发起一次代领`,
          })
          return
        }
        // 点不到不等于这场就废了：把窗口留给用户自己点一下，建没建成由成功判据认。
        pushLog(stepIndex, '转人工', true, result.detail)
        await persist('needs_human', {
          needsHumanReason: `第 ${stepIndex} 步「${step.label}」没点到（${result.detail}），请在窗口里手动完成这一步，完成后点「我已经处理好了」`,
        })
        const gate = await waitForGate(
          async () => Boolean(await detectSuccess(page, recipe, loginBlocked)),
          maxHumanWaitMs,
          Date.now(),
        )
        if (gate === 'closed') {
          await finish('failed', {
            error: `第 ${stepIndex} 步「${step.label}」等你手动完成时浏览器窗口消失了（进程退出或被关闭）`,
          })
          return
        }
        if (gate === 'timeout') {
          await finish('failed', {
            error: `第 ${stepIndex} 步「${step.label}」自动操作失败，等你在窗口里手动完成 ${Math.round(maxHumanWaitMs / 60_000)} 分钟仍未见到密钥`,
          })
          return
        }
        pushLog(stepIndex, '人工完成后命中成功判据', true, page.url())
        await finish('succeeded', { stepLabel: recipe.success.hint, stepIndex })
        return
      }
    }

    // ---------- 成功判定 ----------
    const ok = await detectSuccess(page, recipe, loginBlocked)
    if (ok) {
      pushLog(stepTotal + 1, '成功判据命中', true, page.url())
      await finish('succeeded', {
        stepLabel: '密钥窗口只显示这一次，复制走再用；窗口 5 分钟后自动关闭',
        stepIndex: stepTotal,
      })
      // 密钥是一次性展示，关掉就再也拿不到。留 5 分钟给用户复制；
      // 用户自己关了窗口（pages 归零）就提前收工。
      logLine('成功，窗口保留 5 分钟供复制密钥')
      const holdUntil = Date.now() + 5 * 60_000
      while (Date.now() < holdUntil) {
        await new Promise((r) => setTimeout(r, 10_000))
        let alive = 0
        try {
          alive = ctxHolder.ctx?.pages().length ?? 0
        } catch {
          alive = 0
        }
        if (alive === 0) {
          logLine('窗口已被用户关闭，提前收工')
          break
        }
      }
    } else {
      await finish('failed', {
        error: `走完了所有步骤，但没看到成功判据（${recipe.success.hint}）`,
        stepIndex: stepTotal,
      })
    }
  } catch (e) {
    logLine(`执行异常: ${e.message}`)
    await finish('failed', { error: `执行异常：${String(e.message).slice(0, 400)}` })
  } finally {
    clearInterval(hb)
    // 失败/成功都关窗；needs_login / needs_human 分支已经 return 到 finish 里，
    // 走到这里说明流程结束了，留着窗口只会让下一个任务撞 profile 锁。
    const ctx = ctxHolder.ctx
    if (ctx) {
      try {
        if (shotDir) {
          const page = ctx.pages()[0]
          if (page) {
            mkdirSync(shotDir, { recursive: true })
            await page.screenshot({ path: join(shotDir, `claim-${runId}.png`) }).catch(() => {})
          }
        }
      } catch {
        /* 截图只是排查辅助，失败不影响结论 */
      }
      // CDP 连接下 ctx.close() 只断开连接，不会关掉那个用户看得见的窗口；
      // 必须显式杀进程树，否则下一个任务会撞同一个 user-data-dir（Edge 会
      // 复用旧进程，新任务就再也拿不到自己的调试端口）。
      try {
        await ctxHolder.browser?.close().catch(() => {})
      } catch {
        /* 已断开 */
      }
      killEdgeTree(ctxHolder.pid)
    }
    if (!finished) {
      try {
        await sql.end({ timeout: 5 })
      } catch {
        /* 已关或已断开 */
      }
    }
  }
}

main().catch(async (e) => {
  logLine(`致命错误: ${e.stack ?? e.message}`)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
