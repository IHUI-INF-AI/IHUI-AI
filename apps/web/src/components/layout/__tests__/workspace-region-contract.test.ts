// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

/**
 * 「工作区」区域契约锁(2026-12-27 李总确认,术语定死)
 *
 * 用户确认:「工作区」= 顶部标签栏下方、独立背景色(bg-shell-panel)的内容容器(不含顶部标签栏那一行)。
 * 唯一实现 = MainShell 的工作区卡片 [data-workspace-card]。本锁钉死:
 *  ① MainShell 里 data-workspace-card 只出现一处定义,且同节点带 role="region" + aria-label="工作区";
 *  ② 卡片是 bg-shell-panel + rounded-xl 容器,内部唯一 main#main 滚动容器;
 *  ③ docs/UI_GUIDELINES.md §15 记着同一口径(防"别人看了也不知道")。
 * 任何把「工作区」另起别名、把左侧 AI 面板的「空工作区」绑定 chip 当工作区、或删改 ARIA 锚点的改动,本锁判红。
 */
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const LAYOUT_DIR = resolve(HERE, '..')
const REPO_ROOT = resolve(HERE, '../../../../../..')

const MAIN_SHELL = readFileSync(join(LAYOUT_DIR, 'MainShell.tsx'), 'utf8')
const UI_GUIDELINES = readFileSync(join(REPO_ROOT, 'docs', 'UI_GUIDELINES.md'), 'utf8')
const MARKETING_LAYOUT = readFileSync(
  join(REPO_ROOT, 'apps', 'web', 'app', '(marketing)', 'layout.tsx'),
  'utf8',
)
const WORK_PANEL = readFileSync(
  join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'web-work-panel.tsx'),
  'utf8',
)
const NAV_LOADING_OVERLAY = readFileSync(
  join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'common', 'NavLoadingOverlay.tsx'),
  'utf8',
)
const Z_TOKENS = readFileSync(
  join(REPO_ROOT, 'packages', 'design-tokens', 'src', 'styles', 'tokens.css'),
  'utf8',
)

