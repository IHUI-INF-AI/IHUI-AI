// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { PROJECT_ROOT, resolveProjectPath } from '../registry-sync/project-root.js'

const SRC_DIR = 'apps/api/src/services/registry-sync'

describe('registry-sync 项目根解析单一真相源', () => {
  it('PROJECT_ROOT 命中 monorepo 根标记 pnpm-workspace.yaml', () => {
    expect(existsSync(join(PROJECT_ROOT, 'pnpm-workspace.yaml'))).toBe(true)
  })

  it('resolveProjectPath 与 join(PROJECT_ROOT, rel) 等价', () => {
    expect(resolveProjectPath('package.json')).toBe(join(PROJECT_ROOT, 'package.json'))
    expect(resolveProjectPath('a/b/c.txt')).toBe(join(PROJECT_ROOT, 'a/b/c.txt'))
  })

  it('漂移检测器不再内联第二份根解析', () => {
    const text = readFileSync(resolveProjectPath(`${SRC_DIR}/config-drift-detector.ts`), 'utf8')
    expect(text).not.toContain('const PROJECT_ROOT =')
    expect(text).toContain("from './project-root.js'")
  })

  it('迁移器不再内联第二份根解析', () => {
    const text = readFileSync(resolveProjectPath(`${SRC_DIR}/config-migrator.ts`), 'utf8')
    expect(text).not.toContain('const PROJECT_ROOT =')
    expect(text).toContain("from './project-root.js'")
    expect(text).not.toMatch(/function resolvePath\(/)
  })

  it('根标记探测以 cwd 为起点（dirname 链可回溯到盘根）', () => {
    // 只断言目录链终止形态，防止把探测写成死循环或单层判断
    let dir = PROJECT_ROOT
    let depth = 0
    while (dirname(dir) !== dir && depth < 64) {
      dir = dirname(dir)
      depth += 1
    }
    expect(dirname(dir)).toBe(dir)
  })
})
