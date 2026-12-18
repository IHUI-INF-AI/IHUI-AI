// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const webRoot = path.resolve(here, '..', '..')

/**
 * 结构面实底守卫(2026-12-05 立)。
 *
 * 背景:全站取消玻璃态后,`bg-card` / `bg-background` / `bg-popover` /
 * `bg-shell-panel` 这类结构面仍被个别旧代码用 `/40`、`/60` 等半透明修饰,
 * 视觉上会重新长出“浅玻璃”。本守卫把结构面锁成实底:
 *   - 只允许交互态(hover/focus/active/disabled/data-*)继续用 alpha;
 *   - 只允许遮罩/覆盖层(fixed inset-0 或 absolute inset-0/inset-x-0)用 alpha;
 *   - 其余出现即失败,并点名到文件行。
 *
 * 不把 `bg-muted/N`、`bg-accent/N` 纳入:它们是状态填充/代码块底色,
 * 不是承载页面的结构面;若一刀切会让表格头、代码块、徽标全部变色。
 *
 * 2026-12-16:把总管域的 `bg-master-surface` / `bg-master-canvas` 也纳入。
 * 全站取消玻璃后总管区仍有 5 处结构面用 `/20`~`/70` 的半透明底,等于在暖色
 * 主题里留了第二套「浅玻璃」;这两档才是总管域承载页面的结构面,
 * `bg-master-soft*` 属状态填充(同 bg-muted),不锁。
 */

const SURFACE_ALPHA =
  /((?:[a-z0-9-]+:)*)(bg-(?:card|background|popover|shell-panel|master-surface|master-canvas))\/([0-9]{1,3})/g
const INTERACTIVE_VARIANT =
  /^(?:hover|group-hover|focus|focus-visible|active|disabled|checked|open|data-[a-z-]+|peer-[a-z-]+):$/
const OVERLAY_LINE = /(?:fixed|absolute)\s+inset-(?:0|x-0|y-0)/

const isCodeComment = (line: string) => /^\s*(\*|\/\/|\/\*|expect\()/.test(line)
const isTestFile = (file: string) => /\.(test|spec)\.(ts|tsx)$/.test(file)

function walk(dir: string, out: string[]) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.next' || name === 'app-tests') continue
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) walk(full, out)
    else if (/\.(ts|tsx)$/.test(name) && !isTestFile(name)) out.push(full)
  }
}

describe('结构面不允许半透明玻璃底', () => {
  it('Web 结构面只允许实底,alpha 仅限交互态与遮罩', () => {
    const files: string[] = []
    walk(path.join(webRoot, 'app'), files)
    walk(path.join(webRoot, 'src'), files)

    const violations: string[] = []
    for (const file of files) {
      const lines = fs.readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, index) => {
        if (isCodeComment(line) || OVERLAY_LINE.test(line)) return
        SURFACE_ALPHA.lastIndex = 0
        let match: RegExpExecArray | null
        while ((match = SURFACE_ALPHA.exec(line))) {
          const variants = (match[1] || '').split(':').filter(Boolean)
          if (variants.some((variant) => INTERACTIVE_VARIANT.test(`${variant}:`))) continue
          violations.push(`${path.relative(webRoot, file)}:${index + 1} ${match[0]}`)
        }
      })
    }

    expect(violations, `结构面仍带半透明底:\n${violations.join('\n')}`).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