describe('「工作区」= [data-workspace-card] 内容容器(术语定死契约锁)', () => {
  it('① MainShell 的 data-workspace-card 定义唯一,同节点带 role="region" + aria-label="工作区"', () => {
    const attrDefs = MAIN_SHELL.match(/^\s*data-workspace-card\s*$/gm) ?? []
    expect(attrDefs.length, 'MainShell 只允许一个 data-workspace-card 节点').toBe(1)
    expect(MAIN_SHELL).toMatch(/role="region"\s+aria-label="工作区"\s+data-workspace-card/)
  })

  it('② 工作区卡片是 bg-shell-panel 圆角容器,内部唯一 main#main 滚动容器', () => {
    const attrMatch = MAIN_SHELL.match(/^[ \t]*data-workspace-card[ \t]*$/m)
    expect(attrMatch?.index, '找不到 data-workspace-card 属性定义行').toBeTypeOf('number')
    const idx = attrMatch!.index!
    const cardStart = MAIN_SHELL.lastIndexOf('<div', idx)
    const cardHead = MAIN_SHELL.slice(cardStart, idx)
    expect(cardHead).toContain('bg-shell-panel')
    expect(cardHead).toContain('rounded-xl')
    expect(MAIN_SHELL.match(/^\s*<main\b/gm)?.length ?? 0).toBe(1)
    expect(MAIN_SHELL).toMatch(/<main\s+ref=\{mainRef\}\s+id="main"/)
  })

  it('③ docs/UI_GUIDELINES.md §15 记着同一口径(别人看了也知道)', () => {
    expect(UI_GUIDELINES).toContain('## 15. 「工作区」区域定义')
    expect(UI_GUIDELINES).toContain('data-workspace-card')
    expect(UI_GUIDELINES).toContain('aria-label="工作区"')
  })

  it('④ 工作区卡片是封闭画框:isolate + transform:translateZ(0)(fixed 以卡片为参照、z-index 不出卡片)', () => {
    const cardLine =
      MAIN_SHELL.split('\n').find(
        (l) =>
          l.includes('className=') &&
          l.includes('bg-shell-panel') &&
          l.includes('rounded-xl') &&
          l.includes('cursor-default'),
      ) ?? ''
    expect(cardLine).toContain('isolate')
    expect(cardLine).toContain('[transform:translateZ(0)]')
    expect(cardLine).toContain('overflow-hidden')
    // 营销路由首页的工作区卡片同样要封闭画框,否则首页的 fixed 浮层仍按整窗定位
    expect(MARKETING_LAYOUT).toContain('isolate')
    expect(MARKETING_LAYOUT).toContain('[transform:translateZ(0)]')
    expect(MARKETING_LAYOUT).toMatch(/role="region"\s+aria-label="工作区"\s+data-workspace-card/)
  })

  it('⑤ 内置浏览器工作面板停靠态与工作区卡片同几何(右下各 8px、左对齐顶栏内容线全断点同一口径、圆角一致)', () => {
    const dockLine =
      WORK_PANEL.split('\n').find(
        (l) => l.includes('panelLayout') === false && l.includes('rounded-xl bg-shell-panel'),
      ) ?? ''
    expect(dockLine, '找不到工作面板停靠态的定位类').not.toBe('')
    expect(dockLine).toContain('mr-2')
    expect(dockLine).toContain('mb-2')
    // 左内缩必须与 MainShell 卡片同吃 --topbar-content-left，不得按断点另写 ml-2（窄视口会左偏 8px）
    expect(dockLine).toContain('ml-[var(--topbar-content-left)]')
    expect(dockLine).not.toMatch(/(?<![\w-])ml-2(?![-\w])/)
    expect(dockLine).not.toContain('min-[640px]:ml-')
    // 旧写法(裸 absolute inset-0)比工作区卡片多出左/下 8px,停靠页会压出工作区
    expect(WORK_PANEL).not.toContain("return 'absolute inset-0 z-[1000] rounded-xl bg-shell-panel'")
  })

  it('⑦ 内容区加载罩与工作区卡片同几何(不冒出卡片外的 8px 边距)', () => {
    const overlayLine =
      NAV_LOADING_OVERLAY.split('\n').find((l) => l.includes('absolute inset-0 z-10')) ?? ''
    expect(overlayLine, '找不到加载罩定位类').not.toBe('')
    expect(overlayLine).toContain('mr-2')
    expect(overlayLine).toContain('mb-2')
    expect(overlayLine).toContain('ml-[var(--topbar-content-left)]')
  })

  it('⑥ 层级令牌顺序:z-sticky(990) < z-overlay(1000) < z-modal(2000)', () => {
    const tokenValue = (name: string): number | null => {
      for (const line of Z_TOKENS.split('\n')) {
        const m = line.match(new RegExp(`^\\s*${name}:\\s*(\\d+);`))
        if (m) return Number(m[1])
      }
      return null
    }
    expect(tokenValue('--z-sticky')).toBe(990)
    expect(tokenValue('--z-overlay')).toBe(1000)
    expect(tokenValue('--z-modal')).toBe(2000)
  })

  it('⑧ 卡内 fixed 右键菜单(IDE 五处)都经 clampWorkspaceFixedPos 换算到卡片坐标系,不再直接写鼠标视口坐标', () => {
    const files = [
      'components/ide/diff-file-list.tsx',
      'components/ide/editor-tab-bar.tsx',
      'components/ide/file-explorer/FileTreeNode.tsx',
      'components/ide/file-explorer/FileContextMenu.tsx',
      'components/ide/terminal-panel/TerminalContextMenu.tsx',
    ]
    for (const rel of files) {
      const src = readFileSync(join(REPO_ROOT, 'apps', 'web', 'src', rel), 'utf8')
      expect(src, `${rel} 未接 clampWorkspaceFixedPos`).toContain('clampWorkspaceFixedPos(')
      expect(src, `${rel} 仍有按视口直接写的 left 坐标`).not.toMatch(
        /left:\s*Math\.min\([^)]*window\.innerWidth/,
      )
    }
  })

  it('⑨ 内嵌 CDP 浏览器画布坐标经 clientToBrowserDeviceCoords(减画布左上角+按内部分辨率换算,不再直接拿 clientX 当设备坐标)', () => {
    const src = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'cdp-browser-view.tsx'),
      'utf8',
    )
    expect(src).toContain('clientToBrowserDeviceCoords(')
    expect(src).toMatch(/const rect = canvas\.getBoundingClientRect\(\)/)
  })

  it('⑩ 远程控制页 CSS 旋转兜底态按工作区卡片尺寸铺满(width/height 取 rotateBox,不再写死视口 100vh/100vw 溢出被裁)', () => {
    const src = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'remote', 'page.tsx'),
      'utf8',
    )
    expect(src).toContain('rotateBox ? rotateBox.height :')
    expect(src).toContain('rotateBox ? rotateBox.width :')
    expect(src).toContain("closest<HTMLElement>('[data-workspace-card]')")
    // 旋转态手势坐标反解(root 钉在卡片原点、未旋转高=卡片宽)同样按卡片口径,不得退回视口宽/视口原点
    const gestures = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'remote', 'use-remote-gestures.ts'),
      'utf8',
    )
    expect(gestures).toContain('const cx = clientY - originY')
    expect(gestures).toContain('const cy = originX + rootH - clientX')
  })

  it('⑪ 卡内 inline fixed 弹窗按卡片尺寸收敛(设计页模板弹窗不再用 90vw 宽于卡片被裁)', () => {
    const src = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'design', 'TemplateDialog.tsx'),
      'utf8',
    )
    expect(src).toContain('min(720px, calc(100% - 32px))')
    expect(src).not.toContain('min(720px, 90vw)')
  })

  it('⑫ 盈亏监控剧场模式(fixed inset-0)不得再叠加 --work-area-left 视口偏移(封闭画框后会在卡内二次右移被裁)', () => {
    const src = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'app',
        '(main)',
        'admin',
        'monitor',
        'panels',
        'model-pnl-view.tsx',
      ),
      'utf8',
    )
    expect(src).not.toMatch(/left:\s*'var\(--work-area-left/)
  })

  it('⑬ 图片查看器全屏层按卡片尺寸收敛(不再用 90vw/90vh 宽高于卡片被裁)', () => {
    const src = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'media', 'ImageViewer.tsx'),
      'utf8',
    )
    expect(src).toContain('max-w-[min(90vw,100%)]')
    expect(src).toContain('max-h-[min(90vh,100%)]')
  })

  it('⑭ 卡内草稿预览提示条锚定工作区(FloatingBanner 不得在卡片内吃视口 left 变量,改 anchor="workspace" 卡内居中)', () => {
    const previewBanner = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'marketing', 'PreviewBanner.tsx'),
      'utf8',
    )
    const floatingBanner = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'FloatingBanner.tsx'),
      'utf8',
    )
    // 草稿预览条长在 MarketingHomeSurface 里(卡片内):封闭画框后 fixed 以卡片为包含块,
    // 吃 --work-area-left/--topbar-tags-right 视口 left 会右移一个卡片原点、被 overflow-hidden 裁出卡片。
    expect(previewBanner).toContain('anchor="workspace"')
    expect(floatingBanner).toContain("anchor?: 'viewport' | 'workspace'")
    expect(floatingBanner).toContain(
      "anchor === 'workspace' ? 'left-0 z-sticky' : 'z-notification'",
    )
    expect(floatingBanner).toContain(
      "anchor === 'workspace' ? undefined : FLOATING_BANNER_ANCHOR_STYLE",
    )
  })

  it('⑮ 设计页四栏不把工作区撑出横向溢出(220/280/280 栏可收缩 + 下限,行容器 overflowX auto 兜底)', () => {
    const designDir = join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'design')
    const designPage = readFileSync(join(designDir, 'DesignPage.tsx'), 'utf8')
    const leftPanel = readFileSync(join(designDir, 'DesignLeftPanel.tsx'), 'utf8')
    const sourceEditor = readFileSync(join(designDir, 'HtmlSourceEditor.tsx'), 'utf8')
    const inspector = readFileSync(join(designDir, 'InspectorPanel.tsx'), 'utf8')
    const canvas = readFileSync(join(designDir, 'PreviewCanvas.tsx'), 'utf8')
    // 1280 视口 + 400 停靠 AI 面板 → 工作区卡片 806px、内容宽 774px;三栏写死 220/280/280 + 36 gap
    // 已超宽,曾把预览画布挤到 16px、右栏 Inspector 超出 42px 把 main 撑出横向滚动。
    expect(designPage).toContain("overflowX: 'auto'")
    expect(designPage).toContain('minWidth: 0')
    expect(leftPanel).toContain("flex: '0 1 220px'")
    expect(leftPanel).toContain('minWidth: 150')
    expect(sourceEditor).toContain("flex: '0 1 280px'")
    expect(inspector).toContain("flex: '0 1 280px'")
    expect(canvas).toContain('minWidth: 160')
    // 不得回退成不可收缩的固定栏
    expect(leftPanel).not.toContain("flex: '0 0 220px'")
    expect(sourceEditor).not.toContain("flex: '0 0 280px'")
    expect(inspector).not.toContain("flex: '0 0 280px'")
  })

  it('⑯ 远程页两个工作区浮层(体检/常用命令)portal 进工作区卡片并走层级令牌,不再挂 body 用 z-40/z-50 视口定位', () => {
    const tuneup = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'remote', 'RemoteTuneupPanel.tsx'),
      'utf8',
    )
    const commands = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'remote', 'RemoteCommandsPanel.tsx'),
      'utf8',
    )
    const layer = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'lib', 'workspace-fixed-layer.ts'),
      'utf8',
    )
    // 单一真相源:统一由 workspacePortalHost() 找 [data-workspace-card] 作 portal 宿主
    expect(layer).toContain('export function workspacePortalHost')
    expect(layer).toContain("querySelector<HTMLElement>('[data-workspace-card]')")
    for (const [name, src] of [
      ['RemoteTuneupPanel', tuneup],
      ['RemoteCommandsPanel', commands],
    ] as const) {
      expect(src, `${name} 未用 workspacePortalHost`).toContain('workspacePortalHost()')
      expect(src, `${name} 仍 portal 到 document.body`).not.toMatch(
        /createPortal\([\s\S]*?document\.body/,
      )
      expect(src, `${name} 仍写 z-40/z-50 魔数`).not.toMatch(/(?<![\w-])z-(40|50)(?![\w-])/)
      expect(src, `${name} 未用层级令牌 z-overlay`).toContain('z-overlay')
      expect(src, `${name} 宽度未按卡片收敛`).toContain('max-w-[calc(100%-3rem)]')
      expect(src, `${name} 仍用视口高度单位 vh`).not.toContain('vh]')
    }
  })

  it('⑰ 能力目录/REA 能力页的长串字段(target/probe/measured)必须可断行,不把工作区撑出横向滚动', () => {
    const directory = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'common', 'capability-directory.tsx'),
      'utf8',
    )
    const reaPage = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'rea-capabilities', 'PageClient.tsx'),
      'utf8',
    )
    // 实测 /rea-capabilities:长无空格串(如 preload/index.js:23:D.list/D.startDownload/...)把卡片撑到 955px,
    // main 横向滚出 337px。长串字段必须 [overflow-wrap:anywhere] 才允许在任意字符处断行。
    const directoryHits = directory.match(/\[overflow-wrap:anywhere\]/g) ?? []
    expect(
      directoryHits.length,
      'CapabilityDirectory 摘要/target 至少两处可断行',
    ).toBeGreaterThanOrEqual(2)
    expect(directory).toContain('min-w-0 max-w-full')
    const reaHits = reaPage.match(/\[overflow-wrap:anywhere\]/g) ?? []
    expect(reaHits.length, 'REA 能力页 probe/measured 至少两处可断行').toBeGreaterThanOrEqual(2)
  })

  it('⑱ 工作区页面同一 className 不得同时写 fixed 与 relative(构建 CSS 中 relative 在后会盖掉 fixed,弹层退回文档流)', () => {
    // 实测 2026-12-28:.next-green CSS 里 .fixed(23146) 在 .relative(23168) 之前,
    // /feature-center/documents 的 Markdown 预览 Card 因同时写了 fixed 与 relative,
    // 计算结果成了 position:relative——弹层不悬浮、变成文档流里被 inset 偏移的一张卡。
    const roots = [
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)'),
      join(REPO_ROOT, 'apps', 'web', 'src', 'components'),
    ]
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const ent of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, ent.name)
        if (ent.isDirectory()) walk(p)
        else if (ent.name.endsWith('.tsx')) {
          const lines = readFileSync(p, 'utf8').split('\n')
          lines.forEach((line, i) => {
            const m = line.match(/className="([^"]*)"/)
            if (!m) return
            const tokens = m[1]!.split(/\s+/)
            if (tokens.includes('fixed') && tokens.includes('relative')) {
              offenders.push(`${p.replace(REPO_ROOT, '')}:${i + 1}`)
            }
          })
        }
      }
    }
    roots.forEach(walk)
    expect(offenders, 'fixed 与 relative 同节点互斥(relative 会盖掉 fixed)').toEqual([])
  })

  it('⑲ 工作区页面内的模态弹层(Dialog/Sheet/Drawer/SearchInput)默认 portal 进工作区卡片,不再挂 body 按整窗定位', () => {
    const UI_REACT = join(REPO_ROOT, 'packages', 'ui-react', 'src')
    const PORTAL_SCOPE = readFileSync(join(UI_REACT, 'lib', 'workspace-portal.tsx'), 'utf8')
    expect(PORTAL_SCOPE).toContain('export function WorkspacePortalScope')
    expect(PORTAL_SCOPE).toContain('export function useWorkspacePortalContainer')
    expect(PORTAL_SCOPE).toContain("querySelector<HTMLElement>('[data-workspace-card]')")
    // 两个工作区布局都要挂作用域,否则营销路由/主路由至少有一边弹层仍漂到整窗
    expect(MAIN_SHELL).toContain('<WorkspacePortalScope>')
    expect(MARKETING_LAYOUT).toContain('<WorkspacePortalScope>')
    // 模态家族四个 Portal 出口一律消费作用域容器;显式 portalContainer 仍优先(文件预览)
    for (const rel of [
      'components/dialog.tsx',
      'components/drawer.tsx',
      'components/sheet.tsx',
      'components/search-input.tsx',
    ]) {
      const src = readFileSync(join(UI_REACT, rel), 'utf8')
      expect(src, `${rel} 未消费工作区作用域`).toContain('useWorkspacePortalContainer()')
      expect(src, `${rel} 的 Portal 未传 container`).toMatch(
        /<DialogPrimitive\.Portal[\s\S]{0,120}container=/,
      )
    }
    const dialogSrc = readFileSync(join(UI_REACT, 'components', 'dialog.tsx'), 'utf8')
    // 优先级:显式 portalContainer > 工作区作用域容器 > body(prettier 可能换行,按片段断言)
    expect(dialogSrc).toContain('portalContainer ??')
    expect(dialogSrc).toContain('workspaceContainer ??')
    // 禁止再出现不带 container 的裸 DialogPrimitive.Portal(等于绕过作用域回退整窗)
    const uiFiles = readdirSync(join(UI_REACT, 'components'))
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => readFileSync(join(UI_REACT, 'components', f), 'utf8'))
    for (const src of uiFiles) {
      const portals = src.match(/<DialogPrimitive\.Portal\b[^>]*>/g) ?? []
      for (const p of portals)
        expect(p, 'DialogPrimitive.Portal 必须显式给 container').toContain('container=')
    }
  })

  it('⑳ 工作区内的 popper 浮层(Select/DropdownMenu/Tooltip)仍挂 body 保持视口坐标,但碰撞边界必须收敛到工作区卡片', () => {
    const UI_REACT = join(REPO_ROOT, 'packages', 'ui-react', 'src')
    const SELECT = readFileSync(join(UI_REACT, 'components', 'select.tsx'), 'utf8')
    const TOOLTIP = readFileSync(join(UI_REACT, 'components', 'tooltip.tsx'), 'utf8')
    const DROPDOWN = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'ui', 'dropdown-menu.tsx'),
      'utf8',
    )
    for (const [name, src] of [
      ['Select', SELECT],
      ['Tooltip', TOOLTIP],
    ] as const) {
      expect(src, `${name} 未消费工作区 popper 边界`).toContain('useWorkspacePopperBoundary()')
      expect(src, `${name} 未把碰撞边界收敛到工作区卡片`).toContain(
        'collisionBoundary: workspaceContainer',
      )
    }
    expect(DROPDOWN).toContain('useWorkspacePopperBoundary')
    expect(
      DROPDOWN.match(/collisionBoundary: workspaceContainer/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(2)
    // popper 仍挂 body(不能塞进 transform 卡片,否则 floating-ui 的视口坐标会整体偏一个卡片原点)
    expect(SELECT).toContain('<SelectPrimitive.Portal>')
    expect(TOOLTIP).toContain('<TooltipPrimitive.Portal>')
    expect(DROPDOWN).toContain('<DropdownMenuPrimitive.Portal>')
    // 统一浮层 PortalPanel(IDE/表单 Select 等)同样要在工作区作用域内按卡片矩形 clamp/翻转
    const PORTAL_PANEL = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'feedback', 'portal-panel.tsx'),
      'utf8',
    )
    const PANEL_POSITION = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'hooks', 'use-portal-panel-position.ts'),
      'utf8',
    )
    const PANEL_COORDS = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'lib', 'portal-panel-position.ts'),
      'utf8',
    )
    expect(PORTAL_PANEL).toContain('useWorkspacePopperBoundary()')
    expect(PORTAL_PANEL).toContain('boundary: workspaceBoundary')
    expect(PANEL_POSITION).toContain('boundary')
    expect(PANEL_POSITION).toContain('getBoundingClientRect()')
    // 固定宽面板在窄卡/窄窗下不得超出边界:坐标返回值带 maxWidth,面板根样式消费
    expect(PANEL_COORDS).toContain('maxWidth: maxPanelW')
    expect(PORTAL_PANEL).toContain('maxWidth: coords.maxWidth')
  })

  it('㉑ 工作区其余自建 portal 浮层(批注工具条/大师编辑抽屉/幻灯片放映/交易大屏/内置浏览器右键菜单/移动端总管弹层)必须收进工作区卡片或按卡片边界约束', () => {
    const WEB = join(REPO_ROOT, 'apps', 'web')
    const UI_REACT = join(REPO_ROOT, 'packages', 'ui-react', 'src')
    const readWeb = (rel: string) => readFileSync(join(WEB, rel), 'utf8')

    // 共享自动提示层(原生 title 兜底):锚点在卡片内时按卡片矩形翻转/clamp 并限宽
    const AUTO_TOOLTIP = readFileSync(join(UI_REACT, 'components', 'tooltip.tsx'), 'utf8')
    expect(AUTO_TOOLTIP).toContain("closest('[data-workspace-card]')")
    expect(AUTO_TOOLTIP).toContain('maxWidth: position.maxWidth')

    // 工作区页面自建 portal:一律进工作区卡片/作用域容器,禁止再直接 portal 到 document.body
    const MASTER_EDITOR = readWeb('src/components/master/MasterAgentEditor.tsx')
    expect(MASTER_EDITOR).toContain('useWorkspacePortalContainer()')
    expect(MASTER_EDITOR).toContain('workspaceContainer ?? document.body')

    const MOBILE_MASTER = readWeb('src/components/master/mobile-master-observe-section.tsx')
    expect(MOBILE_MASTER).toContain('useWorkspacePortalContainer()')
    expect(
      MOBILE_MASTER.match(/workspaceContainer \?\? document\.body/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(2)

    const PPTX = readWeb('src/components/media/pptx-visual.tsx')
    expect(PPTX).toContain('useWorkspacePortalContainer()')
    expect(PPTX).toContain('workspaceContainer ?? document.body')

    const BIG_SCREEN = readWeb('src/features/assets/views/paper-trading/big-screen.tsx')
    expect(BIG_SCREEN).toContain('useWorkspacePortalContainer()')
    expect(BIG_SCREEN).toContain('workspaceContainer ?? document.body')

    // 资讯批注选区工具条:portal 进工作区卡片、卡内坐标定位、层级走 z-overlay
    const NEWS_ANNOTATIONS = readFileSync(
      join(WEB, 'app', '(main)', 'news', '[id]', 'NewsReaderAnnotations.tsx'),
      'utf8',
    )
    expect(NEWS_ANNOTATIONS).toContain('workspacePortalHost()')
    expect(NEWS_ANNOTATIONS).toContain('portalHost,')
    expect(NEWS_ANNOTATIONS).toContain('fixed z-overlay')

    // 内置浏览器右键菜单:三态(停靠/全屏/悬浮)一律按画布容器自身矩形 clamp 并挂 body 保持视口坐标
    const CDP = readWeb('src/components/work-panel/cdp-browser-view.tsx')
    expect(CDP).toContain('containerRef.current?.getBoundingClientRect()')
    expect(CDP).not.toContain('ctxMenuCard')
    expect(CDP).not.toContain("closest('[data-workspace-card]')")
  })

  it('㉒ 命令式确认框服务必须按触发交互把弹层宿主收进工作区卡片，工作区外仍回落整窗', () => {
    const WEB = join(REPO_ROOT, 'apps', 'web')
    const readWeb = (rel: string) => readFileSync(join(WEB, rel), 'utf8')
    const CONFIRM_SERVICE = readWeb('src/components/feedback/confirm-service.tsx')
    const CONFIRM_DIALOG = readWeb('src/components/feedback/ConfirmDialog.tsx')
    const MODAL = readWeb('src/components/feedback/Modal.tsx')
    const FIXED_LAYER = readWeb('src/lib/workspace-fixed-layer.ts')

    // 确认服务宿主挂在 app/layout 根部，拿不到 WorkspacePortalScope；
    // 必须在触发交互时捕获 [data-workspace-card] 并通过 portalContainer 透传。
    expect(FIXED_LAYER).toContain("closest('[data-workspace-card]')")
    expect(FIXED_LAYER).toContain('workspaceHostFromLastInteraction')
    expect(CONFIRM_SERVICE).toContain('workspaceHostFromLastInteraction()')
    expect(CONFIRM_SERVICE).toContain('portalContainer={current.container}')
    expect(CONFIRM_SERVICE).toContain('options.container !== undefined')
    expect(CONFIRM_DIALOG).toContain('portalContainer={portalContainer}')
    expect(MODAL).toContain('portalContainer={portalContainer}')
    expect(MODAL).toContain('portalContainer?: Element | null')
    // 同样挂在根部的付费模型授权弹窗，也要按触发交互回收到工作区卡片
    expect(readWeb('src/stores/ai-paid-consent-dialog.ts')).toContain(
      'workspaceHostFromLastInteraction()',
    )
    expect(readWeb('src/components/ai/paid-consent-dialog.tsx')).toContain(
      'portalContainer={request?.container ?? undefined}',
    )
    // (main) 布局里的全局快捷检索挂在 MainShell 之外，必须 portal 进工作区卡片，否则整窗遮罩
    const GLOBAL_SEARCH = readWeb('src/components/search/global-search-palette.tsx')
    expect(GLOBAL_SEARCH).toContain('workspacePortalHost()')
    expect(GLOBAL_SEARCH).toContain('createPortal(overlay, host)')
    // 挂 body 的共享浮层内容仍属工作区 React 树,必须带 origin 标记,供命令式确认回捕工作区宿主
    const DROPDOWN = readWeb('src/components/ui/dropdown-menu.tsx')
    expect(DROPDOWN.match(/data-workspace-origin/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(DROPDOWN).toContain('workspaceContainer.clientWidth - 16')
    expect(readWeb('src/components/feedback/portal-panel.tsx')).toContain('data-workspace-origin')
    const SELECT_SRC = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'select.tsx'),
      'utf8',
    )
    expect(SELECT_SRC).toContain('data-workspace-origin')
    expect(SELECT_SRC).toContain('workspaceContainer.clientWidth - 16')
    expect(
      readFileSync(
        join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'tooltip.tsx'),
        'utf8',
      ),
    ).toContain('data-workspace-origin')
    expect(
      readFileSync(
        join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'tooltip.tsx'),
        'utf8',
      ),
    ).toContain('workspaceContainer.clientWidth - 16')
    expect(readWeb('src/components/layout/admin-workspace-tabs.tsx')).not.toContain('z-[2200]')
  })

  it('㉓ 共享抽屉/侧边栏在卡片内不得用视口宽度或固定宽度溢出，必须按包含块百分比限宽并 max-w-full 兜底', () => {
    const readPkg = (rel: string) =>
      readFileSync(join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', rel), 'utf8')
    const DRAWER = readPkg('drawer.tsx')
    const SHEET = readPkg('sheet.tsx')
    const CATEGORY_SHELL = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'CategoryShell.tsx'),
      'utf8',
    )
    expect(DRAWER).not.toContain('w-[90vw]')
    expect(DRAWER).toContain('w-[90%]')
    expect(DRAWER).toContain('max-w-full')
    expect(SHEET).not.toContain('w-[90vw]')
    expect(SHEET).toContain('w-[90%]')
    expect(SHEET).toContain('max-w-full')
    expect(CATEGORY_SHELL).not.toContain('w-[90vw]')
    expect(CATEGORY_SHELL).toContain("sheetContent: 'w-[90%] max-w-full")
    const readWeb = (rel: string) => readFileSync(join(REPO_ROOT, 'apps', 'web', rel), 'utf8')
    const REMOTE_SESSION = readWeb('app/(main)/remote/components/remote-session-panel.tsx')
    const REMOTE_TERMINAL = readWeb('app/(main)/remote/components/remote-terminal-panel.tsx')
    expect(REMOTE_SESSION).not.toContain('92vw')
    expect(REMOTE_SESSION).toContain('w-[min(92%,440px)]')
    expect(REMOTE_TERMINAL).not.toContain('92vw')
    expect(REMOTE_TERMINAL).toContain('w-[min(92%,560px)]')
    const DOCS = readWeb('app/(main)/feature-center/documents/page.tsx')
    expect(DOCS).not.toContain('92vw')
    expect(DOCS).toContain('w-[min(92%,380px)]')
    expect(readWeb('app/(main)/admin/ai-models/AiModelGradeBadge.tsx')).toContain(
      'w-[420px] max-w-full',
    )
  })

  it('㉔ 卡片外的工作面板(内置浏览器)必须提供自身 popper 边界，右键菜单按面板矩形 clamp 且不再用卡片作用域误判', () => {
    const readWeb = (rel: string) =>
      readFileSync(join(REPO_ROOT, 'apps', 'web', 'src', rel), 'utf8')
    const readPkgLib = (rel: string) =>
      readFileSync(join(REPO_ROOT, 'packages', 'ui-react', 'src', rel), 'utf8')
    const PORTAL = readPkgLib('lib/workspace-portal.tsx')
    const INDEX = readPkgLib('index.ts')
    expect(PORTAL).toContain('WorkspacePopperBoundaryScope')
    expect(PORTAL).toContain('useWorkspacePopperBoundary')
    expect(INDEX).toContain('WorkspacePopperBoundaryScope')
    expect(INDEX).toContain('useWorkspacePopperBoundary')
    const TOOLTIP = readPkgLib('components/tooltip.tsx')
    const SELECT = readPkgLib('components/select.tsx')
    const DROPDOWN = readWeb('components/ui/dropdown-menu.tsx')
    const PORTAL_PANEL = readWeb('components/feedback/portal-panel.tsx')
    for (const source of [TOOLTIP, SELECT, DROPDOWN, PORTAL_PANEL]) {
      expect(source).toContain('useWorkspacePopperBoundary')
      expect(source).not.toContain('useWorkspacePortalContainer')
    }
    const WORK_PANEL = readWeb('components/work-panel/web-work-panel.tsx')
    expect(WORK_PANEL).toContain('WorkspacePopperBoundaryScope container={popperBoundary}')
    expect(WORK_PANEL).toContain('ref={setPanelNode}')
    expect(WORK_PANEL).not.toContain('ref={panelRef}')
    const CDP = readWeb('components/work-panel/cdp-browser-view.tsx')
    expect(CDP).toContain('containerRef.current?.getBoundingClientRect()')
    expect(CDP).not.toContain('ctxMenuCard')
    expect(CDP).not.toContain("closest('[data-workspace-card]')")
  })

  it('㉕ 工作区弹层按宿主卡片矩形自动内缩限宽限高，全局弹层保持原样', () => {
    const DIALOG = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'dialog.tsx'),
      'utf8',
    )
    expect(DIALOG).toContain('workspaceBound')
    expect(DIALOG).toContain('<WorkspacePopperBoundaryScope container={workspaceBound}>')
    expect(DIALOG).toContain('workspaceBound.clientWidth - 24')
    expect(DIALOG).toContain('workspaceBound.clientHeight - 24')
    expect(DIALOG).toContain('el.offsetWidth')
    expect(DIALOG).toContain('el.offsetHeight')
    expect(DIALOG).toContain('portalHost !== document.body')
    expect(DIALOG).toContain('portalHost !== document.documentElement')
    expect(DIALOG).toContain('new ResizeObserver(measure)')
    expect(DIALOG).toContain(
      'style={workspaceStyle || style ? { ...workspaceStyle, ...style } : undefined}',
    )
  })

  it('㉖ 工作区悬浮提示条不得用越级 z-[9999] 压住弹窗，Modal full 档按包含块百分比限宽', () => {
    const web = (rel: string) =>
      readFileSync(join(REPO_ROOT, 'apps', 'web', 'src', 'components', rel), 'utf8')
    const BANNER = web('layout/FloatingBanner.tsx')
    expect(BANNER).not.toContain('z-[9999]')
    expect(BANNER).toContain("anchor === 'workspace' ? 'left-0 z-sticky' : 'z-notification'")
    const MODAL = web('feedback/Modal.tsx')
    expect(MODAL).not.toContain('max-w-[90vw]')
    expect(MODAL).toContain("full: 'max-w-[90%]'")
  })

  it('㉗ 工作区模态出现时卡片临时抬升到内置浏览器停靠面板之上(不再被兄弟 z-[1000] 压住)', () => {
    const web = (rel: string) =>
      readFileSync(join(REPO_ROOT, 'apps', 'web', 'src', 'components', rel), 'utf8')
    const pkg = (rel: string) =>
      readFileSync(join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', rel), 'utf8')
    expect(pkg('dialog.tsx')).toContain(
      "data-workspace-modal={workspaceBound ? 'true' : undefined}",
    )
    for (const file of ['drawer.tsx', 'sheet.tsx', 'search-input.tsx']) {
      expect(pkg(file)).toContain("data-workspace-modal={workspaceContainer ? 'true' : undefined}")
    }
    expect(web('search/global-search-palette.tsx')).toContain('data-workspace-modal="true"')
    const GLOBALS = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    expect(GLOBALS).toContain('[data-workspace-card]:has([data-workspace-modal])')
    expect(GLOBALS).toContain('[data-workspace-card]:has(.fixed.z-modal)')
    expect(GLOBALS).toContain('z-index: 1001;')
  })

  it('㉘ 工作区唯一滚动容器必须封住横向漂移：main#main 同时写 overflow-x-hidden 与 overflow-y-auto', () => {
    const MAIN_SHELL = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'MainShell.tsx'),
      'utf8',
    )
    expect(MAIN_SHELL).toContain(
      'no-scrollbar flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto',
    )
    expect(MAIN_SHELL).toContain('data-[workspace-has-frame]:overflow-y-hidden')
  })

  it('㉙ 自动提示层(原生 title/data-tooltip 兜底)在内置浏览器面板内同样按面板矩形收敛', () => {
    const TOOLTIP = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'tooltip.tsx'),
      'utf8',
    )
    expect(TOOLTIP).toContain("closest('[data-workspace-card]')")
    expect(TOOLTIP).toContain('closest(\'[data-testid="web-work-panel"]\')')
    expect(TOOLTIP).toContain('const boundaryEl = cardEl ?? panelEl')
    expect(TOOLTIP).toContain('const boundedEl = boundaryEl ?? originBoundaryEl')
    expect(TOOLTIP).toContain(
      'const cardRect = boundedEl ? boundedEl.getBoundingClientRect() : null',
    )
    // 卡片很宽时自动提示也不得无限拉宽:仍保留原 24rem(384px) 上限
    expect(TOOLTIP).toContain(
      'Math.min(384, Math.floor((cardRect as DOMRect).width - padding * 2))',
    )
  })

  it('㉚ 根部宿主经 portalContainer 入卡的弹窗内部也提供 popper 卡片边界', () => {
    const DIALOG = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'dialog.tsx'),
      'utf8',
    )
    expect(DIALOG).toContain('WorkspacePopperBoundaryScope')
    expect(DIALOG).toContain('<WorkspacePopperBoundaryScope container={workspaceBound}>')
    expect(DIALOG).toContain('</WorkspacePopperBoundaryScope>')
  })

  it('㉛ 远程悬浮提示条宽度同时受面板/卡片宽度约束，不得只用 78vw 溢出被裁', () => {
    const PANELS = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'app',
        '(main)',
        'remote',
        'components',
        'remote-host-panels.tsx',
      ),
      'utf8',
    )
    expect(PANELS).not.toContain('max-w-[78vw]')
    expect(PANELS).toContain('max-w-[min(78vw,calc(100%-1rem))]')
  })

  it('㉜ 工作区内联 AI 编辑浮层宽度必须同时受容器宽度约束，不得只按 640px 溢出', () => {
    const INLINE_EDIT = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'ai', 'inline-edit-dialog.tsx'),
      'utf8',
    )
    expect(INLINE_EDIT).not.toContain('max-w-[640px]')
    expect(INLINE_EDIT).toContain('max-w-[min(640px,calc(100%-1rem))]')
  })

  it('㉝ 页面自建 fixed inset-0 z-modal 模态面板按卡片可用高度收口并可滚动', () => {
    const GLOBALS = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    expect(GLOBALS).toContain('[data-workspace-card] .fixed.inset-0.z-modal > :not(.h-full)')
    expect(GLOBALS).toContain('max-height: calc(100% - 2rem);')
    expect(GLOBALS).toContain('overflow-y: auto;')
  })

  it('㉞ 工作区内悬浮预览卡按卡片边界与实际高度收口，长批注不越底被裁', () => {
    const HOVER = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'src',
        'components',
        'ai',
        'progress-sections',
        'hover-preview-card.tsx',
      ),
      'utf8',
    )
    expect(HOVER).toContain('useWorkspacePopperBoundary()')
    expect(HOVER).toContain('rect.bottom - height - pad')
    expect(HOVER).toContain('new ResizeObserver(clamp)')
    expect(HOVER).toContain('clampedPosition?.left ?? position.x')
  })

  it('㉟ 工作区内 PPTX 放映层层级回落到模态令牌，不得用 z-[10000] 压住弹窗', () => {
    const PPTX = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'media', 'pptx-visual.tsx'),
      'utf8',
    )
    expect(PPTX).toContain("workspaceContainer ? 'z-modal' : 'z-[10000]'")
    expect(PPTX).toContain('工作区卡片内只用模态层级')
  })

  it('㊱ body 浮层来源标记区分卡片/面板，自动提示按来源回查边界', () => {
    const TOOLTIP = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'tooltip.tsx'),
      'utf8',
    )
    const SELECT = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'select.tsx'),
      'utf8',
    )
    const DROPDOWN = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'ui', 'dropdown-menu.tsx'),
      'utf8',
    )
    const PORTAL_PANEL = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'feedback', 'portal-panel.tsx'),
      'utf8',
    )
    for (const source of [TOOLTIP, SELECT, DROPDOWN, PORTAL_PANEL]) {
      expect(source).toContain("hasAttribute('data-workspace-card')")
      expect(source).toContain("? 'card'")
      expect(source).toContain(": 'panel'")
    }
    expect(TOOLTIP).toContain("tip.anchor.closest('[data-workspace-origin]')")
    expect(TOOLTIP).toContain('originBoundaryEl')
  })

  it('㊲ 命令式弹层来源为内置浏览器面板时回收到面板，不得一律落到工作区卡片', () => {
    const FIXED_LAYER = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'lib', 'workspace-fixed-layer.ts'),
      'utf8',
    )
    expect(FIXED_LAYER).toContain("origin.getAttribute('data-workspace-origin') === 'panel'")
    expect(FIXED_LAYER).toContain(
      'document.querySelector<HTMLElement>(\'[data-testid="web-work-panel"]\')',
    )
    expect(FIXED_LAYER).toContain("document.querySelector<HTMLElement>('[data-workspace-card]')")
  })

  it('㊳ 共享搜索弹层按宿主容器百分比定位，顶部不得用整窗 vh 导致矮卡片被裁', () => {
    const SEARCH = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'search-input.tsx'),
      'utf8',
    )
    expect(SEARCH).toContain('top-[8%]')
    expect(SEARCH).toContain('max-h-[calc(92%-2rem)]')
    expect(SEARCH).not.toContain('top-[8vh]')
    expect(SEARCH).not.toContain('max-h-[calc(100%-2rem)]')
  })

  it('㊴ 全局快捷检索弹层在卡片内按可用高度收缩，结果区自适应滚动', () => {
    const GLOBAL_SEARCH = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'search', 'global-search-palette.tsx'),
      'utf8',
    )
    expect(GLOBAL_SEARCH).toContain('flex max-h-full min-h-0 w-full max-w-2xl flex-col')
    expect(GLOBAL_SEARCH).toContain('flex shrink-0 items-center gap-2 px-4 py-2')
    expect(GLOBAL_SEARCH).toContain('flex shrink-0 items-center gap-1.5 px-4 py-2')
    expect(GLOBAL_SEARCH).toContain('flex shrink-0 items-center gap-3 px-4 py-2')
    expect(GLOBAL_SEARCH).toContain('max-h-[52vh] min-h-0 flex-1 overflow-y-auto p-2')
  })

  it('㊵ 主智能体工作区菜单/遮罩/抽屉统一走层级令牌，不得残留 z-20/40/50 魔数', () => {
    const files = [
      'src/components/master/agent-chat-manage-menu.tsx',
      'src/components/master/created-agents-row-menu.tsx',
      'src/components/master/master-session-bar.tsx',
      'src/components/master/MasterAssistantMoreMenu.tsx',
      'src/components/master/MasterIdentityHeader.tsx',
      'src/components/master/MasterReportInbox.tsx',
      'src/components/master/registry-definition-drawer.tsx',
      'app/(main)/admin/monitor/panels/model-detail-drawer.tsx',
    ]
    for (const rel of files) {
      const src = readFileSync(join(REPO_ROOT, 'apps', 'web', rel), 'utf8')
      expect(src, `${rel} 仍残留固定 z 魔数`).not.toMatch(/\bz-(20|40|50)\b/)
    }
    const inbox = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'MasterReportInbox.tsx'),
      'utf8',
    )
    expect(inbox).toContain('fixed inset-0 z-overlay')
    expect(inbox).toContain('relative z-popover inline-flex')
    expect(inbox).toContain('absolute left-0 top-full z-popover')
  })

  it('㊶ 管理后台工作区加载遮罩统一走 z-overlay 令牌，不得残留 z-50 魔数', () => {
    const files = [
      'app/(main)/admin/backup-jobs/page.tsx',
      'app/(main)/admin/relay/user-attributes/page.tsx',
      'app/(main)/admin/relay/prompt-audit/page.tsx',
      'app/(main)/admin/relay/peak-pricing/page.tsx',
      'app/(main)/admin/relay/key-scheduling/page.tsx',
      'app/(main)/admin/relay/error-rules/page.tsx',
      'app/(main)/admin/relay/alert-rules/page.tsx',
      'app/(main)/admin/relay/data-management/page.tsx',
    ]
    for (const rel of files) {
      const src = readFileSync(join(REPO_ROOT, 'apps', 'web', rel), 'utf8')
      expect(src, `${rel} 加载遮罩仍用 z-50`).toContain(
        'fixed inset-0 z-overlay flex items-center justify-center bg-background/60',
      )
      expect(src, `${rel} 仍残留 z-50 魔数`).not.toMatch(/\bz-50\b/)
    }
  })

  it('㊷ 内置浏览器面板弹窗高度按面板可用空间收敛，不得写死整窗 vh 溢出底部', () => {
    const files = [
      'dock-ai-timeline-modal.tsx',
      'dock-browser-overlays.tsx',
      'dock-library-modal.tsx',
      'dock-qr-dialog.tsx',
      'dock-settings-modal.tsx',
      'web-work-panel.tsx',
    ]
    for (const name of files) {
      const src = readFileSync(
        join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', name),
        'utf8',
      )
      expect(src, `${name} 弹窗高度仍写死整窗 vh`).not.toMatch(/max-h-\[\d+vh\]/)
    }
    const settings = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'dock-settings-modal.tsx'),
      'utf8',
    )
    expect(settings).toContain('max-h-[min(76vh,100%)]')
  })

  it('㊸ 窄卡片内固定像素抽屉与弹层按容器限宽，不得被裁出卡片边缘', () => {
    const docs = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'feature-center', 'documents', 'page.tsx'),
      'utf8',
    )
    expect(docs).toContain('w-[min(16rem,85%)] max-w-full')
    const inbox = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'MasterReportInbox.tsx'),
      'utf8',
    )
    expect(inbox).toContain('w-[min(352px,calc(100cqw-5rem))]')
    const identity = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'MasterIdentityHeader.tsx'),
      'utf8',
    )
    expect(identity).toContain('max-sm:left-0 max-sm:translate-x-0')
  })

  it('㊹ 图表提示气泡统一开启容器内收敛，工作区卡片边缘不再裁掉气泡', () => {
    const chart = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'charts', 'EChart.tsx'),
      'utf8',
    )
    expect(chart).toContain('confine: true,')
  })

  it('㊺ Recharts 图表提示气泡宽度按工作区卡片收敛，不再只按整窗 vw 限宽', () => {
    const chartTip = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'charts', 'ChartTip.tsx'),
      'utf8',
    )
    expect(chartTip).toContain("import { useWorkspacePopperBoundary } from '@ihui/ui-react'")
    expect(chartTip).toContain('const boundary = useWorkspacePopperBoundary()')
    expect(chartTip).toContain('Math.min(384, Math.max(160, Math.floor(boundaryWidth - 16)))')
    expect(chartTip).toContain('style={maxWidth ? { maxWidth } : undefined}')
  })

  it('㊻ 主智能体其余固定宽度下拉按窄屏收敛，报告收件箱高度按屏幕高度封顶', () => {
    const inbox = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'MasterReportInbox.tsx'),
      'utf8',
    )
    expect(inbox).toContain('max-h-[min(28rem,60dvh)]')
    const session = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'master-session-bar.tsx'),
      'utf8',
    )
    expect(session).toContain('w-[min(18rem,calc(100cqw-5rem))]')
    const tier = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'master-tier-picker.tsx'),
      'utf8',
    )
    expect(tier).toContain('w-[min(280px,calc(100cqw-5rem))]')
  })

  it('㊼ 签到账号表在窄工作区卡片内可横向滚动，不得被卡片裁掉列', () => {
    const table = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'checkin', 'components', 'account-table.tsx'),
      'utf8',
    )
    expect(table).toContain('<div className="overflow-x-auto rounded-xl">')
    expect(table).toContain('min-w-[380px] table-fixed')
  })

  it('㊽ 工作区外围层级令牌与剩余固定宽度收口(资讯菜单/文件工具栏/表格筛选/身份弹层/剧场页/产物页)', () => {
    const read = (rel: string) => readFileSync(join(REPO_ROOT, 'apps', 'web', rel), 'utf8')
    expect(read('app/(main)/news/NewsDeskNav.tsx')).toContain('top-9 z-popover w-44')
    expect(read('src/components/media/PDFViewer.tsx')).toContain('right-2 top-2 z-popover flex')
    expect(read('src/components/publish/CookieHealthIndicator.tsx')).toContain(
      'bottom-full left-0 z-popover mb-1 w-48',
    )
    expect(read('src/components/media/xlsx-edit-panel.tsx')).toContain(
      'left-0 top-full z-popover mt-0.5 w-44',
    )
    expect(read('src/components/layout/admin-workspace-tabs.tsx')).toContain(
      'max-h-[min(60vh,24rem)] min-w-[10rem]',
    )
    expect(read('src/components/master/MasterIdentityHeader.tsx')).toContain(
      'w-[min(300px,calc(100cqw-5rem))]',
    )
    expect(read('src/gen-app/workspace-host.tsx')).toContain('top-0 z-sticky flex h-2')
    const remote = read('app/(main)/remote/page.tsx')
    expect(remote).toContain('max-md:z-sticky')
    expect(remote).toContain('max-xl:z-sticky')
    expect(remote).not.toContain('z-[990]')
    const artifact = read('app/(main)/p/[artifactId]/page.tsx')
    expect(artifact).toContain('fixed inset-0 z-overlay')
    expect(artifact).not.toContain('z-[80]')
    expect(read('app/(main)/news/[id]/NewsReaderBar.tsx')).toContain(
      'fixed left-0 top-0 z-sticky h-0.5',
    )
    expect(read('app/(main)/admin/monitor/panels/model-pnl-view.tsx')).toContain(
      'fixed inset-0 z-overlay overflow-auto',
    )
  })

  it('㊾ 付费管理宽表可横向滚动，交易大屏层级改走令牌', () => {
    const monetization = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'admin', 'monetization', 'page.tsx'),
      'utf8',
    )
    expect(monetization).toContain('<CardContent className="overflow-x-auto">')
    const bigScreen = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'src',
        'features',
        'assets',
        'views',
        'paper-trading',
        'big-screen.tsx',
      ),
      'utf8',
    )
    expect(bigScreen).toContain('fixed inset-0 z-overlay')
    expect(bigScreen).toContain('fixed right-4 top-4 z-popover')
    expect(bigScreen).not.toContain('z-[999]')
    expect(bigScreen).not.toContain('z-[1000]')
  })

  it('㊿ IDE/画布/EPUB 批量收口固定宽度与高度，并清掉残留 z-30/50', () => {
    const read = (rel: string) => readFileSync(join(REPO_ROOT, 'apps', 'web', rel), 'utf8')
    expect(read('src/components/canvas/canvas-inspector.tsx')).toContain(
      'w-[min(272px,calc(100%-24px))]',
    )
    expect(read('src/components/canvas/canvas-sidebar.tsx')).toContain(
      'w-[min(248px,calc(100%-24px))]',
    )
    expect(read('src/components/ide/terminal-panel/TerminalHistorySearch.tsx')).toContain(
      'top-2 z-popover w-[min(24rem,calc(100%-1rem))]',
    )
    expect(read('src/components/ide/terminal-panel/AiDiagnoseOverlay.tsx')).toContain(
      'w-[min(24rem,calc(100%-1rem))]',
    )
    expect(read('src/components/ide/terminal-panel/AiSuggestOverlay.tsx')).toContain(
      'w-[min(20rem,calc(100%-1rem))]',
    )
    expect(read('src/components/master/web-master-composer-header.tsx')).toContain(
      'bottom-full left-0 z-popover mb-1',
    )
    expect(read('src/components/master/MasterRegistryConsole.tsx')).toContain(
      'bottom-5 left-1/2 z-popover flex',
    )
    expect(read('src/components/master/master-pane-handle.tsx')).toContain(
      'right-full top-1/2 z-popover mr-0.5',
    )
    expect(read('src/features/assets/views/paper-trading/index.tsx')).toContain(
      'absolute right-0 z-popover mt-1 w-36',
    )
    expect(read('src/components/media/epub-preview.tsx')).toContain(
      'max-h-[min(72vh,100%)] min-h-0',
    )
  })

  it('51 共享弹窗在工作区宿主内高度超出时一律开启纵向滚动，不被 overflow-hidden 裁内容', () => {
    const dialogSrc = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'dialog.tsx'),
      'utf8',
    )
    expect(dialogSrc).toContain(
      "const nextOverflowY = needH || contentOverflowsY ? ('auto' as const) : undefined",
    )
    expect(dialogSrc).not.toContain("overflowY === 'visible'")
  })

  it('52 工作区快捷检索顶端留白与页面占位高度按容器收口，不再撑出整窗滚动', () => {
    const read = (rel: string) => readFileSync(join(REPO_ROOT, 'apps', 'web', rel), 'utf8')
    expect(read('src/components/search/global-search-palette.tsx')).toContain(
      'bg-foreground/25 p-4 pt-[min(12vh,12%)]',
    )
    expect(read('app/(main)/chat/page.tsx')).not.toContain('h-[calc(100vh-58px)]')
    expect(read('app/(main)/chat/page.tsx')).toContain('h-[min(calc(100vh-58px),100%)]')
    expect(read('app/(main)/chat/workbench/page.tsx')).not.toContain('h-[calc(100vh-58px)]')
    for (const rel of [
      'app/(main)/admin/unauthorized/page.tsx',
      'app/(main)/community/plaza/[id]/PageClient.tsx',
      'app/(main)/oauth/authorize/PageClient.tsx',
      'app/(main)/news/NewsDeskViews.tsx',
    ]) {
      expect(read(rel)).not.toContain('min-h-[60vh]')
      expect(read(rel)).toContain('min-h-[min(60vh,100%)]')
    }
  })

  it('53 错题表可横向滚动，设计页模板弹窗走模态层级', () => {
    const exam = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'exam', 'wrong-questions', 'page.tsx'),
      'utf8',
    )
    expect(exam).toContain('<div className="overflow-x-auto rounded-lg border">')
    const template = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'design', 'TemplateDialog.tsx'),
      'utf8',
    )
    expect(template).toContain('zIndex: 2000,')
    expect(template).not.toContain('zIndex: 50,')
  })

  it('54 客服工作台侧栏按卡片宽度收缩，设计工具栏下拉层级对齐模态', () => {
    const cs = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'admin', 'customer-service', 'page.tsx'),
      'utf8',
    )
    expect(cs).toContain('w-[min(18rem,56%)] min-w-0 shrink-0')
    const toolbar = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'design', 'DesignToolbar.tsx'),
      'utf8',
    )
    expect(toolbar).toContain('zIndex: 2000,')
    expect(toolbar).not.toContain('zIndex: 10,')
  })

  it('55 固定宽度侧栏按卡片比例收缩，保留桌面原宽', () => {
    const registry = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'master', 'registry-console-chrome.tsx'),
      'utf8',
    )
    expect(registry).toContain('w-[min(21rem,57%)] min-w-0 shrink-0')
    expect(registry).not.toContain('max-lg:w-[280px]')
    const remote = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'remote', 'RemoteConsole.tsx'),
      'utf8',
    )
    expect(remote).toContain('w-[min(18.75rem,51%)] min-w-0 shrink-0')
    const pptx = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'media', 'pptx-visual.tsx'),
      'utf8',
    )
    expect(pptx).toContain('w-[min(20rem,54%)] min-w-0 shrink-0')
  })

  it('56 通知筛选栏、资讯最新列表、IDE/工作流侧栏与派单历史在窄卡不溢出', () => {
    const notif = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'notifications', 'page.tsx'),
      'utf8',
    )
    expect(notif).not.toContain('min-w-80')
    expect(notif).toContain('min-w-0 flex-1 flex-nowrap gap-0.5 overflow-x-auto')
    const newsLatest = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'news', 'desks', 'NewsEngineLatest.tsx'),
      'utf8',
    )
    expect(newsLatest).toContain('minmax(min(100%,360px),1fr)')
    const props = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'workflows', 'editor', 'PropertiesPanel.tsx'),
      'utf8',
    )
    expect(props.match(/w-\[min\(16rem,44%\)\] min-w-0 shrink-0/g)?.length).toBe(2)
    const dispatch = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'subagents', 'DispatchHistoryPanel.tsx'),
      'utf8',
    )
    expect(dispatch).toContain('lg:w-[min(24rem,65%)] lg:min-w-0')
    for (const [p, text] of [
      ['apps/web/src/components/ide/applications-panel.tsx', 'w-[min(18rem,48%)] min-w-0 shrink-0'],
      [
        'apps/web/src/components/ide/debug-panel/DebugPanel.tsx',
        'w-[min(18rem,48%)] min-w-0 shrink-0',
      ],
      ['apps/web/src/components/ide/search-panel.tsx', 'w-[min(18rem,48%)] min-w-0 shrink-0'],
      [
        'apps/web/src/components/ide/source-control-panel.tsx',
        'w-[min(18rem,48%)] min-w-0 shrink-0',
      ],
      [
        'apps/web/src/components/ide/file-explorer/FileExplorer.tsx',
        'w-[min(14rem,38%)] min-w-0 shrink-0',
      ],
    ]) {
      expect(readFileSync(join(REPO_ROOT, p!), 'utf8')).toContain(text!)
    }
  })

  it('57 工作区卡片启用命名容器，三处多栏页面按卡片宽度切换', () => {
    const mainShell = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'MainShell.tsx'),
      'utf8',
    )
    expect(mainShell).toContain('workspace-container bg-shell-panel')
    const marketing = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(marketing)', 'layout.tsx'),
      'utf8',
    )
    expect(marketing).toContain('workspace-container bg-shell-panel')
    const css = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    expect(css).toContain('@container workspace (min-width: 900px)')
    expect(css).toContain('.workspace-grid-spec')
    expect(css).toContain('.workspace-grid-health')
    expect(css).toContain('.workspace-grid-super')
    const spec = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'spec', '[id]', 'PageClient.tsx'),
      'utf8',
    )
    expect(spec).toContain('workspace-grid-spec grid gap-4')
    expect(spec).not.toContain('min-[1024px]:grid-cols-[200px_1fr_320px]')
    const hospital = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'hospital', 'page.tsx'),
      'utf8',
    )
    expect(hospital).toContain('workspace-grid-health grid gap-4')
    expect(hospital).not.toContain('xl:grid-cols-[minmax(0,1fr)_400px]')
    const superAgent = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'super-agent', 'page.tsx'),
      'utf8',
    )
    expect(superAgent).toContain('workspace-grid-super grid gap-4')
    expect(superAgent).not.toContain('lg:grid-cols-[minmax(0,1fr)_380px]')
  })

  it('58 剩余固定最小列宽与三处工作区网格全部收口', () => {
    const css = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    expect(css).toContain('@container workspace (min-width: 560px)')
    expect(css).toContain('.workspace-template-editor-grid')
    expect(css).toContain('.workspace-settings-grid')
    expect(css).toContain('.workspace-news-reset-grid')
    const browserEditor = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'src',
        'components',
        'browser-pip',
        'browser-task-template-editor.tsx',
      ),
      'utf8',
    )
    expect(browserEditor).toContain('workspace-template-editor-grid grid min-h-[520px] grid-cols-1')
    const settingsLlm = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'settings', 'llm', 'PageClient.tsx'),
      'utf8',
    )
    expect(settingsLlm).toContain('workspace-settings-grid grid gap-4')
    const newsReset = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'news', 'desks', 'NewsResetDesk.tsx'),
      'utf8',
    )
    expect(newsReset).toContain('workspace-news-reset-grid grid gap-3')
    const procurement = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'app',
        '(main)',
        'edu',
        'edu-management',
        'procurement',
        'components',
        'procurement-edit-dialog.tsx',
      ),
      'utf8',
    )
    expect(procurement).toContain('min-w-[440px]')
    expect(procurement).toContain('min-w-0 space-y-2 overflow-x-auto')
    for (const p of [
      'apps/web/app/(main)/news/desks/NewsAgentDesk.tsx',
      'apps/web/app/(main)/news/desks/NewsEngineCapabilities.tsx',
      'apps/web/src/components/master/registry-definition-list.tsx',
    ]) {
      const text = readFileSync(join(REPO_ROOT, p), 'utf8')
      expect(text).not.toMatch(/minmax\((?!min\(100%,)[0-9]+px,1fr\)/)
    }
  })

  it('59 主智能体浮层按卡片宽度、短视口面板补最小高度', () => {
    for (const rel of [
      'apps/web/src/components/master/master-session-bar.tsx',
      'apps/web/src/components/master/master-tier-picker.tsx',
      'apps/web/src/components/master/MasterIdentityHeader.tsx',
      'apps/web/src/components/master/MasterReportInbox.tsx',
      'apps/web/src/components/master/MasterAssistantMoreMenu.tsx',
    ]) {
      const text = readFileSync(join(REPO_ROOT, rel), 'utf8')
      expect(text).toContain('100cqw')
      expect(text).not.toContain('100vw')
    }
    const clearDialog = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'src',
        'components',
        'master',
        'shared-master-tasks-clear-dialog.tsx',
      ),
      'utf8',
    )
    expect(clearDialog).toContain('max-h-full w-full max-w-[520px]')
    const design = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'design', 'DesignPage.tsx'),
      'utf8',
    )
    expect(design).toContain('minHeight: 360,')
    const cs = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'admin', 'customer-service', 'page.tsx'),
      'utf8',
    )
    expect(cs).toContain('h-[calc(100vh-280px)] min-h-[320px]')
    const agent = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'app', '(main)', 'agents', '[id]', 'PageClient.tsx'),
      'utf8',
    )
    expect(agent).toContain('h-[calc(100dvh-13rem)] min-h-[320px]')
  })

  it('60 内置浏览器悬浮工作面板宽度按卡片宽度计算', () => {
    const workPanel = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'web-work-panel.tsx'),
      'utf8',
    )
    expect(workPanel).toContain('w-[min(920px,72cqw)]')
    expect(workPanel).not.toContain('w-[min(920px,72vw)]')
  })

  it('60b 工作面板必须挂在工作区可用区边界容器(.work-panel-scope)里,否则 72cqw 回落成 72vw、full/float 按整窗定位会漂出工作区', () => {
    // 2026-12-29 实测:WebWorkPanel 是 MainShell 的兄弟(在 data-work-area-content 下、不在 .workspace-container 里),
    // 没有容器祖先时 cqw 按规范回落为小视口 → 72cqw 实为 72vw(1280 视口=920px,而工作区卡片仅 706px),
    // 悬浮面板伸出工作区盖住 AI 面板(z-1000 > AI 面板 z-sticky 990);全屏 fixed inset-0 按整窗铺满盖住顶栏/侧栏。
    // 修法:GlobalShell 用 .work-panel-scope(container-type:inline-size + absolute inset-0)把工作区可用区
    // 做成工作面板的查询容器与 fixed 包含块;scope 自己 pointer-events:none,面板三态补 pointer-events-auto。
    const shell = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'GlobalShell.tsx'),
      'utf8',
    )
    const css = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    const workPanel = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'web-work-panel.tsx'),
      'utf8',
    )
    expect(shell).toMatch(/className="work-panel-scope"[\s\S]{0,80}<WebWorkPanel \/>/)
    expect(css).toContain('.work-panel-scope {')
    const scopeBlock = css.slice(
      css.indexOf('.work-panel-scope {'),
      css.indexOf('}', css.indexOf('.work-panel-scope {')),
    )
    expect(scopeBlock).toContain('container-type: inline-size;')
    expect(scopeBlock).toContain('pointer-events: none;')
    expect(scopeBlock).toContain('position: absolute;')
    expect(scopeBlock).toContain('z-index: var(--z-overlay);')
    // 实测:只有 container-type 不会让 fixed 以它为包含块,必须叠 transform(同卡片封闭画框)
    expect(scopeBlock).toContain('transform: translateZ(0);')
    expect(workPanel.match(/pointer-events-auto/g)?.length ?? 0).toBeGreaterThanOrEqual(3)
  })

  it('60c WorkspacePortalScope 首帧即绑定工作区卡片,卡片晚挂载时续接(不得只查一次 card 否则整个会话弹层回落 body)', () => {
    // 2026-12-29:原实现 useEffect 只在挂载时 querySelector 一次——首帧绘制前拿不到卡片时,
    // 开屏即开的弹层会先按整窗画一帧;卡片若晚一步挂载更是永久 null(作用域内所有弹层回落 document.body,
    // 按整窗定位、盖住 AI 面板/标签栏 → 漂出工作区)。现改为同构 layoutEffect + MutationObserver 续接。
    const scopeSrc = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'lib', 'workspace-portal.tsx'),
      'utf8',
    )
    expect(scopeSrc).toContain('useIsomorphicLayoutEffect')
    expect(scopeSrc).toContain('MutationObserver')
    expect(scopeSrc).toMatch(/childList:\s*true,\s*subtree:\s*true/)
  })

  it('61 主智能体自绘弹窗高度贴合工作区卡片', () => {
    for (const rel of [
      'apps/web/src/components/master/master-role-edit-dialog.tsx',
      'apps/web/src/components/master/MasterOperationLogDialog.tsx',
      'apps/web/src/components/master/MasterProjectDialog.tsx',
      'apps/web/src/components/master/MasterScheduleDialog.tsx',
      'apps/web/src/components/master/shared-master-tasks-run-detail.tsx',
    ]) {
      const text = readFileSync(join(REPO_ROOT, rel), 'utf8')
      expect(text).toContain('max-h-full')
      expect(text).not.toMatch(/max-h-\[(?:88|86|80)vh\]/)
    }
  })

  it('62 工作区自绘 fixed 弹窗高度全部贴合卡片', () => {
    const files = [
      'apps/web/app/(main)/admin/relay/insights/components/agent-library-scan-sheet.tsx',
      'apps/web/app/(main)/connectors/PageClient.tsx',
      'apps/web/app/(main)/news/ai-news/components/ModelCompareDialog.tsx',
      'apps/web/app/(main)/news/ai-news/components/ModelDetailDialog.tsx',
      'apps/web/src/components/hooks/hooks-manager.tsx',
      'apps/web/src/components/rules/RuleAbTestDialog.tsx',
      'apps/web/src/components/rules/RuleAutoGenerateDialog.tsx',
      'apps/web/src/components/rules/RuleConflictDialog.tsx',
      'apps/web/src/components/rules/RuleDetailDialog.tsx',
      'apps/web/src/components/rules/RuleGlobalStatsDialog.tsx',
      'apps/web/src/components/rules/RuleKnowledgeGraphDialog.tsx',
      'apps/web/src/components/rules/RuleTemplateDialog.tsx',
    ]
    for (const rel of files) {
      const text = readFileSync(join(REPO_ROOT, rel), 'utf8')
      expect(text).not.toMatch(/max-h-\[(?:80|85|90)vh\]/)
      expect(text).toContain('max-h-full')
    }
  })

  it('63 工作区内的嵌套错误兜底不撑出整屏高度', () => {
    const eb = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'common', 'ErrorBoundary.tsx'),
      'utf8',
    )
    expect(eb.match(/error-fallback-surface flex min-h-screen/g)?.length).toBe(2)
    const css = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    expect(css).toContain('[data-workspace-card] .error-fallback-surface')
    expect(css).toContain('min-height: 320px;')
  })

  it('64 共享 DialogContent 对调用方 max-h/overflow-hidden 内容溢出自动启用纵向滚动', () => {
    const dialog = readFileSync(
      join(REPO_ROOT, 'packages', 'ui-react', 'src', 'components', 'dialog.tsx'),
      'utf8',
    )
    expect(dialog).toContain('contentOverflowsY = el.scrollHeight > el.clientHeight + 0.5')
    expect(dialog).toContain('needH || contentOverflowsY')
    expect(dialog).toContain(
      'nextMaxW === undefined && nextMaxH === undefined && nextOverflowY === undefined',
    )
  })

  it('65 共享 Drawer/Sheet 顶部与底部形态限制高度并可纵向滚动', () => {
    for (const rel of [
      'packages/ui-react/src/components/drawer.tsx',
      'packages/ui-react/src/components/sheet.tsx',
    ]) {
      const text = readFileSync(join(REPO_ROOT, rel), 'utf8')
      expect(text).toContain('top-0 w-full max-h-full overflow-y-auto')
      expect(text).toContain('bottom-0 w-full max-h-full overflow-y-auto')
    }
  })

  it('66 PPTX 放映层工作区内只保留单一 z-modal 类', () => {
    const pptx = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'media', 'pptx-visual.tsx'),
      'utf8',
    )
    expect(pptx).not.toContain("'fixed inset-0 z-[10000] flex flex-col bg-black text-white'")
    expect(pptx).toContain("workspaceContainer ? 'z-modal' : 'z-[10000]'")
  })

  it('67 工作区级吸顶导航统一使用 z-sticky 语义层级', () => {
    const tabs = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'admin-workspace-tabs.tsx'),
      'utf8',
    )
    expect(tabs).toContain('sticky top-0 z-sticky p-sm')
    const frame = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'layout', 'workspace-frame.tsx'),
      'utf8',
    )
    expect(frame).toContain("sticky && 'bg-background sticky top-0 z-sticky'")
    expect(frame).not.toContain('backdrop-blur')
  })

  it('68 页面级吸顶工具条统一使用 z-sticky 语义层级', () => {
    const checks = [
      ['apps/web/app/(main)/admin/edu/answer/online/page.tsx', 'sticky top-2 z-sticky'],
      ['apps/web/app/(main)/admin/monitor/panels/model-pnl-view.tsx', 'sticky top-0 z-sticky'],
      ['apps/web/app/(main)/admin/monitor/wallboard/wallboard-layout.tsx', 'sticky top-0 z-sticky'],
      ['apps/web/app/(main)/exam/[id]/ExamAnswering.tsx', 'sticky top-0 z-sticky'],
      [
        'apps/web/app/(main)/news/ai-news/components/ModelCompareBar.tsx',
        'sticky bottom-0 z-sticky',
      ],
      ['apps/web/app/(main)/news/[id]/NewsReaderBar.tsx', 'sticky top-0 z-sticky'],
      ['apps/web/app/(main)/notifications/page.tsx', 'sticky bottom-3 z-sticky'],
    ]
    for (const [rel, text] of checks) {
      expect(readFileSync(join(REPO_ROOT, rel!), 'utf8')).toContain(text!)
    }
  })

  it('69 工作区绝对下拉菜单按卡片宽度兜底最大宽度', () => {
    const bitable = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'media', 'bitable-grid.tsx'),
      'utf8',
    )
    expect(bitable).toContain('w-56 max-w-[calc(100cqw-1rem)]')
    const address = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'dock-address-field.tsx'),
      'utf8',
    )
    expect(address).toContain('w-72 max-w-[calc(100cqw-1rem)]')
    const dockMenus = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'dock-browser-menus.tsx'),
      'utf8',
    )
    expect(dockMenus.match(/w-80 max-w-\[calc\(100cqw-1rem\)\]/g)?.length).toBe(2)
    const workPanel = readFileSync(
      join(REPO_ROOT, 'apps', 'web', 'src', 'components', 'work-panel', 'web-work-panel.tsx'),
      'utf8',
    )
    expect(workPanel.match(/w-56 max-w-\[calc\(100cqw-1rem\)\]/g)?.length).toBe(2)
  })

  it('70 工作区通用 min-h-screen 兜底与剩余固定宽小菜单收口', () => {
    const css = readFileSync(join(REPO_ROOT, 'apps', 'web', 'app', 'globals.css'), 'utf8')
    expect(css).toContain('[data-workspace-card] .min-h-screen')
    for (const rel of [
      'apps/web/src/components/master/agent-chat-manage-menu.tsx',
      'apps/web/src/components/master/created-agents-row-menu.tsx',
      'apps/web/app/(main)/remote/components/remote-game-panel.tsx',
    ]) {
      expect(readFileSync(join(REPO_ROOT, rel), 'utf8')).toContain('max-w-[calc(100cqw-1rem)]')
    }
  })

  it('71 IDE 剩余固定宽菜单补卡片宽度上限', () => {
    for (const rel of [
      'apps/web/src/components/ide/terminal-tab-bar/NewSessionMenu.tsx',
      'apps/web/src/components/ide/terminal-tab-bar/RecordingDrawer.tsx',
      'apps/web/src/components/ide/view-switcher.tsx',
    ]) {
      expect(readFileSync(join(REPO_ROOT, rel), 'utf8')).toContain('max-w-[calc(100cqw-1rem)]')
    }
  })

  it('72 账号池管理页头部操作按钮行允许换行，不把工作区撑出横向滚动', () => {
    const src = readFileSync(
      join(
        REPO_ROOT,
        'apps',
        'web',
        'app',
        '(main)',
        'admin',
        'relay',
        'account-pool',
        'pool-toolbar.tsx',
      ),
      'utf8',
    )
    expect(src).toContain('<div className="flex flex-wrap items-end justify-between gap-2">')
    expect(src).toContain('<div className="flex flex-wrap items-center gap-2">')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
