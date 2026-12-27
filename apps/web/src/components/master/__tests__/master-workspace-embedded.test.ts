// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const MASTER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WEB_ROOT = resolve(MASTER_DIR, '..', '..', '..')
const LAYOUT_DIR = resolve(WEB_ROOT, 'src', 'components', 'layout')

/** 去掉注释后再做结构断言，避免解释「禁止 fixed/inset-0」的注释被误判。 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

function readMasterFile(name: string): string {
  return stripComments(readFileSync(join(MASTER_DIR, name), 'utf8'))
}

describe('总管工作区固定嵌在主工作区（防回退锁）', () => {
  it('工作区面板留在文档流：禁止 fixed / absolute / inset-0 / z-modal / Portal / 模态焦点陷阱', () => {
    const source = readMasterFile('master-cockpit-workspace.tsx')

    expect(source).toContain('role="region"')
    expect(source).toContain("aria-label={t('workspaceAria')}")
    expect(source).toContain('data-workspace-embedded="true"')
    expect(source).toContain('useMasterLayerEscape(true')

    for (const forbidden of [
      /\bfixed\b/,
      /\babsolute\b/,
      /\binset-0\b/,
      /\bz-modal\b/,
      /\baria-modal\b/,
      /role="dialog"/,
      /\buseMasterOverlayTrap\b/,
      /\bcreatePortal\b/,
      /\bPortal\b/,
      /\bbackdrop\b/,
    ]) {
      expect(source, `工作区面板源码命中禁止项 ${forbidden}`).not.toMatch(forbidden)
    }
  })

  it('工作区宿主 MasterCockpit 不再引用旧抽屉组件，宿主链也不带浮层定位', () => {
    const source = readMasterFile('MasterCockpit.tsx')

    expect(source).toContain("import('./master-cockpit-workspace')")
    expect(source).not.toContain('MasterCockpitOpsDrawer')
    expect(source).not.toContain('master-cockpit-ops-drawer')
    expect(source).toContain('data-master-workspace-host="true"')
    expect(source).not.toMatch(/\bfixed\b/)
    expect(source).not.toMatch(/\babsolute\b/)
    expect(source).not.toMatch(/\binset-0\b/)
    expect(source).not.toMatch(/\bz-modal\b/)
  })

  it('全仓 master 组件里只有唯一一处总管工作区 region，杜绝复制第二套浮层实现', () => {
    const owners = readdirSync(MASTER_DIR, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.tsx'))
      .filter((entry) => readMasterFile(entry.name).includes("aria-label={t('workspaceAria')}"))
      .map((entry) => entry.name)

    expect(owners).toEqual(['master-cockpit-workspace.tsx'])
  })

  it('MainShell 主工作区卡片仍是页面内容的唯一父容器', () => {
    const shell = stripComments(readFileSync(join(LAYOUT_DIR, 'MainShell.tsx'), 'utf8'))
    expect(shell).toContain('data-workspace-card')
    expect(shell).toMatch(/<main[\s\S]*\{children\}[\s\S]*<\/main>/)
  })

  it('总管路由页只把 MasterCockpit 渲染进主工作区，不再套全屏浮层壳', () => {
    const page = stripComments(
      readFileSync(join(WEB_ROOT, 'app', '(main)', 'master', 'page.tsx'), 'utf8'),
    )
    expect(page).toContain('<MasterCockpit')

    for (const forbidden of [
      /\bfixed\b/,
      /\babsolute\b/,
      /\binset-0\b/,
      /\bz-modal\b/,
      /\bbackdrop\b/,
      /\bcreatePortal\b/,
    ]) {
      expect(page, `总管路由页命中禁止项 ${forbidden}`).not.toMatch(forbidden)
    }
  })
})
