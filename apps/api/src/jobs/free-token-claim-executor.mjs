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

/** 官方域名白名单：与 services/free-tokens/rules.ts 的 OFFICIAL_VENDOR_HOSTS 同源。
 *  这里复制一份而不是 import（执行器不加载 TS），单测比对两边一致。 */
const OFFICIAL_HOSTS = [
  'siliconflow.cn',
  'siliconflow.com',
  'cloud.tencent.com',
  'hunyuan.tencent.com',
  'tencent.com',
  'moonshot.cn',
  'moonshot.ai',
  'kimi.com',
  'minimaxi.com',
  'minimax.io',
  'minimax.cn',
  'bigmodel.cn',
  'zhipuai.cn',
  'z.ai',
  'volcengine.com',
  'volces.com',
  'aliyun.com',
  'alibabacloud.com',
  'dashscope.aliyuncs.com',
  'baidubce.com',
  'qianfan.baidubce.com',
  'xfyun.cn',
  'iflytek.com',
  'modelscope.cn',
  'deepseek.com',
  'openai.com',
  'anthropic.com',
  'claude.ai',
  'openrouter.ai',
  'mistral.ai',
  'groq.com',
  'together.ai',
  'fireworks.ai',
  'perplexity.ai',
  'x.ai',
  'google.com',
]

function isOfficial(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    return OFFICIAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  } catch {
    return false
  }
}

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
      '--start-maximized',
      // 不在这里带 entryUrl：Edge 会把 URL 和 Playwright 随后的 goto 当成两次导航，
      // 结果是两个标签页都停在登录页。开一个空白页，交给下面统一 goto。
      'about:blank',
    ],
    { detached: true, stdio: 'ignore', windowsHide: false },
  )
  child.unref()

  // DevToolsActivePort 内容两行：端口 + /devtools/browser/<uuid>
  const deadline = Date.now() + 20_000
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
  throw new Error('Edge 已启动但 20 秒内没开放调试端口（多半是同 profile 的旧窗口占着，先全部关掉）')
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
    await page.waitForTimeout(2500)
    pushLog(0, '打开官方页', true, page.url())

    // ---------- 登录墙 ----------
    const loginBlocked = async () => {
      const url = page.url()
      if (recipe.loginWall.urlIncludes?.some((k) => url.includes(k))) return true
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
        // CDP 连接下浏览器被关掉时 pages() 会抛异常，别让这句把流程带崩
        let alive = 0
        try {
          alive = ctx.pages().length
        } catch {
          alive = 0
        }
        if (alive === 0) return 'closed'
      }
      return 'timeout'
    }

    if (await loginBlocked()) {
      pushLog(0, '撞到登录墙', true, page.url())
      logLine('停在登录墙，等用户扫码')
      await persist('needs_login', { needsHumanReason: recipe.loginWall.hint })
      const gate = await waitForGate(() => loginBlocked(), maxLoginWaitMs, Date.now())
      if (gate === 'timeout' || gate === 'closed') {
        await finish('failed', { error: `等了 ${Math.round(maxLoginWaitMs / 60_000)} 分钟仍没完成登录` })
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
        if (gate === 'timeout' || gate === 'closed') {
          await finish('failed', { error: `人工步骤「${wallHit}」等了 ${Math.round(maxHumanWaitMs / 60_000)} 分钟仍未完成` })
          return
        }
        pushLog(stepIndex, '人工步骤完成', true, gate === 'resumed' ? '人确认已完成' : '页面已跳过')
        await page.waitForTimeout(1500)
      }

      const result = await runStep(page, step)
      pushLog(stepIndex, step.label, result.ok, result.detail)
      if (!result.ok && !step.optional) {
        await finish('failed', { error: `第 ${stepIndex} 步「${step.label}」失败：${result.detail}` })
        return
      }
    }

    // ---------- 成功判定 ----------
    const ok = await detectSuccess(page, recipe, loginBlocked)
    if (ok) {
      pushLog(stepTotal + 1, '成功判据命中', true, page.url())
      await finish('succeeded', { stepLabel: recipe.success.hint, stepIndex: stepTotal })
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

/** 页面正文命中人工墙关键词即返回命中的那个词。 */
async function detectHumanWall(page, words) {
  try {
    const text = await page.evaluate(() => (document.body ? document.body.innerText.slice(0, 4000) : ''))
    for (const w of words) {
      if (text.includes(w)) return w
    }
  } catch {
    /* 页面还在导航中，取不到正文就当没命中 */
  }
  return null
}

/** 成功判据：先排除登录墙，再看 URL 片段或页面元素。 */
async function detectSuccess(page, recipe, loginBlocked) {
  if (await loginBlocked()) return false
  const url = page.url()
  if (url.includes('login')) return false
  if (recipe.success.urlIncludes?.some((k) => url.includes(k))) return true
  for (const sel of recipe.success.candidates ?? []) {
    try {
      if (await page.locator(sel).first().isVisible({ timeout: 2000 })) return true
    } catch {
      /* 不匹配继续试下一个 */
    }
  }
  return false
}

/** 执行一步。click/fill 都按候选顺序试第一个可见的。 */
async function runStep(page, step) {
  const timeout = step.timeoutMs ?? 15_000
  try {
    if (step.action === 'navigate') {
      if (!isOfficial(step.url)) return { ok: false, detail: `拒绝进入非官方地址 ${step.url}` }
      await page.goto(step.url, { waitUntil: 'domcontentloaded', timeout })
      await page.waitForTimeout(1500)
      return { ok: true, detail: page.url() }
    }

    if (step.action === 'wait') {
      for (const sel of step.candidates ?? []) {
        try {
          await page.waitForSelector(sel, { timeout: Math.min(timeout, 10_000), state: 'visible' })
          return { ok: true, detail: `出现：${sel}` }
        } catch {
          /* 换下一个候选 */
        }
      }
      return { ok: false, detail: '候选元素都没出现' }
    }

    // click / fill：先按候选找元素
    let target = null
    let usedSelector = ''
    const deadline = Date.now() + timeout
    while (!target && Date.now() < deadline) {
      for (const sel of step.candidates ?? []) {
        try {
          const loc = page.locator(sel).first()
          if ((await loc.count()) > 0 && (await loc.isVisible())) {
            target = loc
            usedSelector = sel
            break
          }
        } catch {
          /* 选择器语法或元素暂不可用，继续下一个 */
        }
      }
      if (!target) await page.waitForTimeout(600)
    }
    if (!target) return { ok: false, detail: '候选元素都没找到' }

    if (step.action === 'click') {
      await target.click({ timeout: 8_000 }).catch(async () => {
        // 被浮层挡住时退回 DOM 点击，不用真实鼠标轨迹
        await target.evaluate((el) => el.click())
      })
      await page.waitForTimeout(1400)
      return { ok: true, detail: `点击 ${usedSelector}` }
    }

    if (step.action === 'fill') {
      await target.fill(step.value ?? '', { timeout: 8_000 })
      await page.waitForTimeout(600)
      return { ok: true, detail: `填入 ${usedSelector}` }
    }

    return { ok: false, detail: `不支持的动作 ${step.action}` }
  } catch (e) {
    return { ok: false, detail: `${step.action} 异常：${String(e.message).slice(0, 200)}` }
  }
}

main().catch(async (e) => {
  logLine(`致命错误: ${e.stack ?? e.message}`)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
