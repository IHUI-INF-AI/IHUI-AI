#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * visual-signoff.mjs — 跨端视觉签收:截图采集与台账回写
 *
 * 立因(2026-11-30):一致性门只判静态读数,`apps/web/tests/visual/` 只断言被 spec 覆盖的组件几何,
 * 两者都答不了"用户换端会不会觉得不是同一个 App"。缺的是整屏截图这一层证据,以及"这屏是哪个
 * commit 的版本、谁真的看过"的可校验记录。本脚本负责产生证据,`check-visual-signoff.mjs` 负责校验。
 *
 * 用法:
 *   node scripts/visual-signoff.mjs --capture web    # 逐屏截 web 端并回写 signoff.json
 *   node scripts/visual-signoff.mjs --report        # 只读汇总
 *   node scripts/visual-signoff.mjs --capture web --only home,wallet   # 只跑指定屏
 *
 * 约束(全部是为了"不冒充"):
 *   - 截图走本机已装 Chrome(executablePath),不依赖 Playwright 自带浏览器下载
 *   - 落到登录页/404/空白的截图**不得**记成 signed,只能落 pending 并写明 why
 *   - 台账里已有 signed 的端不被自动降级(降级必须人改,禁止脚本悄悄抹掉已签收)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LEDGER = join(ROOT, 'docs/engineering/visual-signoff/signoff.json')
const SHOT_DIR = join(ROOT, 'docs/engineering/visual-signoff/shots/web')
const BASE_URL = process.env.VISUAL_SIGNOFF_BASE ?? 'http://localhost:8801'

/** 屏清单:key 与跨端台账的 web 路由键对齐(wallet / vip / settings / articles / ...),便于两边对账。 */
export const SCREENS = [
  { key: 'home', web: '/', title: '首页', needAuth: false },
  { key: 'community', web: '/community', title: '社区', needAuth: false },
  { key: 'articles', web: '/news/articles', title: '文章列表', needAuth: false },
  { key: 'ai-world', web: '/news/ai-world', title: 'AI 世界', needAuth: false },
  { key: 'live', web: '/live', title: '直播', needAuth: false },
  { key: 'agents', web: '/agents', title: '智能体市场', needAuth: false },
  { key: 'wallet', web: '/wallet', title: '钱包', needAuth: true },
  { key: 'vip', web: '/vip', title: '会员', needAuth: false },
  { key: 'settings', web: '/settings', title: '设置', needAuth: true },
  { key: 'publish', web: '/publish', title: '发布中心', needAuth: true },
]

export function chromePath(env = process.env) {
  const candidates = [
    join(env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'),
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    join(env.LOCALAPPDATA ?? '', 'Microsoft/Edge/Application/msedge.exe'),
  ]
  return candidates.find((p) => p && existsSync(p)) ?? null
}

export function todayStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
}

export function readLedger(path = LEDGER) {
  if (!existsSync(path)) return { version: 1, screens: [] }
  return JSON.parse(readFileSync(path, 'utf8'))
}

/**
 * 台账合并:已 signed 的端一律保留(禁止脚本把它改回 pending),其余按本次观测写入。
 * 这条是防"跑一次截图就把人工签收抹掉"的唯一保险,写在这里而不是文档里。
 */
export function mergeShot(prev, next) {
  if (prev?.status === 'signed' && next?.status !== 'signed') return prev
  return next
}

