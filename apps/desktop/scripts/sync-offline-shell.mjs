// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 抓取“真实工作区外壳”的构建期源文件。
//
// 这**不是**再写一套壳。它只打开线上真实页面，把页面上已经渲染出来的整棵工作区
// DOM（侧栏 / 顶栏 / 工作区卡 / AI 面板 / 移动端 FAB）原样保存下来，并只把
// `<main>` 与 AI 面板内容换成空插槽。离线页生成器随后把状态内容填进插槽。
//
// 为什么必须抓 DOM，而不是从代码里拼：Sidebar / GlobalTopBar 是客户端组件，依赖
// auth / navigation / i18n / viewport 多个 store；在桌面 Rust 进程里没有这些上下文。
// 抓真实渲染结果是唯一能在不引入整套 Next 运行时的情况下复用它们的方式。
//
// 源文件是构建资产，不是第二份实现：
//   source/shell-compact.html  —— 1024×567 真实页面（AI 面板收起，FAB 可见）
//   source/shell-wide.html     —— 1440×900 真实页面（AI 面板停靠，真实宽度）
//   source/shell.css           —— 同一页面当时实际加载的全部 CSS
//
// 线上每一次外壳改版，跑一次本脚本即可同步；离线页本身没有手写侧栏/顶栏可漂移。
//
// 用法：
//   node apps/desktop/scripts/sync-offline-shell.mjs
//   IHUI_OFFLINE_SHELL_URL=https://staging.example.com/about node apps/desktop/scripts/sync-offline-shell.mjs

import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { stripGlassCss, stripGlassFromHtml } from './lib/strip-glass-css.mjs'
import {
  extractStylesheetUrls,
  normalizeStylesheetUrls,
  sameStylesheetUrls,
} from './lib/offline-stylesheet-urls.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const WEB = path.join(ROOT, 'apps', 'web')
const SOURCE_DIR = path.join(ROOT, 'apps', 'desktop', 'src-tauri', 'offline', 'source')
const META_FILE = path.join(SOURCE_DIR, 'meta.json')
const DEFAULT_URL = 'https://www.aizhs.top/'
const SOURCE_URL = process.env.IHUI_OFFLINE_SHELL_URL || DEFAULT_URL
const AUTO = process.argv.includes('--auto')
const MAX_STALE_MS = 30 * 24 * 60 * 60 * 1000

const requireFromWeb = createRequire(path.join(WEB, 'package.json'))
const { chromium } = requireFromWeb('@playwright/test')

const MARK_MAIN = '<!--IHUI_OFFLINE_MAIN-->'
const MARK_AI = '<!--IHUI_OFFLINE_AI-->'
const NAVIGATION_RACE = /Execution context was destroyed|Cannot find context with specified id|Execution context is not available/i

/** 页面在抓取途中自行跳转/刷新时 Playwright 会销毁旧执行上下文,整段重来即可。 */
async function withNavigationRetry(action, attempts = 4) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await action()
    } catch (error) {
      const message = String(error?.message || error)
      if (!NAVIGATION_RACE.test(message) || attempt === attempts) throw error
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt))
    }
  }
  throw lastError
}

async function readMeta() {
  try {
    return JSON.parse(await readFile(META_FILE, 'utf8'))
  } catch {
    return null
  }
}

/**
 * 构建前自动比对线上当前实际加载的 CSS chunk。
 *
 * Next 的 CSS 文件名带内容 hash：外壳布局/类名一变，chunk 名就变。因此这份
 * 清单就是“线上壳是否换版”的低成本判据，不需要每次构建都开 Playwright 抓图。
 * 同一版且快照未超过 30 天 ⇒ 直接复用，构建可完全离线；一旦换版 ⇒ 重新抓真实
 * DOM；线上暂时不可达 ⇒ 沿用已入仓快照并打印告警，不让本地构建被网络卡死。
 */
