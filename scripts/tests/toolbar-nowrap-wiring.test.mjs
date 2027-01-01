// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  TOOLBAR_GUARD_OFFLINE_FILES,
  evaluateToolbarNowrapCss,
  evaluateToolbarNowrapFile,
  runToolbarNowrapSelfTest,
} from '../lib/toolbar-nowrap-guard.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

test('底栏不换行判据单源自检正反成对通过', () => {
  const st = runToolbarNowrapSelfTest()
  assert.equal(st.ok, true, JSON.stringify(st.failed))
})

test('仓库当前 globals.css 终态满足底栏不换行不变量', () => {
  const css = read('apps/web/app/globals.css')
  assert.deepEqual(evaluateToolbarNowrapCss(css), [])
})

test('已编译压缩 CSS(>:has 省略 *)与桌面离线兜底快照同受底栏不变量约束', () => {
  const minified =
    '.ai-input-toolbar-left>*,.ai-input-toolbar-actions>*,.ai-input-toolbar-send>*{flex-shrink:0}' +
    '.ai-input-toolbar-right{flex-wrap:nowrap}' +
    '.ai-input-toolbar-actions{flex-wrap:nowrap;max-width:calc(100% - 44px)}' +
    '.ai-input-toolbar-actions>:has(.model-selector-text){flex-shrink:1}'
  assert.deepEqual(evaluateToolbarNowrapCss(minified), [])
  for (const rel of TOOLBAR_GUARD_OFFLINE_FILES) {
    assert.deepEqual(
      evaluateToolbarNowrapFile(read(rel), rel),
      [],
      `${rel} 不得停留在旧 flex-wrap:wrap 快照`,
    )
  }
})

test('Web 与 RN 底栏结构类/原生样式同样锁定 nowrap', () => {
  const web = read('apps/web/src/components/chat/message-input.tsx')
  assert.match(web, /ai-input-toolbar-right[^"`]*flex-nowrap/)
  assert.match(web, /ai-input-toolbar-actions[^"`]*flex-nowrap/)
  const rn = read('apps/mobile-rn/src/components/InputArea.tsx')
  assert.match(rn, /toolbarRow:\s*\{[\s\S]*?flexWrap:\s*'nowrap'/)
  assert.match(rn, /modelRow:\s*\{[\s\S]*?flexWrap:\s*'nowrap'/)
})

test('底栏不换行守门已接入 pre-commit / land-file / 推送中继 / 生产构建前审核 / 旁路入库器,无跳过变量', () => {
  const pre = read('scripts/lib/pre-commit-hook.js')
  assert.match(pre, /check-toolbar-nowrap\.mjs\s+--staged/)
  const land = read('scripts/land-file.mjs')
  assert.match(land, /'scripts\/check-toolbar-nowrap\.mjs'/)
  const push = read('scripts/lib/push-gate-check.mjs')
  assert.match(push, /import \{ checkToolbarNowrapTarget \} from '\.\/toolbar-nowrap-guard\.mjs'/)
  assert.match(push, /checkToolbarNowrapTarget\(\{ root: cwd, target: newrev, env \}\)/)
  assert.match(push, /底栏不换行不变量红线/)
  const redline = read('scripts/lib/ui-redline-range.mjs')
  assert.match(redline, /import \{ checkToolbarNowrapTarget \} from '\.\/toolbar-nowrap-guard\.mjs'/)
  assert.match(redline, /checkToolbarNowrapTarget\(\{ root, target, env \}\)/)
  const bypass = read('scripts/object-space-land.mjs')
  assert.match(bypass, /function runToolbarNowrapGate\(\{ root, tree, base, paths \}\)/)
  assert.match(bypass, /const r = runToolbarNowrapGate\(\{/)
  assert.match(bypass, /toolbarNowrapGate = r/)
  assert.match(bypass, /toolbarNowrapGate && !toolbarNowrapGate\.pass/)
  const cli = read('scripts/check-toolbar-nowrap.mjs')
  assert.match(cli, /checkToolbarNowrapTarget\(/)
  assert.match(cli, /TOOLBAR_GUARD_OFFLINE_FILES/)
  assert.match(cli, /readFlag\('--rev'\)/)
  const guardian = read('scripts/guardian-runner.mjs')
  assert.match(guardian, /check-toolbar-nowrap\.mjs/)
  const gateFiles = [
    'scripts/lib/pre-commit-hook.js',
    'scripts/land-file.mjs',
    'scripts/lib/push-gate-check.mjs',
    'scripts/lib/ui-redline-range.mjs',
    'scripts/check-toolbar-nowrap.mjs',
    'scripts/lib/toolbar-nowrap-guard.mjs',
    'scripts/object-space-land.mjs',
  ]
  // 只钉本守门自己的跳过变量命名(NOWRAP/TOOLBAR_NOWRAP);pre-commit-hook 里既有
  // HUSKY_SKIP_CHAT_TOOLBAR_PARITY 属于跨端工具条一致性门,与本门无关,不得误伤。
  const skipVarRe =
    /SKIP[A-Z_]*NOWRAP|NOWRAP[A-Z_]*SKIP|SKIP[A-Z_]*TOOLBAR_NOWRAP|TOOLBAR_NOWRAP[A-Z_]*(?:SKIP|BYPASS)/i
  for (const rel of gateFiles) {
    assert.doesNotMatch(read(rel), skipVarRe, `${rel} 不得为底栏不换行守门留跳过变量`)
  }
})
