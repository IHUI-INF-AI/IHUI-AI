// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 搜索框「清空」契约锁（2026-12-18）。
 *
 * 钉三件事，防两套文案再漂开：
 *   1. 全项目唯一搜索框的清空钮默认无障碍名是「清空搜索」——只说「清除」时读屏不知道清的是哪个框；
 *   2. 生产代码里不许再出现旧文案 clearAriaLabel="清除"（各页各写一份就是第二份真相）；
 *   3. 单测替身（apps/web .../__tests__/search-input-stub.tsx）的清空钮默认名与共享框一致，
 *      否则用例在替身上绿、真机上是另一个名字。
 *
 * 为什么读源码而不是渲染：清空钮只长在「点搜索条才展开」的面板里，
 * 渲染要连面板/Modal 一起挂起来才能拿到它；这里的判据是「文案唯一」，读源码即判得准。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '../../..')

const read = (rel: string) => readFileSync(join(repoRoot, rel), 'utf8')

describe('搜索框清空钮契约', () => {
  it('RN 与 Web 两份原生搜索框的默认无障碍名都是「清空搜索」', () => {
    const rnSrc = read('packages/app/src/components/SearchInput.tsx')
    const webSrc = read('packages/ui-react/src/components/search-input.tsx')
    for (const src of [rnSrc, webSrc]) {
      expect(src).toMatch(/clearAriaLabel = '清空搜索'/)
      expect(src).not.toMatch(/clearAriaLabel = '清除'/)
    }
  })

  it('单测替身的默认清空名与共享框同一句', () => {
    const stub = read('apps/web/src/components/master/__tests__/search-input-stub.tsx')
    expect(stub).toMatch(/clearAriaLabel \?\? '清空搜索'/)
  })

  it('生产代码不再传旧文案「清除」', () => {
    const files = [
      'apps/web/src/components/master/master-session-bar.tsx',
      'apps/web/src/components/master/MasterAgentChatDrawer.tsx',
      'apps/web/src/components/master/MasterReportToolbar.tsx',
      'apps/web/src/components/master/MasterMemoryPanel.tsx',
    ]
    for (const file of files) {
      expect(read(file)).not.toMatch(/clearAriaLabel="清除"/)
    }
  })

  it('总管域单测共用同一份搜索框替身，不许各写一份内联 mock', () => {
    const dir = 'apps/web/src/components/master/__tests__'
    const files = readdirSync(join(repoRoot, dir)).filter((f) => f.endsWith('.test.tsx'))
    const consumers = files.filter((f) =>
      read(`${dir}/${f}`).includes("vi.mock('@ihui/ui-react/search-input'"),
    )
    // 至少有一批用例在用它；一个都没有说明替身被删了或测试被删光，同样要红。
    expect(consumers.length).toBeGreaterThan(0)
    for (const f of consumers) {
      const src = read(`${dir}/${f}`)
      expect(src, `${f} 应引用共用替身`).toMatch(/['"]\.\/search-input-stub['"]/)
      expect(src, `${f} 不应再写内联 mock`).not.toMatch(
        /vi\.mock\(['"]@ihui\/ui-react\/search-input['"],\s*\(\)\s*=>/,
      )
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
