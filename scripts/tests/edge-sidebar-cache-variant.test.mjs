// 侧栏折叠态（sidebar-collapsed）边缘缓存回归锁：
// ① 公网首页/登录页/公开页/loginCache 的缓存桶必须包含 sidebar 偏好，回源与预热必须把
//    sidebar-collapsed=true 带给上游，否则 SSR 折叠态在公网入口根本不生效；
// ② 登录后动态应用外壳缓存键 cookie 白名单必须含 sidebar-collapsed，且校验其归一规则；
// ③ 线上缓存键从 4 段扩到 5 段后，不得残留少拼一段的旧键构造或旧后缀解析。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const EDGE = join(ROOT, 'deploy/win/ihui-local-edge.mjs')
const source = readFileSync(EDGE, 'utf8')

function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`)
  assert.ok(start >= 0, `未找到函数 ${name}`)
  const end = source.indexOf('\n}\n', start)
  assert.ok(end > start, `未找到函数 ${name} 的结束位置`)
  return source.slice(start, end + 2)
}

function extractConst(name) {
  const match = source.match(new RegExp(`const ${name} = (?:'[^']*'|\\[[^\\]]*\\])`))
  assert.ok(match, `未找到常量 ${name}`)
  return match[0]
}

function parseCookieMap(cookieHeader) {
  const map = {}
  for (const part of String(cookieHeader || '').split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const name = part.slice(0, eq).trim()
    if (name) map[name] = part.slice(eq + 1).trim()
  }
  return map
}

function buildHtmlVariantSuffix() {
  const body = extractFunction('htmlVariantSuffix')
  return new Function(
    'parseCookieMap',
    'HOME_LOCALES',
    'requestHost',
    `return (${body})`,
  )(parseCookieMap, new Set(['zh-CN', 'en', 'ja', 'ko', 'zh-TW']), (req) => String(req.headers.host || '').toLowerCase())
}

function buildDynamicHtmlCacheCookieKey() {
  const constDecl = extractConst('DYNAMIC_HTML_CACHE_COOKIE_NAMES')
  const body = extractFunction('dynamicHtmlCacheCookieKey')
  return new Function(
    'DYNAMIC_HTML_CACHE_COOKIE_NAMES',
    `return (${body})`,
  )(new Function(`${constDecl}; return DYNAMIC_HTML_CACHE_COOKIE_NAMES`)())
}

function buildPublicPageRouteOfKey() {
  const prefix = source.match(/const PUBLIC_PAGE_CACHE_PREFIX = '([^']*)'/)?.[1]
  assert.ok(prefix, '未找到 PUBLIC_PAGE_CACHE_PREFIX')
  const body = extractFunction('publicPageRouteOfKey')
  return new Function(
    'PUBLIC_PAGE_CACHE_PREFIX',
    `return (${body})`,
  )(prefix)
}

test('首页/登录页/公开页缓存桶后缀包含 sidebar 偏好：true 单独成桶，false 与缺失同桶', () => {
  const suffix = buildHtmlVariantSuffix()
  const collapsed = suffix({
    headers: { host: 'www.aizhs.top', cookie: 'sidebar-collapsed=true', 'accept-language': 'zh-CN,zh;q=0.9' },
  })
  const expanded = suffix({
    headers: { host: 'www.aizhs.top', cookie: 'sidebar-collapsed=false', 'accept-language': 'zh-CN,zh;q=0.9' },
  })
  const missing = suffix({
    headers: { host: 'www.aizhs.top', 'accept-language': 'zh-CN,zh;q=0.9' },
  })
  assert.equal(collapsed, 'zh-CN|auto|zh|www.aizhs.top|c')
  assert.equal(expanded, 'zh-CN|auto|zh|www.aizhs.top|')
  assert.equal(missing, expanded, 'false 与未设置必须共享展开态缓存桶')
  assert.notEqual(collapsed, expanded, '折叠与展开不能共用一个首页 HTML 缓存桶')
})

