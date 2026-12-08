// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代领执行器自测（2026-12-01 立）。
 *
 * 解决的正是上一版最大的验证缺口：真实链路必须有人扫码才能往下走，
 * 「扫码之后自动继续 → 点按钮 → 看到密钥 → 判成功」这几段从来没被跑过。
 *
 * 做法：起一个本地假站点，把「登录墙 → 页面自己跳转（等价于人扫完码）→
 * 点创建按钮 → 出现密钥 → 判成功」在真 Edge 上跑一遍，
 * 用的是执行器同一套 detectHumanWall / detectSuccess / runStep / isOfficial。
 *
 * 跑法（在 apps/api 下）：
 *   node src/jobs/free-token-claim-selftest.mjs
 * 全绿返回 0，任何一条红返回 1。全程 headless，不弹窗。
 *
 * 它不连数据库、不读真实配方、不发任何外网请求。
 */

import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'

import { isOfficial, urlProbeHit, detectHumanWall, detectSuccess, runStep, runStepWithRecovery } from './free-token-claim-page.mjs'

// 从 apps/api/src/jobs/ 上溯四级到仓库根（node_modules 在根上）。
const ROOT = new URL('../../../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

/** 定位 playwright 入口（版本号会变，扫 .pnpm）。 */
function resolvePlaywright() {
  const envPath = process.env.IHUI_PLAYWRIGHT_PATH
  if (envPath && existsSync(envPath)) return envPath
  const pnpm = join(ROOT, 'node_modules', '.pnpm')
  if (!existsSync(pnpm)) return null
  for (const d of readdirSync(pnpm)) {
    if (!d.startsWith('playwright@')) continue
    const p = join(pnpm, d, 'node_modules', 'playwright', 'index.mjs')
    if (existsSync(p)) return p
  }
  return null
}

/** 定位 Edge。 */
function resolveEdge() {
  const envPath = process.env.IHUI_EDGE_PATH
  if (envPath && existsSync(envPath)) return envPath
  for (const p of [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ]) {
    if (existsSync(p)) return p
  }
  return null
}

/** 假站点：/login 三秒后自己跳 /console；/console 点按钮后出现密钥。 */
function startFakeVendor() {
  const html = (body) =>
    `<!doctype html><html><head><meta charset="utf-8"><title>假厂商控制台</title></head><body>${body}</body></html>`

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    res.setHeader('content-type', 'text/html; charset=utf-8')

    if (url.pathname === '/login') {
      // 模拟登录墙：有二维码占位 + 提示语；三秒后假装「人扫完码」，页面自己跳走。
      res.end(
        html(`
          <h1>统一登录</h1>
          <div id="qr">请扫码登录</div>
          <p>还没有账号？立即注册</p>
          <script>setTimeout(function(){ location.href = '/console' }, 3000)</script>
        `),
      )
      return
    }

    if (url.pathname === '/console') {
      res.end(
        html(`
          <h1>API 控制台</h1>
          <button id="create-key">创建 API 密钥</button>
          <div id="key-slot"></div>
          <script>
            document.getElementById('create-key').addEventListener('click', function () {
              setTimeout(function () {
                var d = document.createElement('div')
                d.id = 'key'
                d.textContent = 'sk-selftest-0123456789abcdef'
                document.getElementById('key-slot').appendChild(d)
              }, 1500)
            })
          </script>
        `),
      )
      return
    }

    if (url.pathname === '/console/login-history') {
      // 反例专用：URL 里带 login，但页面上没有任何登录墙。
      res.end(html('<h1>登录记录</h1><div id="ok">最近登录：3 次</div>'))
      return
    }

    if (url.pathname === '/wall') {
      // 人工墙专用：正文里带关键词。
      res.end(html('<h1>安全校验</h1><p>请输入验证码完成验证</p>'))
      return
    }

    // 真实控制台第一次进去常常只有骨架屏，刷新一次才有内容。
    // 这里用 cookie 区分「首访」与「重载」：首访不给按钮并种 cookie，重载时给。
    if (url.pathname === '/console/lazy') {
      const cookie = req.headers.cookie || ''
      if (!/\blazy=1\b/.test(cookie)) {
        res.setHeader('set-cookie', 'lazy=1; Path=/')
        res.end(html('<h1>API 控制台</h1><div id="skeleton">加载中…</div>'))
        return
      }
      res.end(
        html('<h1>API 控制台</h1><button id="create-key">创建 API 密钥</button><div id="key-slot"></div>'),
      )
      return
    }

    if (url.pathname === '/console/empty') {
      res.end(html('<h1>API 控制台</h1><div id="skeleton">一直没渲染出来</div>'))
      return
    }

    // 重载把登录态弄丢：重载后跳回 /login，执行器必须如实回报 hitLoginWall。
    if (url.pathname === '/console/relogin') {
      const cookie = req.headers.cookie || ''
      if (!/\brelogin=1\b/.test(cookie)) {
        res.setHeader('set-cookie', 'relogin=1; Path=/')
        res.end(html('<h1>API 控制台</h1>'))
        return
      }
      res.end(html('<h1>会话已过期</h1><script>location.href="/login"</script>'))
      return
    }

    res.statusCode = 404
    res.end(html('<h1>404</h1>'))
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({ server, base: `http://127.0.0.1:${port}` })
    })
  })
}

