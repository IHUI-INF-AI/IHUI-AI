// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端数据面尺子(只读,不进提交链也不判红)
 *
 * 为什么要有它:2026-12-01 查"长期记忆只有 web 有客户端"那件事时,发现真正的问题不是
 * 移动端缺数据,而是**没有任何一把尺子能回答"移动端到底有没有静默掉某个数据面"**。
 * 那次是靠人肉扫 `/api/longterm-memory` 才发现的。这把尺子把那次的扫法固化成可复跑。
 *
 * 三个判据,以及上一版审计踩过的三个假阳性(全部已在本版修掉):
 *
 *  ① 端点前缀归一:移动侧 `fetchApi('/activities')` 会由 baseURL 补 `/api`,
 *     与 web 的 `fetchApi('/api/activities')` 是同一个端点。不归一就会把几十个
 *     "整族缺失"报成缺口(实测 1118 条独有里一大半是这条造成的)。
 *  ② 子路径导入也算数据面:`@ihui/api-client/endpoints/subagents` 这类按文件导入,
 *     不是根导出,上一版只匹配 `from '@ihui/api-client'` 就把 SubagentsScreen 误判成"无数据面"。
 *  ③ 小程序页是壳承载:页面文件只写 `<XxxShell />`,数据在 RN 壳里。
 *     "页面文件里没有请求"对小程序的壳承载页是设计使然,不是缺口。
 *
 * 输出三块:
 *  A. RN 屏里"一次数据面都没有"的清单 —— 逐个要求人工判定(端侧原生 / WebView 容器 / 真未接)
 *  B. 小程序壳承载页占比
 *  C. web 独有端点按族聚合(已排除 /admin 管理后台),供"是产品决策还是真缺口"逐个裁决
 *
 * 用法:node scripts/check-mobile-data-surface.mjs [--top 40]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SKIP_DIRS = new Set(['node_modules', 'dist', '.next', 'build', '.turbo', '.git', '__tests__'])
const TOP = (() => {
  const i = process.argv.indexOf('--top')
  return i > -1 ? Number(process.argv[i + 1]) || 40 : 40
})()

function walk(dir, out = [], onlyTsx = false) {
  let st
  try {
    st = statSync(dir)
  } catch {
    return out
  }
  if (!st.isDirectory()) return out
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    if (name === 'components') continue // 组件不是页面,不参与页面级判据
    const p = join(dir, name)
    let s
    try {
      s = statSync(p)
    } catch {
      continue
    }
    if (s.isDirectory()) walk(p, out, onlyTsx)
    else if (
      /\.(tsx?|jsx?)$/.test(p) &&
      !/\.(test|spec|config)\.(tsx?|jsx?)$/.test(p) &&
      (!onlyTsx || /\.tsx$/.test(p))
    )
      out.push(p)
  }
  return out
}

const rel = (p) => p.replace(ROOT + (process.platform === 'win32' ? '\\' : '/'), '')

/** 端点归一:去 /api 前缀、去查询串、模板变量折成 :param */
const normEndpoint = (p) =>
  p
    .split('?')[0]
    .replace(/^\/api(?=\/)/, '')
    .replace(/\$\{[^}]*\}/g, ':param')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '')

function collectEndpoints(dirs) {
  const map = new Map()
  for (const dir of dirs) {
    for (const f of walk(join(ROOT, dir))) {
      readFileSync(f, 'utf8')
        .split('\n')
        .forEach((ln) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(ln)) return
          const re = /(?:fetchApi|apiData|fetch)\s*(?:<[^>]*>)?\s*\(\s*[`'"]([`'"\s]*[^`'"]+)[`'"]/g
          let m
          while ((m = re.exec(ln))) {
            const raw = m[1].trim()
            if (!raw.startsWith('/')) continue
            const k = normEndpoint(raw)
            if (!k) continue
            if (!map.has(k)) map.set(k, new Set())
            map.get(k).add(rel(f))
          }
          const re2 = new RegExp("[`'\"](/api/[A-Za-z0-9\\-_.:${}/]+)[`'\"]", 'g')
          while ((m = re2.exec(ln))) {
            const k = normEndpoint(m[1])
            if (!map.has(k)) map.set(k, new Set())
            map.get(k).add(rel(f))
          }
        })
    }
  }
  return map
}

