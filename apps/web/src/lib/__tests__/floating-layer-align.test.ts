// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浮层水平对齐回归锁(2026-12-15 立)
 *
 * 用户定档:按钮/图标触发的浮层必须在按钮正上方水平居中;只有靠近视口
 * 左右边缘、输入框宽度跟随、光标补全、行尾操作菜单等确实需要贴边的场景,
 * 才允许显式 start / end。
 *
 * 本测试是「存量计数棘轮」:
 * - 已存在的 start/end 逐文件登记在 LEGACY_ALIGN_USAGE,并写明理由;
 * - 新文件出现 start/end,或已登记文件比存量多一处,直接失败;
 * - 只减少不增加,避免再出现「模型选择器往左偏」这类回潮。
 *
 * 新增例外必须先把理由写进 LEGACY_ALIGN_USAGE,否则测试红。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { DEFAULT_FLOATING_LAYER_ALIGN } from '@ihui/shared/ui/floating-layer-spec'

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const SCAN_ROOTS = ['src', 'app']
const COMPONENT_NAMES = new Set(['DropdownMenuContent', 'PortalPanel'])
const TEST_PATH_RE = /(?:^|\/)(?:__tests__|tests|e2e)\/|\.(?:test|spec)\.(?:tsx|ts)$/

type AlignCounts = { start: number; end: number; reason: string }

/**
 * 2026-12-15 存量登记:这些是确实需要贴边的浮层。
 * 只允许逐文件计数不增加;新增一处就会让测试红。
 */
const LEGACY_ALIGN_USAGE: Record<string, AlignCounts> = {
  'app/(main)/admin/edu/student/detail/PageClient.tsx': {
    start: 0,
    end: 1,
    reason: '学员详情行尾操作菜单,贴行尾右缘',
  },
  'app/(main)/checkin/components/checkin-toolbar.tsx': {
    start: 1,
    end: 0,
    reason: '打卡工具栏左侧按钮,面板贴左缘',
  },
  'app/(main)/student/page.tsx': {
    start: 0,
    end: 1,
    reason: '学员列表行尾操作菜单,贴行尾右缘',
  },
  'src/components/ai/context-selector-popover.tsx': {
    start: 1,
    end: 0,
    reason: '输入框上下文选择器,面板宽度跟随锚点',
  },
  'src/components/ai/file-mention-popover.tsx': {
    start: 1,
    end: 0,
    reason: '输入框 @ 文件补全,面板从光标位置向右展开',
  },
  'src/components/ai/slash-command-palette.tsx': {
    start: 0,
    end: 1,
    reason: '输入框 / 命令补全,面板右缘对齐输入区',
  },
  'src/components/ai/swarm-topology-view.tsx': {
    start: 2,
    end: 0,
    reason: '画布拓扑节点锚点,面板贴节点左缘',
  },
  'src/components/business/SearchBar.tsx': {
    start: 1,
    end: 0,
    reason: '搜索框建议面板,宽度与输入框同宽',
  },
  'src/components/chat/conversation-list.tsx': {
    start: 0,
    end: 1,
    reason: '会话行尾操作菜单,贴行尾右缘',
  },
  'src/components/chat/message-list/message-more-menu.tsx': {
    start: 0,
    end: 1,
    reason: '消息行尾「更多」菜单,贴行尾右缘',
  },
  'src/components/chat/message-list/message-version-menu.tsx': {
    start: 1,
    end: 0,
    reason: '消息版本切换菜单,贴消息行左缘',
  },
  'src/components/chat/unified-suggestion-panel.tsx': {
    start: 1,
    end: 0,
    reason: '输入区建议面板,贴输入区左缘',
  },
  'src/components/chat/workbench/workbench-session-rail.tsx': {
    start: 0,
    end: 1,
    reason: '工作台会话行尾操作菜单,贴行尾右缘',
  },
  'src/components/form/Select.tsx': {
    start: 1,
    end: 0,
    reason: '选择框面板,宽度与选择框同宽',
  },
  'src/components/ide/source-control-panel.tsx': {
    start: 1,
    end: 0,
    reason: 'IDE 源代码管理行操作菜单,贴行左缘',
  },
  'src/components/ide/terminal-tab-bar/NewSessionMenu.tsx': {
    start: 1,
    end: 0,
    reason: '终端新建会话菜单,贴终端标签左缘',
  },
  'src/components/ide/terminal-tab-bar/RecordingDrawer.tsx': {
    start: 0,
    end: 1,
    reason: '终端录制抽屉底部菜单,贴右下缘',
  },
  'src/components/ide/view-switcher.tsx': {
    start: 1,
    end: 0,
    reason: 'IDE 视图切换菜单,贴工具栏左缘',
  },
  'src/components/sidebar-chat-history.tsx': {
    start: 0,
    end: 3,
    reason: '侧栏会话行尾操作菜单,贴行尾右缘',
  },
}

