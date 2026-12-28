// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')

/**
 * 液态玻璃实现禁入守卫(2026-12-15 立)。
 *
 * 跑法:本文件是 **vitest** 测试,在 `apps/web` 下跑
 *   `npx vitest run src/app-tests/no-glass-implementation.test.ts`
 * 用 `node --test` 直接跑会抛 `TypeError: Cannot read properties of undefined (reading 'config')`
 * —— 那是跑错了 runner,不是守门坏了(2026-12-15 实测踩过一次,记在这里)。
 *
 * 背景:李总 2026-12-14 定案「本项目彻底不用液态玻璃了,别给我留任何残留,设置为纯色」。
 * 清零之后仍两次发现漏网:① `packages/ui-react/src/components/webview-frame.tsx` 的加载遮罩
 * 带 `backdrop-blur-sm`(此前扫描面只覆盖 apps/,没覆盖 packages/);
 * ② `apps/web/public/downloads/fast.html` 的卡面带 `backdrop-filter: blur(14px)`
 * (public/ 下的静态 HTML 不在 TS 扫描面内)。人工扫一遍就漏一遍,所以落成机器判据。
 *
 * 扫描面 = 全部产品面(web / RN 共享包 / ui-native / ui-react / 小程序 / public 静态页),
 * 判据 = 真实玻璃实现四类:
 *   - `backdrop-blur*` 工具类
 *   - `backdrop-filter:` / `backdropFilter:` 声明
 *   - `<BlurView` 组件调用
 *   - `from 'expo-blur'` 依赖导入
 *
 * 不算玻璃、有意放行的(同批写进 AGENTS.md 边界):
 *   - 注释行(说明历史改造或解释为何不做)
 *   - 测试文件(断言"不得出现"的防回潮用例本身要写这些词)
 *   - `filter: blur()` 入场动画与装饰光斑(元素自身模糊,不透出背后内容)
 *   - SVG 内的 `feGaussianBlur`(logo 自带光晕)
 *   - `apps/desktop/scripts/**` 的去玻璃工具(它的工作就是识别并剥掉这些词)
 *   - `.ihui/skills/**` 技能资产(架构图渲染器,外部技能包,不是产品界面)
 */

const SCAN_ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'apps/web/public',
  'packages/ui-react/src',
  'packages/ui-native/src',
  'packages/app/src',
  'packages/shared/src',
  'apps/mobile-rn/src',
  'apps/mobile-rn/tests/__mocks__',
  'apps/miniapp-taro/src',
]

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  'build',
  'app-tests',
  '__snapshots__',
  'rescue',
])

const EXT = /\.(ts|tsx|css|html)$/
const isTestFile = (file: string) => /\.(test|spec)\.(ts|tsx)$/.test(file)
const isComment = (line: string) =>
  /^\s*(\*|\/\/|\/\*|<!--|expect\(|it\(|describe\()/.test(line)

const RULES: Array<{ name: string; re: RegExp }> = [
  { name: 'backdrop-blur 工具类', re: /backdrop-blur/ },
  { name: 'backdrop-filter 声明', re: /backdropFilter\s*:|backdrop-filter\s*:/ },
  { name: 'BlurView 组件', re: /<BlurView/ },
  { name: 'expo-blur 依赖', re: /from\s+['"]expo-blur['"]/ },
]

function walk(dir: string, out: string[]) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) walk(full, out)
    else if (EXT.test(name) && !isTestFile(name)) out.push(full)
  }
}

describe('液态玻璃实现禁入', () => {
  it('产品面不得出现任何 backdrop 模糊 / BlurView / expo-blur', () => {
    const files: string[] = []
    for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root), files)

    const violations: string[] = []
    for (const file of files) {
      const lines = fs.readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, index) => {
        if (isComment(line)) return
        for (const rule of RULES) {
          if (rule.re.test(line)) {
            violations.push(
              `${path.relative(repoRoot, file)}:${index + 1} [${rule.name}] ${line.trim().slice(0, 120)}`,
            )
          }
        }
      })
    }

    expect(
      violations,
      `液态玻璃实现回潮(李总 2026-12-14 定案:彻底不用,纯色):\n${violations.join('\n')}`,
    ).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
