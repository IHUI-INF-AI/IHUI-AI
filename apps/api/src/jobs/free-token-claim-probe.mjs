// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代领配方只读探测（2026-12-01 立）。
 *
 * 解决的是最后一块「没有真机证据」的地方：配方里的选择器
 * （`text=微信登录`、`text=API 密钥`…）从写下来那天起，就没在真实厂商页面上核对过。
 * 选择器一旦过时，用户扫完码照样会在第二步失败，而且失败日志只会说「候选元素都没找到」，
 * 没人知道到底是页面改了还是网络抽风。
 *
 * 这个脚本做的事：拿真实配方、打开真实官方入口，**只读不点**——
 * 入口能不能通、有没有被重定向到别的站、登录墙判定是否命中、每个候选选择器
 * 在页面上到底存不存在，逐条报出来。不登录、不输入、不点任何按钮。
 *
 * 跑法（apps/api 下，配方用 tsx 导成 JSON 再喂进来）：
 *   node src/jobs/free-token-claim-probe.mjs <recipes.json>
 *
 * 退出码：入口全通返回 0；有站点打不开返回 1（选择器没命中只报 warn，不算失败）。
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { urlProbeHit, waitForPageSettled } from './free-token-claim-page.mjs'

const ROOT = new URL('../../../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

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

/** 页面正文脱敏摘要：只留前 300 字，长数字串打码（页面头部可能有手机号/单号）。 */
function safeExcerpt(text) {
  return String(text ?? '')
    .slice(0, 300)
    .replace(/\d{7,}/g, '‹数字已打码›')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 逐个试候选选择器，返回命中的那几个。 */
async function probeSelectors(page, candidates) {
  const hit = []
  const miss = []
  for (const sel of candidates ?? []) {
    try {
      if (await page.locator(sel).first().isVisible({ timeout: 2500 })) hit.push(sel)
      else miss.push(sel)
    } catch {
      miss.push(sel)
    }
  }
  return { hit, miss }
}

async function probeOne(page, recipe) {
  const started = Date.now()
  let status = 0
  let err = ''
  let finalUrl = recipe.entryUrl

  try {
    const resp = await page.goto(recipe.entryUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 })
    status = resp?.status() ?? 0
    // 等 URL 稳定而不是固定等 2.5 秒：MiniMax 的登录跳转是前端 JS 触发的，
    // 固定等待会把它读成「没跳」，整条探测就变成假阴性。
    await waitForPageSettled(page)
    finalUrl = page.url()
  } catch (e) {
    err = String(e.message ?? e).slice(0, 200)
  }

  const title = await page.title().catch(() => '')
  const bodyText = await page.evaluate(() => (document.body ? document.body.innerText : '')).catch(() => '')

  // 登录墙：与执行器同一套判定
  const wallByUrl = urlProbeHit(finalUrl, recipe.loginWall.urlIncludes)
  const wallSel = await probeSelectors(page, recipe.loginWall.candidates ?? [])
  const atLoginWall = wallByUrl || wallSel.hit.length > 0

  // 配方里所有步骤与成功判据的候选，逐个核对是否存在（只读，不点）。
  //
  // 只在「没有停在登录墙」时才核对：登录页上当然没有控制台里的「API 密钥」「创建密钥」，
  // 在登录页探这些必然 0 命中——那是假警报，会淹没真问题（比如这次抓到的 text=QQ登录）。
  const stepProbes = []
  if (!atLoginWall) {
    for (const step of recipe.steps ?? []) {
      if (step.action === 'navigate') continue
      const r = await probeSelectors(page, step.candidates ?? [])
      stepProbes.push({ skipped: false, label: step.label, action: step.action, hit: r.hit, miss: r.miss })
    }
    for (const step of recipe.steps ?? []) {
      if (step.action !== 'navigate') continue
      stepProbes.push({ skipped: true, label: step.label, action: 'navigate', hit: [], miss: [] })
    }
  }
  const successSel = atLoginWall
    ? { hit: [], miss: [], skipped: true }
    : { ...(await probeSelectors(page, recipe.success?.candidates ?? [])), skipped: false }

  return {
    key: recipe.key,
    provider: recipe.provider,
    entryUrl: recipe.entryUrl,
    finalUrl,
    status,
    err,
    durationMs: Date.now() - started,
    title,
    excerpt: safeExcerpt(bodyText),
    atLoginWall,
    wallByUrl,
    wallSelectors: wallSel,
    stepProbes,
    successSelectors: successSel,
  }
}

async function main() {
  const recipesPath = process.argv[2]
  if (!recipesPath || !existsSync(recipesPath)) {
    console.error('用法: node free-token-claim-probe.mjs <recipes.json>')
    process.exit(2)
  }
  const recipes = JSON.parse(readFileSync(recipesPath, 'utf8'))

  const pwPath = resolvePlaywright()
  const edge = resolveEdge()
  if (!pwPath) throw new Error('找不到 playwright')
  if (!edge) throw new Error('找不到 Edge')

  const { chromium } = await import(pathToFileURL(pwPath).href)
  const browser = await chromium.launch({ executablePath: edge, headless: true })
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    // 不伪装 UA：我们要看的就是普通用户拿到的那一页
  locale: 'zh-CN',
  })

  const reports = []
  try {
    for (const recipe of recipes) {
      const page = await ctx.newPage()
      try {
        const r = await probeOne(page, recipe)
        reports.push(r)
        const ok = r.status >= 200 && r.status < 400 && !r.err
        console.info(`\n===== ${recipe.provider}（${recipe.key}）=====`)
        console.info(`入口       ${r.entryUrl}`)
        console.info(`最终地址   ${r.finalUrl}${r.finalUrl !== r.entryUrl ? '  ← 发生过跳转' : ''}`)
        console.info(`HTTP       ${r.status || '—'}${r.err ? `  错误：${r.err}` : ''}  (${r.durationMs}ms)`)
        console.info(`标题       ${r.title || '—'}`)
        console.info(`登录墙     ${r.atLoginWall ? '命中' : '未命中'}（URL ${r.wallByUrl ? '是' : '否'} / 选择器 ${r.wallSelectors.hit.length}/${r.wallSelectors.hit.length + r.wallSelectors.miss.length}）`)
        if (r.wallSelectors.hit.length) console.info(`  命中选择器 ${r.wallSelectors.hit.join(' | ')}`)
        if (r.wallSelectors.miss.length) console.info(`  未命中   ${r.wallSelectors.miss.join(' | ')}`)
        if (r.atLoginWall) {
          console.info('步骤选择器   登录页上无法核对（需登录后才有控制台），已跳过')
        } else {
          for (const sp of r.stepProbes) {
            if (sp.skipped) {
              console.info(`步骤「${sp.label}」 跳过（navigate 步骤只看地址白名单）`)
              continue
            }
            const total = sp.hit.length + sp.miss.length
            console.info(`步骤「${sp.label}」 ${sp.hit.length}/${total}${sp.hit.length ? `  命中：${sp.hit.join(' | ')}` : '  ⚠ 一个都没命中'}`)
          }
        }
        if (r.successSelectors.skipped) {
          console.info('成功判据选择器  登录页上无法核对，已跳过')
        } else {
          const st = r.successSelectors
          console.info(`成功判据选择器 ${st.hit.length}/${st.hit.length + st.miss.length}${st.hit.length ? `  命中：${st.hit.join(' | ')}` : '  ⚠ 一个都没命中'}`)
        }
        console.info(`页面摘要   ${r.excerpt || '—'}`)
        // 三态结论：没加载出来 ≠ 配方写错。站点偶发限流/AB 时，页面会停在
        // 「正在加载…」这种骨架态，既没到登录墙也没进控制台——那叫不确定，
        // 不该被当成配方故障，否则每次跑都一条红，久了没人再看这份报告。
        const loaded = Boolean(r.excerpt) && r.excerpt.length >= 20 && !/正在加载|Loading/i.test(r.excerpt)
        let verdict
        if (!ok) verdict = '入口不可达 ← 需要核入口地址'
        else if (r.atLoginWall) verdict = '停在登录墙（符合预期）'
        else if (loaded) verdict = '直接进了控制台（需核对是否已是登录态）'
        else verdict = '不确定：页面没加载出有效内容，可能被限流/AB，建议重试一次'
        console.info(`结论       ${verdict}`)
      } finally {
        await page.close().catch(() => {})
      }
    }
  } finally {
    await ctx.close().catch(() => {})
    await browser.close().catch(() => {})
  }

  const bad = reports.filter((r) => !(r.status >= 200 && r.status < 400) || r.err)
  const wallHit = reports.filter((r) => r.atLoginWall)
  const inconclusive = reports.filter((r) => {
    if (r.atLoginWall || !(r.status >= 200 && r.status < 400) || r.err) return false
    const loaded = Boolean(r.excerpt) && r.excerpt.length >= 20 && !/正在加载|Loading/i.test(r.excerpt)
    return !loaded
  })

  // 结构化结果写文件：巡查任务（free-tokens-watch）靠这个文件判断配方有没有烂，
  // 而不是去解析人读的那段控制台输出。
  const outPath = process.argv[3]
  if (outPath) {
    const summary = {
      at: new Date().toISOString(),
      total: reports.length,
      reachable: reports.length - bad.length,
      atLoginWall: wallHit.length,
      inconclusive: inconclusive.length,
      unreachable: bad.map((r) => ({ key: r.key, provider: r.provider, status: r.status, error: r.err })),
      notAtWall: reports
        .filter((r) => !r.atLoginWall && !bad.includes(r) && !inconclusive.includes(r))
        .map((r) => ({ key: r.key, provider: r.provider, finalUrl: r.finalUrl })),
      inconclusiveList: inconclusive.map((r) => ({ key: r.key, provider: r.provider, finalUrl: r.finalUrl })),
      reports,
    }
    writeFileSync(outPath, JSON.stringify(summary, null, 2), 'utf8')
  }

  console.info(
    `\n合计 ${reports.length} 家：入口可达 ${reports.length - bad.length}，确认停在登录墙 ${wallHit.length}，不确定 ${inconclusive.length}`,
  )
  if (bad.length) {
    console.info(`不可达：${bad.map((r) => `${r.provider}(${r.status || r.err})`).join(' / ')}`)
    process.exit(1)
  }
  if (inconclusive.length) {
    console.info(`不确定（建议重试）：${inconclusive.map((r) => r.provider).join(' / ')}`)
  }
  process.exit(0)
}

main().catch((e) => {
  console.error(`探测异常: ${e.stack ?? e.message}`)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
