// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

/**
 * 后台标题 / 表格单一实现守卫（2026-12-13 二次收敛）。
 *
 * 背景：第一轮把 `admin-table` 类分发到 147 个文件，但一次并发合并把类全部冲掉，
 * 后台表格又回到 16 种表头写法。这里不再依赖“页面记得加类”，而是要求标签本身
 * 只能来自 AdminTable / AdminPageTitle；任何新的原生 `<table>` 或自写 page-title
 * 都会在测试层被拦下。
 */
const here = dirname(fileURLToPath(import.meta.url))
const webRoot = join(here, '..')
const roots = [join(webRoot, 'app', '(main)', 'admin'), join(webRoot, 'src', 'components', 'admin')]

function walk(dir: string, out: string[] = []): string[] {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) walk(p, out)
    else if (/\.tsx$/.test(ent.name) && !/\.(test|spec)\.tsx$/.test(ent.name)) out.push(p)
  }
  return out
}

const files = roots.flatMap((root) => walk(root))
const rels = files.map((file) => relative(webRoot, file).replaceAll('\\', '/'))

describe('后台标题与表格单一实现', () => {
  it('后台页面不得再手写原生 table 标签', () => {
    const offenders = files.filter((file) => /<table[\s>]/.test(readFileSync(file, 'utf8')))
    expect(offenders.map((file) => relative(webRoot, file))).toEqual([])
  })

  it('后台页面不得再手写 page-title 标题', () => {
    const offenders = files.filter((file) => /<h1[^>]*page-title/.test(readFileSync(file, 'utf8')))
    expect(offenders.map((file) => relative(webRoot, file))).toEqual([])
  })

  it('AdminPageTitle 不得重复传 page-title 类', () => {
    const offenders = files.filter((file) =>
      /<AdminPageTitle[^>]*page-title/.test(readFileSync(file, 'utf8')),
    )
    expect(offenders.map((file) => relative(webRoot, file))).toEqual([])
  })

  it('后台页面级标题只能来自 AdminPageTitle（弹窗与 401 页除外）', () => {
    const exceptions = new Set([
      'app/(main)/admin/channel-quota/page.tsx',
      'app/(main)/admin/unauthorized/page.tsx',
    ])
    const offenders = walk(join(webRoot, 'app', '(main)', 'admin'))
      .filter((file) => /(?:page|PageClient)\.tsx$/.test(file))
      .filter((file) => /<h1[\s>]/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(webRoot, file).replaceAll('\\', '/'))
      .filter((file) => !exceptions.has(file))
    expect(offenders).toEqual([])
  })

  it('后台共享 Table 必须带 admin-table 视觉层', () => {
    // 2026-12-14：口径从「页面级 page/PageClient」扩到后台全部 tsx。
    // 上一轮只守页面文件，79 个抽出来的 *Table.tsx 组件绕过了视觉层，表格仍无行分隔线。
    const offenders = roots
      .flatMap((root) => walk(root))
      .filter((file) => {
        const source = readFileSync(file, 'utf8')
        return /<Table(?=[\s>])(?![^>]*className="[^"]*admin-table)[^>]*>/.test(source)
      })
      .map((file) => relative(webRoot, file).replaceAll('\\', '/'))
    expect(offenders).toEqual([])
  })

  it('后台共享组件不得绕过 AdminPageTitle 手写标题', () => {
    const offenders = walk(join(webRoot, 'src', 'components', 'admin')).filter((file) => {
      const source = readFileSync(file, 'utf8')
      return /<h1[\s>]/.test(source) || /page-title/.test(source)
    })
    expect(offenders.map((file) => relative(webRoot, file))).toEqual([])
  })

  it('后台表格与标题已规模接入共享实现，防止批量回退', () => {
    // 2026-12-14 收口后：后台统一表格引擎为 DataTable，自定义吸顶/展开表格复用 AdminTable 原语。
    // 2026-12-25：基线按现行存量校准（后台旧定价路由清理、标题统一改用 AdminPageHeading 包装）。
    const dataTableUsers = files.filter((file) =>
      /<DataTable[\s<]/.test(readFileSync(file, 'utf8')),
    )
    const titleUsers = files.filter((file) => {
      const source = readFileSync(file, 'utf8')
      return /<(?:AdminPageTitle|AdminPageHeading)[\s>]/.test(source)
    })
    expect(rels.length).toBeGreaterThanOrEqual(621)
    expect(dataTableUsers.length).toBeGreaterThanOrEqual(199)
    expect(titleUsers.length).toBeGreaterThanOrEqual(198)
  })

  it('后台不得再手写上一页 / 下一页按钮', () => {
    // 分页只允许来自 DataTable 内置分页或共享 LogPager；页面里出现 JSX 文本节点即回退。
    const offenders = files
      .filter((file) => />\s*(上一页|下一页)/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(webRoot, file).replaceAll('\\', '/'))
    expect(offenders).toEqual([])
  })

  it('admin-table 视觉层仍由唯一 CSS 引入，DataTable 复用同一表格组件', () => {
    const globals = readFileSync(join(webRoot, 'app', 'globals.css'), 'utf8')
    const css = readFileSync(join(webRoot, 'src', 'styles', 'admin-table.css'), 'utf8')
    const dataTable = readFileSync(
      join(webRoot, 'src', 'components', 'data', 'DataTable.tsx'),
      'utf8',
    )
    expect(globals).toContain("@import '../src/styles/admin-table.css';")
    expect(css).toContain('.admin-table thead th')
    expect(dataTable).toContain('<AdminTable')
    expect(dataTable).not.toContain('<table className=')
  })

  /**
   * 2026-12-14：统一表格引擎与外壳的“存量不得回退”底线。
   * 本仓库有并发写入，回潮不需要谁故意改坏，一次合并就能把类冲掉。
   * 这里只守下限：页面迁进来可以多，不能少；少了就是被覆盖了。
   */
  it('DataTable 与统一外壳的接入量不得低于当前存量', () => {
    const dataTableUsers = files.filter((file) =>
      /<DataTable[\s<]/.test(readFileSync(file, 'utf8')),
    )
    const shellUsers = files.filter((file) =>
      /<AdminPageContainer[\s>]/.test(readFileSync(file, 'utf8')),
    )
    expect(dataTableUsers.length).toBeGreaterThanOrEqual(199)
    expect(shellUsers.length).toBeGreaterThanOrEqual(174)
  })

  it('DataTable 保留受控排序与吸顶滚动能力，供服务端分页页接入', () => {
    const src = readFileSync(join(webRoot, 'src', 'components', 'data', 'DataTable.tsx'), 'utf8')
    expect(src).toContain('onSortChange')
    expect(src).toContain('maxHeight')
    // 受控时不本地排序：否则服务端分页页会出现“只排当前页”
    expect(src).toContain('if (controlled) return indexed')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