// ── A. RN 屏的数据面 ─────────────────────────────────────────────────────────
const REQ = /(fetchApi|apiData|fetch)\s*(?:<[^>]*>)?\s*\(/
const API_CLIENT = /from '@ihui\/api-client/ // 子路径导入一并算
// 间接数据面:store / hooks / 共享渲染层 / 小程序自有请求封装(数据可能来自其中)
const INDIRECT =
  /from '(\.\.\/)+(stores|hooks)\/|use[A-Z][A-Za-z0-9]*Store|from '@ihui\/rn-app'|from '@\/api'|from '@\/hooks|from '@\/services|from '@\/utils\/request'|useRequest/

const rnScreens = walk(join(ROOT, 'apps/mobile-rn/src/screens')).filter((f) => /Screen\.tsx$/.test(f))
const noSurface = []
for (const f of rnScreens) {
  const t = readFileSync(f, 'utf8')
  if (REQ.test(t) || API_CLIENT.test(t) || INDIRECT.test(t)) continue
  noSurface.push(rel(f))
}

// ── B. 小程序壳承载页 ─────────────────────────────────────────────────────────
const mpPages = [...walk(join(ROOT, 'apps/miniapp-taro/src/pkg-mirror2'), [], true), ...walk(join(ROOT, 'apps/miniapp-taro/src/pages'), [], true)]
const SHELL = /from '@rn-shells|from '@\/components\/.*Shell|rn-compat/
let shellPages = 0
const mpNoSurfaceNoShell = []
for (const f of mpPages) {
  const t = readFileSync(f, 'utf8')
  if (SHELL.test(t)) {
    shellPages++
    continue
  }
  if (!REQ.test(t) && !API_CLIENT.test(t) && !INDIRECT.test(t)) mpNoSurfaceNoShell.push(rel(f))
}

// ── C. 端点差集 ──────────────────────────────────────────────────────────────
const web = collectEndpoints(['apps/web/src', 'apps/web/app'])
const mobile = collectEndpoints(['packages/api-client/src', 'apps/mobile-rn/src', 'apps/miniapp-taro/src', 'packages/app/src'])
const famOf = (p) => '/' + p.split('/').slice(1, 3).join('/')
const mobileFams = new Set([...mobile.keys()].map(famOf))
const groups = new Map()
for (const p of web.keys()) {
  if (mobile.has(p)) continue
  const fam = famOf(p)
  if (mobileFams.has(fam)) continue
  if (fam.startsWith('/admin')) continue // 管理后台不进移动端,不参与本尺子
  if (!groups.has(fam)) groups.set(fam, [])
  groups.get(fam).push(p)
}
const sorted = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)

console.log('📏 移动端数据面尺子(只读;判据与三处已知假阳性的修法见文件头)\n')
console.log(`【A】RN 屏 ${rnScreens.length} 个,其中无任何数据面 ${noSurface.length} 个 —— 逐个人工判定`)
for (const f of noSurface) console.log('   ' + f)
console.log('\n【B】小程序页面文件 ' + mpPages.length + ' 个,壳承载 ' + shellPages + ' 个;既非壳、又无数据面 ' + mpNoSurfaceNoShell.length + ' 个')
for (const f of mpNoSurfaceNoShell.slice(0, 20)) console.log('   ' + f)
console.log('\n【C】web 独有端点族(已排除 /admin):' + sorted.length + ' 族,Top ' + TOP)
for (const [fam, paths] of sorted.slice(0, TOP)) {
  console.log('   ' + fam.padEnd(30) + String(paths.length).padStart(4) + '  ' + paths.slice(0, 2).join(' '))
}
console.log('\n结论口径:【A】里剩下的非"端侧原生/WebView 容器"项才是真缺口;【C】里的族要逐个裁"产品决策 / 换了路径 / 真未接",不得直接当成待办清单。')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
