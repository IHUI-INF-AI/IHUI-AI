// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { vueToNextRedirects } from '../src/config/redirects.config'

/**
 * 旧地址零保留守卫（机主 2026-12-13 强制）。
 *
 * 被新页替代的旧后台页、旧页面壳、旧跳转兼容规则一律删除：
 * 旧书签/旧外链直接 404，不再保留 308/301 薄壳，也不允许并发批次回潮。
 */
const legacyAdminDirs = [
  'resource-product',
  'resource-tag',
  'agent-rule',
  'user-center',
] as const

const legacyPageDirs = [
  'article',
  'home',
  'member/favorites',
  'member/feedback',
  'member/help',
  'member/settings',
  'user/articles',
  'user/ask',
  'user/circle',
  'user/resource',
  'user/learn-record',
  'user/exam',
] as const

const legacyPageFiles = [
  'download/page.tsx',
  'skills-market/page.tsx',
  'member/page.tsx',
  'user/page.tsx',
] as const

const legacySources = [
  '/admin/resource/tag',
  '/admin/resource-tag',
  '/admin/resource-product',
  '/admin/agent-rule',
  '/admin/agent-rule-param',
  '/admin/user-center',
] as const

const adminDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', '(main)', 'admin')

describe('旧后台页与旧地址零保留', () => {
  it('四个旧后台页目录已从代码树删除', () => {
    for (const dir of legacyAdminDirs) {
      expect(existsSync(join(adminDir, dir)), `旧目录不得回潮: ${dir}`).toBe(false)
    }
  })

  it('六条旧地址不再保留任何兼容跳转', () => {
    const sources = new Set(vueToNextRedirects.map((rule) => rule.source))
    for (const source of legacySources) {
      expect(sources.has(source), `旧地址不得保留跳转: ${source}`).toBe(false)
    }
  })

  it('旧页面壳目录不得回潮', () => {
    for (const dir of legacyPageDirs) {
      expect(existsSync(join(adminDir, '..', dir, 'page.tsx')), `旧页面壳不得回潮: ${dir}`).toBe(false)
    }
  })

  it('旧根页/墓碑页 page.tsx 不得回潮', () => {
    for (const file of legacyPageFiles) {
      expect(existsSync(join(adminDir, '..', file)), `旧页面壳不得回潮: ${file}`).toBe(false)
    }
  })
})
describe('agent.md 强制规则固化', () => {
  it('旧地址零保留规则不得被并发合并丢掉', () => {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
    const text = readFileSync(join(repoRoot, 'agent.md'), 'utf8')
    expect(text).toContain('旧地址/无效地址零保留')
    expect(text).toContain('不保留 308/301 兼容')
    expect(text).toContain('旧目录不得回潮')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