const results = []
function check(name, pass, detail) {
  results.push({ name, pass, detail: String(detail ?? '') })
  console.info(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`)
}

async function main() {
  const pwPath = resolvePlaywright()
  const edge = resolveEdge()
  if (!pwPath) throw new Error('找不到 playwright')
  if (!edge) throw new Error('找不到 Edge')

  const { server, base } = await startFakeVendor()
  const { chromium } = await import(pathToFileURL(pwPath).href)
  const browser = await chromium.launch({ executablePath: edge, headless: true })
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()

  /** 与执行器里 loginBlocked 同构：URL 探针（段级）+ 二维码元素可见。 */
  const loginBlocked = async () => {
    if (urlProbeHit(page.url(), ['login', 'account.siliconflow'])) return true
    try {
      return await page.locator('#qr').first().isVisible({ timeout: 800 })
    } catch {
      return false
    }
  }

  /** 等页面自己走过去，等价于「人扫完码，页面跳到了控制台」。 */
  const waitForCleared = async (maxMs) => {
    const deadline = Date.now() + maxMs
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1200))
      if (!(await loginBlocked())) return 'cleared'
    }
    return 'timeout'
  }

  try {
    // ---------- 1. 官方域名校验 ----------
    check('官方域名：硅基流动', isOfficial('https://account.siliconflow.cn/zh/login'))
    check('官方域名：MiniMax 国内站', isOfficial('https://platform.minimax.cn/console/home'))
    check('官方域名：腾讯云', isOfficial('https://cloud.tencent.com/act/pro/tokenhub'))
    check('非官方域名被拒', !isOfficial('http://127.0.0.1:1234/login'), '本地假站点本身必须判否')
    check('钓鱼子域名被拒', !isOfficial('https://siliconflow.cn.evil.com/login'))

    // ---------- 2. 登录墙命中 ----------
    await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForTimeout(1200)
    const atWall = await loginBlocked()
    check('撞到登录墙：判定为未登录', atWall === true, page.url())

    // ---------- 3. 页面自己过去（= 人扫完码） ----------
    const gate = await waitForCleared(20_000)
    check('扫码后页面自己跳过登录墙', gate === 'cleared', `gate=${gate} url=${page.url()}`)

    // ---------- 4. 执行一步：点按钮 ----------
    const clickRes = await runStep(page, {
      action: 'click',
      label: '点创建密钥',
      candidates: ['#create-key', 'button:has-text("创建")'],
    })
    check('runStep 点击可用', clickRes.ok === true, clickRes.detail)

    // ---------- 5. 成功判据：页面元素 ----------
    const okByEl = await detectSuccess(
      page,
      { success: { candidates: ['#key'] }, loginWall: { urlIncludes: ['/login'] } },
      loginBlocked,
    )
    check('成功判据：密钥元素出现', okByEl === true, page.url())

    // ---------- 6. 反例：URL 带 login 但无登录墙，不该被误杀 ----------
    await page.goto(`${base}/console/login-history`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForTimeout(800)
    const okByUrl = await detectSuccess(
      page,
      { success: { urlIncludes: ['/console'] }, loginWall: { urlIncludes: ['/login'] } },
      loginBlocked,
    )
    check('URL 含 login 的正常成功页不再被误杀', okByUrl === true, page.url())

    // ---------- 7. 反向：navigate 到非官方域名必须被拒 ----------
    const navRes = await runStep(page, { action: 'navigate', url: 'http://evil.example/steal' })
    check('navigate 拒绝非官方地址', navRes.ok === false, navRes.detail)

    // ---------- 8. 人工墙关键词 ----------
    await page.goto(`${base}/wall`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForTimeout(600)
    const wall = await detectHumanWall(page, ['验证码', '实名认证', '绑定银行卡'])
    check('人工墙关键词命中', wall === '验证码', `命中=${wall}`)

    // ---------- 9. 重载重试：首访缺元素，刷新后成功 ----------
    await page.goto(`${base}/console/lazy`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForTimeout(500)
    const rec = await runStepWithRecovery(page, {
      action: 'click',
      label: '点创建密钥',
      candidates: ['#create-key', 'text=创建 API 密钥'],
      timeoutMs: 3000,
    })
    check(
      '重载后重试：首次缺元素、刷新后成功',
      rec.ok === true && rec.recovered === true,
      `ok=${rec.ok} recovered=${rec.recovered} detail=${rec.detail} 首次=${rec.firstDetail ?? '-'}`,
    )

    // ---------- 10. 重载后仍找不到：如实失败，不假装成功 ----------
    await page.goto(`${base}/console/empty`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForTimeout(500)
    const rec2 = await runStepWithRecovery(page, {
      action: 'click',
      label: '找一个不存在的按钮',
      candidates: ['text=这个按钮不存在'],
      timeoutMs: 2500,
    })
    check(
      '重载后仍找不到：如实返回失败',
      rec2.ok === false && rec2.recovered === true,
      `ok=${rec2.ok} recovered=${rec2.recovered}`,
    )

    // ---------- 11. 重载后回到登录墙：必须报 hitLoginWall ----------
    await page.goto(`${base}/console/relogin`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await page.waitForTimeout(500)
    const rec3 = await runStepWithRecovery(
      page,
      {
        action: 'click',
        label: '重载后应该回到登录页',
        candidates: ['text=创建 API 密钥'],
        timeoutMs: 2500,
      },
      { loginWallCheck: async () => urlProbeHit(page.url(), ['login']) },
    )
    check(
      '重载后回到登录墙：如实回报 hitLoginWall',
      rec3.ok === false && rec3.hitLoginWall === true,
      `hit=${rec3.hitLoginWall} url=${page.url()}`,
    )
  } finally {
    await ctx.close().catch(() => {})
    await browser.close().catch(() => {})
    server.close()
  }

  const failed = results.filter((r) => !r.pass)
  console.info(`\n合计 ${results.length} 条，通过 ${results.length - failed.length}，失败 ${failed.length}`)
  if (failed.length) process.exit(1)
}

main().catch((e) => {
  console.error(`自测异常: ${e.stack ?? e.message}`)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
