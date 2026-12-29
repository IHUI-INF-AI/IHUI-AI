// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildWikiTree,
  buildWikiCopyTree,
  copyWikiPageTitle,
  collectWikiDescendantIds,
  isWikiDescendant,
  summarizeWikiSpace,
  WIKI_HOME_TEMPLATES,
  canReadWikiPage,
} from '../wiki-service'

describe('知识库 Wiki 页面树', () => {
  it('按 parentId 组树，同级按 sortOrder 排，父缺失/成环降级为根', () => {
    const tree = buildWikiTree([
      { id: 'a', parentId: null, title: '首页', sortOrder: 1 },
      { id: 'b', parentId: null, title: 'B 根', sortOrder: 0 },
      { id: 'a1', parentId: 'a', title: '子页 1', sortOrder: 2 },
      { id: 'a2', parentId: 'a', title: '子页 2', sortOrder: 1 },
      { id: 'x', parentId: 'missing', title: '孤儿页', sortOrder: 5 },
      { id: 'c1', parentId: 'c2', title: '环 1', sortOrder: 9 },
      { id: 'c2', parentId: 'c1', title: '环 2', sortOrder: 9 },
    ])
    expect(tree.map((n) => n.id)).toContain('b')
    expect(tree.map((n) => n.id)).toContain('a')
    // 孤儿和成环页面不能丢
    const allIds: string[] = []
    const walk = (nodes: typeof tree): void => {
      for (const n of nodes) {
        allIds.push(n.id)
        walk(n.children)
      }
    }
    walk(tree)
    expect(new Set(allIds).size).toBe(7)
    const a = tree.find((n) => n.id === 'a')
    expect(a?.children.map((c) => c.id)).toEqual(['a2', 'a1'])
  })

  it('collectWikiDescendantIds 只收子孙，不含自身', () => {
    const ids = collectWikiDescendantIds(
      [
        { id: 'root', parentId: null },
        { id: 'c1', parentId: 'root' },
        { id: 'c2', parentId: 'root' },
        { id: 'c1a', parentId: 'c1' },
        { id: 'other', parentId: null },
      ],
      'root',
    )
    expect(new Set(ids)).toEqual(new Set(['c1', 'c2', 'c1a']))
  })

  it('isWikiDescendant 识别子树关系并防环', () => {
    const pages = [
      { id: 'root', parentId: null },
      { id: 'a', parentId: 'root' },
      { id: 'a1', parentId: 'a' },
      { id: 'x', parentId: 'y' },
      { id: 'y', parentId: 'x' },
    ]
    expect(isWikiDescendant(pages, 'root', 'a1')).toBe(true)
    expect(isWikiDescendant(pages, 'a', 'a1')).toBe(true)
    expect(isWikiDescendant(pages, 'a1', 'a')).toBe(false)
    expect(isWikiDescendant(pages, 'a', 'a')).toBe(false)
    expect(isWikiDescendant(pages, 'root', 'x')).toBe(false)
    expect(isWikiDescendant(pages, 'x', 'y')).toBe(true)
  })

  it('主页模板均有主页与子页且标题非空', () => {
    for (const template of Object.values(WIKI_HOME_TEMPLATES)) {
      expect(template.pages.length).toBeGreaterThan(0)
      const home = template.pages[0]!
      expect(home.title.trim().length).toBeGreaterThan(0)
      expect((home.children ?? []).length).toBeGreaterThan(0)
      expect(home.content.trim().length).toBeGreaterThan(0)
    }
  })

  it('canReadWikiPage 按空间可见性与页面权限判定', () => {
    const privateSpace = { ownerId: 'u1', visibility: 'private' }
    const publicSpace = { ownerId: 'u1', visibility: 'public' }
    expect(canReadWikiPage({ visibility: 'inherit' }, privateSpace, 'u1')).toBe(true)
    expect(canReadWikiPage({ visibility: 'inherit' }, privateSpace, 'u2')).toBe(false)
    expect(canReadWikiPage({ visibility: 'private' }, publicSpace, 'u2')).toBe(false)
    expect(canReadWikiPage({ visibility: 'public' }, privateSpace, 'u2')).toBe(true)
    expect(canReadWikiPage({ visibility: 'inherit' }, publicSpace, 'u2')).toBe(true)
  })

  it('buildWikiCopyTree 复制页面含子页：根标题加副本、子页保持原标题并按序', () => {
    const pages = [
      { id: 'root', parentId: null, title: '项目主页', content: 'root body', sortOrder: 0 },
      { id: 'c2', parentId: 'root', title: '设计文档', content: 'c2', sortOrder: 2 },
      { id: 'c1', parentId: 'root', title: '需求文档', content: 'c1', sortOrder: 1 },
      { id: 'c1a', parentId: 'c1', title: '验收标准', content: 'c1a', sortOrder: 0 },
      { id: 'other', parentId: null, title: '无关页面', content: 'other', sortOrder: 1 },
    ]
    const tree = buildWikiCopyTree(pages, 'root')
    expect(tree).not.toBeNull()
    expect(tree?.title).toBe('项目主页 副本')
    expect(tree?.content).toBe('root body')
    expect(tree?.children.map((node) => node.title)).toEqual(['需求文档', '设计文档'])
    expect(tree?.children[0]?.children.map((node) => node.title)).toEqual(['验收标准'])
    expect(buildWikiCopyTree(pages, 'missing')).toBeNull()
    expect(copyWikiPageTitle('')).toBe('未命名页面 副本')
    expect(copyWikiPageTitle('a'.repeat(300)).length).toBe(255)
  })

  it('summarizeWikiSpace 统计页面数/根页面/最大层级/总字数（成环不误算）', () => {
    const overview = summarizeWikiSpace([
      { id: 'a', parentId: null, content: '12345' },
      { id: 'b', parentId: 'a', content: '123' },
      { id: 'c', parentId: 'b', content: '' },
      { id: 'd', parentId: 'missing', content: 'x' },
      { id: 'x', parentId: 'y', content: '' },
      { id: 'y', parentId: 'x', content: '' },
    ])
    expect(overview.pageCount).toBe(6)
    expect(overview.rootCount).toBe(2)
    expect(overview.maxDepth).toBe(3)
    expect(overview.totalChars).toBe(9)
    expect(summarizeWikiSpace([])).toEqual({
      pageCount: 0,
      rootCount: 0,
      maxDepth: 0,
      totalChars: 0,
    })
  })
})