async function autoCheck() {
  if (!AUTO || process.env.IHUI_OFFLINE_SHELL_FORCE === '1') return false
  const meta = await readMeta()
  if (!meta?.cssUrls?.length) return false

  try {
    const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(20_000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const html = await res.text()
    // 样式表路径会随构建/边缘层变体漂移(/_next/static/css/* → /__edge/css/css-*.css →
    // /_next/static/chunks/*.css),写死任一前缀都会让 remote 恒为空 ⇒ 每次构建误判换版重抓、
    // 快照版本永远对不上;改为与抓取端同口径:解析真实 <link rel="stylesheet" href>。
    // 关键:按 fetch 最终响应 URL(res.url,例如 www.aizhs.top 302 到 fast.aizhs.top:8443)
    // 解析相对 href,否则 remote 与抓取端 el.href 存下的绝对 URL 仍会因域名不同永远不等。
    const finalUrl = res.url || SOURCE_URL
    const remote = extractStylesheetUrls(html, finalUrl)
    const local = normalizeStylesheetUrls(meta.cssUrls, finalUrl)
    const same = sameStylesheetUrls(remote, local, finalUrl)
    const age = Date.now() - Date.parse(meta.capturedAt || '')
    if (same && Number.isFinite(age) && age < MAX_STALE_MS) {
      console.log(
        `[offline-shell] 线上壳与快照同版（${remote.length} 个 CSS chunk，快照 ${meta.capturedAt}），跳过抓取`,
      )
      return true
    }
  } catch (error) {
    const age = Date.now() - Date.parse(meta.capturedAt || '')
    if (Number.isFinite(age) && age < MAX_STALE_MS) {
      console.warn(
        `[offline-shell] 无法核对线上版本（${error?.message || error}），沿用 ${meta.capturedAt} 的真实壳快照`,
      )
      return true
    }
    throw error
  }
  return false
}

async function capture(page, { width, height, compact }) {
  await page.setViewportSize({ width, height })
  await page.goto(SOURCE_URL, { waitUntil: 'load', timeout: 45_000 })
  await page.waitForTimeout(900)

  if (compact) {
    const menu = page.locator('button[aria-label="面板菜单"]')
    if (await menu.count()) {
      await menu.first().click()
      await page.waitForTimeout(250)
      const minimize = page.locator('[role="menuitem"]', { hasText: '最小化' })
      if (await minimize.count()) {
        await minimize.first().click()
        await page.waitForTimeout(600)
      }
    }

    // 真实 FAB 的定位是打开面板时的瞬时 top/left（按 567 高算出 503），静态页必须
    // 换成底边锚定，否则窗口高度一变就悬在半空。left 仍是真实侧栏宽度 + 16。
    const fab = page.locator('button[aria-label="AI任务"]')
    if (await fab.count()) {
      await fab.first().evaluate((el) => {
        el.style.left = 'calc(var(--sidebar-width) + 16px)'
        el.style.bottom = '16px'
        el.style.top = 'auto'
      })
    }
  }

  const captured = await page.evaluate(
    ({ markMain, markAi }) => {
      const root = [...document.body.children].find(
        (el) => el instanceof HTMLElement && el.className.includes('flex') && el.className.includes('h-dvh'),
      )
      if (!root) throw new Error('未找到真实工作区外壳根节点')

      const main = root.querySelector('main')
      if (!main) throw new Error('未找到真实工作区 <main>')
      let card = main
      while (card && !(String(card.className).includes('rounded-xl') && String(card.className).includes('bg-shell-panel'))) {
        card = card.parentElement
      }
      if (!card) throw new Error('未找到真实工作区卡片')
      card.innerHTML = markMain

      const tab = root.querySelector('[data-tagsview="true"] a') || root.querySelector('a[href="/about"]')
      if (tab) {
        const label = tab.querySelector('span')
        if (label) label.textContent = '服务状态'
        tab.setAttribute('href', '/retry?theme={{OFFLINE_THEME}}')
        tab.setAttribute('data-offline-status-tab', 'true')
      }

      const aiRoot = root.querySelector('[data-testid="ai-panel-root"]')
      if (aiRoot) {
        const aside = aiRoot.querySelector('aside')
        if (aside) aside.innerHTML = markAi
      }

      return {
        html: root.outerHTML,
        hasFab: Boolean(root.querySelector('button[aria-label="AI任务"]')),
        hasDockedAi: Boolean(aiRoot),
        mainRect: (() => {
          const r = card.getBoundingClientRect()
          return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
        })(),
      }
    },
    { markMain: MARK_MAIN, markAi: MARK_AI },
  )

  return captured
}

async function main() {
  if (await autoCheck()) return
  await mkdir(SOURCE_DIR, { recursive: true })

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1024, height: 567 }, deviceScaleFactor: 1 })
  const page = await context.newPage()

  try {
    const cssHrefs = await withNavigationRetry(async () => {
      await page.goto(SOURCE_URL, { waitUntil: 'load', timeout: 45_000 })
      const hrefs = await page.locator('link[rel="stylesheet"]').evaluateAll((els) =>
        els.map((el) => el.href).filter(Boolean),
      )
      if (!hrefs.length) throw new Error('真实页面没有 stylesheet，无法复用真实 CSS')
      return hrefs
    })

    const compact = await withNavigationRetry(() => capture(page, { width: 1024, height: 567, compact: true }))
    const wide = await withNavigationRetry(() => capture(page, { width: 1440, height: 900, compact: false }))

    if (!wide.hasDockedAi) {
      // 2026-12-15 真跑记录:这条报错原来只有一句「未找到真实 AI 面板」,看的人无从下手。
      // 真跑一次的结论写在这里,下次谁碰到直接照方抓药:
      //   · 线上首页的 AI 面板默认是**关闭**态(width:0),`[data-testid="ai-panel-root"]`
      //     整棵树不渲染,只剩一个没有 testid 的 2px 手柄(`aria-label="拖动调整宽度"`)。
      //   · 2026-11-30 那次抓取成功时 `meta.json` 记的 wideMainRect.x=646(面板停靠占 486px),
      //     说明当时线上是有面板的。
      //   · 本仓的正确行为(2026-12-15 读 stores/ai-panel.ts 确认):首帧 `open: false`(SSR 拿不到
      //     真实视口,防手机首帧全屏抽屉盖页),随后 rehydrate 的 `merge` 用
      //     `open: getPanelBucket(viewport.width) === 'docked'` 校正 —— 1440 宽落 docked ⇒ 自动展开。
      //     所以**本仓在 1440 宽一定拿得到面板**;线上拿不到 ⇒ 线上部署版本缺少这段校正。
      //   · 实测旁证:往 localStorage 写 `ihui-ai-panel` = {state:{open:true}} 再打开,线上仍不展开
      //     (键名对得上、状态不被认),与"线上版本落后"一致。
      //   · 不要拿本地 dev server 顶替:本脚本抓的是**线上真实外壳**,dev 的样式/结构不是生产的,
      //     抓下来会把 source/*.html 换成错的快照。
      throw new Error(
        '1440 宽格外壳未找到真实 AI 面板:线上部署版本缺少 AI 面板的视口校正逻辑' +
          '(本仓 stores/ai-panel.ts 的 merge 会在 ≥1280 自动展开,线上不展开;注入 localStorage 亦无效)。' +
          '处置:先把最新 web 产物部署到该 URL 再同步,或用 IHUI_OFFLINE_SHELL_URL 指向已部署新版的环境。',
      )
    }

    const cssParts = []
    for (const href of cssHrefs) {
      const res = await context.request.get(href)
      if (!res.ok()) throw new Error(`CSS 拉取失败 ${href} -> ${res.status()}`)
      cssParts.push(await res.text())
    }

    // 落盘前统一去玻璃化:线上快照会把 Tailwind 的 backdrop-blur 工具类、
    // @property --tw-backdrop-* 与 --color-glass-* 整份带进来,而本项目已彻底不用液态玻璃
    // (2026-12-15),这些定义一个字节都不该进桌面安装包。
    await writeFile(path.join(SOURCE_DIR, 'shell-compact.html'), stripGlassFromHtml(compact.html), 'utf8')
    await writeFile(path.join(SOURCE_DIR, 'shell-wide.html'), stripGlassFromHtml(wide.html), 'utf8')
    await writeFile(path.join(SOURCE_DIR, 'shell.css'), stripGlassCss(cssParts.join('\n')), 'utf8')
    await writeFile(
      path.join(SOURCE_DIR, 'meta.json'),
      JSON.stringify(
        {
          sourceUrl: SOURCE_URL,
          capturedAt: new Date().toISOString(),
          viewports: { compact: [1024, 567], wide: [1440, 900] },
          cssUrls: normalizeStylesheetUrls(cssHrefs, SOURCE_URL),
          compactMainRect: compact.mainRect,
          wideMainRect: wide.mainRect,
        },
        null,
        2,
      ) + '\n',
      'utf8',
    )

    const sizes = await Promise.all(
      ['shell-compact.html', 'shell-wide.html', 'shell.css'].map(async (name) => {
        const buf = await readFile(path.join(SOURCE_DIR, name))
        return `${name}=${buf.length}B`
      }),
    )
    console.log(`[offline-shell] 已从真实页面同步：${SOURCE_URL}`)
    console.log(`[offline-shell] ${sizes.join(' ')}`)
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(`[offline-shell] 同步失败：${error?.stack || error}`)
  process.exitCode = 1
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