function collectTsxFiles(dir: string, out: string[]) {
  if (!fs.existsSync(dir)) return
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.next') continue
      collectTsxFiles(abs, out)
    } else if (entry.name.endsWith('.tsx')) {
      const rel = path.relative(WEB_ROOT, abs).replaceAll('\\', '/')
      if (!TEST_PATH_RE.test(rel)) out.push(abs)
    }
  }
}

function countAlignments(abs: string): { start: number; end: number; details: string[] } {
  const rel = path.relative(WEB_ROOT, abs).replaceAll('\\', '/')
  const text = fs.readFileSync(abs, 'utf8')
  const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const result = { start: 0, end: 0, details: [] as string[] }

  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(sf)
      if (COMPONENT_NAMES.has(name)) {
        for (const prop of node.attributes.properties) {
          if (!ts.isJsxAttribute(prop) || prop.name.getText(sf) !== 'align') continue
          const init = prop.initializer
          if (!init || !ts.isStringLiteral(init)) continue
          if (init.text !== 'start' && init.text !== 'end') continue
          result[init.text] += 1
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
          result.details.push(`${init.text}@${line}`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(sf)
  return result
}

describe('浮层水平对齐', () => {
  it('共享默认对齐是 center', () => {
    expect(DEFAULT_FLOATING_LAYER_ALIGN).toBe('center')
  })

  it('DropdownMenuContent / PortalPanel 的 start/end 不得超出存量登记', () => {
    const files: string[] = []
    for (const root of SCAN_ROOTS) collectTsxFiles(path.join(WEB_ROOT, root), files)

    const violations: string[] = []
    let detectedStart = 0
    let detectedEnd = 0
    for (const abs of files) {
      const rel = path.relative(WEB_ROOT, abs).replaceAll('\\', '/')
      const actual = countAlignments(abs)
      detectedStart += actual.start
      detectedEnd += actual.end
      if (actual.start === 0 && actual.end === 0) continue

      const allowed = LEGACY_ALIGN_USAGE[rel]
      if (!allowed) {
        violations.push(
          `${rel}: 新增 start=${actual.start} end=${actual.end} (${actual.details.join(', ')});` +
            '按钮触发的浮层应改 center,确需贴边必须登记理由',
        )
        continue
      }
      if (actual.start > allowed.start || actual.end > allowed.end) {
        violations.push(
          `${rel}: start ${allowed.start}->${actual.start}, end ${allowed.end}->${actual.end};` +
            `存量只减不增(${allowed.reason})`,
        )
      }
    }

    expect(
      detectedStart + detectedEnd,
      '判据失效:全站一个 start/end 都没扫到,AST 判据或扫描面已坏',
    ).toBeGreaterThan(0)

    expect(
      violations,
      `浮层对齐回潮:\n${violations.map((v) => `  - ${v}`).join('\n')}\n` +
        '修复:按钮/图标触发的浮层用 align="center";确需 start/end 的按场景登记理由。',
    ).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
