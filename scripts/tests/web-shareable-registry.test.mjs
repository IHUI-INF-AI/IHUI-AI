// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REG = resolve(ROOT, 'scripts/data/web-shareable-registry.json')

const VERDICTS = new Set([
  'adopted',
  'web-richer',
  'desktop-only',
  'marketing',
  'redirect',
  'missing',
  'not-a-screen',
  'needs-review',
  // detail:动态段详情页,结构跟随其列表页裁决(2026-12-07 定档 66 条;列表页收编后随列表页一并改判,
  // 如 tags/[slug] 2026-12-08 随 tags 一起 adopted)。值域扩充必须同笔进本集合,否则结构测试整批红。
  'detail',
  // mirror:该路由是共享屏在小程序端的镜像落点(不是 web 收编面),2026-12-07 定档 26 条。
  'mirror',
])

const read = () => JSON.parse(readFileSync(REG, 'utf8'))

/** 与门内 hasSharedImport 同义:注释掉的行不算(判据单源在门侧,这里只做独立复核)。 */
function hasSharedImport(text) {
  for (const line of text.split('\n')) {
    const s = line.trim()
    if (s.startsWith('//') || s.startsWith('/*') || s.startsWith('*')) continue
    if (/from\s+['"]@ihui\/rn-app(?:\/[^'"]*)?['"]/.test(line)) return true
  }
  return false
}

/**
 * 2026-12-08 修判据 bug:原写法把 route 直接拼进 git pathspec,而 pathspec 按 glob 解释 ——
 * `ai-world/[id]` 的方括号是字符类(匹配 i 或 d 单字符),动态段路由一律被误判「目录不存在」。
 * 改为一次拉全量已跟踪列表、在 JS 里按字面过滤(动态段与中文路由都按字面比对)。
 */
let webAppPagesCache = null
const webAppPages = () => {
  if (webAppPagesCache) return webAppPagesCache
  const out = execFileSync('git', ['ls-files', '--', 'apps/web/app'], {
    cwd: ROOT,
    encoding: 'utf8',
    // git ls-files 不喂 stdin；显式 ignore 避免 Node 交互会话下建 stdin 管道 EBUSY
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  webAppPagesCache = out
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  return webAppPagesCache
}

function pageDirOf(route) {
  const hits = webAppPages().filter((f) => f.endsWith(`/${route}/page.tsx`))
  // 同末段会有 admin 下的同名页(如 admin/live);优先精确 (main) 路径,其次非 admin
  const pick =
    hits.find((f) => f === `apps/web/app/(main)/${route}/page.tsx`) ||
    hits.find((f) => !f.includes('/admin/')) ||
    hits[0]
  return pick ? dirname(resolve(ROOT, pick)) : null
}

test('登记表 v2 结构:版本、条目、裁决值域', () => {
  const j = read()
  assert.equal(j.$schema, 'ihui.web-shareable-registry/v2')
  assert.ok(Array.isArray(j.entries) && j.entries.length > 100, '条目应覆盖全部同名候选页')
  const routes = new Set()
  for (const e of j.entries) {
    assert.ok(VERDICTS.has(e.verdict), `未知裁决: ${e.route} => ${e.verdict}`)
    assert.ok(typeof e.reason === 'string' && e.reason.length >= 2, `缺理由: ${e.route}`)
    assert.ok(!routes.has(e.route), `重复路由: ${e.route}`)
    routes.add(e.route)
  }
})

test('登记表 counts 与逐条实际计数一致(防手改数字)', () => {
  const j = read()
  const tally = {}
  for (const e of j.entries) tally[e.verdict] = (tally[e.verdict] || 0) + 1
  for (const [k, v] of Object.entries(j.counts)) assert.equal(tally[k], v, `counts.${k} 与实际不符`)
  for (const [k, v] of Object.entries(tally)) assert.equal(j.counts[k], v, `实际 ${k}=${v} 未进 counts`)
})

test('每条 adopted 的页面确实在 import 共享包(登记与实际不得脱钩)', () => {
  const j = read()
  const adopted = j.entries.filter((e) => e.verdict === 'adopted')
  assert.ok(adopted.length >= 8, 'adopted 至少 8 页')
  for (const e of adopted) {
    const dir = pageDirOf(e.route)
    assert.ok(dir, `路由目录不存在: ${e.route}`)
    const files = readdirSync(dir).filter((f) => /\.(tsx|ts)$/.test(f))
    const hit = files.some((f) => hasSharedImport(readFileSync(resolve(dir, f), 'utf8')))
    assert.ok(hit, `${e.route} 标了 adopted 但页面没有 import @ihui/rn-app`)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
