// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 源码不变量锁(2026-12-13):路由的"单次定稿"闸不得回退。
 *
 * 立因:2026-12-09/10 生产入口每天崩 360/353 次,12-13 夜又 2 分钟崩 5 次;根因是
 * 超时已回 504 后,迟到上游响应/收尾 error 再次 writeHead,抛 ERR_HTTP_HEADERS_SENT
 * 把整个路由进程打崩。修法有两层,本测试两层都钉:
 *   ① proxyHttp 内每条收尾路径必须先 settled = true;response 入口必须判 settled;
 *   ② 进程级 uncaughtException 只吞 ERR_HTTP_HEADERS_SENT,其余仍退出(不掩盖真崩溃)。
 * 这是源码不变量锁,不是行为测试 —— 真进程竞速无法在 CI 稳定复现,而回归只需要确认
 * "闸还在、顺序没被改回去"。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SRC = readFileSync(path.resolve(HERE, '..', '..', 'ihui-api-router.mjs'), 'utf8')

function proxyBody() {
  const start = SRC.indexOf('function proxyHttp(')
  const end = SRC.indexOf('// WebSocket', start)
  assert.ok(start > 0 && end > start, '定位不到 proxyHttp 主体')
  return SRC.slice(start, end)
}

test('proxyHttp 声明 settled,且 response 入口先判 settled', () => {
  const body = proxyBody()
  assert.match(body, /let settled = false/)
  assert.match(body, /if \(settled \|\| res\.headersSent \|\| res\.writableEnded\) \{/)
})

test('超时路径:已定稿即返回,重放/504 前先 settled=true', () => {
  const body = proxyBody()
  assert.match(body, /if \(wafMidBlocked \|\| settled\) return/)
  assert.match(body, /settled = true\s*\n\s*proxyHttp\(req, res, 1/)
  assert.match(body, /settled = true\s*\n\s*sendJson\(res, 504/)
})

test('error 路径:settled 后不再改判,重放/502 前先 settled=true', () => {
  const body = proxyBody()
  assert.match(body, /upReq\.on\('error', \(err\) => \{\s*\n\s*clearTimeout\(respTimer\)[\s\S]{0,260}if \(settled\) return/)
  assert.match(body, /settled = true\s*\n\s*sendJson\(res, 502/)
})

test('进程级兜底只吞 ERR_HTTP_HEADERS_SENT,其余仍 process.exit(1)', () => {
  const idx = SRC.indexOf("process.on('uncaughtException'")
  assert.ok(idx > 0, '找不到 uncaughtException 兜底')
  const block = SRC.slice(idx, idx + 900)
  assert.match(block, /ERR_HTTP_HEADERS_SENT/)
  assert.match(block, /process\.exit\(1\)/)
})
test('断连与 WAF 分支也先定稿,不向已关闭连接补写', () => {
  const body = proxyBody()
  assert.match(body, /settled = true\s*\n\s*upRes\.resume\(\)/)
  assert.match(body, /res\.on\('close', \(\) => \{[\s\S]{0,280}settled = true[\s\S]{0,80}upReq\.destroy\(\)/)
  assert.match(body, /if \(res\.headersSent\) \{\s*\n\s*settled = true/)
})