function gitShortCommit() {
  const r = spawnSync('git', ['rev-parse', '--short=9', 'HEAD'], {
    windowsHide: true,
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return (r.stdout ?? '').trim() || null
}

/** 判定一次截图是否可用:URL 是否被踢去登录、页面是否 404、内容是否空白、是否只是"请先登录"门页。 */
export function judgeShot({ url, hasMain, bodyLen, bodyText = '' }) {
  if (/\/login|sign-in|signin|passport/i.test(url))
    return { ok: false, why: '页面被重定向到登录页,未拿到业务屏(需登录态)' }
  if (/\/404|not-found/i.test(url)) return { ok: false, why: '页面落到 404,路由不存在或需要权限' }
  // 门页识别(2026-11-30 实测 wallet):URL 不变、main 容器在、正文长度也够,但整屏只有"请先登录后查看钱包"。
  // 只认这种**后接具体宾语**的句式,不认裸"请先登录"——后者在业务页里是瞬时 toast,会误杀真屏。
  if (/请先登录后查看|登录后查看|请先登录以继续|请登录后访问/.test(bodyText)) {
    return { ok: false, why: '页面停在"请先登录"门页,未进入业务内容(需登录态)' }
  }
  if (!hasMain) return { ok: false, why: '页面没有可辨识的主内容容器,疑似空态或仍在加载' }
  if (bodyLen < 200) return { ok: false, why: '页面正文可读文本过少,疑似白屏/报错壳' }
  return { ok: true }
}

async function captureWeb({ only = null } = {}) {
  const exe = chromePath()
  if (!exe) throw new Error('找不到本机 Chrome/Edge,无法截图')
  // @playwright/test 装在 apps/web 名下(根 node_modules 没有),按该包解析,避免脚本位置决定解析结果
  const requireFromWeb = createRequire(join(ROOT, 'apps/web/package.json'))
  const pwUrl = pathToFileURL(requireFromWeb.resolve('@playwright/test')).href
  const pwMod = await import(pwUrl)
  // CJS 互操作:playwright 的导出可能落在 default 上,两个位置都认
  const chromium = pwMod.chromium ?? pwMod.default?.chromium
  if (!chromium) throw new Error('@playwright/test 导出里找不到 chromium')
  const browser = await chromium.launch({ executablePath: exe, args: ['--headless=new'] })
  const ledger = readLedger()
  const commit = gitShortCommit()
  mkdirSync(SHOT_DIR, { recursive: true })
  const list = SCREENS.filter((s) => !only || only.includes(s.key))
  const seen = new Map()
  for (const screen of list) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    })
    // 关掉 Service Worker:否则 SW 版本差会派发 pwa-update-available,顶部常驻"应用更新"横幅挡住版式。
    // 这属于截图环境噪声,不是被测页面的样子;禁掉 SW 只影响这一张图,不改任何业务代码。
    await page.addInitScript(() => {
      try {
        Object.defineProperty(navigator, 'serviceWorker', {
          get: () => undefined,
          configurable: true,
        })
      } catch {
        /* 某些内核不可覆写,退化为带着横幅截图,由 judgeShot 之外的视觉复核发现 */
      }
    })
    const target = BASE_URL + screen.web
    let note = null
    try {
      await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await page.waitForTimeout(3500)
      // 顺手关掉瞬时提示(toast 带关闭按钮):它们不是页面版式的一部分
      for (const sel of [
        'button[aria-label="关闭"]',
        'button[aria-label="Close"]',
        '[data-sonner-toast] button',
      ]) {
        const n = await page.locator(sel).count()
        for (let i = 0; i < n; i += 1) {
          try {
            await page.locator(sel).nth(i).click({ timeout: 1200 })
          } catch {
            /* 点不到就让它自然消失 */
          }
        }
      }
      await page.waitForTimeout(600)
      const url = page.url()
      const hasMain = (await page.locator('main, [role="main"], #__next, #root').count()) > 0
      const bodyText = (await page.evaluate(() => document.body.innerText)) || ''
      const bodyLen = bodyText.trim().length
      const verdict = judgeShot({ url, hasMain, bodyLen, bodyText })
      if (!verdict.ok) note = verdict.why
      else {
        const file = `shots/web/${screen.key}-${todayStamp()}.png`
        const abs = join(ROOT, 'docs/engineering/visual-signoff', file)
        await page.screenshot({ path: abs, fullPage: false })
        const bytes = statSync(abs).size
        if (bytes < 4096) note = `截图仅 ${bytes} 字节,疑似空白`
        else {
          ledger_screen_set(seen, screen.key, {
            status: 'signed',
            file,
            commit,
            at: new Date().toISOString(),
            viewport: '1440x900',
            bytes,
            url,
          })
        }
      }
    } catch (e) {
      note = `采集失败:${String(e.message).split('\n')[0].slice(0, 80)}`
    }
    if (note) ledger_screen_set(seen, screen.key, { status: 'pending', why: note })
    await page.close()
    console.log(`${note ? '⏭' : '✅'} ${screen.key.padEnd(12)} ${note ?? '已截图'}`)
  }
  await browser.close()
  // 回写台账:保留其它端(尤其已签收的 rn/miniapp 不被抹)
  const out = { version: 1, generatedAt: new Date().toISOString(), screens: [] }
  for (const s of SCREENS) {
    const prev = (ledger.screens ?? []).find((x) => x.key === s.key) ?? {}
    const shots = { ...(prev.shots ?? {}) }
    const next = seen.get(s.key)
    if (next) shots.web = mergeShot(shots.web, next)
    out.screens.push({ key: s.key, web: s.web, title: s.title, shots })
  }
  writeFileSync(LEDGER, JSON.stringify(out, null, 2) + '\n', 'utf8')
  console.log(`\n台账已回写:${LEDGER}`)
}

function ledger_screen_set(map, key, value) {
  map.set(key, value)
}

function report() {
  const ledger = readLedger()
  const rows = ledger.screens ?? []
  const count = (end) => rows.filter((r) => r.shots?.[end]?.status === 'signed').length
  console.log(`视觉签收台账:屏 ${rows.length} 条`)
  console.log(
    `  web signed ${count('web')} / rn signed ${count('rn')} / miniapp signed ${count('miniapp')}`,
  )
  for (const r of rows) {
    const cell = (e) => {
      const s = r.shots?.[e]
      if (!s) return '未登记'
      if (s.status === 'signed') return `signed(${s.commit ?? '?'})`
      return `pending:${s.why ? s.why.slice(0, 28) : '缺 why'}`
    }
    console.log(
      `· ${String(r.key).padEnd(12)} web=${cell('web')} | rn=${cell('rn')} | miniapp=${cell('miniapp')}`,
    )
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2)
  const onlyArg = (argv.find((a) => a.startsWith('--only=')) ?? '').slice('--only='.length)
  const only = onlyArg
    ? onlyArg
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : null
  if (argv.includes('--report')) report()
  else if (argv.includes('--capture')) {
    if (!argv.includes('web'))
      throw new Error('只支持 --capture web(rn/miniapp 需设备环境,见 README)')
    captureWeb({ only }).catch((e) => {
      console.error(`❌ ${e.message}`)
      process.exit(1)
    })
  } else {
    console.log(
      '用法: node scripts/visual-signoff.mjs --capture web [--only=home,wallet] | --report',
    )
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
