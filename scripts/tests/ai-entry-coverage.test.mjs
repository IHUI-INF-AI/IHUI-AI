// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 338 判据自检：check-ai-entry-coverage.mjs
 *
 * 构造最小 fixture（app 目录 + src 骨架）覆盖七种形态：
 *   ① 路由归一（路由组括号 / 动态段）
 *   ② 豁免清单解析（唯一真相源标记）
 *   ③ 健康骨架 → 全站 100%
 *   ④ 骨架断链 → 非豁免页面全部算 missing
 *   ⑤ 缺豁免块 → 未判定（exit 2 语义）
 *   ⑥ 0 个页面 → 未判定
 *   ⑦ 豁免前缀下的子路径同样豁免
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import {
  EXEMPT_MARKER,
  judge,
  listPages,
  parseExemptPaths,
  routeOf,
} from '../check-ai-entry-coverage.mjs'

const SHELL_SOURCE = `
'use client'
import { AISidePanel as AISidePanelImpl } from '@/components/ai/ai-side-panel'

/**
 * ${EXEMPT_MARKER} AI 协作路径刻意豁免的路由
 */
const AI_ENTRY_EXEMPT_PATHS = ['/login', '/browser-pip'] as const

export function GlobalShell({ children }) {
  const pathname = '/'
  if ((AI_ENTRY_EXEMPT_PATHS).includes(pathname)) {
    return children
  }
  return <AISidePanel />
}
`

const FILES = {
  'apps/web/app/layout.tsx': `import { GlobalShell } from '@/components/layout/GlobalShell'\nexport default function L({children}) { return <GlobalShell>{children}</GlobalShell> }`,
  'apps/web/app/page.tsx': `export default function P() { return <div>home</div> }`,
  'apps/web/app/(main)/orders/page.tsx': `export default function P() { return <div>orders</div> }`,
  'apps/web/app/(main)/orders/[id]/page.tsx': `export default function P() { return <div>order detail</div> }`,
  'apps/web/app/support/page.tsx': `import { AiAssistButton } from '@/components/ai/ai-assist'\nexport default function P() { return <AiAssistButton /> }`,
  'apps/web/app/login/page.tsx': `export default function P() { return <div>login</div> }`,
  'apps/web/src/components/layout/GlobalShell.tsx': SHELL_SOURCE,
  'apps/web/src/components/layout/MainShell.tsx': `<button data-testid="mobile-ai-button" />`,
  'apps/web/src/components/ai/ai-side-panel.tsx': `import { PageAssistChip } from './page-assist-chip'\nexport function AISidePanel() { return <PageAssistChip /> }`,
  'apps/web/src/components/sidebar/SidebarQuickActions.tsx': `useAiPanelStore.getState().openMaster()`,
}

function makeFixture(overrides = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-entry-coverage-'))
  const merged = { ...FILES, ...overrides }
  for (const [rel, content] of Object.entries(merged)) {
    if (content === null) continue
    const full = path.join(root, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content, 'utf8')
  }
  return {
    root,
    appDir: path.join(root, 'apps/web/app'),
    srcDir: path.join(root, 'apps/web/src'),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  }
}

test('① 路由归一：路由组去掉括号，动态段归一成 :param', () => {
  const fixture = makeFixture()
  try {
    const detail = path.join(fixture.appDir, '(main)/orders/[id]/page.tsx')
    assert.equal(routeOf(detail, fixture.appDir), '/orders/:id')
    const home = path.join(fixture.appDir, 'page.tsx')
    assert.equal(routeOf(home, fixture.appDir), '/')
  } finally {
    fixture.cleanup()
  }
})

test('② 豁免清单解析：[AI-ENTRY-EXEMPT] 块是唯一真相源', () => {
  const paths = parseExemptPaths(SHELL_SOURCE)
  assert.deepEqual(paths, ['/login', '/browser-pip'])
  assert.equal(parseExemptPaths('no marker here'), null)
})

test('③ 健康骨架：全部页面归类为 shell / pageLevel / exempt，覆盖率 100%', () => {
  const fixture = makeFixture()
  try {
    const result = judge({ appDir: fixture.appDir, srcDir: fixture.srcDir })
    assert.equal(result.state, 'ok')
    assert.equal(result.coverage, '100.0%')
    // 5 页：home / orders / 订单详情 → shell；support → pageLevel；login → exempt
    assert.equal(result.number.total, 5)
    assert.equal(result.number.shell, 3)
    assert.equal(result.number.pageLevel, 1)
    assert.equal(result.number.exempt, 1)
    assert.equal(result.number.missing, 0)
  } finally {
    fixture.cleanup()
  }
})

test('④ 骨架断链：GlobalShell 少了 AISidePanel → 非豁免页面全部算 missing', () => {
  const fixture = makeFixture({
    'apps/web/src/components/layout/GlobalShell.tsx': SHELL_SOURCE.replace(
      '<AISidePanel />',
      '<div />',
    ),
  })
  try {
    const result = judge({ appDir: fixture.appDir, srcDir: fixture.srcDir })
    assert.equal(result.state, 'bad')
    assert.equal(result.number.missing, 3)
    assert.deepEqual(
      result.shell.checks.filter((c) => !c.ok).map((c) => c.id),
      ['shell-renders-ai-panel'],
    )
    assert.ok(result.number.covered < result.number.total)
  } finally {
    fixture.cleanup()
  }
})

test('⑤ 缺豁免块 → 未判定，不回落硬编码白名单', () => {
  const fixture = makeFixture({
    'apps/web/src/components/layout/GlobalShell.tsx': SHELL_SOURCE.replace(EXEMPT_MARKER, ''),
  })
  try {
    const result = judge({ appDir: fixture.appDir, srcDir: fixture.srcDir })
    assert.equal(result.state, 'undetermined')
    assert.match(result.reason, /豁免清单/)
  } finally {
    fixture.cleanup()
  }
})

test('⑥ 0 个页面 → 未判定，不记绿', () => {
  const fixture = makeFixture()
  try {
    for (const page of listPages(fixture.appDir)) fs.rmSync(page, { force: true })
    const result = judge({ appDir: fixture.appDir, srcDir: fixture.srcDir })
    assert.equal(result.state, 'undetermined')
    assert.match(result.reason, /0 个 page\.tsx/)
  } finally {
    fixture.cleanup()
  }
})

test('⑦ 豁免前缀下的子路径同样豁免', () => {
  const fixture = makeFixture({
    'apps/web/app/login/embed/page.tsx': `export default function P() { return <div>embed</div> }`,
  })
  try {
    const result = judge({ appDir: fixture.appDir, srcDir: fixture.srcDir })
    assert.equal(result.number.total, 6)
    assert.equal(result.number.exempt, 2)
    assert.equal(result.state, 'ok')
  } finally {
    fixture.cleanup()
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
