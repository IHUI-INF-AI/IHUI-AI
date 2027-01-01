// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  extractStylesheetUrls,
  normalizeStylesheetUrls,
  sameStylesheetUrls,
} from '../../apps/desktop/scripts/lib/offline-stylesheet-urls.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

test('相对 stylesheet href 按最终响应 URL(边缘域名)解析,与抓取端 el.href 同口径', () => {
  const html = '<link rel="stylesheet" href="/__edge/css/css-7db2dcc1733b.css">'
  const edgeBase = 'https://fast.aizhs.top:8443/'
  const remote = extractStylesheetUrls(html, edgeBase)
  assert.deepEqual(remote, ['https://fast.aizhs.top:8443/__edge/css/css-7db2dcc1733b.css'])
  assert.equal(sameStylesheetUrls(remote, remote, edgeBase), true)
})

test('支持单引号、多 rel 词、重复项去重排序,忽略非 stylesheet 与畸形 href', () => {
  const html = `
    <link rel='stylesheet' href='/b.css'>
    <link rel="preload stylesheet" href="https://fast.aizhs.top:8443/a.css">
    <link rel="stylesheet" href="/b.css">
    <link rel="preload" href="/ignored.css">
    <link rel="stylesheet" href="http://[bad">
  `
  const urls = extractStylesheetUrls(html, 'https://fast.aizhs.top:8443/')
  assert.deepEqual(urls, [
    'https://fast.aizhs.top:8443/a.css',
    'https://fast.aizhs.top:8443/b.css',
  ])
})

test('归一化旧相对/绝对 cssUrls;空集合永不算同版', () => {
  const base = 'https://fast.aizhs.top:8443/'
  assert.deepEqual(
    normalizeStylesheetUrls(['/b.css', 'https://fast.aizhs.top:8443/a.css', '/b.css'], base),
    ['https://fast.aizhs.top:8443/a.css', 'https://fast.aizhs.top:8443/b.css'],
  )
  assert.equal(sameStylesheetUrls([], [], base), false)
  assert.notEqual(
    normalizeStylesheetUrls(['/x.css'], 'https://www.aizhs.top/')[0],
    normalizeStylesheetUrls(['/x.css'], base)[0],
  )
  // 同路径跨域名/端口(www.aizhs.top 与 fast.aizhs.top:8443 指向同一生产构建)视为同一版,
  // 避免抓取端 el.href(重定向后的边缘域)与构建端 fetch(res.url=www)因域名不同永远误判换版。
  assert.equal(
    sameStylesheetUrls(
      ['https://www.aizhs.top/__edge/css/css-e12fc9ce6c94.css'],
      ['https://fast.aizhs.top:8443/__edge/css/css-e12fc9ce6c94.css'],
      'https://www.aizhs.top/',
    ),
    true,
  )
  assert.equal(
    sameStylesheetUrls(
      ['https://www.aizhs.top/__edge/css/css-old.css'],
      ['https://www.aizhs.top/__edge/css/css-new.css'],
      'https://www.aizhs.top/',
    ),
    false,
  )
})

test('离线壳版本核对已接线单源助手并按 res.url 取最终基准地址', () => {
  const sync = fs.readFileSync(
    path.join(ROOT, 'apps/desktop/scripts/sync-offline-shell.mjs'),
    'utf8',
  )
  assert.match(sync, /from '\.\/lib\/offline-stylesheet-urls\.mjs'/)
  assert.match(sync, /const finalUrl = res\.url \|\| SOURCE_URL/)
  assert.match(sync, /extractStylesheetUrls\(html, finalUrl\)/)
  assert.match(sync, /sameStylesheetUrls\(remote, local, finalUrl\)/)
})