test('公开页缓存键 5 段后缀解析能还原含路径与尾段空 sidebar 的键', () => {
  const prefix = source.match(/const PUBLIC_PAGE_CACHE_PREFIX = '([^']*)'/)?.[1]
  const routeOfKey = buildPublicPageRouteOfKey()
  const expanded = routeOfKey(`${prefix}/pricing|zh-CN|auto|zh|www.aizhs.top|`)
  assert.deepEqual(expanded, { path: '/pricing', suffix: 'zh-CN|auto|zh|www.aizhs.top|' })
  const collapsed = routeOfKey(`${prefix}/news/story/abcdef123456|en|CNY|en|fast.aizhs.top|c`)
  assert.deepEqual(collapsed, { path: '/news/story/abcdef123456', suffix: 'en|CNY|en|fast.aizhs.top|c' })
  assert.equal(routeOfKey(`${prefix}/pricing|zh-CN|auto|zh|www.aizhs.top`), null, '缺第 5 段的旧四段键必须判废，不得错位解析')
})

test('登录后动态应用外壳缓存 cookie 白名单含 sidebar-collapsed 并归一 false/缺失', () => {
  const cacheCookieKey = buildDynamicHtmlCacheCookieKey()
  const collapsed = cacheCookieKey('locale=zh-CN; ihui-display-currency=auto; sidebar-collapsed=true')
  const expanded = cacheCookieKey('locale=zh-CN; sidebar-collapsed=false')
  const missing = cacheCookieKey('locale=zh-CN')
  assert.ok(collapsed.includes('sidebar-collapsed=true'), '折叠用户的动态外壳必须单独成桶')
  assert.ok(expanded.includes('sidebar-collapsed=') && !expanded.includes('sidebar-collapsed=true'))
  assert.equal(expanded, missing, 'sidebar-collapsed=false 与缺失必须共享展开态外壳桶')
  assert.notEqual(collapsed, expanded, '折叠与展开用户的动态应用外壳不得共用缓存')
})

test('公开页回源与预热请求都把折叠桶还原为 sidebar-collapsed=true 带上游', () => {
  const fetchFn = extractFunction('fetchHeadersForKey')
  const prewarmFn = extractFunction('prewarmHeadersForKey')
  for (const [name, fn, destructure] of [
    ['fetchHeadersForKey', fetchFn, /const \[locale, currency, , , sidebar\] = variantSuffixOfKey\(key\)\.split\('\|'\)/],
    ['prewarmHeadersForKey', prewarmFn, /const \[locale, currency, lang, , sidebar\] = variantSuffixOfKey\(key\)\.split\('\|'\)/],
  ]) {
    assert.match(fn, destructure, `${name} 必须按 5 段后缀解析出 sidebar`)
    assert.match(fn, /if \(sidebar === 'c'\) parts\.push\('sidebar-collapsed=true'\)/, `${name} 必须把折叠桶带成上游 cookie`)
  }
})

test('公开页模板键、币种派生键与内容模板判据统一按 5 段后缀处理', () => {
  assert.match(source, /const \[locale, currency, lang, hostTag, sidebar\] = variantSuffixOfKey\(key\)\.split\('\|'\)/)
  assert.match(source, /\$\{hostTag \|\| HOST\.toLowerCase\(\)\}\|\$\{sidebar \|\| ''\}/)
  assert.match(source, /if \(parts\.length !== 5 \|\| parts\[1\] !== 'auto'\) return null/)
  assert.match(source, /if \(parts\.length < 6\) return null/)
  assert.match(source, /parts\.slice\(0, -5\)\.join\('\|'\), suffix: parts\.slice\(-5\)\.join\('\|'\)/)
})

test('所有预热水桶/暂存键都补齐第 5 段（默认空 sidebar 以尾随竖线收尾），不得残留四段旧键', () => {
  assert.doesNotMatch(
    source,
    /\$\{PREWARM_HOST_TAG\}`/,
    '发现缺少第 5 段空 sidebar 的旧四段预热缓存键',
  )
  const prewarmKeys = source.match(/\$\{PREWARM_HOST_TAG\}\|/g) || []
  assert.ok(prewarmKeys.length >= 15, `补齐第 5 段的预热键构造数量异常偏少: ${prewarmKeys.length}`)
  assert.match(source, /const key = `\$\{PUBLIC_PAGE_CACHE_PREFIX\}\$\{route\}\|zh-CN\|auto\|zh\|\$\{PREWARM_HOST_TAG\}\|`/)
  assert.match(source, /const key = `\$\{PUBLIC_PAGE_CACHE_PREFIX\}\$\{route\}\|\$\{locale\}\|auto\|\$\{lang\}\|\$\{PREWARM_HOST_TAG\}\|`/)
})