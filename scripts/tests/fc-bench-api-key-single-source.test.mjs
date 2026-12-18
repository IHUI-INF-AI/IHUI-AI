// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * fc-bench 评测 key 读取的单一真相源回归锁。
 *
 * 立因：单轮/多轮两个企业评测脚本各抄一份 loadKey，且都把仓库路径写死成
 * C:/IHUI-AI/.DevEnv/Temp/...，换机器或换检出位置就静默失效。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const DIR = join(ROOT, 'fc-bench', 'enterprise')
const CONSUMERS = ['enterprise-bench.mjs', 'enterprise-multiturn-bench.mjs']

test('B1 两个评测脚本都不再自带 loadKey', () => {
  for (const f of CONSUMERS) {
    const src = readFileSync(join(DIR, f), 'utf8')
    assert.ok(!/function loadKey\(/.test(src), `${f} 仍在本地定义 loadKey`)
    assert.match(src, /from '\.\/api-key\.mjs'/, `${f} 未接共享 key 模块`)
  }
})

test('B2 共享模块不再写死盘符路径', () => {
  const src = readFileSync(join(DIR, 'api-key.mjs'), 'utf8')
  assert.ok(!/C:\/IHUI-AI/.test(src), '仍写死 C:/IHUI-AI')
  assert.match(src, /import\.meta\.dirname/, '应从自身位置推导仓库根')
})

test('B3 OPENROUTER_API_KEY 优先于本地文件', async () => {
  const prev = process.env.OPENROUTER_API_KEY
  process.env.OPENROUTER_API_KEY = 'unit-test-key'
  try {
    const m = await import('../../fc-bench/enterprise/api-key.mjs')
    assert.equal(m.loadKey(), 'unit-test-key')
  } finally {
    if (prev === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = prev
  }
})
