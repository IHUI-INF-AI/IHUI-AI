// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  findCanvasBackgroundViolations,
  findCanvasMinimapContractViolations,
} from '../check-canvas-visual-language.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

test('无限画布预览视觉语言守门已接入 pre-commit 且无跳过变量', () => {
  const pre = read('scripts/lib/pre-commit-hook.js')
  assert.match(pre, /check-canvas-visual-language\.mjs\s+--staged/)
  assert.doesNotMatch(pre, /HUSKY_SKIP_CANVAS_VISUAL|IHUI_[A-Z_]*CANVAS[A-Z_]*SKIP/i)
})

test('视觉规范文档已写入画布预览 token 红线与守门入口', () => {
  const doc = read('docs/UI_GUIDELINES.md')
  assert.match(doc, /## 14\.1 无限画布 \/ AI 面板总览预览视觉语言/)
  assert.match(doc, /check-canvas-visual-language\.mjs/)
  assert.match(doc, /foreground.*primary.*只允许用于正文、主图标、主按钮、选中\/聚焦态/)
  assert.match(doc, /bg-shell-panel.*工作区|工作区.*bg-shell-panel/)
  assert.match(doc, /概览图/)
  assert.match(doc, /canvas-minimap\.tsx/)
  assert.match(doc, /最小化/)
  assert.match(doc, /### 3\.4 投影与裁剪分层/)
  assert.match(doc, /投影必须允许溢出容器边界/)
  const agents = read('AGENTS.md')
  assert.match(agents, /6\.9 \*\*无限画布(?:预览)?视觉语言红线/)
  assert.match(agents, /Tailwind 彩色名调色板|check-canvas-visual-language\.mjs/)
  assert.match(agents, /bg-shell-panel/)
  assert.match(agents, /CanvasMinimap|canvas-minimap\.tsx/)
  assert.match(agents, /最小化/)
})

test('无限画布工作台外框与视口底色和 MainShell 工作区底卡同 token(bg-shell-panel)', () => {
  const shell = read('apps/web/src/components/layout/MainShell.tsx')
  const workspaceClass = shell.match(/className="workspace-container[^"]*"/)?.[0] ?? ''
  const workspaceBg = workspaceClass.match(/\bbg-[^\s"]+/g) ?? []
  assert.deepEqual(workspaceBg, ['bg-shell-panel'], '工作区底卡必须使用唯一底色 bg-shell-panel')

  const workbench = read('apps/web/src/components/canvas/infinite-canvas-workbench.tsx')
  assert.deepEqual(
    findCanvasBackgroundViolations(workbench),
    [],
    '无限画布工作台外框与视口必须与工作区底卡同底色 bg-shell-panel,不得自选第二套背景 token',
  )
  assert.match(workbench, /data-testid="ai-panel-infinite-canvas"/)
  assert.match(workbench, /data-testid="infinite-canvas"/)
})

test('右下角概览图默认隐藏为淡色触发点、靠近淡入悬浮小窗,仍复用 MiniMap 且不用前景色填充', () => {
  const workbench = read('apps/web/src/components/canvas/infinite-canvas-workbench.tsx')
  assert.deepEqual(
    findCanvasMinimapContractViolations(
      workbench,
      'apps/web/src/components/canvas/infinite-canvas-workbench.tsx',
    ),
    [],
  )
  assert.match(workbench, /<CanvasMinimap\s*\/>/)
  assert.doesNotMatch(workbench, /<MiniMap\b/)

  const minimap = read('apps/web/src/components/canvas/canvas-minimap.tsx')
  assert.deepEqual(findCanvasMinimapContractViolations(minimap), [])
  assert.match(minimap, /data-testid="canvas-minimap-trigger"/)
  assert.match(minimap, /data-testid="canvas-minimap-panel"/)
  assert.match(minimap, /data-minimap-state=/)
  assert.match(minimap, /aria-expanded=\{open\}/)
  assert.match(minimap, /onPointerEnter=/)
  assert.match(minimap, /MINIMAP_CLOSE_DELAY_MS/)
  assert.match(minimap, /color-mix\(in srgb, var\(--color-muted-foreground\)/)
  assert.match(minimap, /nodeComponent=\{CanvasMinimapMarker\}/)
  assert.match(minimap, /MINIMAP_MARKER_SCALE/)
  assert.doesNotMatch(minimap, /var\(--color-(?:foreground|primary)\)/)
  // 旧版常驻「概览」卡片标题/最小化按钮已移除,不再回潮成右下角大卡片
  assert.doesNotMatch(minimap, /canvas-minimap-collapse|canvas-minimap-expand/)
  assert.doesNotMatch(minimap, /minimizeMinimap.*<\/span>|>\{t\('minimap'\)\}<\/span>/)

  for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
    const messages = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
    for (const key of ['minimap', 'minimizeMinimap', 'expandMinimap']) {
      assert.equal(
        typeof messages.canvasUi[key],
        'string',
        `${lang}.json 缺少 canvasUi.${key}`,
      )
    }
    assert.equal(
      typeof messages.canvasWorkbench.viewDockAria,
      'string',
      `${lang}.json 缺少 canvasWorkbench.viewDockAria`,
    )
  }
})

test('画布预览占位不再使用纯黑前景色填充或全浓度 muted-foreground', () => {
  const preview = read('apps/web/src/components/canvas/canvas-ai-panel-preview.tsx')
  assert.doesNotMatch(preview, /\b(?:bg|text|fill|stroke|border|ring)-(?:foreground|primary)\b/)
  assert.doesNotMatch(preview, /\b(?:bg|text)-muted-foreground(?![/\w-])/)
  assert.doesNotMatch(preview, /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\(/)
})

test('RN 画布预览 toneHex 只传中性 tertiary,不得传 primary/secondary', () => {
  const card = read('apps/mobile-rn/src/components/canvas/CanvasNodeCard.tsx')
  assert.match(card, /toneHex=\{tk\.text\.tertiary\}/)
  assert.doesNotMatch(card, /toneHex=\{\s*tk\.text\.(?:primary|secondary)\b/)
})

test('画布视觉红线已接入推送中继和全部旁路入库通道,绕开 pre-commit 也拦得住', () => {
  const push = read('scripts/lib/push-gate-check.mjs')
  assert.match(push, /import \{ checkCanvasRange \} from '\.\.\/check-canvas-visual-language\.mjs'/)
  assert.match(push, /无限画布视觉语言红线/)
  assert.match(push, /checkCanvasRange\(\{/)
  const land = read('scripts/land-file.mjs')
  assert.match(land, /check-canvas-visual-language\.mjs', '--staged'/)
  const osl = read('scripts/object-space-land.mjs')
  assert.match(osl, /function runCanvasVisualLanguageGate/)
  assert.match(osl, /check-canvas-visual-language\.mjs/)
  assert.match(osl, /runCanvasVisualLanguageGate\(\{/)
  const gate = read('scripts/check-canvas-visual-language.mjs')
  assert.match(gate, /export function checkCanvasRange/)
  for (const file of ['scripts/lib/pre-commit-hook.js', 'scripts/land-file.mjs', 'scripts/object-space-land.mjs', 'scripts/lib/push-gate-check.mjs']) {
    assert.doesNotMatch(read(file), /(?:SKIP|BYPASS)[A-Z_]*(?:CANVAS|VISUAL)|(?:CANVAS|VISUAL)[A-Z_]*(?:SKIP|BYPASS)/i, `${file} 不得为画布视觉守门留跳过变量`)
  }
})

test('推送中继安装脚本覆盖当前 origin(ssh GitHub) 与 gitee 远端,中继能真正装到两台远端', () => {
  const setup = read('scripts/setup-push-gate.mjs')
  assert.match(setup, /\['origin', 'gitee', 'github'\]/)
  assert.match(setup, /ssh:\/\//)
  assert.match(setup, /path\.join\(GATE_ROOT, `\$\{remoteName\}\.git`\)/)
})

test('极简专业工具风画布:工具栏收口、左下视图工具条与低倍率灰块/中性连线单源不回退', () => {
  const workbench = read('apps/web/src/components/canvas/infinite-canvas-workbench.tsx')
  assert.match(workbench, /<CanvasToolbar/)
  assert.match(workbench, /<CanvasViewDock/)
  assert.match(workbench, /<Background[\s\S]{0,220}gap=\{dotGap\}[\s\S]{0,220}color="var\(--color-line-divider\)"/)
  assert.doesNotMatch(workbench, /rounded-xl border border-line-container bg-card shadow-elevation-sm|<MiniMap\b/)

  const toolbar = read('apps/web/src/components/canvas/canvas-toolbar.tsx')
  assert.match(toolbar, /data-testid="canvas-toolbar-more"/)
  assert.match(toolbar, /data-testid="canvas-toolbar-auto-layout"/)
  assert.match(toolbar, /data-testid="canvas-toolbar-import"/)
  assert.match(toolbar, /data-testid="canvas-save"/)
  assert.match(toolbar, /data-testid="canvas-sync-status"/)
  assert.match(toolbar, /<span className="truncate">\{chip\.text\}<\/span>/)
  assert.doesNotMatch(toolbar, /data-testid="canvas-(?:undo|redo|zoom-(?:in|out)|fit-view)"/)
  assert.doesNotMatch(toolbar, /bg-card[^"]*shadow-elevation|shadow-elevation-sm/)

  const dock = read('apps/web/src/components/canvas/canvas-view-dock.tsx')
  for (const id of ['canvas-view-dock', 'canvas-undo', 'canvas-redo', 'canvas-zoom-out', 'canvas-zoom-percent', 'canvas-zoom-in', 'canvas-fit-view']) {
    assert.match(dock, new RegExp(`data-testid="${id}"`), `左下视图工具条缺少 ${id}`)
  }

  assert.match(dock, /rounded-lg/)
  assert.doesNotMatch(dock, /rounded-(?:full|pill)\b/)
  const nodeCard = read('apps/web/src/components/canvas/canvas-node-card.tsx')
  assert.match(nodeCard, /const overview = overviewZoom && !selected/)
  assert.match(nodeCard, /data-canvas-overview=/)
  assert.match(nodeCard, /!isAiPanel && liveZoom/)
  assert.match(nodeCard, /overview \? 'border-line-container\/80 bg-card'/)
  assert.match(nodeCard, /<CanvasAiPanelPreview tab=\{aiPanelTab\} framed=\{false\}/)
  assert.doesNotMatch(nodeCard, /overview \? '[^']*bg-muted'/)

  const edge = read('apps/web/src/components/canvas/canvas-edge.tsx')
  assert.match(edge, /var\(--color-line-container-strong\)/)
  assert.match(edge, /var\(--color-muted-foreground\)/)
  assert.match(edge, /vectorEffect="non-scaling-stroke"/)
  assert.match(edge, /aiActive \? \(\s*<defs>/)
  assert.doesNotMatch(edge, /strokeOpacity=\{active \? 0\.2/)

  for (const file of ['apps/web/src/components/canvas/canvas-minimap.tsx', 'apps/web/src/components/canvas/canvas-node-card.tsx']) {
    assert.match(read(file), /motion-safe:transition|motion-reduce:transition-none/, `${file} 必须适配 reduced motion`)
  }
  assert.match(workbench, /prefers-reduced-motion/)
})

test('画布投影宿主不带 overflow-hidden,投影层与内容裁剪层已拆开', () => {
  const nodeCard = read('apps/web/src/components/canvas/canvas-node-card.tsx')
  assert.doesNotMatch(nodeCard, /group relative flex h-full w-full flex-col overflow-hidden/)
  assert.match(nodeCard, /flex min-h-0 flex-1 flex-col overflow-hidden/)
  assert.match(nodeCard, /border-line-focus shadow-elevation-sm/)

  const minimap = read('apps/web/src/components/canvas/canvas-minimap.tsx')
  assert.doesNotMatch(minimap, /h-\[90px\] w-\[138px\] overflow-hidden/)
  assert.match(minimap, /h-full w-full overflow-hidden rounded-md/)
  assert.match(minimap, /shadow-elevation-md/)

  const inspector = read('apps/web/src/components/canvas/canvas-inspector.tsx')
  assert.doesNotMatch(inspector, /flex flex-col overflow-hidden bg-card/)
  assert.match(inspector, /flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl/)
  assert.match(inspector, /shadow-elevation-lg/)

  const sidebar = read('apps/web/src/components/canvas/canvas-sidebar.tsx')
  assert.doesNotMatch(sidebar, /flex flex-col overflow-hidden bg-card/)
  assert.match(sidebar, /flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl/)
  assert.match(sidebar, /shadow-elevation-lg/)

  const guard = read('scripts/check-shadow-single-source.mjs')
  assert.match(guard, /judgeWebClipViolations/)
  assert.match(guard, /scripts\/data\/shadow-clip-baseline\.json/)
})

test('画布悬浮层不使用液态玻璃背景模糊(backdrop-filter 四角方形裁切回归)', () => {
  const canvasFiles = [
    'apps/web/src/components/canvas/canvas-view-dock.tsx',
    'apps/web/src/components/canvas/canvas-minimap.tsx',
    'apps/web/src/components/canvas/canvas-selection-bar.tsx',
    'apps/web/src/components/canvas/canvas-media-node-body.tsx',
    'apps/web/src/components/canvas/infinite-canvas-workbench.tsx',
  ]
  for (const file of canvasFiles) {
    const text = read(file)
    const hit = text
      .split(/\r?\n/)
      .find(
        (line) =>
          /backdrop-blur|backdropFilter\s*:|backdrop-filter\s*:|<BlurView\b|expo-blur/.test(line) &&
          !/^\s*(?:\/\/|\*|\/\*)/.test(line),
      )
    assert.equal(hit, undefined, `${file} 仍使用背景模糊/液态玻璃: ${hit}`)
  }
  const dock = read(canvasFiles[0])
  assert.match(dock, /rounded-lg border border-line-container bg-card p-1 text-foreground shadow-elevation-md/)
  assert.doesNotMatch(dock, /rounded-(?:full|pill)\b/)
  const guard = read('scripts/check-canvas-visual-language.mjs')
  assert.match(guard, /canvas-backdrop-glass/)
  assert.match(guard, /backdrop-blur/)
})

test('画布全部生产组件不使用 Tailwind 彩色名调色板,守门覆盖全画布目录', () => {
  const gate = read('scripts/check-canvas-visual-language.mjs')
  assert.match(gate, /export function isWebCanvasUiFile/)
  assert.match(gate, /collectWebCanvasFiles/)

  const palette =
    /(?:^|[^a-zA-Z0-9-])(?:[a-z0-9-]+:)*(?:bg|text|border(?:-[trblxyse])?|from|via|to|ring(?:-offset)?|fill|stroke|shadow|outline)-(?:violet|indigo|fuchsia|purple|pink|rose|lime|emerald|teal|cyan|sky|blue|amber|orange|yellow|red|green|slate|gray|zinc|neutral|stone)(?:-(?:50|[1-9]00|950))?(?:\/\d+)?\b/
  const root = path.join(ROOT, 'apps/web/src/components/canvas')
  const files = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === '__tests__') continue
        walk(full)
      } else if (
        entry.isFile() &&
        /\.(ts|tsx)$/.test(entry.name) &&
        !/\.test\./.test(entry.name) &&
        entry.name !== 'canvas-ai-cursor.tsx'
      ) {
        files.push(full)
      }
    }
  }
  walk(root)
  assert.ok(files.length > 0)
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8')
    const hit = text.split(/\r?\n/).find((line) => palette.test(line))
    assert.equal(hit, undefined, `${path.relative(ROOT, file)} 仍使用 Tailwind 彩色名调色板: ${hit}`)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
