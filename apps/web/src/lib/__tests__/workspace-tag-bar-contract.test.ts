// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​‌​‌​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍​‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍​‌​‌​​​​‍‍‌​​‌​‌‌‌​‌‍‍​‌​‌‌‌​‍‌​‍‍‌​​‌​‌‌‌​‌‍‍‌‌​‌​‌‌​‍‍‌‌​‌​‌‌‌​‌‍‍‌‌​‌‌‌​​‍⁠


// @vitest-environment node
/**
 * 工作区「标签栏」唯一边界契约锁（2026-12-27 李总红框确认）。
 *
 * 李总口径:工作区顶部那一整行才是「标签栏」——包含左侧搜索按钮、统一返回键(有页面声明时)、
 * 加号(添加视图)、更多/关闭全部按钮、页面标签条(当前页签+关闭按钮)以及桌面端右侧置顶与
 * 窗口控制按钮。过去代码与文档把 GlobalTopBar 里仅右侧的 <TagsView>([data-tagsview]) 叫作
 * 「标签栏」,导致范围反复搞混。
 *
 * 本锁钉死:
 * ① @/lib/workspace-tag-bar 是整行标签栏边界与内部页面标签条标记的唯一来源;
 * ② 整行标记 data-workspace-tag-bar="true" 挂在 GlobalTopBar 内层 36px 容器上,
 *    且搜索/返回/加号/更多/页面标签条/置顶/窗口控制全部在该标记之后;
 * ③ GlobalTopBar 测量标签右边界只用 PAGE_TAB_STRIP_SELECTOR,不再硬编码 [data-tagsview];
 * ④ TagsView 的 [data-tagsview] 仅标记内部页面标签条,通过 PAGE_TAB_STRIP_MARKER 输出。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  PAGE_TAB_STRIP_ATTR,
  PAGE_TAB_STRIP_MARKER,
  PAGE_TAB_STRIP_SELECTOR,
  WORKSPACE_TAG_BAR_ATTR,
  WORKSPACE_TAG_BAR_MARKER,
  WORKSPACE_TAG_BAR_SELECTOR,
  WORKSPACE_TAG_BAR_VALUE,
} from '../workspace-tag-bar'

function readLayout(name: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../../components/layout/${name}`, import.meta.url)),
    'utf8',
  )
}

const GLOBAL_TOPBAR = readLayout('GlobalTopBar.tsx')
const TAGS_VIEW = readLayout('TagsView.tsx')

describe('工作区标签栏唯一边界契约锁（2026-12-27 李总红框确认）', () => {
  it('整行标签栏标记与内部页面标签条标记是两套独立常量,禁止混用', () => {
    expect(WORKSPACE_TAG_BAR_ATTR).toBe('data-workspace-tag-bar')
    expect(WORKSPACE_TAG_BAR_VALUE).toBe('true')
    expect(WORKSPACE_TAG_BAR_SELECTOR).toBe('[data-workspace-tag-bar="true"]')
    expect(WORKSPACE_TAG_BAR_MARKER).toEqual({ 'data-workspace-tag-bar': 'true' })
    expect(PAGE_TAB_STRIP_ATTR).toBe('data-tagsview')
    expect(PAGE_TAB_STRIP_SELECTOR).toBe('[data-tagsview]')
    expect(PAGE_TAB_STRIP_MARKER).toEqual({ 'data-tagsview': '' })
    expect(WORKSPACE_TAG_BAR_ATTR).not.toBe(PAGE_TAB_STRIP_ATTR)
  })

  it('GlobalTopBar 把整行标记挂在包含搜索/返回/加号/更多/页面标签条/置顶/窗口控制的内层 36px 容器上', () => {
    expect(GLOBAL_TOPBAR).toMatch(/from '@\/lib\/workspace-tag-bar'/)
    expect(GLOBAL_TOPBAR).toMatch(
      /<div\s+\{\.\.\.WORKSPACE_TAG_BAR_MARKER\}\s+ref=\{topbarInnerRef\}/,
    )
    const markerAt = GLOBAL_TOPBAR.indexOf('{...WORKSPACE_TAG_BAR_MARKER}')
    expect(markerAt).toBeGreaterThan(-1)
    const afterMarker = GLOBAL_TOPBAR.slice(markerAt)
    for (const token of [
      '<TagsViewSearchButton',
      '<TopBarBackButton',
      '<TagsViewChevronButton',
      '<TagsView />',
      '<TopBarPinButton',
      '<WindowControlButton',
    ]) {
      expect(afterMarker.indexOf(token), token).toBeGreaterThan(-1)
    }
  })

  it('GlobalTopBar 测量页面标签右边界时只用内部页面标签条选择器,不再把 [data-tagsview] 当整行标签栏', () => {
    expect(GLOBAL_TOPBAR).toContain('inner.querySelector(PAGE_TAB_STRIP_SELECTOR)')
    expect(GLOBAL_TOPBAR).not.toContain("inner.querySelector('[data-tagsview]')")
  })

  it('TagsView 的 [data-tagsview] 只标记内部页面标签条,并通过单一常量输出', () => {
    expect(TAGS_VIEW).toContain("from '@/lib/workspace-tag-bar'")
    expect(TAGS_VIEW).toMatch(/<div\s+\{\.\.\.PAGE_TAB_STRIP_MARKER\}\s+data-empty=/)
    expect(TAGS_VIEW).not.toMatch(/^\s*data-tagsview\s*$/m)
  })
})