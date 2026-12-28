// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// auto-evolve 私有索引落账路径回归(O99)。
// 钉死三件事实,防止落账通道被改回会清别人现场的 safe-commit:
//   1. auto-evolve 的代提交唯一出口 LAND_COMMIT 指向 scripts/isolated-git.mjs(私有索引通道);
//   2. 声明集清单用正斜杠相对路径字面量(Windows 下 join 会出反斜杠,护栏/git 只认正斜杠);
//   3. isolated-git 自己确实把 GIT_INDEX_FILE 指到进程独占索引。
// 全部用静态源码断言:不 import 模块、不联网、不执行任何副作用。
// 验收: node --test scripts/tests/auto-evolve-private-index-path.test.mjs

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const readSrc = (rel) => readFileSync(resolve(ROOT, rel), 'utf8')

const autoEvolve = readSrc('scripts/auto-evolve.mjs')
const isolatedGit = readSrc('scripts/isolated-git.mjs')

// 取 LAND_COMMIT 定义那一行(常量附近),避免整文件里注释提到 safe-commit 造成误判。
const landLine = autoEvolve
  .split(/\r?\n/)
  .find((line) => /^\s*(?:export\s+)?const\s+LAND_COMMIT\s*=/.test(line))

test('LAND_COMMIT 存在且是单行常量定义', () => {
  assert.ok(landLine, 'auto-evolve.mjs 里找不到 LAND_COMMIT 常量定义')
})

test('落账唯一出口指向私有索引通道 isolated-git.mjs', () => {
  assert.match(
    landLine,
    /isolated-git\.mjs/,
    'LAND_COMMIT 必须指向 scripts/isolated-git.mjs(私有索引通道)',
  )
  assert.doesNotMatch(
    landLine,
    /safe-commit/,
    'LAND_COMMIT 不得改回 safe-commit(其 Step 1 git reset HEAD 会清掉别人暂存)',
  )
})

test('声明集清单路径用正斜杠字面量,不经 join 产出反斜杠', () => {
  const guardLine = autoEvolve
    .split(/\r?\n/)
    .find((line) => /^\s*(?:export\s+)?const\s+GUARD_LIST_REL\s*=/.test(line))
  assert.ok(guardLine, '找不到 GUARD_LIST_REL 常量定义')
  assert.match(guardLine, /'scripts\/data\/immutable-guard\.json'/)
  assert.doesNotMatch(guardLine, /join\s*\(/, '护栏清单相对路径不能用 join 拼(Windows 会出反斜杠)')
})

test('私有索引通道确实设置进程独占的 GIT_INDEX_FILE', () => {
  assert.match(
    isolatedGit,
    /GIT_INDEX_FILE/,
    'isolated-git.mjs 必须把 GIT_INDEX_FILE 指到进程独占索引',
  )
  assert.match(
    isolatedGit,
    /ihui-isolated-index/,
    '私有索引应落在 gitdir 内的 ihui-isolated-index 目录',
  )
})

test('测试自身不 import 会发网络的模块(纯静态断言)', () => {
  const self = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  assert.doesNotMatch(
    self,
    /(?:from|import)\s*\(?\s*['"][^'"]*auto-evolve\.mjs/,
    '不要 import auto-evolve.mjs 本体(有副作用)',
  )
  assert.doesNotMatch(self, /\b(fetch|https?\.request|axios)\s*\(/, '本回归测试不得发起网络请求')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
